import React, {useEffect, useRef, useState} from 'react';
const SketchfabHeartLab = React.lazy(() => import('./SketchfabHeartLab.jsx'));
import {ArrowLeft, ExternalLink, Pause, Play, RotateCcw} from 'lucide-react';

const apiScript='https://developer.biodigital.com/builds/api/human-api-3.0.0.min.js';
const modelId='production/maleAdult/beating_heart_02';
const configuredUrl=import.meta.env.VITE_BIODIGITAL_EMBED_URL?.trim();
const developerKey=import.meta.env.VITE_BIODIGITAL_DEVELOPER_KEY?.trim();
const viewerUrl=configuredUrl || (developerKey?`https://human.biodigital.com/viewer/?id=${encodeURIComponent(modelId)}&dk=${encodeURIComponent(developerKey)}`:'');

function loadApi(){
  if(window.HumanAPI)return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const existing=document.querySelector('script[data-biodigital-api]');
    if(existing){existing.addEventListener('load',resolve,{once:true});existing.addEventListener('error',reject,{once:true});return}
    const script=document.createElement('script');script.src=apiScript;script.async=true;script.dataset.biodigitalApi='true';script.onload=resolve;script.onerror=reject;document.head.appendChild(script);
  });
}

export default function HeartLab(){
  const iframe=useRef(null),api=useRef(null);
  const [status,setStatus]=useState('loading');
  const [playing,setPlaying]=useState(true);
  useEffect(()=>{
    if(!viewerUrl)return;
    let active=true,timer;
    loadApi().then(()=>{
      if(!active||!iframe.current)return;
      const human=new window.HumanAPI(iframe.current.id);
      api.current=human;
      human.on('human.ready',()=>{if(active){clearTimeout(timer);setStatus('ready')}});
      timer=setTimeout(()=>{if(active)setStatus('error')},20000);
    }).catch(()=>{if(active)setStatus('error')});
    return()=>{active=false;clearTimeout(timer);api.current=null};
  },[]);
  function toggle(){if(!api.current||status!=='ready')return;api.current.send(playing?'timeline.pause':'timeline.play');setPlaying(!playing)}
  function reset(){if(!api.current||status!=='ready')return;api.current.send('camera.reset')}
  return <div className="screen heart-page"><a href="#lab" className="back-link"><ArrowLeft/> Tất cả phòng thí nghiệm</a><div className="screen-heading"><div><span className="section-kicker">PHÒNG 02 · MÔ HÌNH TIM ĐẬP</span><h1>Khám phá hoạt động của tim</h1><p>Quan sát mô hình tim 3D và điều chỉnh tốc độ hoạt ảnh.</p></div></div><div className="heart-viewer">{!viewerUrl?<React.Suspense fallback={<div className="heart-stage heart-overlay">Đang mở mô hình tim…</div>}><SketchfabHeartLab/></React.Suspense>:<><div className="heart-stage"><iframe ref={iframe} id="biodigital-heart-viewer" title="Mô hình tim đập BioDigital Human" src={viewerUrl} allow="autoplay; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>{status==='loading'&&<div className="heart-overlay" role="status">Đang tải mô hình tim…</div>}{status==='error'&&<div className="heart-overlay" role="alert">Không tải được mô hình. Hãy kiểm tra mã nhúng, quyền truy cập và kết nối mạng.</div>}</div><div className="heart-controlbar"><button onClick={toggle} disabled={status!=='ready'}>{playing?<><Pause/> Tạm dừng</>:<><Play/> Phát tiếp</>}</button><button onClick={reset} disabled={status!=='ready'}><RotateCcw/> Đặt lại góc nhìn</button>{viewerUrl&&<a href={viewerUrl} target="_blank" rel="noreferrer"><ExternalLink/> Mở mô hình</a>}</div></>}</div><div className="heart-lesson"><h2>Gợi ý quan sát</h2><ol><li>Quan sát nhịp co và giãn của tim.</li><li>Thay đổi tốc độ hoạt ảnh và so sánh chuyển động.</li><li>Tạm dừng hoạt ảnh để so sánh vị trí của các cấu trúc.</li></ol>{viewerUrl&&<p>Nguồn mô hình: <a href="https://www.biodigital.com/" target="_blank" rel="noreferrer">BioDigital Human</a>. Nội dung hiển thị phụ thuộc quyền truy cập của mã nhúng được cung cấp.</p>}</div></div>
}
