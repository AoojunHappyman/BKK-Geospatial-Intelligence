import {useEffect, useRef, useState, type ReactNode} from 'react';
import {Columns2, ListChecks, X, Check, ArrowRight, ArrowUpRight, ChartNoAxesColumn, ChartScatter, ChevronDown, HeartPulse,
  Info, Layers, ListOrdered, Map, RotateCcw, Table2, TrainFront, Users} from 'lucide-react';
import {LinkedDistricts,useDistrictAnalysis,useLinkedDistricts} from './LinkedDistricts';
import {DensityTransitChart} from './DensityTransitChart';
import {ExploreMap, Link, useFlow} from './ExploreFlow';
import {DistrictTable, useZone, zones} from './PageAnalytics';
import {format, type District, type Metric, type MetricKey, type Dataset, type GeoData} from './types';

export function MetricSelect({metrics,metric,onChange}:{metrics:Metric[];metric:Metric;onChange:(m:MetricKey)=>void}){
  return <label className="metric-select">ตัวชี้วัด<select aria-label="ตัวชี้วัด" value={metric.id}
    onChange={e=>onChange(e.target.value as MetricKey)}>
    {metrics.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}
  </select></label>;
}

export function Sources({metric,datasets}:{metric:Metric;datasets:Dataset[]}){
  return <div className="source-note"><Info size={16}/><div><strong>{metric.description}</strong>
    <p>{datasets.filter(d=>metric.sources.includes(d.source_id)).map(d=>d.organization+' · '+d.reference_period).join(' / ')}
    <Link to="/data">ดูแหล่งข้อมูล ↗</Link></p></div></div>;
}

export function Ranking({rows,metric,limit=5,bottom=false}:{rows:District[];metric:Metric;limit?:number;bottom?:boolean}){
  const linked=useLinkedDistricts();
  const sorted=rows.filter(r=>r[metric.id]!=null).sort((a,b)=>
    (bottom?1:-1)*(a[metric.id]!-b[metric.id]!)||a.district_code.localeCompare(b.district_code));
  const max=Math.max(...sorted.map(r=>r[metric.id]!),1);
  if(!sorted.length)return <p className="muted">ยังไม่มีข้อมูลสำหรับจัดอันดับ</p>;
  return <div className="ranking">{sorted.slice(0,limit).map((r,i)=>
    <Link to={'/district/'+r.district_code} className="rank-row" {...linked?.events(r.district_code)} key={r.district_code} data-value={r[metric.id]}>
      <span className="rank-number">{String(i+1).padStart(2,'0')}</span>
      <div><div className="rank-title"><span>{r.name_th}<small>{r.name_en}</small></span>
        <b>{format(r[metric.id],metric.decimals)}</b></div>
        <div className="bar-track"><div style={{width:r[metric.id]!/max*100+'%'}}/></div>
      </div>
    </Link>)}</div>;
}

function Distribution({values}:{values:number[]}){
  if(!values.length)return null;
  const sorted=[...values].sort((a,b)=>a-b);
  const max=sorted[sorted.length-1];
  const step=Math.ceil(sorted.length/16);
  const bars=[];
  for(let i=0;i<sorted.length;i+=step){
    const bucket=sorted.slice(i,i+step);
    bars.push(bucket.reduce((a,b)=>a+b,0)/bucket.length);
  }
  const label='ค่ารายเขตเรียงจากน้อยไปมาก '+format(sorted[0],1)+' ถึง '+format(max,1)+' · แท่งแสดงค่าเฉลี่ยกลุ่มละไม่เกิน '+step+' เขต';
  return <svg className="distribution" viewBox="0 0 80 34" role="img" aria-label={label}>
    <title>{label}</title>
    {bars.map((value,i)=>{
      const height=max?value/max*32:0;
      return <rect key={i} x={80-(bars.length-i)*5} y={33-height} width={3.6} height={height} rx={1.6}
        opacity={.32+.68*(i+1)/bars.length}/>;
    })}
  </svg>;
}

function CityStats({rows}:{rows:District[]}){
  const sum=(key:'population_total'|'area_km2'|'transit_station_count'|'healthcare_facility_count')=>
    !rows.length||rows.some(r=>r[key]==null)?null:rows.reduce((total,r)=>total+r[key]!,0);
  const area=sum('area_km2'),population=sum('population_total');
  const cards=[
    ['population_total','ประชากรทะเบียน',population,'คน · '+rows.length+' เขต',Users],
    ['population_density','ความหนาแน่น',area&&population!=null?population/area:null,'คน / ตร.กม.',Layers],
    ['transit_station_count','สถานีรถไฟฟ้า',sum('transit_station_count'),'รายการแยกตามสาย',TrainFront],
    ['healthcare_facility_count','ศูนย์บริการสาธารณสุข',sum('healthcare_facility_count'),'แห่ง',HeartPulse],
  ] as const;
  return <div className="city-stats" title="กราฟแท่งแสดงการกระจายค่ารายเขตจากน้อยไปมาก">{cards.map(([key,label,total,unit,Icon])=>
    <article key={key} className="stat">
      <div><i><Icon size={18}/></i>{label}</div>
      <strong>{format(total)}</strong>
      <small>{unit}</small>
      <Distribution values={rows.flatMap(r=>r[key]==null?[]:[r[key]])}/>
    </article>)}</div>;
}

function Picker({icon,children}:{icon:ReactNode;children:ReactNode}){
  return <div className="city-picker">{icon}{children}<ChevronDown size={15}/></div>;
}

export function Overview({rows,metrics,geometry,datasets}:{rows:District[];metrics:Metric[];geometry:GeoData;datasets:Dataset[]}){
  const flow=useFlow();
  const {params,update}=flow;
  const {zone,setZone}=useZone();
  const analysis=useDistrictAnalysis(rows,zone,flow);
  const {scoped,codes,filtering,editing,draft}=analysis;
  const joined=params.get('view')==='linked';
  const preview=scoped.find(r=>r.district_code===(analysis.hovered||(!editing&&analysis.focused)));
  const summary=draft?scoped.filter(r=>draft.has(r.district_code)):scoped;
  const validCoverage=summary.filter(r=>r.transit_coverage!=null);
  const population=summary.some(r=>r.population_total==null)?null:summary.reduce((n,r)=>n+r.population_total!,0);
  const coverage=validCoverage.length?validCoverage.reduce((n,r)=>n+r.transit_coverage!,0)/validCoverage.length:null;
  const bottom=params.get('rank')==='bottom';
  const metric=metrics.find(m=>m.id===params.get('metric'))||metrics[0];
  const [extra,setExtra]=useState<'table'|'ranking'|null>(null);
  const filters=useRef<HTMLDivElement>(null);
  const map=useRef<HTMLDivElement>(null),chart=useRef<HTMLDivElement>(null),details=useRef<HTMLDivElement>(null);
  const [active,setActive]=useState('map');
  useEffect(()=>{
    function trackSection(){
      const threshold=(filters.current?.getBoundingClientRect().bottom??0)+48;
      if(joined && details.current && details.current.getBoundingClientRect().top<=threshold)setActive('table');
      else if(chart.current && chart.current.getBoundingClientRect().top<=threshold)setActive('chart');
      else if(extra && details.current && details.current.getBoundingClientRect().top<=threshold)setActive(extra);
      else setActive('map');
    }
    trackSection();
    window.addEventListener('scroll',trackSection,{passive:true});
    window.addEventListener('resize',trackSection);
    return ()=>{
      window.removeEventListener('scroll',trackSection);
      window.removeEventListener('resize',trackSection);
    };
  },[extra,joined]);
  function reveal(element:HTMLElement|null){
    element?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  function toggleLinked(){
    update({view:joined?null:'linked'});
    setExtra(null);
    requestAnimationFrame(()=>reveal(map.current));
  }
  function openExtra(view:'table'|'ranking'){
    if(joined&&view==='ranking')update({view:null});
    setExtra(view);
    requestAnimationFrame(()=>reveal(details.current));
  }
  const direction=<div className="rank-tabs" role="group" aria-label="ทิศทางอันดับ">
    <button aria-pressed={!bottom} onClick={()=>update({rank:null})}>สูงสุด 5 อันดับ</button>
    <button aria-pressed={bottom} onClick={()=>update({rank:'bottom'})}>ต่ำสุด 5 อันดับ</button>
  </div>;
  return <LinkedDistricts.Provider value={analysis}><div className={'overview'+(joined?' joined':'')}>
    <div className="city-heading">
      <div><h1>มองกรุงเทพฯ ผ่านข้อมูล</h1>
        <p>{zone||'กรุงเทพมหานคร'} · {summary.length} เขต <span/> ประชากรทะเบียน ธ.ค. 2568</p>
      </div>
      <Link to="/districts" className="button primary">สำรวจรายเขต <ArrowUpRight size={17}/></Link>
    </div>
    <CityStats rows={summary}/>
    <div ref={filters} className="city-filters">
      <div className="view-links" role="group" aria-label="ไปยังมุมมอง">
        <button className="join-views" onClick={toggleLinked} aria-pressed={joined}><Columns2 size={17}/>ดูพร้อมกัน</button>
        <button aria-pressed={!joined&&active==='map'} onClick={()=>reveal(map.current)}><Map size={17}/>แผนที่</button>
        <button aria-pressed={!joined&&active==='chart'} onClick={()=>reveal(chart.current)}><ChartScatter size={17}/>กราฟ</button>
        <button aria-pressed={active==='table'} onClick={()=>openExtra('table')}><Table2 size={17}/>ตาราง</button>
        <button aria-pressed={active==='ranking'} onClick={()=>openExtra('ranking')}><ListOrdered size={17}/>อันดับ</button>
      </div>
      <div className="city-controls">
        <Picker icon={<Layers size={16}/>}>
          <select aria-label="กลุ่มเขต" value={zone} onChange={e=>{analysis.cancel();setZone(e.target.value);}}>
            <option value="">ทั้งหมด 50 เขต</option>{zones.map(z=><option key={z}>{z}</option>)}
          </select>
        </Picker>
        <Picker icon={<ChartNoAxesColumn size={16}/>}>
          <select aria-label="ตัวชี้วัด" value={metric.id} onChange={e=>update({metric:e.target.value})}>
            {metrics.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </Picker>
        <button className="reset-city" aria-label="รีเซ็ตตัวกรอง" title="รีเซ็ตตัวกรอง"
          onClick={()=>{analysis.cancel();update({zone:null,metric:null,district:null,rank:null,sort:null,dir:null,brush:null,pick:null});}}><RotateCcw size={16}/></button>
      </div>
      <div className="link-strip">
        <div className="linked-readout" aria-live="polite">
          {preview?<><b>{preview.name_th}</b><span>{format(preview.population_density)} คน/ตร.กม.</span>
            <span>ใกล้รถไฟฟ้า {format(preview.transit_coverage,1)}{preview.transit_coverage!=null?'%':''}</span></>
          :<><b>{editing?'กำลังเลือก':filtering?'กรองแล้ว':'แสดง'} {summary.length} / {analysis.base.length} เขต</b>
            {summary.length>0&&<>
              <span>ประชากร {format(population)} คน</span>
              <span title="ค่าเฉลี่ยรายเขตแบบไม่ถ่วงน้ำหนัก เฉพาะเขตที่มีข้อมูล">พื้นที่ใกล้รถไฟฟ้าเฉลี่ย {format(coverage,1)}{coverage!=null?'%':''}</span>
            </>}</>}
        </div>
        <div className="link-actions">
          {draft?<><button onClick={analysis.cancel}>ยกเลิก</button>
            <button className="primary" onClick={analysis.apply} disabled={!draft.size}><Check size={15}/>กรอง {draft.size} เขต</button></>
          :<>{filtering&&<button onClick={analysis.clear}><X size={14}/>ล้างชุดกรอง</button>}
            <button onClick={analysis.begin}><ListChecks size={16}/>{filtering?'แก้ไขชุดเขต':'เลือกหลายเขต'}</button></>}
        </div>
      </div>
    </div>
    <div className="linked-layout">
    <div ref={map} className="city-map-section">
      <ExploreMap geometry={geometry} rows={rows} metric={metric} visibleCodes={codes}>
        <aside className="panel rank-panel">
          <div className="rank-heading"><h2>อันดับเขต</h2><ListOrdered size={19}/></div>
          <div className="rank-caption">{metric.label} · {metric.unit}</div>
          {direction}
          <Ranking rows={scoped} metric={metric} bottom={bottom}/>
          <button className="rank-more" onClick={()=>openExtra('ranking')}>ดูอันดับทั้งหมด {scoped.filter(r=>r[metric.id]!=null).length} เขต <ArrowRight size={16}/></button>
        </aside>
      </ExploreMap>
      <Sources metric={metric} datasets={datasets}/>
    </div>
    <div ref={details} className="linked-table">
      {(extra||joined)&&<section className="panel city-extra">
        <div className="rank-heading"><h2>{joined||extra==='table'?'ตารางรายเขต':'อันดับทุกเขต'} · {metric.label} ({metric.unit})</h2>
          {!joined&&<button onClick={()=>{setExtra(null);reveal(map.current);}}>ปิด ×</button>}</div>
        {joined||extra==='table'?<DistrictTable rows={scoped} metric={metric}/>:<>
          <button onClick={()=>update({rank:bottom?null:'bottom'})}>{bottom?'น้อยไปมาก ↑':'มากไปน้อย ↓'}</button>
          <p className="muted">ค่าต่ำไม่ได้แปลว่าแย่กว่า · ค่าเท่ากันเรียงตามรหัสเขต · เว้นเขตที่ไม่มีข้อมูล</p>
          <Ranking rows={scoped} metric={metric} limit={scoped.length} bottom={bottom}/>
        </>}
      </section>}
    </div>
    <div ref={chart} className="linked-chart"><DensityTransitChart rows={rows} visibleCodes={codes} datasets={datasets}/></div>
    </div>
    <div className="city-links">
      <Link to="/districts?metric=population_density">ประชากรและเมือง <ArrowUpRight size={15}/></Link>
      <Link to="/districts?metric=transit_coverage">การเข้าถึงขนส่ง <ArrowUpRight size={15}/></Link>
      <Link to="/districts?metric=risk_location_count">จุดน้ำท่วมปี 2565 <ArrowUpRight size={15}/></Link>
    </div>
  </div></LinkedDistricts.Provider>;
}
