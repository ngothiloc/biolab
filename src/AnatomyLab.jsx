import React, {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {ANATOMY_BY_KEY, ATTRIBUTION} from 'open-anatomy-3d';
import {ArrowLeft, RotateCcw, ZoomIn, ZoomOut} from 'lucide-react';

const systems=[['skin','Da'],['skeleton','Xương'],['muscles','Cơ'],['organs','Cơ quan'],['vessels','Mạch máu'],['nerves','Thần kinh']];
const vietnamese={heart:'Tim',lung_l:'Phổi trái',lung_r:'Phổi phải',brain:'Não',liver:'Gan',stomach:'Dạ dày',kidney_l:'Thận trái',kidney_r:'Thận phải',spine_lumbar:'Cột sống thắt lưng'};
const initialLayers={skin:false,skeleton:false,muscles:false,organs:true,vessels:true,nerves:false};

export default function AnatomyLab(){
  const host=useRef(null),sceneRef=useRef(null),controlsRef=useRef(null),cameraRef=useRef(null);
  const [sex,setSex]=useState('male'),[layers,setLayers]=useState(initialLayers),[selected,setSelected]=useState(null),[status,setStatus]=useState('loading');
  useEffect(()=>{
    const mount=host.current;if(!mount)return;
    let disposed=false,frame,model,selectedMesh,originalMaterial;
    const scene=new THREE.Scene();scene.background=new THREE.Color('#f5f9f6');
    const camera=new THREE.PerspectiveCamera(36,1,.01,100);camera.position.set(0,1.25,4.8);camera.lookAt(0,1,0);
    const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;mount.appendChild(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0xffffff,0xc7d4cc,2.4));const light=new THREE.DirectionalLight(0xffffff,2);light.position.set(2,4,5);scene.add(light);
    const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,1,0);controls.enableDamping=true;controls.minDistance=1.2;controls.maxDistance=8;controls.maxPolarAngle=Math.PI*.92;controls.update();
    const resize=()=>{const w=mount.clientWidth,h=mount.clientHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h)};const observer=new ResizeObserver(resize);observer.observe(mount);resize();
    sceneRef.current=scene;controlsRef.current=controls;cameraRef.current=camera;
    const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    setStatus('loading');setSelected(null);
    loader.load(`${import.meta.env.BASE_URL}models/anatomy-${sex}.glb`,gltf=>{if(disposed)return;model=gltf.scene;model.traverse(object=>{if(!object.isMesh)return;const anatomy=ANATOMY_BY_KEY[object.name];const color=anatomy?.color||'#b8c6bb';object.material=new THREE.MeshStandardMaterial({color,roughness:.82,metalness:0,side:THREE.DoubleSide});});scene.add(model);for(const [key] of systems){const group=model.getObjectByName(key);if(group)group.visible=!!layers[key]}setStatus('ready')},undefined,()=>{if(!disposed)setStatus('error')});
    const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
    const onClick=e=>{if(!model)return;const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObject(model,true).find(x=>x.object.visible&&x.object.parent?.visible);if(selectedMesh){selectedMesh.material=originalMaterial;selectedMesh=null}if(!hit){setSelected(null);return}let object=hit.object;while(object&&!ANATOMY_BY_KEY[object.name])object=object.parent;if(!object)return;setSelected({key:object.name,...ANATOMY_BY_KEY[object.name]});if(hit.object.isMesh){selectedMesh=hit.object;originalMaterial=selectedMesh.material;const material=Array.isArray(originalMaterial)?originalMaterial.map(m=>m.clone()):originalMaterial.clone();for(const m of Array.isArray(material)?material:[material]){if(m.emissive)m.emissive.set('#b9a52b')}selectedMesh.material=material}};
    renderer.domElement.addEventListener('click',onClick);
    const animate=()=>{frame=requestAnimationFrame(animate);controls.update();renderer.render(scene,camera)};animate();
    return()=>{disposed=true;cancelAnimationFrame(frame);observer.disconnect();renderer.domElement.removeEventListener('click',onClick);controls.dispose();renderer.dispose();model?.traverse(o=>{if(o.isMesh){o.geometry?.dispose();const materials=Array.isArray(o.material)?o.material:[o.material];materials.forEach(m=>m?.dispose())}});mount.removeChild(renderer.domElement);sceneRef.current=null;controlsRef.current=null;cameraRef.current=null};
  },[sex]);
  useEffect(()=>{const scene=sceneRef.current;if(!scene)return;for(const [key] of systems){const group=scene.getObjectByName(key);if(group)group.visible=!!layers[key]}},[layers,status]);
  const zoom=factor=>{const c=cameraRef.current,controls=controlsRef.current;if(!c||!controls)return;c.position.sub(controls.target).multiplyScalar(factor).add(controls.target);controls.update()};
  const reset=()=>{const c=cameraRef.current,controls=controlsRef.current;if(!c||!controls)return;c.position.set(0,1.25,4.8);controls.target.set(0,1,0);controls.update();setSelected(null)};
  return <div className="screen anatomy-page"><a href="#lab" className="back-link"><ArrowLeft/> Tất cả phòng thí nghiệm</a><div className="screen-heading"><div><span className="section-kicker">PHÒNG 01 · MÔ HÌNH 3D</span><h1>Khám phá cơ thể người</h1><p>Xoay mô hình, chọn hệ cơ quan và nhấn vào một bộ phận để tìm hiểu.</p></div></div><div className="anatomy-layout"><div className="anatomy-stage"><div ref={host} className="anatomy-canvas" aria-label="Mô hình giải phẫu cơ thể người 3D"/>{status==='loading'&&<div className="anatomy-loading" role="status">Đang tải mô hình 3D…</div>}{status==='error'&&<div className="anatomy-loading" role="alert">Không tải được mô hình. Hãy kiểm tra kết nối và tải lại trang.</div>}<div className="anatomy-toolbar"><button onClick={()=>zoom(.8)} aria-label="Phóng to"><ZoomIn/></button><button onClick={()=>zoom(1.25)} aria-label="Thu nhỏ"><ZoomOut/></button><button onClick={reset} aria-label="Đặt lại góc nhìn"><RotateCcw/></button></div></div><aside className="anatomy-controls"><h2>Tuỳ chọn mô hình</h2><fieldset><legend>Cơ thể</legend><div className="segmented"><button className={sex==='male'?'selected':''} aria-pressed={sex==='male'} onClick={()=>setSex('male')}>Nam</button><button className={sex==='female'?'selected':''} aria-pressed={sex==='female'} onClick={()=>setSex('female')}>Nữ</button></div></fieldset><fieldset><legend>Hiển thị hệ cơ quan</legend><p className="layer-hint">Tắt lớp da để nhìn các cơ quan bên trong.</p><div className="layer-list">{systems.map(([key,label])=><label key={key}><input type="checkbox" checked={layers[key]} onChange={e=>setLayers({...layers,[key]:e.target.checked})}/><span>{label}</span></label>)}</div></fieldset><div className="structure-info"><h3>Bộ phận được chọn</h3>{selected?<><strong>{vietnamese[selected.key]||selected.label}</strong><p>Hệ: {systems.find(([key])=>key===selected.system)?.[1]||selected.system}</p>{!vietnamese[selected.key]&&<small>Tên giải phẫu từ nguồn mô hình; chú thích tiếng Việt đang được bổ sung.</small>}</>:<p>Nhấn vào mô hình để xem tên bộ phận.</p>}</div></aside></div><p className="anatomy-credit">Nguồn mô hình: {ATTRIBUTION} <a href="https://github.com/MervinR07/open-anatomy-3d/blob/main/ATTRIBUTION.md" target="_blank" rel="noreferrer">Chi tiết giấy phép</a>.</p></div>
}
