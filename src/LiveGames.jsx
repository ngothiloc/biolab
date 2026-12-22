import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Copy, Crown, Play, Users } from 'lucide-react';

const sessionKey = 'biolab-live-session';
const api = async (path, {method = 'GET', token, data} = {}) => {
  const response = await fetch(`/api/live${path}`, {method, headers:{...(token ? {Authorization:`Bearer ${token}`} : {}),...(data ? {'Content-Type':'application/json'} : {})},body:data ? JSON.stringify(data) : undefined});
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Không kết nối được phòng thi');
  return result;
};
const saveSession = value => sessionStorage.setItem(sessionKey,JSON.stringify(value));
const readSession = () => { try { return JSON.parse(sessionStorage.getItem(sessionKey) || 'null'); } catch { return null; } };

function fill(input,value) {
  if (!input) return;
  input.value=value;
  const EventClass=input.ownerDocument.defaultView.Event;
  input.dispatchEvent(new EventClass('input',{bubbles:true}));
  input.dispatchEvent(new EventClass('change',{bubbles:true}));
}
function startEmbeddedGame(frame,name,playerToken) {
  const doc=frame?.contentDocument;
  if (!doc) return;
  const q=selector => doc.querySelector(selector);
  doc.body.classList.add('biolab-live');
  q('#roleGuestBtn, #tab-role-guest, #tabModeGuest, #tabRoleGuest, #tabGuest, [data-class="Thí sinh tự do"], [data-group="GUEST"]')?.click();
  if (q('#studentCodeInput')) q('[data-class="Khách tự do"]')?.click();
  fill(q('#playerNameInput, #guestName, #input-guest-name, #inputAlias, #inputGuestAlias'),name);
  fill(q('#studentCodeInput'),`LIVE-${playerToken.slice(0,8).toUpperCase()}`);
  if (q('#setupModal')) {
    q('[onclick*="openSetupModal"]')?.click();
    q('#typeFreeBtn')?.click();
    fill(q('#playerFullNameInput'),name);
    q('[onclick="startGameFromModal()"]')?.click();
  } else if (q('#registerForm, #startForm, #playerForm, #player-form')) {
    const form=q('#registerForm, #startForm, #playerForm, #player-form');
    form.requestSubmit?.();
    if (form.id === 'registerForm' || form.id === 'startForm') setTimeout(() => q('#btnEnterLab, #btnStartInvestigation')?.click(),250);
  } else if (q('#btnCreateCard')) {
    q('#btnCreateCard').click();
    setTimeout(() => q('#screenBadge:not(.hidden) #btnStartGame')?.click(),250);
  } else q('#btnStartGame')?.click();
}

function readProgress(frame) {
  const doc=frame?.contentDocument;
  if (!doc) return null;
  const text=id => doc.getElementById(id)?.textContent?.trim() || '';
  const score=Number((text('hudScore') || text('hud-score') || text('gameScore') || '0').match(/\d+/)?.[0] || 0);
  const progressText=text('hudProgress') || text('hud-progress') || text('gameProgressText') || text('hudCaseProgress') || text('progressRatio') || text('hudMatched');
  const progress=Number(progressText.match(/\d+/)?.[0] || Math.floor(score/10));
  const finished=['viewResult','view-result','screenResult','screenEnd'].some(id => { const el=doc.getElementById(id); return el && !el.classList.contains('hidden') && frame.contentWindow.getComputedStyle(el).display !== 'none'; });
  return {score:Math.min(100,Math.max(0,score)),progress:Math.min(10,Math.max(0,progress)),finished};
}

export function LiveJoinPage() {
  const [code,setCode]=useState(''); const [name,setName]=useState(''); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
  const join=async event => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const roomCode=code.trim().toUpperCase();
      const result=await api(`/rooms/${roomCode}/join`,{method:'POST',data:{name:name.trim()}});
      saveSession({role:'student',code:roomCode,token:result.playerToken,gameId:result.room.gameId,name:name.trim()});
      window.location.hash=`#game/${result.room.gameId}`;
    } catch(e) {setError(e.message);} finally {setBusy(false);}
  };
  return <div className="screen games-page"><a className="game-back" href="#games">← Kho trò chơi</a><div className="live-join-page"><div className="live-join-hero"><span>TRẬN ĐẤU TRỰC TIẾP</span><h1>Vào phòng thi của lớp</h1><p>Nhập mã giáo viên chia sẻ và tên của bạn. Trò chơi sẽ tự mở khi giáo viên bắt đầu.</p></div><form onSubmit={join} className="live-entry-form"><label>Mã phòng<input value={code} onChange={e=>setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6))} placeholder="VD: A1B2C3" required maxLength={6}/></label><label>Tên người chơi<input value={name} onChange={e=>setName(e.target.value)} placeholder="Họ và tên" required maxLength={60}/></label>{error&&<p className="live-error" role="alert">{error}</p>}<button disabled={busy||code.length!==6||name.trim().length<2}>Tham gia trận đấu <ArrowRight size={18}/></button></form></div></div>;
}

export default function LiveGame({game,frame}) {
  const [session,setSession]=useState(() => {const saved=readSession(); return saved?.gameId===game.id ? saved : null;});
  const [room,setRoom]=useState(null); const [mode,setMode]=useState(() => session ? session.role : 'choose');
  const [teacherKey,setTeacherKey]=useState(''); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
  const lastProgress=useRef('');
  useEffect(() => {
    if (!session) return;
    let active=true, retry;
    const controller=new AbortController();
    const connect=async () => {
      try {
        const response=await fetch(`/api/live/rooms/${session.code}/stream`,{headers:{Authorization:`Bearer ${session.token}`},signal:controller.signal});
        if (!response.ok) throw new Error('Mất kết nối phòng thi');
        const reader=response.body.getReader(), decoder=new TextDecoder();
        let buffer='';
        while (active) {
          const {value,done}=await reader.read(); if(done) break;
          buffer+=decoder.decode(value,{stream:true});
          let boundary;
          while ((boundary=buffer.indexOf('\n\n'))>=0) {
            const event=buffer.slice(0,boundary);buffer=buffer.slice(boundary+2);
            const line=event.split('\n').find(x=>x.startsWith('data: '));
            if (line&&active) {setRoom(JSON.parse(line.slice(6)));setError('');}
          }
        }
      } catch(e) {if(active)setError('Đang kết nối lại với phòng thi…');}
      if(active) retry=setTimeout(connect,1800);
    };
    connect();
    return () => {active=false;controller.abort();clearTimeout(retry);};
  },[session]);
  useEffect(() => {
    if (mode!=='student'||room?.status!=='playing'||!session) return;
    const timer=setInterval(async () => {
      const value=readProgress(frame.current);
      if (!value) return;
      const serialized=JSON.stringify(value);
      if (serialized===lastProgress.current) return;
      lastProgress.current=serialized;
      try {await api(`/rooms/${session.code}/progress`,{method:'POST',token:session.token,data:value});} catch(e) {setError(e.message);}
    },1200);
    return () => clearInterval(timer);
  },[mode,room?.status,session,frame]);
  const create=async event => {
    event.preventDefault(); setBusy(true);setError('');
    try {const result=await api('/rooms',{method:'POST',token:teacherKey,data:{gameId:game.id}}); const value={role:'host',code:result.room.code,token:result.hostToken,gameId:game.id};saveSession(value);setSession(value);setRoom(result.room);setMode('host');setTeacherKey('');}
    catch(e){setError(e.message);} finally{setBusy(false);}
  };
  const command=async action => {setBusy(true);setError('');try {setRoom(await api(`/rooms/${session.code}/${action}`,{method:'POST',token:session.token}));}catch(e){setError(e.message);}finally{setBusy(false);}};
  const leave=() => {sessionStorage.removeItem(sessionKey);setSession(null);setRoom(null);setMode('choose');};
  const playing=mode==='solo'||(mode==='student'&&room?.status==='playing');
  return <>
    {mode==='choose'&&<div className="live-choice"><div><span className="section-kicker">BÀI {game.lesson} · {game.type.toUpperCase()}</span><h2>{game.title}</h2><p>Chọn cách tham gia để bắt đầu.</p></div><div className="live-choice-actions"><button className="live-primary" onClick={()=>setMode('solo')}><Play size={18}/> Chơi một mình</button><a href="#game/live"><Users size={18}/> Nhập mã phòng</a><button onClick={()=>setMode('create')}><Crown size={18}/> Giáo viên tạo phòng</button></div></div>}
    {mode==='create'&&<div className="live-choice"><div><span className="section-kicker">DÀNH CHO GIÁO VIÊN</span><h2>Tạo trận đấu</h2><p>{game.title}</p></div><form className="live-create-form" onSubmit={create}><label>Mã giáo viên<input type="password" value={teacherKey} onChange={e=>setTeacherKey(e.target.value)} placeholder="Nhập mã quản trị" required/></label>{error&&<p className="live-error" role="alert">{error}</p>}<div><button type="button" onClick={()=>setMode('choose')}>Quay lại</button><button className="live-primary" disabled={busy}>Tạo phòng <ArrowRight size={17}/></button></div></form></div>}
    {mode==='host'&&<div className="live-host"><div className="live-room-head"><div><span className="section-kicker">PHÒNG THI · {game.title}</span><h2>Mã phòng <strong>{session.code}</strong></h2><p>Học sinh mở biolab.manlab.vn/#game/live để tham gia.</p></div><button onClick={()=>navigator.clipboard?.writeText(`${location.origin}/#game/live`)}><Copy size={16}/> Sao chép liên kết</button></div><div className="live-host-stats"><span><Users size={19}/> {room?.players||0} người chơi</span><span>{room?.status==='waiting'?'Đang chờ':room?.status==='playing'?'Đang thi đấu':'Đã kết thúc'}</span></div><div className="live-host-actions">{room?.status==='waiting'&&<button className="live-primary" disabled={busy||!room.players} onClick={()=>command('start')}>Bắt đầu trận đấu <Play size={17}/></button>}{room?.status==='playing'&&<button onClick={()=>command('finish')} disabled={busy}>Kết thúc trận</button>}<button onClick={leave}>Rời màn hình quản lý</button></div><h3>Bảng xếp hạng trực tiếp</h3><div className="live-leaderboard">{room?.leaderboard?.length?room.leaderboard.map(p=><div key={p.id}><b>#{p.rank}</b><strong>{p.name}</strong><span>{p.progress}/10</span><em>{p.score} điểm</em></div>):<p>Chưa có học sinh tham gia.</p>}</div></div>}
    {mode==='student'&&room?.status==='waiting'&&<div className="live-wait"><span>PHÒNG {session.code}</span><h2>Chào {session.name}!</h2><p>Đã có {room.players} người tham gia. Trò chơi sẽ bắt đầu khi giáo viên bấm “Bắt đầu trận đấu”.</p><button onClick={leave}>Rời phòng</button></div>}
    {mode==='student'&&room?.status==='finished'&&<div className="live-wait"><span>TRẬN ĐẤU ĐÃ KẾT THÚC</span><h2>Hạng #{room.self?.rank || '—'}</h2><p>{room.self?.score || 0} điểm · {room.self?.progress || 0}/10 câu</p><button onClick={leave}>Về trò chơi</button></div>}
    {playing&&<div className="game-stage"><div className="game-frame-wrap"><iframe ref={frame} key={`${game.id}-${mode}`} src={`/games/${game.id}.html`} title={game.title} allow="fullscreen; autoplay" allowFullScreen onLoad={() => {if(mode==='student') startEmbeddedGame(frame.current,session.name,session.token);}}/>{mode==='student'&&<div className="live-rank-badge">Hạng <strong>#{room?.self?.rank||'—'}</strong><span>{room?.self?.score||0} điểm</span></div>}</div>{mode==='student'&&<div className="live-playing-status">Phòng {session.code} · {room?.players||0} người chơi · {room?.self?.progress||0}/10 câu</div>}</div>}
    {error&&mode!=='create'&&<p className="live-error" role="alert">{error}</p>}
  </>;
}
