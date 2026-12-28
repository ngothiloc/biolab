import React from 'react';

export const DEFAULT_SCHOOL = 'Trường THPT Lương Tài số 2';
const classes = ['11A3', '11A4', '11A5', '11A6'];

export default function SchoolClassFields({schoolName,setSchoolName,className,setClassName}) {
  const isDefault=schoolName===DEFAULT_SCHOOL;
  return <>
    <label>Trường
      <select value={isDefault?'default':'other'} onChange={event=>{setSchoolName(event.target.value==='default'?DEFAULT_SCHOOL:'');setClassName('');}}>
        <option value="default">{DEFAULT_SCHOOL}</option><option value="other">Trường khác</option>
      </select>
    </label>
    {!isDefault&&<label>Tên trường<input value={schoolName} onChange={event=>setSchoolName(event.target.value)} placeholder="Nhập tên trường" required minLength={2} maxLength={100}/></label>}
    <label>Lớp{isDefault
      ? <select value={className} onChange={event=>setClassName(event.target.value)} required><option value="">Chọn lớp</option>{classes.map(value=><option key={value} value={value}>{value}</option>)}</select>
      : <input value={className} onChange={event=>setClassName(event.target.value)} placeholder="Nhập lớp" required minLength={2} maxLength={30}/>}</label>
  </>;
}
