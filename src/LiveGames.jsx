import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Copy, Crown, Download, Play, Users } from 'lucide-react';
import { downloadExcel } from './downloadExcel.js';
import SchoolClassFields, { DEFAULT_SCHOOL } from './SchoolClassFields.jsx';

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
  // Each standalone game has its own registration rules. A room entrant has
  // already supplied their name and class, so use the game's free-play path.
  // The real class remains on the room leaderboard, not in the game's local UI.
  q('#roleGuestBtn, #tab-role-guest, #tabModeGuest, #tabRoleGuest, #tabGuest, [data-class="Thí sinh tự do"], [data-class="Khách tự do"], [data-group="GUEST"]')?.click();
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

function readSoloResult(frame) {
  const doc=frame?.contentDocument;
  if (!doc) return null;
  const result=['summaryBox','summaryPanel','viewResult','view-result','screenResult','screenEnd']
    .map(id => doc.getElementById(id)).find(el => el && el.getClientRects().length > 0);
  if (!result) return null;
  const scoreElement=['sumScore','resScore','res-score','resultScore','endScore','hudScore','hud-score','gameScore']
    .map(id => doc.getElementById(id)).find(Boolean);
  const score=Number(scoreElement?.textContent?.match(/\d+/)?.[0]);
  return Number.isInteger(score) && score >= 0 && score <= 100 ? score : null;
}

export function LiveJoinPage() {
  const [code,setCode]=useState(''); const [name,setName]=useState(''); const [schoolName,setSchoolName]=useState(DEFAULT_SCHOOL); const [className,setClassName]=useState(''); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
  const join=async event => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const roomCode=code.trim().toUpperCase();
      const result=await api(`/rooms/${roomCode}/join`,{method:'POST',data:{name:name.trim(),schoolName:schoolName.trim(),className:className.trim()}});
      saveSession({role:'student',code:roomCode,token:result.playerToken,gameId:result.room.gameId,name:name.trim(),className:className.trim()});
      window.location.hash=`#game/${result.room.gameId}`;
    } catch(e) {setError(e.message);} finally {setBusy(false);}
  };
  return <div className="screen games-page"><a className="game-back" href="#games">← Kho trò chơi</a><div className="live-join-page"><div className="live-join-hero"><span>TRẬN ĐẤU TRỰC TIẾP</span><h1>Vào phòng thi của lớp</h1><p>Nhập mã phòng, họ tên và lớp của bạn. Trò chơi sẽ tự mở khi giáo viên bắt đầu.</p></div><form onSubmit={join} className="live-entry-form"><label>Mã phòng<input value={code} onChange={e=>setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6))} placeholder="VD: A1B2C3" required maxLength={6}/></label><label>Họ và tên<input value={name} onChange={e=>setName(e.target.value)} placeholder="Họ và tên" required maxLength={60}/></label><SchoolClassFields schoolName={schoolName} setSchoolName={setSchoolName} className={className} setClassName={setClassName}/>{error&&<p className="live-error" role="alert">{error}</p>}<button disabled={busy||code.length!==6||name.trim().length<2||schoolName.trim().length<2||className.trim().length<2}>Tham gia trận đấu <ArrowRight size={18}/></button></form></div></div>;
}

export default function LiveGame({game,frame}) {
  const [session,setSession]=useState(() => {const saved=readSession(); return saved?.gameId===game.id ? saved : null;});
  const [room,setRoom]=useState(null); const [mode,setMode]=useState(() => session ? session.role : 'choose');
  const [teacherKey,setTeacherKey]=useState(''); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
  const [soloName,setSoloName]=useState(''); const [soloSchool,setSoloSchool]=useState(DEFAULT_SCHOOL); const [soloClass,setSoloClass]=useState('');
  const [soloAttempt,setSoloAttempt]=useState(null); const [soloSave,setSoloSave]=useState(null);
  const lastProgress=useRef('');
  const soloSavePending=useRef(false);
  const saveSoloResult=async score => {
    if (!soloAttempt || soloSavePending.current) return;
    soloSavePending.current=true; setSoloSave({status:'saving',score});
    try {
      await api(`/solo/${soloAttempt.id}/complete`,{method:'POST',data:{score}});
      setSoloSave({status:'saved',score});
    } catch(e) {setSoloSave({status:'error',score,message:e.message});}
    finally {soloSavePending.current=false;}
  };
  useEffect(() => {
    if (mode!=='solo' || !soloAttempt) return;
    const timer=setInterval(() => {
      if (soloSave) return;
      const score=readSoloResult(frame.current);
      if (score !== null) saveSoloResult(score);
    },1000);
    return () => clearInterval(timer);
  },[mode,soloAttempt,soloSave,frame]);
  useEffect(() => {
    if (!session) return;
    let active=true;
    const refresh=async () => {
      try {
        const current=await api(`/rooms/${session.code}`,{token:session.token});
        if(active){setRoom(current);setError('');}
      } catch(e) {if(active)setError(e.message);}
    };
    refresh();
    const timer=setInterval(refresh,2000);
    return () => {active=false;clearInterval(timer);};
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
  const startSolo=async event => {
    event.preventDefault(); setBusy(true);setError('');
    try {
      const result=await api('/solo',{method:'POST',data:{gameId:game.id,name:soloName.trim(),schoolName:soloSchool.trim(),className:soloClass.trim()}});
      setSoloAttempt({id:result.attemptId,name:soloName.trim(),className:soloClass.trim()});
      setSoloSave(null); setMode('solo');
    } catch(e) {setError(e.message);} finally {setBusy(false);}
  };
  const command=async action => {setBusy(true);setError('');try {setRoom(await api(`/rooms/${session.code}/${action}`,{method:'POST',token:session.token}));}catch(e){setError(e.message);}finally{setBusy(false);}};
  const exportRoom=async () => {setBusy(true);setError('');try {await downloadExcel(`/api/live/rooms/${session.code}/export`,session.token,`biolab-phong-${session.code}.xlsx`);}catch(e){setError(e.message);}finally{setBusy(false);}};
  const leave=() => {sessionStorage.removeItem(sessionKey);setSession(null);setRoom(null);setMode('choose');};
  const playing=mode==='solo'||(mode==='student'&&room?.status==='playing');
  return <>
    {mode==='choose'&&<div className="live-choice"><div><span className="section-kicker">BÀI {game.lesson} · {game.type.toUpperCase()}</span><h2>{game.title}</h2><p>Chọn cách tham gia để bắt đầu.</p></div><div className="live-choice-actions"><button className="live-primary" onClick={()=>setMode('solo-setup')}><Play size={18}/> Chơi một mình</button><a href="#game/live"><Users size={18}/> Nhập mã phòng</a><button onClick={()=>setMode('create')}><Crown size={18}/> Giáo viên tạo phòng</button></div></div>}
    {mode==='solo-setup'&&<div className="live-choice"><div><span className="section-kicker">CHƠI MỘT MÌNH · BÀI {game.lesson}</span><h2>{game.title}</h2><p>Nhập thông tin một lần để lưu điểm khi hoàn thành trò chơi.</p></div><form className="live-create-form" onSubmit={startSolo}><label>Họ và tên<input value={soloName} onChange={e=>setSoloName(e.target.value)} placeholder="Họ và tên" required maxLength={60}/></label><SchoolClassFields schoolName={soloSchool} setSchoolName={setSoloSchool} className={soloClass} setClassName={setSoloClass}/>{error&&<p className="live-error" role="alert">{error}</p>}<div><button type="button" onClick={()=>setMode('choose')}>Quay lại</button><button className="live-primary" disabled={busy||soloName.trim().length<2||soloSchool.trim().length<2||soloClass.trim().length<2}>Bắt đầu <Play size={17}/></button></div></form></div>}
    {mode==='create'&&<div className="live-choice"><div><span className="section-kicker">DÀNH CHO GIÁO VIÊN</span><h2>Tạo trận đấu</h2><p>{game.title}</p></div><form className="live-create-form" onSubmit={create}><label>Mã giáo viên<input type="password" value={teacherKey} onChange={e=>setTeacherKey(e.target.value)} placeholder="Nhập mã quản trị" required/></label>{error&&<p className="live-error" role="alert">{error}</p>}<div><button type="button" onClick={()=>setMode('choose')}>Quay lại</button><button className="live-primary" disabled={busy}>Tạo phòng <ArrowRight size={17}/></button></div></form></div>}
    {session&&!room&&<div className="live-wait"><h2>Đang tải phòng thi…</h2>{error&&<p className="live-error" role="alert">{error}</p>}<button onClick={leave}>Rời phòng</button></div>}
    {mode==='host'&&<div className="live-host"><div className="live-room-head"><div><span className="section-kicker">PHÒNG THI · {game.title}</span><h2>Mã phòng <strong>{session.code}</strong></h2><p>Học sinh mở biolab.manlab.vn/#game/live để tham gia.</p></div><button onClick={()=>navigator.clipboard?.writeText(`${location.origin}/#game/live`)}><Copy size={16}/> Sao chép liên kết</button></div><div className="live-host-stats"><span><Users size={19}/> {room?.players||0} người chơi</span><span>{room?.status==='waiting'?'Đang chờ':room?.status==='playing'?'Đang thi đấu':'Đã kết thúc'}</span></div><div className="live-host-actions">{room?.status==='waiting'&&<button className="live-primary" disabled={busy||!room.players} onClick={()=>command('start')}>Bắt đầu trận đấu <Play size={17}/></button>}{room?.status==='playing'&&<button onClick={()=>command('finish')} disabled={busy}>Kết thúc trận</button>}<button onClick={exportRoom} disabled={busy||!room?.players}><Download size={17}/> Xuất Excel</button><button onClick={leave}>Rời màn hình quản lý</button></div><h3>Bảng xếp hạng trực tiếp</h3><div className="live-leaderboard">{room?.leaderboard?.length?room.leaderboard.map(p=><div key={p.id}><b>#{p.rank}</b><strong>{p.name}<small className="live-player-class">{p.className || "Chưa khai báo lớp"}</small></strong><span>{p.progress}/10</span><em>{p.score} điểm</em></div>):<p>Chưa có học sinh tham gia.</p>}</div></div>}
    {mode==='student'&&room?.status==='waiting'&&<div className="live-wait"><span>PHÒNG {session.code}</span><h2>Chào {session.name}!</h2><p>Đã có {room.players} người tham gia. Trò chơi sẽ bắt đầu khi giáo viên bấm “Bắt đầu trận đấu”.</p><button onClick={leave}>Rời phòng</button></div>}
    {mode==='student'&&room?.status==='finished'&&<div className="live-wait"><span>TRẬN ĐẤU ĐÃ KẾT THÚC</span><h2>Hạng #{room.self?.rank || '—'}</h2><p>{room.self?.score || 0} điểm · {room.self?.progress || 0}/10 câu</p><button onClick={leave}>Về trò chơi</button></div>}
    {playing&&<div className="game-stage"><div className="game-frame-wrap"><iframe ref={frame} key={`${game.id}-${mode}`} src={`/games/${game.id}.html`} title={game.title} allow="fullscreen; autoplay" allowFullScreen onLoad={() => {if(mode==='student') startEmbeddedGame(frame.current,session.name,session.token);if(mode==='solo'&&soloAttempt) startEmbeddedGame(frame.current,soloAttempt.name,soloAttempt.id);}}/>{mode==='student'&&<div className="live-rank-badge">Hạng <strong>#{room?.self?.rank||'—'}</strong><span>{room?.self?.score||0} điểm</span></div>}</div>{mode==='student'&&<div className="live-playing-status">Phòng {session.code} · {room?.players||0} người chơi · {room?.self?.progress||0}/10 câu</div>}{mode==='solo'&&soloSave?.status==='saving'&&<div className="live-playing-status">Đang lưu kết quả…</div>}{mode==='solo'&&soloSave?.status==='saved'&&<div className="live-playing-status" role="status">Đã lưu {soloSave.score} điểm cho {soloAttempt.name} · {soloAttempt.className}</div>}{mode==='solo'&&soloSave?.status==='error'&&<div className="live-error" role="alert">Chưa lưu được điểm: {soloSave.message} <button type="button" onClick={()=>saveSoloResult(soloSave.score)}>Thử lại</button></div>}</div>}
    {error&&mode!=='create'&&<p className="live-error" role="alert">{error}</p>}
  </>;
}
