import {useEffect,useRef,useState,type PointerEvent as ReactPointer} from 'react';
import {BoxSelect, MousePointer2, SlidersHorizontal} from 'lucide-react';
import {inside, type Bounds, type Point, useLinkedDistricts} from './LinkedDistricts';
import {format} from './types';

type Position=[number,number];

export function useChartBrush(left:number,right:number,max:number,points:Point[]){
  const linked=useLinkedDistricts()!;
  const [enabled,setEnabled]=useState(false);
  const [drag,setDrag]=useState<Bounds|null>(null);
  const [form,setForm]=useState(false);
  const [error,setError]=useState('');
  const gesture=useRef<{id:number;origin:Position;client:Position}|null>(null);
  const suppress=useRef(false);
  const scope=linked.base;
  function cancel(){
    gesture.current=null;setDrag(null);setEnabled(false);setForm(false);setError('');
  }
  useEffect(()=>{
    cancel();
    function key(e:KeyboardEvent){if(e.key==='Escape')cancel();}
    window.addEventListener('keydown',key);
    return ()=>window.removeEventListener('keydown',key);
  },[scope,linked.editing,left]);
  function position(e:ReactPointer<SVGSVGElement>):Position{
    const svg=e.currentTarget;
    const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
    return [Math.max(0,Math.min(100,(pt.x-left)*100/(right-left))),
      Math.max(0,Math.min(max,(360-pt.y)*max/300))];
  }
  function rectangle(e:ReactPointer<SVGSVGElement>):Bounds|null{
    const start=gesture.current;
    if(!start||start.id!==e.pointerId)return null;
    const [x,y]=position(e),[x0,y0]=start.origin;
    const dx=Math.abs(e.clientX-start.client[0]),dy=Math.abs(e.clientY-start.client[1]);
    if(dx<4||dy<4)return null;
    const round=(v:number)=>Math.round(v*10000)/10000;
    return [round(Math.min(x,x0)),round(Math.max(x,x0)),round(Math.min(y,y0)),round(Math.max(y,y0))];
  }
  const handlers={
    onPointerDown(e:ReactPointer<SVGSVGElement>){
      suppress.current=false;
      if(linked.editing||!e.isPrimary||e.button!==0||(!enabled&&e.pointerType==='touch'))return;
      const svg=e.currentTarget;
      const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
      if(pt.y<40||pt.y>380)return;
      gesture.current={id:e.pointerId,origin:position(e),client:[e.clientX,e.clientY]};
      // Capture on the original target so a simple tap still clicks the point.
      (e.target as Element).setPointerCapture(e.pointerId);
    },
    onPointerMove(e:ReactPointer<SVGSVGElement>){
      if(!gesture.current)return;
      const bounds=rectangle(e);
      if(bounds){suppress.current=true;linked.hover(null);}
      setDrag(bounds);
    },
    onPointerUp(e:ReactPointer<SVGSVGElement>){
      if(gesture.current?.id!==e.pointerId)return;
      const box=rectangle(e);
      gesture.current=null;
      setDrag(null);
      if(!box||box[0]===box[1]||box[2]===box[3])return;
      suppress.current=true;
      linked.brush(box);
      setEnabled(false);
      setForm(false);
    },
    onPointerCancel:cancel,
    onLostPointerCapture(){gesture.current=null;setDrag(null);},
    onClickCapture(e:React.MouseEvent){
      if(suppress.current&&e.detail){e.stopPropagation();suppress.current=false;}
    },
  };
  const bounds=drag||linked.bounds;
  const count=bounds?points.filter(r=>inside(r,bounds)).length:0;
  const tools=<div className="brush-controls">
    <div className="brush-actions">
      <button aria-pressed={enabled} disabled={linked.editing||!points.length} onClick={()=>{setEnabled(!enabled);setForm(false);}}>
        {enabled?<MousePointer2 size={16}/>:<BoxSelect size={16}/>}{enabled?'หยุดลากกรอบ':'ลากกรอบเลือก'}</button>
      <button aria-expanded={form} disabled={linked.editing||!points.length} onClick={()=>{setForm(!form);setEnabled(false);setError('');}}>
        <SlidersHorizontal size={15}/>ระบุช่วง</button>
    </div>
    <span>{linked.editing?'เลือกจุดเพื่อเพิ่มหรือนำเขตออก':enabled?'ลากกรอบบนกราฟเพื่อกรองทุกมุมมอง':linked.bounds?'ลากกรอบใหม่เพื่อเปลี่ยนช่วง':'ลากเมาส์ หรือเปิดโหมดลากกรอบสำหรับจอสัมผัส'}</span>
    {form&&<form className="brush-form" onSubmit={e=>{
      e.preventDefault();
      const data=new FormData(e.currentTarget);
      const box=Array.from({length:4},(_,i)=>Number(data.get(String(i)))) as Bounds;
      if(box[0]>=box[1]||box[2]>=box[3]){setError('ค่าสูงสุดต้องมากกว่าค่าต่ำสุด');return;}
      linked.brush(box);cancel();
    }}>
      {['พื้นที่ใกล้รถไฟฟ้าต่ำสุด (%)','พื้นที่ใกล้รถไฟฟ้าสูงสุด (%)','ความหนาแน่นต่ำสุด (คน/ตร.กม.)','ความหนาแน่นสูงสุด (คน/ตร.กม.)'].map((label,i)=>
        <label key={i}>{label}<input name={String(i)} type="number" required step="0.0001" min="0" max={i<2?100:max} defaultValue={linked.bounds?.[i]??[0,100,0,max][i]}/></label>)}
      {error&&<span role="alert">{error}</span>}
      <button className="primary" type="submit">กรองตามช่วง</button>
    </form>}
  </div>;
  const range=bounds&&<div className="brush-range" aria-live="polite">
      <b>{count} เขต</b> · {format(bounds[0],2)}–{format(bounds[1],2)}% · {format(bounds[2],1)}–{format(bounds[3],1)} คน/ตร.กม.
      {!drag&&<button onClick={linked.clear}>ล้างกรอบ</button>}
    </div>;
  return {enabled,drag,bounds,tools,range,handlers};
}
