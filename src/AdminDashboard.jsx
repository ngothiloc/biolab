import React, { useEffect, useState } from 'react';
import { ArrowLeft, BarChart3, ClipboardCheck, Download, Gamepad2, LogOut, RefreshCw, Search, Users } from 'lucide-react';
import SoloResultsAdmin from './SoloResultsAdmin.jsx';
import { downloadExcel } from './downloadExcel.js';
import MultiFilter from './MultiFilter.jsx';
import { BulkDeleteActions, useBulkDelete } from './BulkDelete.jsx';

const dateTime=value => value ? new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(typeof value==='number'?value:`${value.replace(' ','T')}Z`)) : '—';
const request=async (path,key) => {
  const response=await fetch(`/api/live/${path}`,{headers:{Authorization:`Bearer ${key}`},cache:'no-store'});
  const data=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(data.error || 'Không tải được dữ liệu');
  return data;
};
const filterQuery=filters => {
  const params=new URLSearchParams();
  for(const [field,value] of Object.entries(filters)) {
    if(!value || Array.isArray(value) && !value.length) continue;
    if(Array.isArray(value)){value.forEach(item=>params.append(field==='className'?'class':field,item));continue;}
    if(field==='from'||field==='to') {
      const date=new Date(value);
      if(field==='to') date.setTime(date.getTime()+59999);
      params.set(field,date.toISOString());
    } else params.set(field==='className'?'class':field,value);
  }
  return params;
};

function AssessmentResults({accessKey,onUnauthorized,onDeleted}) {
  const [filters,setFilters]=useState({from:'',to:'',school:'',className:'',topic:'',exam:'',name:''});
  const [data,setData]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const bulk=useBulkDelete('assessment',accessKey,()=>load(),onUnauthorized,onDeleted);
  const update=(field,value)=>setFilters(current=>({...current,[field]:value,...(field==='school'?{className:''}:{})}));
  const load=async event => {
    event?.preventDefault();setBusy(true);setError('');
    try {setData(await request(`assessment-results?${filterQuery(filters)}`,accessKey));bulk.clear();}
    catch(e){if(e.message==='Mã giáo viên không đúng') onUnauthorized();else setError(e.message);}
    finally{setBusy(false);}
  };
  useEffect(()=>{load();},[accessKey]);
  const exportResults=async()=>{
    setBusy(true);setError('');
    try {await downloadExcel(`/api/live/assessment-results/export?${filterQuery(filters)}`,accessKey,`biolab-diem-kiem-tra-${new Date().toISOString().slice(0,10)}.xlsx`);}
    catch(e){setError(e.message);}finally{setBusy(false);}
  };
  const classes=data?.classes?.filter(item=>!filters.school||item.schoolName===filters.school)||[];
  return <div className="admin-panel">
    <div className="admin-panel-title"><ClipboardCheck/><div><span className="section-kicker">KẾT QUẢ HỌC TẬP</span><h2>Kiểm tra – Đánh giá</h2><p>Điểm các đề đã nộp, theo trường, lớp và thời gian.</p></div></div>
    <form className="solo-admin-filters" onSubmit={load}>
      <label>Từ thời điểm<input type="datetime-local" value={filters.from} max={filters.to||undefined} onChange={e=>update('from',e.target.value)}/></label>
      <label>Đến thời điểm<input type="datetime-local" value={filters.to} min={filters.from||undefined} onChange={e=>update('to',e.target.value)}/></label>
      <label>Trường<select value={filters.school} onChange={e=>update('school',e.target.value)}><option value="">Tất cả trường</option>{data?.schools?.map(item=><option key={item.name} value={item.name}>{item.name}</option>)}</select></label>
      <label>Lớp<select value={filters.className} onChange={e=>update('className',e.target.value)}><option value="">Tất cả lớp</option>{[...new Set(classes.map(item=>item.className))].map(value=><option key={value} value={value}>{value}</option>)}</select></label>
      <label>Chủ đề<select value={filters.topic} onChange={e=>update('topic',e.target.value)}><option value="">Tất cả chủ đề</option>{Object.entries(data?.topics||{}).map(([key,title])=><option key={key} value={key}>{title}</option>)}</select></label>
      <label>Đề số<select value={filters.exam} onChange={e=>update('exam',e.target.value)}><option value="">Tất cả đề</option>{[1,2,3,4].map(number=><option key={number} value={number}>Đề {number}</option>)}</select></label>
      <label>Họ tên<input type="search" value={filters.name} onChange={e=>update('name',e.target.value)} placeholder="Tìm học sinh" maxLength={60}/></label>
      <div className="solo-admin-actions"><button className="live-primary" disabled={busy}><Search size={16}/> Lọc kết quả</button><button type="button" disabled={busy} onClick={exportResults}><Download size={16}/> Xuất Excel</button></div>
    </form>
    {error&&<p className="live-error" role="alert">{error}</p>}
    <div className="solo-admin-stats"><div><span>Số lượt hoàn thành</span><strong>{data?.summary?.total||0}</strong></div><div><span>Điểm trung bình / 10</span><strong>{data?.summary?.averageScore??'—'}</strong></div></div>
    <section className="solo-admin-section"><h2>Theo trường và lớp</h2>{data?.groups?.length?<div className="solo-admin-table-wrap"><table><thead><tr><th>Trường</th><th>Lớp</th><th>Số lượt</th><th>Điểm TB</th></tr></thead><tbody>{data.groups.map(group=><tr key={`${group.schoolName}-${group.className}`}><td>{group.schoolName}</td><td>{group.className}</td><td>{group.attempts}</td><td><strong>{group.averageScore}</strong></td></tr>)}</tbody></table></div>:<p>Chưa có kết quả phù hợp.</p>}</section>
    <section className="solo-admin-section"><h2>Chi tiết từng lượt làm bài</h2><BulkDeleteActions bulk={bulk}/>{data?.rows?.length?<><div className="solo-admin-table-wrap"><table><thead><tr><th><input type="checkbox" aria-label="Chọn tất cả kết quả đang hiển thị" checked={data.rows.every(row=>bulk.selected.includes(row.id))} onChange={()=>bulk.selectVisible(data.rows.map(row=>row.id))}/></th><th>Hoàn thành</th><th>Họ và tên</th><th>Trường</th><th>Lớp</th><th>Chủ đề</th><th>Đề</th><th>Điểm / 10</th></tr></thead><tbody>{data.rows.map(row=><tr key={row.id}><td><input type="checkbox" aria-label={`Chọn kết quả của ${row.name}`} checked={bulk.selected.includes(row.id)} onChange={()=>bulk.toggle(row.id)}/></td><td>{dateTime(row.finishedAt)}</td><td>{row.name}</td><td>{row.schoolName}</td><td>{row.className}</td><td>{data.topics[row.topic]||row.topic}</td><td>{row.examNumber}</td><td><strong>{row.score}</strong></td></tr>)}</tbody></table></div>{data.summary.total>data.limit&&<p>Đang hiển thị {data.limit} lượt mới nhất. Tệp Excel chứa toàn bộ kết quả theo bộ lọc.</p>}</>:<p>Chưa có lượt làm bài hoàn thành trong bộ lọc này.</p>}</section>
  </div>;
}

function RoomResults({accessKey,onUnauthorized,onDeleted}) {
  const [list,setList]=useState(null);
  const [filters,setFilters]=useState({from:'',to:'',game:[],className:[],name:''});
  const [selected,setSelected]=useState(null);
  const [detail,setDetail]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const bulk=useBulkDelete('rooms',accessKey,()=>load(),onUnauthorized,onDeleted);
  const load=async(event)=>{
    event?.preventDefault();
    setBusy(true);setError('');
    try {const result=await request(`admin/rooms?${filterQuery(filters)}`,accessKey);setList(result);bulk.clear();if(selected&&!result.rows.some(room=>room.code===selected)){setSelected(null);setDetail(null);}}
    catch(e){if(e.message==='Mã giáo viên không đúng') onUnauthorized();else setError(e.message);}
    finally{setBusy(false);}
  };
  useEffect(()=>{load();},[accessKey]);
  useEffect(()=>{
    if(!selected) return;
    let active=true;
    const refresh=async()=>{try{const value=await request(`admin/rooms/${selected}`,accessKey);if(active)setDetail(value);}catch(e){if(active){if(e.message==='Mã giáo viên không đúng')onUnauthorized();else setError(e.message);}}};
    refresh();
    const timer=setInterval(refresh,5000);
    return()=>{active=false;clearInterval(timer);};
  },[selected,accessKey,onUnauthorized]);
  const exportRoom=async()=>{
    if(!selected) return;
    setBusy(true);setError('');
    try{const params=filterQuery({className:filters.className,name:filters.name});await downloadExcel(`/api/live/rooms/${selected}/export?${params}`,accessKey,`biolab-phong-${selected}.xlsx`);}
    catch(e){setError(e.message);}finally{setBusy(false);}
  };
  const visiblePlayers=(detail?.leaderboard||[]).filter(player=>(!filters.className.length||filters.className.includes(player.className.toUpperCase().replace(/[^A-Z0-9]/g,'')))&&(!filters.name||player.name.toLocaleLowerCase('vi').includes(filters.name.toLocaleLowerCase('vi'))));
  return <div className="admin-panel">
    <div className="admin-panel-title"><Users/><div><span className="section-kicker">TRÒ CHƠI THEO PHÒNG</span><h2>Phòng thi và bảng xếp hạng</h2><p>Chọn một phòng để xem điểm và lớp của từng học sinh.</p></div></div>
    <form className="solo-admin-filters" onSubmit={load}>
      <label>Từ thời điểm<input type="datetime-local" value={filters.from} max={filters.to||undefined} onChange={e=>setFilters({...filters,from:e.target.value})}/></label>
      <label>Đến thời điểm<input type="datetime-local" value={filters.to} min={filters.from||undefined} onChange={e=>setFilters({...filters,to:e.target.value})}/></label>
      <MultiFilter label="Trò chơi" value={filters.game} onChange={game=>setFilters({...filters,game})} options={(list?.games||[]).map(item=>({key:item.id,label:`Bài ${item.lesson} · ${item.title}`}))} allLabel="Tất cả trò chơi"/>
      <MultiFilter label="Lớp" value={filters.className} onChange={className=>setFilters({...filters,className})} options={(list?.classes||[]).map(item=>({key:item,label:item}))} allLabel="Tất cả lớp"/>
      <label>Họ tên<input type="search" value={filters.name} onChange={e=>setFilters({...filters,name:e.target.value})} placeholder="Tìm học sinh" maxLength={60}/></label>
      <div className="solo-admin-actions"><button className="live-primary" disabled={busy}><Search size={16}/> Lọc kết quả</button></div>
    </form>
    <div className="admin-room-toolbar"><span>{list?.total||0} phòng đã tạo{list?.total>100?' · Hiển thị 100 phòng gần nhất':''}</span><button onClick={load} disabled={busy}><RefreshCw size={16}/> Làm mới</button></div>
    {error&&<p className="live-error" role="alert">{error}</p>}
    <BulkDeleteActions bulk={bulk}/>
    <div className="admin-room-layout"><section className="admin-room-list" aria-label="Danh sách phòng">{list?.rows?.length?<><label className="admin-room-select-all"><input type="checkbox" checked={list.rows.every(room=>bulk.selected.includes(room.code))} onChange={()=>bulk.selectVisible(list.rows.map(room=>room.code))}/> Chọn tất cả phòng đang hiển thị</label>{list.rows.map(room=><div key={room.code} className="admin-room-item"><input type="checkbox" aria-label={`Chọn phòng ${room.code}`} checked={bulk.selected.includes(room.code)} onChange={()=>bulk.toggle(room.code)}/><button className={selected===room.code?'selected':''} onClick={()=>{setSelected(room.code);setDetail(null);}}><strong>{room.gameTitle}</strong><span>Mã {room.code} · {room.players} học sinh · {dateTime(room.createdAt)}</span><small>{room.status==='finished'?'Đã kết thúc':room.status==='playing'?'Đang thi đấu':'Đang chờ'}</small></button></div>)}</>:<p>Không có phòng phù hợp.</p>}</section><section className="admin-room-detail">{detail?<><div className="admin-room-detail-head"><div><span className="section-kicker">MÃ PHÒNG {detail.code}</span><h3>{detail.gameTitle}</h3><p>{visiblePlayers.length} học sinh · {dateTime(detail.createdAt)}</p></div><button onClick={exportRoom} disabled={busy}><Download size={16}/> Xuất Excel</button></div>{visiblePlayers.length?<div className="solo-admin-table-wrap"><table><thead><tr><th>Hạng</th><th>Họ và tên</th><th>Lớp</th><th>Tiến độ</th><th>Điểm</th><th>Hoàn thành</th></tr></thead><tbody>{visiblePlayers.map(player=><tr key={player.id}><td>#{player.rank}</td><td>{player.name}</td><td>{player.className.toUpperCase()||'—'}</td><td>{player.progress}/10</td><td><strong>{player.score}</strong></td><td>{player.finished?'Có':'Chưa'}</td></tr>)}</tbody></table></div>:<p>Chưa có học sinh phù hợp.</p>}</>:<div className="admin-room-empty">Chọn một phòng ở bên trái để xem bảng xếp hạng.</div>}</section></div>
  </div>;
}

export default function AdminDashboard() {
  const [input,setInput]=useState('');
  const [accessKey,setAccessKey]=useState('');
  const [overview,setOverview]=useState(null);
  const [tab,setTab]=useState('solo');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const login=async event=>{
    event.preventDefault();setBusy(true);setError('');
    try{const value=await request('admin/overview',input);setOverview(value);setAccessKey(input);setInput('');}
    catch(e){setError(e.message);}finally{setBusy(false);}
  };
  const logout=()=>{setAccessKey('');setOverview(null);setInput('');setError('');setTab('solo');};
  const refreshOverview=async()=>setOverview(await request('admin/overview',accessKey));
  return <div className="admin-app">
    <header className="admin-topbar"><a className="admin-brand" href="/"><span>✳</span><strong>BIOLAB AI</strong><small>Quản trị</small></a><div>{accessKey?<button onClick={logout}><LogOut size={17}/> Đăng xuất</button>:<a href="/"><ArrowLeft size={17}/> Về trang học</a>}</div></header>
    {!accessKey?<main className="admin-login-page"><div className="admin-login-intro"><span className="section-kicker">DÀNH CHO GIÁO VIÊN</span><h1>Quản trị học tập</h1><p>Xem kết quả trò chơi, bài kiểm tra và bảng xếp hạng của các phòng thi.</p></div><form onSubmit={login} className="admin-login-card"><span className="admin-login-icon"><BarChart3/></span><h2>Đăng nhập quản trị</h2><label>Mã giáo viên<input type="password" value={input} onChange={e=>setInput(e.target.value)} placeholder="Nhập mã giáo viên" autoComplete="off" required autoFocus/></label>{error&&<p className="live-error" role="alert">{error}</p>}<button disabled={busy||!input.trim()}>{busy?'Đang kiểm tra…':'Vào trang quản trị'}</button></form></main>:<main className="admin-workspace"><div className="admin-heading"><div><span className="section-kicker">BIOLAB AI · GIÁO VIÊN</span><h1>Quản trị học tập</h1><p>Dữ liệu kết quả của học sinh theo từng hoạt động.</p></div><a href="/"><ArrowLeft size={16}/> Về trang học</a></div><div className="admin-overview"><div><Gamepad2/><span>Chơi một mình</span><strong>{overview?.solo||0}</strong><small>lượt hoàn thành</small></div><div><ClipboardCheck/><span>Kiểm tra</span><strong>{overview?.assessment||0}</strong><small>lượt đã nộp</small></div><div><Users/><span>Phòng thi</span><strong>{overview?.rooms||0}</strong><small>phòng đã tạo</small></div></div><nav className="admin-tabs" aria-label="Mục quản trị"><button className={tab==='solo'?'selected':''} onClick={()=>setTab('solo')}><Gamepad2 size={18}/> Chơi một mình</button><button className={tab==='assessment'?'selected':''} onClick={()=>setTab('assessment')}><ClipboardCheck size={18}/> Kiểm tra – Đánh giá</button><button className={tab==='rooms'?'selected':''} onClick={()=>setTab('rooms')}><Users size={18}/> Phòng thi</button></nav>{tab==='solo'?<SoloResultsAdmin accessKey={accessKey} onUnauthorized={logout} onDeleted={refreshOverview}/>:tab==='assessment'?<AssessmentResults accessKey={accessKey} onUnauthorized={logout} onDeleted={refreshOverview}/>:<RoomResults accessKey={accessKey} onUnauthorized={logout} onDeleted={refreshOverview}/>}</main>}
  </div>;
}
