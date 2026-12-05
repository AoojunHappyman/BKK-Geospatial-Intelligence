import {useFlow,ExploreMap,CompareButton,Link} from './ExploreFlow';
import {format} from './types';
import type {District,Metric,GeoData,Dataset} from './types';
const filters=[
 {key:'maxDensity',field:'population_density',label:'ความหนาแน่นสูงสุด',unit:'คน/ตร.กม.',max:true,options:[2000,5000,10000,15000,20000]},
 {key:'minStations',field:'transit_station_count',label:'สถานีรถไฟฟ้าขั้นต่ำ',unit:'รายการแยกตามสาย',max:false,options:[1,3,5,10]},
 {key:'minHealthcare',field:'healthcare_facility_count',label:'ศูนย์สุขภาพขั้นต่ำ',unit:'แห่ง',max:false,options:[1,2,3,5]},
] as const;
export function DistrictFinder({rows,metrics,geometry,datasets}:{rows:District[];metrics:Metric[];geometry:GeoData;datasets:Dataset[]}){
 const {params,update}=useFlow();
 const criteria=filters.map(f=>{const raw=params.get(f.key)||'';const number=Number(raw);return {...f,raw,value:raw!==''&&Number.isFinite(number)&&number>=0&&(f.max||Number.isInteger(number))?number:null};});
 const active=criteria.filter(f=>f.value!==null);
 const invalid=criteria.some(f=>f.raw!==''&&f.value===null);
 const passes=(row:District,f:typeof criteria[number])=>f.value===null||(row[f.field]!==null&&(f.max?row[f.field]!<=f.value:row[f.field]!>=f.value));
 const matches=invalid?[]:rows.filter(row=>active.every(f=>passes(row,f))).sort((a,b)=>a.district_code.localeCompare(b.district_code));
 const metric=metrics.find(m=>m.id==='population_density')!;
 const relax=active.map(f=>({...f,count:rows.filter(row=>active.filter(other=>other.key!==f.key).every(other=>passes(row,other))).length})).sort((a,b)=>b.count-a.count);
 return <><div className="heading"><div><div className="eyebrow">FIND YOUR DISTRICT</div><h1>ค้นหาเขตที่เหมาะกับคุณ</h1><p>เลือกตัวเลือกที่ต้องการ ผลลัพธ์และแผนที่จะอัปเดตทันที</p></div></div>
 <section className="panel finder-filters" aria-label="เงื่อนไขค้นหาเขต">{criteria.map(f=><label key={f.key}>{f.label}<select value={f.raw} onChange={e=>update({[f.key]:e.target.value,district:null})}>
 <option value="">ไม่จำกัด</option>
 {f.raw!==''&&!f.options.some(n=>String(n)===f.raw)&&<option value={f.raw}>{f.value===null?'ค่าจากลิงก์ไม่ถูกต้อง':`${f.max?'ไม่เกิน':'อย่างน้อย'} ${format(f.value,2)} (จากลิงก์)`}</option>}
 {f.options.map(n=><option key={n} value={String(n)}>{f.max?'ไม่เกิน':'อย่างน้อย'} {format(n)}</option>)}
 </select><small>{f.unit}</small></label>)}<button onClick={()=>update({maxDensity:null,minStations:null,minHealthcare:null,district:null})}>ล้างเงื่อนไข</button></section>
 {invalid?<p role="alert">เงื่อนไขจากลิงก์ไม่ถูกต้อง กรุณาเลือกตัวเลือกใหม่หรือล้างเงื่อนไข</p>:<p role="status">พบ {matches.length} จาก {rows.length} เขต · {active.length?`ผ่านครบ ${active.length} เงื่อนไข`:'ยังไม่กำหนดเงื่อนไข แสดงทุกเขต'}</p>}
 {!invalid&&matches.length===0&&<section className="panel"><h2>ยังไม่มีเขตผ่านทุกเงื่อนไข</h2><p>เลือกผ่อนเงื่อนไขเพื่อสำรวจเพิ่ม โดยค่าที่ไม่มีข้อมูลจะไม่ถือว่าผ่าน</p>{relax.map(f=><button key={f.key} onClick={()=>update({[f.key]:null,district:null})}>ยกเลิก{f.label} → พบ {f.count} เขต</button>)}</section>}
 {!invalid&&<ExploreMap geometry={geometry} rows={rows} metric={metric} visibleCodes={matches.map(r=>r.district_code)}/>}
 <div className="finder-results">{matches.map(row=><article className="panel" key={row.district_code}><h2><Link to={'/district/'+row.district_code}>{row.name_th}</Link></h2><p className="muted">{row.name_en} · {row.zone}</p><ul>{criteria.map(f=><li key={f.key}>{f.label.replace('สูงสุด','').replace('ขั้นต่ำ','')}: <strong>{format(row[f.field],f.max?1:0)}</strong> {f.unit}{f.value!==null&&<span> · ผ่าน ({f.max?'≤':'≥'} {format(f.value)})</span>}</li>)}</ul><CompareButton id={row.district_code}/></article>)}</div>
 <section className="panel finder-sources"><h2>ช่วงเวลาและขอบเขตข้อมูล</h2><p>ผลลัพธ์แสดงเขตที่ตรงเงื่อนไข ไม่ใช่คะแนนความน่าอยู่ บริการอาจกระจุกตัวภายในเขต จำนวนศูนย์สุขภาพไม่รวมโรงพยาบาลทุกประเภท</p>{datasets.filter(d=>metrics.filter(m=>filters.some(f=>f.field===m.id)).some(m=>m.sources.includes(d.source_id))).map(d=><p key={d.source_id}><strong>{d.name}</strong> · ช่วงข้อมูล {d.reference_period} · นำเข้า {d.retrieved_at}</p>)}<p>ข้อมูลจุดน้ำท่วมเป็นบันทึกในอดีต ไม่ใช้ตัดสินว่าพื้นที่ปลอดภัยจากน้ำท่วม</p><Link to="/data">ดูแหล่งข้อมูลและข้อจำกัด →</Link></section></>;
}
