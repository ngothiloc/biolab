import {useEffect, useRef, useState} from 'react';
import {ExternalLink, Pause, Play, RotateCcw} from 'lucide-react';

const modelId='d9845afb1ee64ad094adc96320c67d98';
const modelUrl=`https://sketchfab.com/3d-models/beating-heart-${modelId}`;
const scriptUrl='https://static.sketchfab.com/api/sketchfab-viewer-1.12.1.js';

function loadViewer(){
  if(window.Sketchfab)return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const existing=document.querySelector('script[data-sketchfab-api]');
    if(existing){existing.addEventListener('load',resolve,{once:true});existing.addEventListener('error',reject,{once:true});return}
    const script=document.createElement('script');
    script.src=scriptUrl;script.async=true;script.dataset.sketchfabApi='true';
    script.onload=resolve;script.onerror=reject;document.head.appendChild(script);
  });
}

export default function SketchfabHeartLab(){
  const frame=useRef(null),api=useRef(null);
  const [status,setStatus]=useState('loading'),[playing,setPlaying]=useState(true),[speed,setSpeed]=useState(1);
  useEffect(()=>{
    let active=true;
    loadViewer().then(()=>{
      if(!active||!frame.current)return;
      new window.Sketchfab('1.12.1',frame.current).init(modelId,{
        autostart:1,autospin:0,ui_infos:1,ui_controls:1,ui_watermark:1,
        success(viewer){
          if(!active)return;
          api.current=viewer;
          viewer.start();
          viewer.addEventListener('viewerready',()=>{
            if(!active)return;
            viewer.setCycleMode('loop');
            viewer.play();
            setStatus('ready');
          });
        },
        error(){if(active)setStatus('error')},
      });
    }).catch(()=>{if(active)setStatus('error')});
    return()=>{active=false;api.current=null};
  },[]);
  function toggle(){if(!api.current)return;api.current[playing?'pause':'play']();setPlaying(!playing)}
  function changeSpeed(event){const value=Number(event.target.value);setSpeed(value);api.current?.setSpeed(value)}
  function restart(){if(!api.current)return;api.current.seekTo(0);api.current.play();setPlaying(true)}
  return <>
    <div className="heart-stage sketchfab-heart-stage">
      <iframe ref={frame} title="Mô hình tim người 3D có hoạt ảnh" allow="autoplay; fullscreen; xr-spatial-tracking" allowFullScreen />
      {status==='loading'&&<div className="heart-overlay" role="status">Đang tải mô hình tim 3D…</div>}
      {status==='error'&&<div className="heart-overlay" role="alert">Không tải được mô hình Sketchfab. Kiểm tra kết nối mạng hoặc <a href={modelUrl} target="_blank" rel="noreferrer">mở mô hình trực tiếp</a>.</div>}
    </div>
    <div className="heart-controlbar">
      <button onClick={toggle} disabled={status!=='ready'}>{playing?<><Pause/> Tạm dừng</>:<><Play/> Phát tiếp</>}</button>
      <button onClick={restart} disabled={status!=='ready'}><RotateCcw/> Phát lại</button>
      <label className="heart-rate">Tốc độ <input type="range" min="0.5" max="2" step="0.1" value={speed} onChange={changeSpeed} disabled={status!=='ready'}/>{speed.toFixed(1)}×</label>
      <a href={modelUrl} target="_blank" rel="noreferrer"><ExternalLink/> Xem nguồn</a>
    </div>
    <p className="local-heart-credit">Mô hình “Beating-heart” của <a href={modelUrl} target="_blank" rel="noreferrer">jalmer</a>, dựa trên “Beating Heart” của Dreamwasabducted, giấy phép CC BY 4.0. Mô hình chạy qua Sketchfab và cần kết nối mạng.</p>
  </>;
}
