import React from 'react';

export default function MultiFilter({label,options=[],value=[],onChange,allLabel='Tất cả'}) {
  const selected=new Set(value);
  const toggle=key=>onChange(selected.has(key)?value.filter(item=>item!==key):[...value,key]);
  return <div className="multi-filter"><span>{label}</span><details><summary>{value.length?`${value.length} mục đã chọn`:allLabel}</summary><div className="multi-filter-menu"><button type="button" onClick={()=>onChange([])}>Bỏ chọn tất cả</button>{options.map(option=><label key={option.key}><input type="checkbox" checked={selected.has(option.key)} onChange={()=>toggle(option.key)}/><span>{option.label}</span></label>)}</div></details></div>;
}
