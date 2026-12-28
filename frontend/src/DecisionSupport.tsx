import {useSyncExternalStore} from 'react';
import {Heart} from 'lucide-react';
import {Link,CompareButton} from './ExploreFlow';
import type {District,Metric,MetricKey,Dataset} from './types';
import {format} from './types';

export const priorities=[
 {id:'transit_coverage',label:'เดินทางสะดวก',direction:-1,criterion:'พื้นที่ใกล้สถานีรถไฟฟ้า 800 ม. มากไปน้อย'},
 {id:'population_density',label:'ไม่หนาแน่น',direction:1,criterion:'ความหนาแน่นประชากรน้อยไปมาก'},
 {id:'healthcare_per_100k',label:'มีบริการสุขภาพ',direction:-1,criterion:'ศูนย์บริการสาธารณสุขต่อแสนคนมากไปน้อย'},
] as const;
export function rankDistricts(rows:District[],key:string){
 const priority=priorities.find(p=>p.id===key);
 return [...rows].sort((a,b)=>{if(!priority)return a.district_code.localeCompare(b.district_code);const av=a[priority.id],bv=b[priority.id];return (av==null?bv==null?0:1:bv==null?-1:(av-bv)*priority.direction)||a.district_code.localeCompare(b.district_code);});
}
let saved:string[]=[];let storageIssue=false;
try{const value=JSON.parse(localStorage.getItem('bkk-saved-districts')||'[]');if(Array.isArray(value))saved=[...new Set(value.filter((v):v is string=>typeof v==='string'))];}catch{storageIssue=true;}
const listeners=new Set<()=>void>();
const notify=()=>listeners.forEach(fn=>fn());
window.addEventListener('storage',e=>{if(e.key!=='bkk-saved-districts'&&e.key!==null)return;try{const value=JSON.parse(e.newValue||'[]');saved=Array.isArray(value)?value.filter(v=>typeof v==='string'):[];notify();}catch{/* Keep the current valid selection. */}});
export function useSaved(){return useSyncExternalStore(fn=>{listeners.add(fn);return()=>{listeners.delete(fn);};},()=>saved);}
export function SaveButton({id}:{id:string}){
 const ids=useSaved(),active=ids.includes(id);
 return <button className="save-district" aria-label={active?'เลิกบันทึกเขต':'บันทึกเขต'} aria-pressed={active} onClick={()=>{saved=active?saved.filter(v=>v!==id):[...saved,id];try{localStorage.setItem('bkk-saved-districts',JSON.stringify(saved));storageIssue=false;}catch{storageIssue=true;}notify();}}><Heart size={16} fill={active?'currentColor':'none'}/>{active?'บันทึกแล้ว':'บันทึกเขต'}</button>;
}
export function SavedDistricts({rows}:{rows:District[]}){
 const ids=useSaved(),items=rows.filter(r=>ids.includes(r.district_code));
 return <section className="panel saved-districts" aria-label="เขตที่บันทึก"><h2>เขตที่บันทึกไว้ ({items.length})</h2><p className="muted">เก็บในเบราว์เซอร์นี้ ไม่ต้องสมัครสมาชิก · การล้างข้อมูลเว็บไซต์จะลบรายการนี้</p>{storageIssue&&<p role="status">เบราว์เซอร์ไม่อนุญาตให้บันทึกถาวร รายการจะอยู่เฉพาะระหว่างเปิดหน้านี้</p>}{items.length?<div className="saved-list">{items.map(r=><article key={r.district_code}><Link to={'/district/'+r.district_code}>{r.name_th} →</Link><SaveButton id={r.district_code}/><CompareButton id={r.district_code}/></article>)}</div>:<p>กดหัวใจบนการ์ดเขตเพื่อเก็บไว้ แล้วกลับมาเลือกเปรียบเทียบได้ที่นี่ <Link to="/find">ค้นหาเขต →</Link></p>}</section>;
}
export function metricPeriod(metric:Metric,datasets:Dataset[]){const sources=datasets.filter(d=>metric.sources.includes(d.source_id));return sources.length?sources.map(d=>`${d.name}: ${d.reference_period} (นำเข้า ${d.retrieved_at.slice(0,10)})`).join('; '):metric.period;}
export function ComparisonSummary({rows,metrics,datasets}:{rows:District[];metrics:Metric[];datasets:Dataset[]}){
 return <section className="panel comparison-summary" aria-label="สรุปความต่างระหว่างเขต"><span className="eyebrow">AT A GLANCE</span><h2>ต่างกันตรงไหน?</h2><div className="summary-cards">{(['transit_coverage','population_density','healthcare_per_100k'] as MetricKey[]).map(key=>{
 const metric=metrics.find(m=>m.id===key);if(!metric)return null;
 const valid=rows.filter(r=>r[key]!==null);const values=valid.map(r=>r[key]!);const low=Math.min(...values),high=Math.max(...values);
 const names=(value:number)=>valid.filter(r=>r[key]===value).map(r=>r.name_th).join(' / ');
 return <article key={key}><h3>{metric.label}</h3>{valid.length<2?<p>ข้อมูลไม่พอสำหรับเปรียบเทียบ</p>:low===high?<p>เขตที่มีข้อมูลมีค่าเท่ากันที่ <strong>{format(low,metric.decimals)} {metric.unit}</strong></p>:<><p><strong>{names(high)}</strong> มีค่าสูงสุด {format(high,metric.decimals)} {metric.unit} ส่วน <strong>{names(low)}</strong> มีค่าต่ำสุด {format(low,metric.decimals)} {metric.unit}</p><p className="summary-difference">ต่างกัน {format(high-low,metric.decimals)} {key==='transit_coverage'?'จุดเปอร์เซ็นต์':metric.unit}</p></>}<details className="summary-period"><summary>ช่วงเวลาและแหล่งข้อมูล</summary><small>{metricPeriod(metric,datasets)}</small></details>{valid.length<rows.length&&<small>ไม่มีข้อมูล: {rows.filter(r=>r[key]===null).map(r=>r.name_th).join(', ')} (ไม่ถือเป็นศูนย์)</small>}</article>;
 })}</div><p className="muted">เปรียบเทียบเฉพาะเขตที่เลือก ค่ามากไม่ได้หมายถึงเหมาะกับทุกคน · พื้นที่ใกล้รถไฟฟ้าไม่ใช่เวลาเดินทางจริง และศูนย์สุขภาพไม่รวมโรงพยาบาลทุกประเภท</p><Link to="/data">ดูแหล่งข้อมูลและข้อจำกัด →</Link></section>;
}
