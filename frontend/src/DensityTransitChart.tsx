import {useEffect,useRef,useState} from 'react';
import type {District,Dataset} from './types';
import {format} from './types';
import {Link} from './ExploreFlow';

import {hasValues,inside,type Point,useLinkedDistricts} from './LinkedDistricts';
import {useChartBrush} from './ChartBrush';

export function DensityTransitChart({rows,visibleCodes,datasets}:{rows:District[];visibleCodes:string[];datasets:Dataset[]}){
 const linked=useLinkedDistricts()!;
 const {hovered,choose}=linked;
 const scrollRef=useRef<HTMLDivElement>(null);
 const [narrow,setNarrow]=useState(false);
 useEffect(()=>{
  const observer=new ResizeObserver(([entry])=>setNarrow(entry.contentRect.width<490));
  observer.observe(scrollRef.current!);
  return ()=>observer.disconnect();
 },[]);
 const all=rows.filter(hasValues),points=all.filter(r=>visibleCodes.includes(r.district_code));
 const selected=points.find(r=>r.district_code===linked.focused);
 const detail=hovered?points.find(r=>r.district_code===hovered):selected;
 const meanDensity=all.reduce((s,r)=>s+r.population_density,0)/(all.length||1);
 const meanCoverage=all.reduce((s,r)=>s+r.transit_coverage,0)/(all.length||1);
 const candidate=(r:Point)=>r.population_density>meanDensity&&r.transit_coverage<meanCoverage;
 const candidates=points.filter(candidate).sort((a,b)=>b.population_density-a.population_density||a.district_code.localeCompare(b.district_code));
 const maxDensity=Math.max(5000,Math.ceil(Math.max(0,...all.map(r=>r.population_density))/5000)*5000);
 const width=narrow?380:780,left=narrow?62:80,right=width-(narrow?26:40);
 const x=(v:number)=>left+v*(right-left)/100,y=(v:number)=>360-v/maxDensity*300;
 const plot=linked.base.filter(hasValues);
 const brush=useChartBrush(left,right,maxDensity,plot);
 const box=brush.bounds;
 const included=new Set(points.map(r=>r.district_code));
 const showMap=()=>document.querySelector('.explore-layout')?.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 return <section className="panel density-transit" aria-labelledby="density-transit-title">
  <div className="eyebrow">POPULATION × RAIL PROXIMITY</div>
  <h2 id="density-transit-title">ความหนาแน่นประชากร × พื้นที่ใกล้รถไฟฟ้า</h2>
  <p className="muted">แต่ละจุดคือหนึ่งเขต · แสดง {points.length} เขตตามตัวกรอง</p>
  {brush.tools}
  <div className="scatter-layout">
   <div className="scatter-main">
    <div ref={scrollRef} className="scatter-scroll" role="region" aria-label="กราฟกระจายรายเขต" tabIndex={0}>
     {plot.length?<svg {...brush.handlers} className={brush.enabled?'brush-mode':''} viewBox={`0 0 ${width} 425`} role="group" aria-label="ความหนาแน่นประชากรเทียบกับสัดส่วนพื้นที่ใกล้รถไฟฟ้า">
      <text x={left} y="24" className="scatter-axis-title">{narrow?'คน / ตร.กม. ↑':'ความหนาแน่นประชากร (คน / ตร.กม.) ↑'}</text>
      <rect x={left} y="60" width={x(meanCoverage)-left} height={y(meanDensity)-60} className="scatter-quadrant"/>
      {[0,1,2,3,4].map(i=><g key={i}><line x1={left} x2={right} y1={y(maxDensity*i/4)} y2={y(maxDensity*i/4)} className="scatter-grid"/><text x={left-10} y={y(maxDensity*i/4)+4} textAnchor="end">{format(maxDensity*i/4)}</text></g>)}
      {[0,20,40,60,80,100].map(v=><g key={v}><line x1={x(v)} x2={x(v)} y1="60" y2="360" className="scatter-grid"/><text x={x(v)} y="382" textAnchor="middle">{v}%</text></g>)}
      <line x1={x(meanCoverage)} x2={x(meanCoverage)} y1="60" y2="360" className="scatter-mean"/>
      <line x1={left} x2={right} y1={y(meanDensity)} y2={y(meanDensity)} className="scatter-mean"/>
      <text x={(left+right)/2} y="415" textAnchor="middle" className="scatter-axis-title">{narrow?'พื้นที่ใกล้รถไฟฟ้า 800 ม. (%) →':'สัดส่วนพื้นที่ใกล้สถานีรถไฟฟ้า 800 ม. (%) →'}</text>
      {box&&<rect className="brush-rect" x={x(box[0])} y={y(Math.min(maxDensity,box[3]))}
        width={x(box[1])-x(box[0])} height={Math.max(0,y(box[2])-y(Math.min(maxDensity,box[3])))}/>}
      {plot.filter(r=>!included.has(r.district_code)).map(r=>
        <circle key={r.district_code} className={brush.drag&&inside(r,brush.drag)?'scatter-dot':'scatter-muted'} cx={x(r.transit_coverage)} cy={y(r.population_density)} r="5"/>)}
      {[...points].sort((a,b)=>Number(a.district_code===selected?.district_code)-Number(b.district_code===selected?.district_code)).map(r=><g key={r.district_code} className={'scatter-point'+(brush.drag&&!inside(r,brush.drag)?' dimmed':'')+(candidate(r)?' candidate':'')+(selected?.district_code===r.district_code?' selected':'')} role="button" tabIndex={0} aria-pressed={linked.draft?.has(r.district_code)??(selected?.district_code===r.district_code)} aria-label={`${r.name_th}: ${format(r.population_density)} คน/ตร.กม., พื้นที่ใกล้รถไฟฟ้า ${format(r.transit_coverage,1)}%`} data-district={r.district_code} {...linked.events(r.district_code)}
        onClick={()=>choose(r.district_code)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(r.district_code);}}}>
       <title>{r.name_th} · {format(r.population_density)} คน/ตร.กม. · {format(r.transit_coverage,1)}%</title>
       <circle cx={x(r.transit_coverage)} cy={y(r.population_density)} r="12" className="scatter-hit"/>
       <circle cx={x(r.transit_coverage)} cy={y(r.population_density)} r="6" className="scatter-dot"/>
      </g>)}
      {detail&&!brush.drag&&hovered&&<circle className="scatter-halo" cx={x(detail.transit_coverage)} cy={y(detail.population_density)} r="11"/>}
     </svg>:<p className="empty">ไม่มีเขตที่มีข้อมูลครบทั้งสองตัวชี้วัดในกลุ่มนี้</p>}
    </div>
    {brush.range}
    <div className="scatter-legend"><span><i/> เขตทั่วไป</span><span><i className="candidate"/> หนาแน่นสูง / พื้นที่ใกล้รถไฟฟ้าน้อยกว่าเฉลี่ย</span><span><i className="selected"/> เขตที่เลือก</span>{linked.filtering&&!linked.editing&&<span><i className="excluded"/> นอกชุดกรอง</span>}</div>
    <p className="fineprint">{all.length>0&&<>เส้นประ = ค่าเฉลี่ยรายเขต ไม่ถ่วงน้ำหนัก จาก {all.length} เขตที่มีข้อมูลครบ: {format(meanDensity)} คน/ตร.กม. และ {format(meanCoverage,1)}% · เกณฑ์คงเดิมเมื่อเปลี่ยนกลุ่มเขต · </>}ไม่รวมข้อมูลที่ขาด {visibleCodes.length-points.length} เขต</p>
   </div>
   <aside className="scatter-detail" aria-label="รายละเอียดจุดบนกราฟ">
    {!linked.editing&&<label>เลือกเขตบนกราฟ<select aria-label="เลือกเขตบนกราฟ" value={selected?.district_code||''} onChange={e=>choose(e.target.value)}><option value="">เลือกเขต…</option>{[...points].sort((a,b)=>a.name_th.localeCompare(b.name_th,'th')).map(r=><option key={r.district_code} value={r.district_code}>{r.name_th}</option>)}</select></label>}
    {!points.length&&plot.length>0&&<p className="no-match">ไม่มีเขตในช่วงที่เลือก ลองขยายกรอบหรือล้างชุดกรอง</p>}
    {points.length>0&&!detail&&<div className="scatter-insight">
      <strong>{candidates.length} จาก {points.length} เขต</strong>
      <p>มีความหนาแน่นสูงกว่าเฉลี่ย แต่สัดส่วนพื้นที่ใกล้รถไฟฟ้าต่ำกว่าเฉลี่ยรายเขตของกรุงเทพฯ</p>
      {candidates.length>0&&<button onClick={()=>choose(candidates[0].district_code)}>ดู{candidates[0].name_th} →</button>}
    </div>}
    {detail?<><h3>{detail.name_th}</h3><dl><dt>ความหนาแน่นประชากร</dt><dd>{format(detail.population_density)} คน/ตร.กม.</dd><dt>พื้นที่ใกล้รถไฟฟ้า 800 ม.</dt><dd>{format(detail.transit_coverage,1)}%</dd></dl><p>{candidate(detail)?'อยู่ในกลุ่มหนาแน่นสูง แต่สัดส่วนพื้นที่ใกล้รถไฟฟ้าต่ำกว่าค่าเฉลี่ยรายเขต':'ใช้ค่าทั้งสองร่วมกับบริบทพื้นที่เพื่อศึกษาเขตนี้ต่อ'}</p></>:<p>เลือกจุดบนกราฟเพื่อดูค่าและตำแหน่งบนแผนที่ หากจุดซ้อนกัน เลือกชื่อเขตจากรายการด้านบน</p>}
    <div className="scatter-selection" role="status">{selected?`เลือก${selected.name_th}บนแผนที่แล้ว`:'ยังไม่ได้เลือกเขต'}</div>
    {selected&&!linked.editing&&<><button className="primary" onClick={showMap}>ดูเขตที่เลือกบนแผนที่ ↑</button><Link className="button" to={'/district/'+selected.district_code}>ศึกษา{selected.name_th}ต่อ →</Link></>}
   </aside>
  </div>
  <div className="scatter-candidates"><h3>กลุ่มที่อาจเริ่มศึกษาต่อ · {candidates.length} เขต</h3><p className="muted">ความหนาแน่นสูงกว่าเฉลี่ย และพื้นที่ใกล้รถไฟฟ้าต่ำกว่าเฉลี่ย · เรียงตามความหนาแน่น</p><div>{candidates.map(r=><button key={r.district_code} aria-pressed={linked.draft?.has(r.district_code)??(selected?.district_code===r.district_code)} {...linked.events(r.district_code)} onClick={()=>choose(r.district_code)}>{r.name_th}</button>)}</div>{!candidates.length&&<p>ไม่พบเขตตามเกณฑ์นี้ในกลุ่มที่เลือก</p>}</div>
  <details className="chart-method"><summary>วิธีอ่านกราฟและแหล่งข้อมูล</summary>
  <p className="fineprint">เกณฑ์นี้ใช้สำรวจประเด็น ไม่ใช่อันดับความเร่งด่วนลงทุน ประชากรเป็นประชากรทะเบียน ส่วนพื้นที่ใกล้รถไฟฟ้าเป็นรัศมีเส้นตรง 800 เมตร รวมสถานีนอกเขต ไม่ใช่ระยะเดินหรือสัดส่วนประชากรที่เข้าถึงสถานี</p>
  <p className="fineprint">{datasets.filter(d=>['population','transit','osm_transit','districts'].includes(d.source_id)).map(d=>`${d.name} · ${d.reference_period}`).join(' / ')} · ข้อมูลต่างช่วงเวลา <Link to="/data">ดูแหล่งข้อมูลและวิธีคำนวณ ↗</Link></p>
  </details>
 </section>;
}
