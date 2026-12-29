import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';

export function useBulkDelete(kind,accessKey,reload,onUnauthorized,onDeleted) {
  const [selected,setSelected]=useState([]);
  const [deleting,setDeleting]=useState(false);
  const [deleteError,setDeleteError]=useState('');
  const toggle=id=>setSelected(current=>current.includes(id)?current.filter(value=>value!==id):[...current,id]);
  const selectVisible=ids=>setSelected(current=>ids.every(id=>current.includes(id))?current.filter(id=>!ids.includes(id)):[...new Set([...current,...ids])]);
  const clear=()=>setSelected([]);
  const remove=async()=>{
    if(!selected.length || !window.confirm(`Xoá vĩnh viễn ${selected.length} ${kind==='rooms'?'phòng thi':'kết quả'} đã chọn?`))return;
    setDeleting(true);setDeleteError('');
    try {
      const response=await fetch('/api/live/admin/results',{method:'DELETE',headers:{Authorization:`Bearer ${accessKey}`,'Content-Type':'application/json'},body:JSON.stringify({kind,ids:selected})});
      const result=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(result.error||'Không xoá được dữ liệu');
      clear();await reload();await onDeleted?.();
    }catch(error){if(error.message==='Mã giáo viên không đúng')onUnauthorized?.();else setDeleteError(error.message);}
    finally{setDeleting(false);}
  };
  return {selected,deleting,deleteError,toggle,selectVisible,clear,remove};
}

export function BulkDeleteActions({bulk}) {
  return <>{bulk.selected.length>0&&<div className="admin-bulk-actions"><span>Đã chọn {bulk.selected.length}</span><button type="button" onClick={bulk.clear} disabled={bulk.deleting}>Bỏ chọn</button><button type="button" className="admin-delete-button" onClick={bulk.remove} disabled={bulk.deleting}><Trash2 size={16}/> {bulk.deleting?'Đang xoá…':'Xoá đã chọn'}</button></div>}{bulk.deleteError&&<p className="live-error" role="alert">{bulk.deleteError}</p>}</>;
}
