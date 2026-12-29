import React, { useEffect, useState } from 'react';
import { ArrowLeft, BarChart3, Download, Search } from 'lucide-react';
import { downloadExcel } from './downloadExcel.js';
import MultiFilter from './MultiFilter.jsx';
import { BulkDeleteActions, useBulkDelete } from './BulkDelete.jsx';

const vietnamTime = value => value ? new Intl.DateTimeFormat('vi-VN', {
  timeZone:'Asia/Ho_Chi_Minh', day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit'
}).format(new Date(`${value.replace(' ','T')}Z`)) : '—';

export default function SoloResultsAdmin({accessKey,onUnauthorized,onDeleted}) {
  const [manualKey,setManualKey]=useState('');
  const [signedIn,setSignedIn]=useState(false);
  const teacherKey=accessKey || manualKey;
  const authorized=Boolean(accessKey || signedIn);
  const [filters,setFilters]=useState({from:'',to:'',school:[],className:[],game:[],name:''});
  const [data,setData]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const bulk=useBulkDelete('solo',teacherKey,()=>load(),onUnauthorized,onDeleted);
  const update=(field,value) => setFilters(current => ({...current,[field]:value,...(field==='school'?{className:[]}:{})}));
  const query=() => {
      const params=new URLSearchParams();
      Object.entries(filters).forEach(([field,value]) => {
        if (!value || Array.isArray(value) && !value.length) return;
        if (Array.isArray(value)) {value.forEach(item=>params.append(field==='className'?'class':field,item));return;}
        if (field==='from' || field==='to') {
          const date=new Date(value);
          if (field==='to') date.setTime(date.getTime()+59999);
          params.set(field,date.toISOString());
        } else params.set(field==='className'?'class':field,value);
      });
      return params;
  };
  const load=async (event,key=teacherKey) => {
    event?.preventDefault(); setBusy(true); setError('');
    try {
      const response=await fetch(`/api/live/solo-results?${query()}`,{headers:{Authorization:`Bearer ${key}`}});
      const result=await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Không tải được kết quả');
      setData(result); bulk.clear(); setSignedIn(true);
    } catch(e) {if(accessKey && e.message==='Mã giáo viên không đúng') onUnauthorized?.();setError(e.message);}
    finally {setBusy(false);}
  };
  useEffect(() => {if(accessKey) load(null,accessKey);},[accessKey]);
  const exportResults=async () => {
    setBusy(true);setError('');
    try {await downloadExcel(`/api/live/solo-results/export?${query()}`,teacherKey,`biolab-diem-choi-mot-minh-${new Date().toISOString().slice(0,10)}.xlsx`);}
    catch(e){setError(e.message);}finally{setBusy(false);}
  };
  const logout=() => {setManualKey('');setSignedIn(false);setData(null);setError('');};
  const schoolClasses=data?.classes?.filter(item => !filters.school.length || filters.school.includes(item.schoolKey)) || [];
  const gameNames=Object.fromEntries((data?.games || []).map(game => [game.id,`Bài ${game.lesson} · ${game.title}`]));
  return <div className="screen games-page solo-admin-page">
    {!accessKey&&<a className="game-back" href="#games"><ArrowLeft size={17}/> Kho trò chơi</a>}
    <div className="screen-heading"><div className="screen-icon"><BarChart3/></div><div><span className="section-kicker">KẾT QUẢ TRÒ CHƠI</span><h1>Chơi một mình</h1><p>Kết quả đã hoàn thành, lưu theo trường và lớp.</p></div></div>
    {!authorized ? <form className="solo-admin-login" onSubmit={load}><h2>Đăng nhập quản trị</h2><label>Mã giáo viên<input type="password" autoComplete="off" value={manualKey} onChange={e=>setManualKey(e.target.value)} required placeholder="Nhập mã giáo viên"/></label>{error&&<p className="live-error" role="alert">{error}</p>}<button className="live-primary" disabled={busy}>Xem kết quả</button></form> : <>
      <form className="solo-admin-filters" onSubmit={load}>
        <label>Từ thời điểm<input type="datetime-local" value={filters.from} max={filters.to || undefined} onChange={e=>update('from',e.target.value)}/></label>
        <label>Đến thời điểm<input type="datetime-local" value={filters.to} min={filters.from || undefined} onChange={e=>update('to',e.target.value)}/></label>
        <MultiFilter label="Trường" value={filters.school} onChange={value=>update('school',value)} options={(data?.schools||[]).map(item=>({key:item.key||'__missing__',label:item.name}))} allLabel="Tất cả trường"/>
        <MultiFilter label="Lớp" value={filters.className} onChange={value=>update('className',value)} options={[...new Set(schoolClasses.map(item=>item.key))].map(key=>({key,label:key}))} allLabel="Tất cả lớp"/>
        <MultiFilter label="Trò chơi" value={filters.game} onChange={value=>update('game',value)} options={(data?.games||[]).map(game=>({key:game.id,label:`Bài ${game.lesson} · ${game.title}`}))} allLabel="Tất cả trò chơi"/>
        <label>Họ tên<input type="search" value={filters.name} onChange={e=>update('name',e.target.value)} placeholder="Tìm học sinh" maxLength={60}/></label>
        <div className="solo-admin-actions"><button className="live-primary" disabled={busy}><Search size={16}/> Lọc kết quả</button><button type="button" disabled={busy} onClick={exportResults}><Download size={16}/> Xuất Excel</button>{!accessKey&&<button type="button" onClick={logout}>Đăng xuất</button>}</div>
      </form>
      {error&&<p className="live-error" role="alert">{error}</p>}
      <div className="solo-admin-stats"><div><span>Số lượt hoàn thành</span><strong>{data?.summary?.total || 0}</strong></div><div><span>Điểm trung bình</span><strong>{data?.summary?.averageScore ?? '—'}</strong></div></div>
      <section className="solo-admin-section"><h2>Theo trường và lớp</h2>{data?.groups?.length ? <div className="solo-admin-table-wrap"><table><thead><tr><th>Trường</th><th>Lớp</th><th>Số lượt</th><th>Điểm TB</th></tr></thead><tbody>{data.groups.map(group=><tr key={`${group.schoolName}-${group.className}`}><td>{group.schoolName || 'Chưa khai báo'}</td><td>{group.className}</td><td>{group.attempts}</td><td><strong>{group.averageScore}</strong></td></tr>)}</tbody></table></div> : <p>Chưa có kết quả phù hợp.</p>}</section>
      <section className="solo-admin-section"><h2>Chi tiết từng lượt chơi</h2><BulkDeleteActions bulk={bulk}/>{data?.rows?.length ? <><div className="solo-admin-table-wrap"><table><thead><tr><th><input type="checkbox" aria-label="Chọn tất cả kết quả đang hiển thị" checked={data.rows.every(row=>bulk.selected.includes(row.id))} onChange={()=>bulk.selectVisible(data.rows.map(row=>row.id))}/></th><th>Hoàn thành</th><th>Họ và tên</th><th>Trường</th><th>Lớp</th><th>Trò chơi</th><th>Điểm</th></tr></thead><tbody>{data.rows.map(row=><tr key={row.id}><td><input type="checkbox" aria-label={`Chọn kết quả của ${row.name}`} checked={bulk.selected.includes(row.id)} onChange={()=>bulk.toggle(row.id)}/></td><td>{vietnamTime(row.finishedAt)}</td><td>{row.name}</td><td>{row.schoolName || 'Chưa khai báo'}</td><td>{row.className}</td><td>{gameNames[row.gameId] || row.gameId}</td><td><strong>{row.score}</strong></td></tr>)}</tbody></table></div>{data.summary.total > data.limit&&<p>Đang hiển thị {data.limit} lượt mới nhất trong bộ lọc. Thu hẹp khoảng ngày để xem các lượt cũ hơn.</p>}</> : <p>Chưa có lượt chơi hoàn thành trong bộ lọc này.</p>}</section>
    </>}
  </div>;
}
