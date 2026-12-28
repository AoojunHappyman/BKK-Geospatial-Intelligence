import {useEffect,useRef,useState,useLayoutEffect} from 'react';
import {useLinkedDistricts} from './LinkedDistricts';
import {RotateCcw,Maximize,Minimize,MapPin} from 'lucide-react';
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import type {GeoJSONSource,ExpressionSpecification} from 'maplibre-gl';
import type {GeoData,District,Metric} from './types';
import {format} from './types';
import 'maplibre-gl/dist/maplibre-gl.css';
maplibregl.setWorkerUrl(workerUrl);

const colors=['#c1e7d4','#81d1b1','#3bb396','#11816e','#075146'];
function districtColor(max:number):ExpressionSpecification{
 return ['case',['==',['get','value'],null],'#d8d8df',
   ['interpolate',['linear'],['get','value'],0,colors[0],max*.25,colors[1],max*.5,colors[2],max*.75,colors[3],max,colors[4]]];
}
const bangkokBounds:maplibregl.LngLatBoundsLike=[[100.32,13.48],[100.97,13.96]];
const motionDuration=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:450;
// Thai labels are rasterized locally at 2x then collision-placed by a symbol layer.
// This avoids a remote glyph server and preserves Thai shaping via the browser.
function labelImage(name:string){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')!;
 ctx.font='600 26px Tahoma, sans-serif';canvas.width=Math.ceil(ctx.measureText(name).width)+16;canvas.height=50;
 ctx.font='600 26px Tahoma, sans-serif';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=6;ctx.strokeStyle='#fff';ctx.strokeText(name,8,25);ctx.fillStyle='#173c32';ctx.fillText(name,8,25);
 return ctx.getImageData(0,0,canvas.width,canvas.height);
}
export function CityMap({geometry,rows,metric,selected,onSelect,points,focusSelected=true,focusPoint,visibleCodes}:{geometry:GeoData;rows:District[];metric:Metric;selected?:string;onSelect:(id:string)=>void;points?:GeoData|null;focusSelected?:boolean;focusPoint?:GeoData['features'][number]|null;visibleCodes?:string[]}){
 const container=useRef<HTMLDivElement>(null),mapRef=useRef<maplibregl.Map|null>(null);
 const linked=useLinkedDistricts();
 const notifyHover=linked?.hover;
 const cityView=useRef(true);
 const popupRef=useRef<maplibregl.Popup|null>(null);
 const latest=useRef({rows,metric,onSelect,visibleCodes});latest.current={rows,metric,onSelect,visibleCodes};
 const [ready,setReady]=useState(false),[error,setError]=useState(''),[hover,setHover]=useState<{row:District;x:number;y:number}|null>(null);
 const localCode=hover?.row.district_code;
 useEffect(()=>{
   if(!localCode||!notifyHover)return;
   notifyHover(localCode);
   return ()=>notifyHover(previous=>previous===localCode?null:previous);
 },[localCode,notifyHover]);
 const tooltipRef=useRef<HTMLDivElement>(null);const [tooltipPosition,setTooltipPosition]=useState({left:0,top:0});
 const [contextError,setContextError]=useState(false);
 const [is3D,setIs3D]=useState(false);
 const shellRef=useRef<HTMLDivElement>(null);
 const [fullscreen,setFullscreen]=useState(false),[showLabels,setShowLabels]=useState(true);
 useEffect(()=>{const sync=()=>setFullscreen(document.fullscreenElement===shellRef.current);document.addEventListener('fullscreenchange',sync);return()=>document.removeEventListener('fullscreenchange',sync);},[]);
 useEffect(()=>{if(ready&&mapRef.current?.getLayer('district-labels'))mapRef.current.setLayoutProperty('district-labels','visibility',showLabels?'visible':'none');},[ready,showLabels]);
 useLayoutEffect(()=>{if(!hover||!container.current||!tooltipRef.current)return;const w=container.current.clientWidth,h=container.current.clientHeight;const box=tooltipRef.current.getBoundingClientRect();setTooltipPosition({left:Math.max(8,Math.min(hover.x+16,w-box.width-8)),top:Math.max(8,hover.y+18+box.height<h?hover.y+18:hover.y-box.height-12)});},[hover,metric]);
 useEffect(()=>{const dismiss=(event:KeyboardEvent)=>{if(event.key==='Escape')setHover(null);};window.addEventListener('keydown',dismiss);return()=>window.removeEventListener('keydown',dismiss);},[]);
 const values=rows.map(r=>r[metric.id]).filter((v):v is number=>v!=null), max=Math.max(...values,1);
 const mean=values.length?values.reduce((sum,v)=>sum+v,0)/values.length:null;
 const difference=hover&&mean!==null&&hover.row[metric.id]!==null?hover.row[metric.id]!-mean:null;
 useEffect(()=>{
  if(!container.current)return;
  let map:maplibregl.Map;
  try{map=new maplibregl.Map({container:container.current,style:{version:8,sources:{},layers:[{id:'background',type:'background',paint:{'background-color':document.documentElement.dataset.theme==='dark'?'#14231d':'#eef3f2'}}]},center:[100.62,13.78],zoom:9.5,minZoom:8,maxZoom:16,trackResize:false,renderWorldCopies:false,attributionControl:false});}
  catch{setError('อุปกรณ์นี้ไม่รองรับแผนที่ WebGL ใช้ตารางรายเขตด้านล่างแทนได้');return;}
  mapRef.current=map;
  // Allow just enough room around Bangkok to fit the city in tall or wide containers.
  function constrainView(){
    const {clientWidth:w,clientHeight:h}=map.getContainer();
    const scale=Math.min((w-70)/.65,(h-70)/.48);
    if(scale<=0)return;
    const dx=Math.max(.395,w/(2*scale)),dy=Math.max(.325,h/(2*scale));
    map.setMaxBounds([[100.645-dx,13.72-dy],[100.645+dx,13.72+dy]]);
  }
  constrainView();
  map.on('movestart',e=>{if(e.originalEvent)cityView.current=false;});
  const applyTheme=()=>{if(!map.isStyleLoaded())return;const dark=document.documentElement.dataset.theme==='dark';map.setPaintProperty('background','background-color',dark?'#14231d':'#eef3f2');if(map.getLayer('district-line'))map.setPaintProperty('district-line','line-color',dark?'#23392f':'#fff');};
  const themeObserver=new MutationObserver(applyTheme);themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  map.on('load',applyTheme);
  map.on('movestart',()=>{setHover(null);if(container.current)delete container.current.dataset.renderedDistricts;});
  map.on('error',e=>{if('sourceId' in e&&e.sourceId==='river'){setContextError(true);return;}setError('โหลดแผนที่ไม่สำเร็จ กรุณาโหลดหน้าใหม่ หรือใช้ตารางรายเขต');});
  map.on('idle',()=>{if(container.current&&map.getLayer('district-fill')){container.current.dataset.renderedDistricts=String(new Set(map.queryRenderedFeatures({layers:['district-fill']}).map(f=>f.properties?.district_code)).size);container.current.dataset.renderedLabels=String(map.queryRenderedFeatures({layers:['district-labels']}).length);container.current.dataset.renderedRiver=String(map.queryRenderedFeatures({layers:['river-line']}).length);container.current.dataset.zoom=String(map.getZoom());}});
  map.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-right');
  map.addControl(new maplibregl.AttributionControl({compact:true,customAttribution:'ขอบเขต © กรุงเทพมหานคร | แนวแม่น้ำและพิกัดสถานีบางส่วน © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'}),'bottom-right');
  map.on('load',()=>{
   map.addSource('districts',{type:'geojson',data:geometry,promoteId:'district_code'});
   map.addLayer({id:'district-fill',type:'fill',source:'districts',paint:{'fill-color':'#7db395','fill-opacity':0.93}});
   map.addSource('river',{type:'geojson',data:'/context/chao-phraya.geojson'});
   map.addLayer({id:'river-casing',type:'line',source:'river',paint:{'line-color':'#effaff','line-width':['interpolate',['linear'],['zoom'],8,3,13,9]}});
   map.addLayer({id:'river-line',type:'line',source:'river',paint:{'line-color':'#287eae','line-width':['interpolate',['linear'],['zoom'],8,1.5,13,5]}});
   map.addLayer({id:'district-line',type:'line',source:'districts',paint:{'line-color':document.documentElement.dataset.theme==='dark'?'#23392f':'#fff','line-width':1.2}});
   map.addLayer({id:'selected-line',type:'line',source:'districts',filter:['==',['get','district_code'],''],paint:{'line-color':'#2563eb','line-width':3}});
   map.addLayer({id:'district-3d',type:'fill-extrusion',source:'districts',layout:{visibility:'none'},paint:{'fill-extrusion-color':'#7db395','fill-extrusion-height':0,'fill-extrusion-opacity':0.88,'fill-extrusion-vertical-gradient':false}});
   map.addLayer({id:'picked-line',type:'line',source:'districts',filter:false,paint:{'line-color':'#2861d6','line-width':3}});
   map.addLayer({id:'linked-line',type:'line',source:'districts',filter:false,paint:{'line-color':'#f97316','line-width':4}});
   map.addSource('points',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
   map.addLayer({id:'point-circles',type:'circle',source:'points',paint:{'circle-radius':4,'circle-color':'#dd6b3e','circle-stroke-color':'#fff','circle-stroke-width':1.3}});
   const labels:GeoData={type:'FeatureCollection',features:geometry.features.filter(f=>f.properties?.label_point).map(f=>({type:'Feature',geometry:f.properties!.label_point,properties:f.properties}))};
   for(const f of labels.features){map.addImage('name-'+f.properties!.district_code,labelImage(f.properties!.name_th),{pixelRatio:2});}
   map.addSource('district-labels',{type:'geojson',data:labels});
   map.addLayer({id:'district-labels',type:'symbol',source:'district-labels',minzoom:8,layout:{'icon-image':['concat','name-',['get','district_code']],'icon-allow-overlap':false,'icon-padding':5,'icon-size':['interpolate',['linear'],['zoom'],9,0.9,12,1.1]}});
   applyTheme();setReady(true);map.fitBounds(bangkokBounds,{padding:35,duration:0});
  });
  const districtAt=(point:maplibregl.Point)=>map.queryRenderedFeatures(point,{layers:['district-3d','district-fill']})[0]?.properties?.district_code;
  map.on('mousemove',e=>{if(!map.getLayer('district-3d'))return;const code=districtAt(e.point);const row=latest.current.rows.find(r=>r.district_code===code&&(!latest.current.visibleCodes||latest.current.visibleCodes.includes(code)));setHover(row?{row,x:e.point.x,y:e.point.y}:null);map.getCanvas().style.cursor=row?'pointer':'';});
  map.getCanvas().addEventListener('mouseleave',()=>setHover(null));
  map.on('click',e=>{if(!map.getLayer('district-3d')||map.queryRenderedFeatures(e.point,{layers:['point-circles']}).length)return;setHover(null);const code=districtAt(e.point);if(code&&(!latest.current.visibleCodes||latest.current.visibleCodes.includes(code)))latest.current.onSelect(code);});
  map.on('click','point-circles',e=>{const f=e.features?.[0];if(!f)return;const node=document.createElement('div');node.textContent=f.properties?.name;popupRef.current?.remove();popupRef.current=new maplibregl.Popup().setLngLat(e.lngLat).setDOMContent(node).addTo(map);});
  const resize=new ResizeObserver(()=>{
    const showingCity=cityView.current&&Boolean(map.getLayer('district-fill'));
    map.resize();
    constrainView();
    if(showingCity)map.fitBounds(bangkokBounds,{padding:35,pitch:map.getPitch(),duration:0});
  });resize.observe(container.current);
  return()=>{themeObserver.disconnect();resize.disconnect();map.remove();mapRef.current=null;};
 },[geometry]);
 useEffect(()=>{const map=mapRef.current;if(!ready||!map)return;
  const mapped={...geometry,features:geometry.features.map(f=>({...f,properties:{...f.properties,value:rows.find(r=>r.district_code===f.properties?.district_code)?.[metric.id]??null}}))};
  (map.getSource('districts') as GeoJSONSource).setData(mapped);
  map.setPaintProperty('district-fill','fill-color',districtColor(max));

  map.setPaintProperty('district-3d','fill-extrusion-height',['*',['/', ['max',0,['coalesce',['get','value'],0]],max],3000]);

  (map.getSource('points') as GeoJSONSource).setData(points||{type:'FeatureCollection',features:[]});
 },[ready,geometry,rows,metric,max,points]);
 useEffect(()=>{
  const map=mapRef.current;
  if(!ready||!map)return;
  map.setFilter('linked-line',['==',['get','district_code'],linked?.hovered??'']);
  map.setPaintProperty('district-3d','fill-extrusion-color',['case',
    ['==',['get','district_code'],linked?.hovered??''],'#f97316',
    ['in',['get','district_code'],['literal',Array.from(linked?.draft??[])]],'#2861d6',
    districtColor(max)]);
 },[ready,linked?.hovered,linked?.draft,max,metric]);
 useEffect(()=>{
  if(ready)mapRef.current?.setFilter('picked-line',['in',['get','district_code'],['literal',Array.from(linked?.draft??[])]]);
 },[ready,linked?.draft]);
 useEffect(()=>{const map=mapRef.current;if(!ready||!map||!focusSelected)return;
  const f=geometry.features.find(f=>f.properties?.district_code===selected);
  cityView.current=!f;
  if(!f||f.geometry.type==='GeometryCollection'){map.fitBounds([[100.32,13.48],[100.97,13.96]],{padding:35,duration:motionDuration()});return;}
  const bounds=new maplibregl.LngLatBounds();
  function walk(coords:unknown){if(!Array.isArray(coords))return;if(typeof coords[0]==='number'){bounds.extend([coords[0],coords[1] as number]);}else coords.forEach(walk);}
  walk(f.geometry.coordinates);map.fitBounds(bounds,{padding:60,maxZoom:13,duration:motionDuration()});
 },[selected,ready,geometry,focusSelected]);
 useEffect(()=>{const map=mapRef.current;if(!ready||!map)return;
  setHover(null);
  const filter:maplibregl.FilterSpecification|undefined=visibleCodes?['in',['get','district_code'],['literal',visibleCodes]]:undefined;
  map.setFilter('selected-line',['==',['get','district_code'],selected||'']);
  const selectionOpacity:ExpressionSpecification=['case',['==',['get','district_code'],selected||''],.98,selected ? .65 : .93];
  map.setPaintProperty('district-fill','fill-opacity',filter ? ['case',filter,selectionOpacity,.12] : selectionOpacity);
  map.setFilter('district-labels',filter||null);
  map.setFilter('district-3d',filter||null);
 },[ready,visibleCodes,selected]);
 useEffect(()=>{const map=mapRef.current;popupRef.current?.remove();if(!ready||!map||!focusPoint||focusPoint.geometry.type!=='Point'||!points?.features.some(f=>f.id===focusPoint.id))return;
  const coordinates=focusPoint.geometry.coordinates as [number,number];
  cityView.current=false;
  map.easeTo({center:coordinates,zoom:15,duration:motionDuration()});
  const node=document.createElement('div');node.textContent=String(focusPoint.properties?.name||'จุดที่เลือก');
  popupRef.current=new maplibregl.Popup({closeButton:true,closeOnClick:true}).setLngLat(coordinates).setDOMContent(node).addTo(map);
  return()=>{popupRef.current?.remove();};
 },[ready,focusPoint,points,selected]);
 useEffect(()=>{const map=mapRef.current;if(!ready||!map||!map.getLayer('district-3d'))return;setHover(null);map.setLayoutProperty('district-3d','visibility',is3D?'visible':'none');map.easeTo({pitch:is3D?50:0,bearing:0,duration:motionDuration()});},[ready,is3D]);
 return <div ref={shellRef} className="map-shell" data-mode={is3D?"3d":"2d"}><div className="map" data-linked={linked?.hovered??undefined} ref={container} role="region" aria-label="แผนที่ 50 เขตกรุงเทพมหานคร"/>
  <div className="map-tag"><span className="live-dot"/> BANGKOK <span>13.7563° N · 100.5018° E</span></div>
  <div className="map-tools" aria-label="เครื่องมือแผนที่">
   <div className="map-dimensions" role="group" aria-label="มิติแผนที่"><button disabled={!ready} aria-pressed={!is3D} onClick={()=>setIs3D(false)}>2D</button><button disabled={!ready} aria-pressed={is3D} onClick={()=>setIs3D(true)}>3D</button></div>
   <button disabled={!ready} aria-label="แสดงชื่อเขต" title="แสดง / ซ่อนชื่อเขต" aria-pressed={showLabels} onClick={()=>setShowLabels(v=>!v)}><MapPin size={17}/></button>
   <button disabled={!ready} aria-label="ดูครบ 50 เขต" title="คืนมุมมอง 50 เขต" onClick={()=>{cityView.current=true;setHover(null);mapRef.current?.fitBounds(bangkokBounds,{padding:35,pitch:is3D?50:0,bearing:0,duration:motionDuration()});}}><RotateCcw size={17}/></button>
   {document.fullscreenEnabled&&<button aria-label={fullscreen?'ออกจากเต็มหน้าจอ':'แผนที่เต็มหน้าจอ'} title={fullscreen?'ออกจากเต็มหน้าจอ':'เต็มหน้าจอ'} onClick={async()=>{try{if(fullscreen)await document.exitFullscreen();else await shellRef.current?.requestFullscreen();}catch{setError('เปิดเต็มหน้าจอไม่ได้ กรุณาลองอีกครั้ง');}}}>{fullscreen?<Minimize size={17}/>:<Maximize size={17}/>}</button>}
  </div>
  {error&&<div role="alert" className="map-error">{error}</div>}
  {hover&&<div ref={tooltipRef} role="tooltip" className="map-hover" style={tooltipPosition}><small>{hover.row.name_en}</small><strong>{hover.row.name_th}</strong><span>{format(hover.row[metric.id],metric.decimals)} <small>{metric.unit}</small></span><p>ค่าเฉลี่ยรายเขต {format(mean,metric.decimals)} {metric.unit}</p><p>{difference===null?'ไม่มีข้อมูลเปรียบเทียบ':difference===0?'เท่ากับค่าเฉลี่ย':`${difference>0?'สูงกว่า':'ต่ำกว่า'}เฉลี่ย ${format(Math.abs(difference),metric.decimals)} ${metric.unit}`}</p><small>ไม่ถ่วงน้ำหนัก · {values.length} เขตที่มีข้อมูล</small></div>}

  {contextError&&<div className="map-context-warning" role="status">โหลดแนวแม่น้ำไม่สำเร็จ</div>}
  <div className="map-legend"><strong>{metric.label}</strong><div className="gradient"/><div className="legend-values"><span>0</span><span>{format(max,metric.decimals)} {metric.unit}</span></div><small>{is3D?"สีเข้มและยกสูง = ค่ามาก":"สีเข้ม = ค่ามาก"} · คลิกเขตเพื่อดูรายละเอียด</small>{is3D&&<small className="map-height-note">ความสูงเทียบค่าสูงสุดของตัวชี้วัด ไม่ใช่ความสูงภูมิประเทศ · ไม่มีข้อมูล = สีเทาและไม่ยกสูง</small>}<div className="legend-context"><span><i className="missing-swatch"/> ไม่มีข้อมูล</span><span><i className="river-swatch"/> เจ้าพระยา</span></div></div>
  {visibleCodes&&visibleCodes.length<50&&<div className="map-filter-note">เน้น {visibleCodes.length} เขตตามตัวกรอง · สีจาง = นอกตัวกรอง</div>}
  <div className="north">N<span>↑</span></div>
 </div>;
}
