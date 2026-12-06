import {priorities,rankDistricts,SaveButton,SavedDistricts,metricPeriod} from './DecisionSupport';
import {TrainFront,Users,Building2,Check} from 'lucide-react';
import {useState,useRef,useEffect} from 'react';
import {CityMap} from './CityMap';
import {useFlow,CompareButton,Link} from './ExploreFlow';
import {format} from './types';
import type {District,Metric,GeoData,Dataset} from './types';
const filters=[
 {key:'maxDensity',field:'population_density',label:'ความหนาแน่นสูงสุด',unit:'คน/ตร.กม.',max:true,options:[2000,5000,10000,15000,20000]},
 {key:'minStations',field:'transit_station_count',label:'สถานีรถไฟฟ้าขั้นต่ำ',unit:'รายการแยกตามสาย',max:false,options:[1,3,5,10]},
 {key:'minHealthcare',field:'healthcare_facility_count',label:'ศูนย์สุขภาพขั้นต่ำ',unit:'แห่ง',max:false,options:[1,2,3,5]},
] as const;
const preferences=[
 {key:'minStations',value:'1',title:'อยากมีรถไฟฟ้าในเขต',description:'มีสถานีอย่างน้อย 1 รายการแยกตามสาย',Icon:TrainFront},
 {key:'maxDensity',value:'5000',title:'อยากอยู่เขตไม่หนาแน่น',description:'ความหนาแน่นไม่เกิน 5,000 คน/ตร.กม.',Icon:Users},
 {key:'minHealthcare',value:'1',title:'อยากมีศูนย์สุขภาพ',description:'มีศูนย์บริการสาธารณสุขอย่างน้อย 1 แห่ง',Icon:Building2},
] as const;
export function DistrictFinder({rows,metrics,geometry,datasets}:{rows:District[];metrics:Metric[];geometry:GeoData;datasets:Dataset[]}){
 const {params,update}=useFlow();
 const [view,setView]=useState<'list'|'map'>('list');
 const [compact,setCompact]=useState(()=>window.matchMedia('(max-width: 900px)').matches);
 useEffect(()=>{const query=window.matchMedia('(max-width: 900px)');const change=()=>setCompact(query.matches);query.addEventListener('change',change);return()=>query.removeEventListener('change',change);},[]);
 const listRef=useRef<HTMLDivElement>(null);
 const selectedCode=params.get('district');
 useEffect(()=>{
  const list=listRef.current;
  const card=list?.querySelector<HTMLElement>('[data-selected="true"]');
  if(list&&card&&window.matchMedia('(min-width: 901px)').matches){list.scrollTop=card.offsetTop-list.offsetTop;}
 },[selectedCode]);
 const criteria=filters.map(f=>{const raw=params.get(f.key)||'';const number=Number(raw);return {...f,raw,value:raw!==''&&Number.isFinite(number)&&number>=0&&(f.max||Number.isInteger(number))?number:null};});
 const active=criteria.filter(f=>f.value!==null);
 const invalid=criteria.some(f=>f.raw!==''&&f.value===null);
 const passes=(row:District,f:typeof criteria[number])=>f.value===null||(row[f.field]!==null&&(f.max?row[f.field]!<=f.value:row[f.field]!>=f.value));
 const priority=priorities.find(p=>p.id===params.get('priority'));
 const matches=rankDistricts(invalid?[]:rows.filter(row=>active.every(f=>passes(row,f))),priority?.id||'');
 const priorityMetric=metrics.find(m=>m.id===priority?.id);
 const metric=metrics.find(m=>m.id==='population_density')!;
 const relax=active.map(f=>({...f,count:rows.filter(row=>active.filter(other=>other.key!==f.key).every(other=>passes(row,other))).length})).sort((a,b)=>b.count-a.count);
 return <><div className="heading"><div><div className="eyebrow">FIND YOUR DISTRICT</div><h1>ค้นหาเขตที่เหมาะกับคุณ</h1><p>เริ่มจากสิ่งที่คุณต้องการ เลือกได้หลายข้อ แล้วปรับเกณฑ์ให้เหมาะกับคุณ</p></div></div>
 <section className="finder-preferences" aria-label="เลือกตามความต้องการ">{preferences.map(({key,value,title,description,Icon})=>{
 const chosen=params.get(key)===value;
 return <button key={key} className="finder-preference" aria-pressed={chosen} onClick={()=>update({[key]:chosen?null:value,district:null})}><span className="finder-preference-top"><Icon size={22}/><span className="finder-preference-check" aria-hidden="true">{chosen?<Check size={16}/>: '+'}</span></span><strong>{title}</strong><small>{description}</small></button>;
 })}</section>
 <p className="finder-preference-note">ปุ่มใช้เกณฑ์เริ่มต้นเพื่อช่วยค้นหา สามารถปรับตัวเลขได้ด้านล่าง · จำนวนสถานีในเขตไม่ได้บอกระยะเดินจากที่พัก</p>
 <section className="finder-summary" aria-label="สรุปผลการค้นหา">
 <div><span className="eyebrow">YOUR MATCHES</span><h2 role="status">{invalid?'ตรวจสอบเงื่อนไขอีกครั้ง':<>พบ <strong>{matches.length}</strong> เขต{active.length?'ที่ตรงกับคุณ':'ให้สำรวจ'}</>}</h2><p>{active.length?`ผ่านครบ ${active.length} เงื่อนไข จากทั้งหมด ${rows.length} เขต`:'เลือกเงื่อนไขเพื่อค้นหาเขตที่ตรงกับความต้องการ'} · {priority?priority.criterion:'เรียงตามรหัสเขต'}</p></div>
 <div className="finder-chips">{criteria.filter(f=>f.raw!=='').map(f=><button key={f.key} aria-label={'ลบเงื่อนไข'+f.label} onClick={()=>update({[f.key]:null,district:null})}>{f.label} {f.value===null?'ค่าไม่ถูกต้อง':format(f.value,2)} {f.unit}<span aria-hidden="true">×</span></button>)}</div>
 </section>
 <section className="panel priority-panel"><label>ให้ความสำคัญกับอะไร?<select aria-label="เรียงเขตตามความสำคัญ" value={priority?.id||''} onChange={e=>update({priority:e.target.value||null})}><option value="">ยังไม่จัดอันดับ (รหัสเขต)</option>{priorities.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>{priority&&<p>{priority.criterion} · ค่าเท่ากันเรียงตามรหัสเขต · ไม่มีข้อมูลอยู่ท้ายรายการ<br/>ช่วงข้อมูล: {priorityMetric?metricPeriod(priorityMetric,datasets):'ไม่ระบุ'} · จัดลำดับเฉพาะเขตที่ผ่านเงื่อนไข ไม่ใช่คะแนนความน่าอยู่</p>}</section>
 <details className="finder-refine"><summary>ปรับเกณฑ์เพิ่มเติม <span>เลือกค่าตัวเลขเองหรือล้างเงื่อนไข</span></summary>
 <section className="panel finder-filters" aria-label="เงื่อนไขค้นหาเขต">{criteria.map(f=><label key={f.key}>{f.label}<select value={f.raw} onChange={e=>update({[f.key]:e.target.value,district:null})}>
 <option value="">ไม่จำกัด</option>
 {f.raw!==''&&!f.options.some(n=>String(n)===f.raw)&&<option value={f.raw}>{f.value===null?'ค่าจากลิงก์ไม่ถูกต้อง':`${f.max?'ไม่เกิน':'อย่างน้อย'} ${format(f.value,2)} (จากลิงก์)`}</option>}
 {f.options.map(n=><option key={n} value={String(n)}>{f.max?'ไม่เกิน':'อย่างน้อย'} {format(n)}</option>)}
 </select><small>{f.unit}</small></label>)}<button onClick={()=>update({maxDensity:null,minStations:null,minHealthcare:null,district:null})}>ล้างเงื่อนไข</button></section>
 </details>
 {invalid?<p role="alert">เงื่อนไขจากลิงก์ไม่ถูกต้อง กรุณาเลือกตัวเลือกใหม่หรือล้างเงื่อนไข</p>:<>
 <div className="finder-view-switch" role="group" aria-label="มุมมองผลลัพธ์"><button aria-pressed={view==='list'} onClick={()=>setView('list')}>รายการ ({matches.length})</button><button aria-pressed={view==='map'} onClick={()=>setView('map')}>แผนที่</button></div>
 <div className="finder-workbench" data-view={view}>
 <section className="finder-list-pane" aria-label="รายการเขตที่ตรงเงื่อนไข">
 <div className="finder-list-caption">เลือกชื่อเขตเพื่อเน้นบนแผนที่</div>
 <div className="finder-card-list" ref={listRef}>
 {matches.length===0&&<div className="panel finder-empty"><h3>ยังไม่มีเขตผ่านทุกเงื่อนไข</h3><p>ลองยกเลิกเงื่อนไขด้านล่าง ค่าที่ไม่มีข้อมูลจะไม่ถือว่าผ่าน</p>{relax.filter(f=>f.count>0).map(f=><button key={f.key} onClick={()=>update({[f.key]:null,district:null})}>ยกเลิก{f.label} → พบ {f.count} เขต</button>)}{!relax.some(f=>f.count>0)&&<p>ผ่อนเพียงข้อเดียวยังไม่พบเขต ลองล้างเงื่อนไขแล้วเลือกใหม่ทีละข้อ</p>}<button onClick={()=>update({maxDensity:null,minStations:null,minHealthcare:null,district:null})}>ล้างเงื่อนไขเพื่อดูครบ {rows.length} เขต</button></div>}
 {matches.map(row=><article className="finder-card" data-selected={row.district_code===selectedCode} key={row.district_code}>
 <button className="finder-card-select" aria-pressed={row.district_code===selectedCode} onClick={()=>{update({district:row.district_code});setView('map');}}><span><strong>{row.name_th}</strong><small>{row.name_en} · {row.zone}</small></span><span className="finder-map-label">{row.district_code===selectedCode?'กำลังดูบนแผนที่':'ดูบนแผนที่'} ↗</span></button>
 {priority&&priorityMetric&&<p className="ranking-reason">{row[priority.id]===null?'ยังจัดอันดับไม่ได้: ไม่มีข้อมูล':`ลำดับ ${matches.findIndex(r=>r[priority.id]===row[priority.id])+1} · ${priorityMetric.label} ${format(row[priority.id],priorityMetric.decimals)} ${priorityMetric.unit}`}<small>{priority.criterion}</small></p>}<ul className="finder-reasons">{criteria.map(f=><li key={f.key} className={f.value!==null?'is-matched':''}><span className="finder-reason-icon" aria-hidden="true">{f.value!==null?'✓':'·'}</span><span>{f.label.replace('สูงสุด','').replace('ขั้นต่ำ','')}<strong>{format(row[f.field],f.max?1:0)} <small>{f.unit}</small></strong>{f.value!==null&&<small>ผ่านเกณฑ์ {f.max?'ไม่เกิน':'อย่างน้อย'} {format(f.value,2)}</small>}</span></li>)}</ul>
 <div className="finder-card-actions"><SaveButton id={row.district_code}/><Link className="button" to={'/district/'+row.district_code}>ดูรายละเอียด →</Link><CompareButton id={row.district_code}/></div>
 </article>)}
 </div></section>
 <section className="finder-map-pane" aria-label="แผนที่ผลลัพธ์">
 {(!compact||view==='map')&&<CityMap geometry={geometry} rows={rows} metric={metric} selected={matches.find(r=>r.district_code===selectedCode)?.district_code} visibleCodes={matches.map(r=>r.district_code)} onSelect={id=>update({district:id})}/>}
 {matches.filter(r=>r.district_code===selectedCode).map(row=><div className="finder-map-selection" key={row.district_code}><strong>{row.name_th}</strong><Link to={'/district/'+row.district_code}>ดูรายละเอียด →</Link><button onClick={()=>setView('list')} className="finder-back-list">กลับไปรายการ</button><button aria-label="ยกเลิกเขตที่เลือก" onClick={()=>update({district:null})}>×</button></div>)}
 </section></div></>}
 <SavedDistricts rows={rows}/>
 <section className="panel finder-sources"><h2>ช่วงเวลาและขอบเขตข้อมูล</h2><p>ผลลัพธ์แสดงเขตที่ตรงเงื่อนไข ไม่ใช่คะแนนความน่าอยู่ บริการอาจกระจุกตัวภายในเขต จำนวนศูนย์สุขภาพไม่รวมโรงพยาบาลทุกประเภท</p>{datasets.filter(d=>metrics.filter(m=>filters.some(f=>f.field===m.id)).some(m=>m.sources.includes(d.source_id))).map(d=><p key={d.source_id}><strong>{d.name}</strong> · ช่วงข้อมูล {d.reference_period} · นำเข้า {d.retrieved_at}</p>)}<p>ข้อมูลจุดน้ำท่วมเป็นบันทึกในอดีต ไม่ใช้ตัดสินว่าพื้นที่ปลอดภัยจากน้ำท่วม</p><Link to="/data">ดูแหล่งข้อมูลและข้อจำกัด →</Link></section></>;
}
