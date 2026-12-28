import { useEffect, useRef, useState } from 'react';

export default function useVideoViews() {
  const [views,setViews]=useState({});
  const counted=useRef(new Set());
  useEffect(()=>{
    fetch('/api/live/video-views',{cache:'no-store'}).then(response=>response.ok?response.json():null).then(data=>{if(data?.views)setViews(data.views);}).catch(()=>{});
  },[]);
  const recordView=async id=>{
    if(counted.current.has(id))return;
    counted.current.add(id);
    try{
      const response=await fetch('/api/live/video-views',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})});
      if(!response.ok)throw new Error('Không lưu được lượt xem');
      const data=await response.json();
      setViews(current=>({...current,[id]:data.views}));
    }catch{counted.current.delete(id);}
  };
  return {views,recordView};
}
