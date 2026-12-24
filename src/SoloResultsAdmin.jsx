import React, { useState } from 'react';
import { ArrowLeft, BarChart3, Download, Search } from 'lucide-react';
import { downloadExcel } from './downloadExcel.js';

const vietnamTime = value => value ? new Intl.DateTimeFormat('vi-VN', {
  timeZone:'Asia/Ho_Chi_Minh', day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit'
}).format(new Date(`${value.replace(' ','T')}Z`)) : '—';

export default function SoloResultsAdmin() {
  const [teacherKey,setTeacherKey]=useState('');
  const [authorized,setAuthorized]=useState(false);
  const [filters,setFilters]=useState({from:'',to:'',school:'',className:'',game:'',name:''});
  const [data,setData]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const update=(field,value) => setFilters(current => ({...current,[field]:value,...(field==='school'?{className:''}:{})}));
  const query=() => {
      const params=new URLSearchParams();
      Object.entries(filters).forEach(([field,value]) => {
        if (!value) return;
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
      setData(result); setAuthorized(true);
    } catch(e) {setError(e.message);}
    finally {setBusy(false);}
  };
  const exportResults=async () => {
    setBusy(true);setError('');
    try {await downloadExcel(`/api/live/solo-results/export?${query()}`,teacherKey,`biolab-diem-choi-mot-minh-${new Date().toISOString().slice(0,10)}.xlsx`);}
    catch(e){setError(e.message);}finally{setBusy(false);}
  };
  const logout=() => {setTeacherKey('');setAuthorized(false);setData(null);setError('');};
  const schoolClasses=data?.classes?.filter(item => !filters.school || item.schoolName === (filters.school==='__missing__'?'':filters.school)) || [];
  const gameNames=Object.fromEntries((data?.games || []).map(game => [game.id,`Bài ${game.lesson} · ${game.title}`]));
  return <div className="screen games-page solo-admin-page">
    <a className="game-back" href="#games"><ArrowLeft size={17}/> Kho trò chơi</a>
    <div className="screen-heading"><div className="screen-icon"><BarChart3/></div><div><span className="section-kicker">DÀNH CHO GIÁO VIÊN</span><h1>Quản lý điểm trò chơi</h1><p>Kết quả chơi một mình đã hoàn thành, lưu theo trường và lớp.</p></div></div>
    {!authorized ? <form className="solo-admin-login" onSubmit={load}><h2>Đăng nhập quản trị</h2><label>Mã giáo viên<input type="password" autoComplete="off" value={teacherKey} onChange={e=>setTeacherKey(e.target.value)} required placeholder="Nhập mã giáo viên"/></label>{error&&<p className="live-error" role="alert">{error}</p>}<button className="live-primary" disabled={busy}>Xem kết quả</button></form> : <>
      <form className="solo-admin-filters" onSubmit={load}>
        <label>Từ thời điểm<input type="datetime-local" value={filters.from} max={filters.to || undefined} onChange={e=>update('from',e.target.value)}/></label>
        <label>Đến thời điểm<input type="datetime-local" value={filters.to} min={filters.from || undefined} onChange={e=>update('to',e.target.value)}/></label>
        <label>Trường<select value={filters.school} onChange={e=>update('school',e.target.value)}><option value="">Tất cả trường</option>{data?.schools?.map(item=><option key={item.name || '__missing__'} value={item.name || '__missing__'}>{item.name || 'Chưa khai báo trường'}</option>)}</select></label>
        <label>Lớp<select value={filters.className} onChange={e=>update('className',e.target.value)}><option value="">Tất cả lớp</option>{[...new Set(schoolClasses.map(item=>item.className))].map(value=><option key={value} value={value}>{value}</option>)}</select></label>
        <label>Trò chơi<select value={filters.game} onChange={e=>update('game',e.target.value)}><option value="">Tất cả trò chơi</option>{data?.games?.map(game=><option key={game.id} value={game.id}>Bài {game.lesson} · {game.title}</option>)}</select></label>
        <label>Họ tên<input type="search" value={filters.name} onChange={e=>update('name',e.target.value)} placeholder="Tìm học sinh" maxLength={60}/></label>
        <div className="solo-admin-actions"><button className="live-primary" disabled={busy}><Search size={16}/> Lọc kết quả</button><button type="button" disabled={busy} onClick={exportResults}><Download size={16}/> Xuất Excel</button><button type="button" onClick={logout}>Đăng xuất</button></div>
      </form>
      {error&&<p className="live-error" role="alert">{error}</p>}
      <div className="solo-admin-stats"><div><span>Số lượt hoàn thành</span><strong>{data?.summary?.total || 0}</strong></div><div><span>Điểm trung bình</span><strong>{data?.summary?.averageScore ?? '—'}</strong></div></div>
      <section className="solo-admin-section"><h2>Theo trường và lớp</h2>{data?.groups?.length ? <div className="solo-admin-table-wrap"><table><thead><tr><th>Trường</th><th>Lớp</th><th>Số lượt</th><th>Điểm TB</th></tr></thead><tbody>{data.groups.map(group=><tr key={`${group.schoolName}-${group.className}`}><td>{group.schoolName || 'Chưa khai báo'}</td><td>{group.className}</td><td>{group.attempts}</td><td><strong>{group.averageScore}</strong></td></tr>)}</tbody></table></div> : <p>Chưa có kết quả phù hợp.</p>}</section>
      <section className="solo-admin-section"><h2>Chi tiết từng lượt chơi</h2>{data?.rows?.length ? <><div className="solo-admin-table-wrap"><table><thead><tr><th>Hoàn thành</th><th>Họ và tên</th><th>Trường</th><th>Lớp</th><th>Trò chơi</th><th>Điểm</th></tr></thead><tbody>{data.rows.map(row=><tr key={row.id}><td>{vietnamTime(row.finishedAt)}</td><td>{row.name}</td><td>{row.schoolName || 'Chưa khai báo'}</td><td>{row.className}</td><td>{gameNames[row.gameId] || row.gameId}</td><td><strong>{row.score}</strong></td></tr>)}</tbody></table></div>{data.summary.total > data.limit&&<p>Đang hiển thị {data.limit} lượt mới nhất trong bộ lọc. Thu hẹp khoảng ngày để xem các lượt cũ hơn.</p>}</> : <p>Chưa có lượt chơi hoàn thành trong bộ lọc này.</p>}</section>
    </>}
  </div>;
}
