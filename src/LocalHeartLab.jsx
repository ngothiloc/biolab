import React, {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {Pause, Play, RotateCcw, ZoomIn, ZoomOut} from 'lucide-react';
import {ATTRIBUTION} from 'open-anatomy-3d';

export default function LocalHeartLab(){
  const host=useRef(null),controlsRef=useRef(null),cameraRef=useRef(null),homeRef=useRef(null),playingRef=useRef(true),bpmRef=useRef(72);
  const [status,setStatus]=useState('loading'),[playing,setPlaying]=useState(true),[bpm,setBpm]=useState(72);
  useEffect(()=>{playingRef.current=playing},[playing]);
  useEffect(()=>{bpmRef.current=bpm},[bpm]);
  useEffect(()=>{
    const mount=host.current;if(!mount)return;
    let disposed=false,frame,heartMesh,phase=0,lastTime=performance.now();
    const scene=new THREE.Scene();scene.background=new THREE.Color('#101a19');
    const camera=new THREE.PerspectiveCamera(42,1,.001,100);camera.position.set(0,0,1);
    const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;mount.appendChild(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0xffffff,0x5c1b22,2.1));
    const key=new THREE.DirectionalLight(0xffdfd0,3);key.position.set(2,3,4);scene.add(key);
    const rim=new THREE.DirectionalLight(0xd95d64,2);rim.position.set(-3,1,-2);scene.add(rim);
    const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.enablePan=false;controlsRef.current=controls;cameraRef.current=camera;
    const resize=()=>{const width=mount.clientWidth,height=mount.clientHeight;camera.aspect=width/height;camera.updateProjectionMatrix();renderer.setSize(width,height)};
    const observer=new ResizeObserver(resize);observer.observe(mount);resize();
    const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    loader.load(`${import.meta.env.BASE_URL}models/anatomy-male.glb`,gltf=>{
      if(disposed)return;
      gltf.scene.updateMatrixWorld(true);
      const source=gltf.scene.getObjectByName('heart');
      if(!source?.isMesh){setStatus('error');return}
      const geometry=source.geometry.clone().applyMatrix4(source.matrixWorld);
      geometry.computeBoundingBox();
      const center=geometry.boundingBox.getCenter(new THREE.Vector3());geometry.translate(-center.x,-center.y,-center.z);
      const size=geometry.boundingBox.getSize(new THREE.Vector3()),maxSize=Math.max(size.x,size.y,size.z);
      heartMesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:'#b8393f',roughness:.68,metalness:0,side:THREE.DoubleSide}));
      scene.add(heartMesh);
      const distance=maxSize/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)))*1.55;
      camera.position.set(maxSize*.38,maxSize*.14,distance);controls.target.set(0,0,0);controls.minDistance=distance*.45;controls.maxDistance=distance*3;controls.update();homeRef.current={position:camera.position.clone(),distance};setStatus('ready');
    },undefined,()=>{if(!disposed)setStatus('error')});
    const animate=now=>{frame=requestAnimationFrame(animate);const delta=Math.min((now-lastTime)/1000,.1);lastTime=now;
      if(heartMesh&&playingRef.current){phase=(phase+delta*bpmRef.current/60)%1;const beat=Math.exp(-Math.pow((phase-.12)/.055,2))+.48*Math.exp(-Math.pow((phase-.30)/.075,2));heartMesh.scale.setScalar(1-.075*beat)}
      controls.update();renderer.render(scene,camera)};frame=requestAnimationFrame(animate);
    return()=>{disposed=true;cancelAnimationFrame(frame);observer.disconnect();controls.dispose();heartMesh?.geometry.dispose();heartMesh?.material.dispose();renderer.dispose();mount.removeChild(renderer.domElement);controlsRef.current=null;cameraRef.current=null;homeRef.current=null};
  },[]);
  function zoom(factor){const camera=cameraRef.current,controls=controlsRef.current;if(!camera||!controls)return;camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);controls.update()}
  function reset(){const camera=cameraRef.current,controls=controlsRef.current,home=homeRef.current;if(!camera||!controls||!home)return;camera.position.copy(home.position);controls.target.set(0,0,0);controls.update()}
  return <><div className="heart-stage local-heart-stage"><div ref={host} className="local-heart-canvas" aria-label="Mô hình tim 3D có hoạt ảnh nhịp đập"/>{status==='loading'&&<div className="heart-overlay" role="status">Đang tải mô hình tim…</div>}{status==='error'&&<div className="heart-overlay" role="alert">Không tải được mô hình tim. Hãy tải lại trang.</div>}<div className="local-heart-hint">Kéo để xoay · Cuộn để phóng to</div></div><div className="heart-controlbar"><button onClick={()=>setPlaying(!playing)} disabled={status!=='ready'}>{playing?<><Pause/> Tạm dừng</>:<><Play/> Phát tiếp</>}</button><button onClick={reset} disabled={status!=='ready'}><RotateCcw/> Đặt lại</button><button onClick={()=>zoom(.8)} disabled={status!=='ready'} aria-label="Phóng to"><ZoomIn/></button><button onClick={()=>zoom(1.25)} disabled={status!=='ready'} aria-label="Thu nhỏ"><ZoomOut/></button><label className="heart-rate">Nhịp mô phỏng: <strong>{bpm} lần/phút</strong><input type="range" min="40" max="120" step="1" value={bpm} onChange={event=>setBpm(Number(event.target.value))}/></label></div><p className="local-heart-credit">Mô hình minh hoạ từ Open Anatomy 3D: {ATTRIBUTION} Hoạt ảnh nhịp đập là mô phỏng trực quan, không thể hiện đầy đủ chu kì co bóp sinh lí.</p></>
}
