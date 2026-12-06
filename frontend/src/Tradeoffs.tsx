import {useState,useEffect} from 'react';
import {Link,useFlow} from './ExploreFlow';
import {SaveButton,metricPeriod} from './DecisionSupport';
import {districtTradeoffs,tradeoffCriteria} from './tradeoffModel';
import {format} from './types';
import type {District,Metric,Dataset} from './types';

export function Tradeoffs({rows,metrics,datasets}:{rows:District[];metrics:Metric[];datasets:Dataset[]}){
 const {selected,params,update}=useFlow();
 const chosen=selected.map(id=>rows.find(r=>r.district_code===id)!).filter(Boolean);
 const focus=chosen.find(r=>r.district_code===params.get('focus'))||chosen[0];
 const [message,setMessage]=useState(''),[fallback,setFallback]=useState('');
 const shareUrl=new URL('/tradeoffs',window.location.origin);shareUrl.searchParams.set('districts',selected.join(','));if(focus)shareUrl.searchParams.set('focus',focus.district_code);
 const url=shareUrl.href;
 useEffect(()=>{setMessage('');setFallback('');},[url]);
 async function share(){try{await navigator.clipboard.writeText(url);setMessage('คัดลอกลิงก์สรุปแล้ว ส่งให้คนอื่นเปิดดูได้เลย');}catch{setFallback(url);setMessage('คัดลอกลิงก์ด้านล่างเพื่อแชร์สรุป');}}
 if(chosen.length<2)return <section className="panel"><h1>เลือกอย่างน้อย 2 เขตเพื่อดูข้อแลกเปลี่ยน</h1><p>เลือกเขตที่สนใจและอีกเขตสำหรับเทียบกัน ได้สูงสุด 4 เขต</p><Link className="button primary" to="/compare">เลือกเขตเพื่อเปรียบเทียบ →</Link></section>;
 return <><Link className="back-link" to="/compare">← กลับไปเปรียบเทียบ / เปลี่ยนเขต</Link><div className="heading"><div><div className="eyebrow">DISTRICT TRADEOFFS</div><h1>สรุปข้อแลกเปลี่ยนของเขตที่สนใจ</h1><p>ดูสิ่งที่ได้และสิ่งที่ต้องพิจารณาในหน้าเดียว จากข้อมูลจริงของ {chosen.length} เขต</p></div><button className="primary" onClick={share}>คัดลอกลิงก์แชร์สรุป</button></div><p role="status">{message}</p>{fallback&&<input className="tradeoff-share" aria-label="ลิงก์แชร์สรุป" readOnly value={fallback} onFocus={e=>e.target.select()}/>}
 <section className="panel tradeoff-focus"><label>เขตที่คุณกำลังพิจารณา<select value={focus.district_code} onChange={e=>update({focus:e.target.value})}>{chosen.map(r=><option key={r.district_code} value={r.district_code}>{r.name_th}</option>)}</select></label><SaveButton id={focus.district_code}/><p>อ่านโดยใช้เกณฑ์: พื้นที่ใกล้รถไฟฟ้ามากกว่า · ประชากรหนาแน่นน้อยกว่า · ศูนย์สุขภาพต่อแสนคนมากกว่า — ไม่ใช่คำตัดสินว่าเขตใดดีที่สุด</p></section>
 <div className="tradeoff-pairs">{chosen.filter(r=>r!==focus).map(other=>{
 const comparisons=districtTradeoffs(focus,other);
 const advantages=comparisons.filter(c=>c.outcome==='advantage'),costs=comparisons.filter(c=>c.outcome==='tradeoff');
 const phrase=(c:typeof comparisons[number])=>`${c.label}${c.a!>c.b!?'มากกว่า':'น้อยกว่า'}`;
 const headline=advantages.length&&costs.length?`${focus.name_th}มี${advantages.map(phrase).join(' และ ')} แต่มี${costs.map(phrase).join(' และ ')} เมื่อเทียบกับ${other.name_th}`:advantages.length?`${focus.name_th}ตรงกับเกณฑ์ที่ระบุมากกว่าใน ${advantages.length} ด้านที่มีข้อมูล`:costs.length?`${focus.name_th}มีข้อที่ต้องพิจารณา ${costs.length} ด้านตามเกณฑ์ เมื่อเทียบกับ${other.name_th}`:comparisons.every(c=>c.outcome==='missing')?'ข้อมูลไม่พอที่จะสรุปข้อแลกเปลี่ยน':'ไม่พบความต่างในด้านที่มีข้อมูลร่วมกัน';
 return <section className="panel tradeoff-pair" key={other.district_code}><h2>{focus.name_th} เทียบกับ {other.name_th}</h2><p className="tradeoff-headline">{headline}</p><div className="tradeoff-metrics">{comparisons.map(c=>{
 const metric=metrics.find(m=>m.id===c.key);if(!metric)return null;
 return <article key={c.key} data-outcome={c.outcome}><span className="tradeoff-badge">{({advantage:'ตรงกับเกณฑ์มากกว่า',tradeoff:'ข้อที่ต้องพิจารณา',equal:'ค่าเท่ากัน',missing:'ข้อมูลไม่ครบ'})[c.outcome]}</span><h3>{metric.label}</h3><dl><div><dt>{focus.name_th}</dt><dd>{format(c.a,metric.decimals)} {c.a==null?'':metric.unit}</dd></div><div><dt>{other.name_th}</dt><dd>{format(c.b,metric.decimals)} {c.b==null?'':metric.unit}</dd></div></dl><p>{c.delta===null?'ยังสรุปด้านนี้ไม่ได้ ไม่ถือว่าข้อมูลที่ขาดเป็นศูนย์':c.delta===0?'ค่าที่มีในชุดข้อมูลเท่ากัน':`ต่างกัน ${format(Math.abs(c.delta),metric.decimals)} ${c.key==='transit_coverage'?'จุดเปอร์เซ็นต์':metric.unit}`}</p></article>;
 })}</div><Link className="text-link" to={'/district/'+other.district_code}>ดูรายละเอียด{other.name_th} →</Link></section>;
 })}</div>
 <section className="panel tradeoff-sources"><h2>ช่วงข้อมูลและข้อจำกัด</h2><p>ลิงก์แชร์เก็บชุดเขตและเขตที่กำลังพิจารณา ไม่ส่งรายการหัวใจในเครื่อง ผลสรุปอาจเปลี่ยนเมื่อชุดข้อมูลอัปเดต</p><p>พื้นที่ใกล้รถไฟฟ้าเป็นระยะทางตรง ไม่ใช่เวลาเดินทางจริง ความหนาแน่นใช้ประชากรทะเบียน และศูนย์สุขภาพไม่รวมโรงพยาบาลทุกประเภท</p>{tradeoffCriteria.map(c=>{const m=metrics.find(m=>m.id===c.key);return m&&<details key={c.key}><summary>{m.label}: ช่วงข้อมูลและแหล่งที่มา</summary><p>{metricPeriod(m,datasets)}</p>{datasets.filter(d=>m.sources.includes(d.source_id)).map(d=><a key={d.source_id} href={d.url} target="_blank" rel="noreferrer">{d.name} ↗ </a>)}</details>;})}<Link className="text-link" to="/data">ดูข้อมูลและวิธีวิเคราะห์ทั้งหมด →</Link></section></>;
}

