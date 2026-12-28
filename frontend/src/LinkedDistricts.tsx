import {createContext, useContext, useEffect, useMemo, useState} from 'react';
import type {District} from './types';
import type {useFlow} from './ExploreFlow';

export type Point = District & {population_density:number;transit_coverage:number};
export const hasValues=(row:District):row is Point=>
  Number.isFinite(row.population_density)&&Number.isFinite(row.transit_coverage);

export type Bounds = [number,number,number,number]; // min/max coverage, min/max density
export function inside(row:District,[west,east,low,high]:Bounds){
  return hasValues(row)&&row.transit_coverage>=west&&row.transit_coverage<=east
    &&row.population_density>=low&&row.population_density<=high;
}

function parseBounds(raw:string|null):Bounds|null{
  if(!raw||!/^\d+(?:\.\d+)?(?:,\d+(?:\.\d+)?){3}$/.test(raw))return null;
  const [a,b,c,d]=raw.split(',').map(Number);
  return a<b&&b<=100&&c<d&&Number.isFinite(d)?[a,b,c,d]:null;
}

export function useDistrictAnalysis(rows:District[],zone:string,{params,update}:ReturnType<typeof useFlow>){
  const brush=params.get('brush'),pick=params.get('pick');
  const bounds=useMemo(()=>parseBounds(brush),[brush]);
  const ids=useMemo(()=>{
    const tokens=new Set(pick?.split(','));
    const valid=rows.filter(r=>tokens.has(r.district_code)).map(r=>r.district_code);
    return valid.length?new Set(valid):null;
  },[pick,rows]);
  const base=useMemo(()=>rows.filter(r=>!zone||r.zone===zone),[rows,zone]);
  const filtered=useMemo(()=>base.filter(r=>bounds?inside(r,bounds):!ids||ids.has(r.district_code)),[base,bounds,ids]);
  const filtering=Boolean(bounds||ids);
  const [draft,setDraft]=useState<Set<string>|null>(null);
  const [hovered,hover]=useState<string|null>(null);
  const editing=draft!==null;
  const scoped=editing?base:filtered;
  const codes=useMemo(()=>scoped.map(r=>r.district_code),[scoped]);
  const current=params.get('district');
  const focused=current&&codes.includes(current)?current:null;
  useEffect(()=>{
    setDraft(null);
  },[zone,brush,pick]);
  useEffect(()=>hover(null),[params]);
  useEffect(()=>{
    function dismiss(e:KeyboardEvent){
      if(e.key==='Escape'){hover(null);setDraft(null);}
    }
    window.addEventListener('keydown',dismiss);
    return ()=>window.removeEventListener('keydown',dismiss);
  },[]);
  function toggle(id:string){
    setDraft(previous=>{
      if(!previous)return null;
      const next=new Set(previous);
      if(!next.delete(id))next.add(id);
      return next;
    });
  }
  function commit(box:Bounds|null,selection:Set<string>|null=null){
    const keep=base.find(r=>r.district_code===current);
    const valid=keep&&(box?inside(keep,box):!selection||selection.has(keep.district_code));
    setDraft(null);
    hover(null);
    update({brush:box?.join(',')||null,pick:selection?[...selection].sort().join(','):null,district:valid?current:null});
  }
  function choose(id:string){
    if(editing){toggle(id);return;}
    if(!id||codes.includes(id)){
      hover(null);
      update({district:id||null});
    }
  }
  function events(id:string){
    const start=()=>hover(id);
    const end=()=>hover(old=>old===id?null:old);
    return {'data-linked':id===hovered||undefined,'data-focused':id===focused||undefined,
      'data-picked':draft?.has(id)||undefined,onMouseEnter:start,onMouseLeave:end,onFocus:start,onBlur:end};
  }
  return {base,scoped,codes,filtering,focused,hovered,hover,events,choose,draft,editing,
    bounds:editing?null:bounds,begin:()=>setDraft(new Set(filtering?codes:[])),
    cancel:()=>setDraft(null),apply:()=>commit(null,draft),clear:()=>commit(null),brush:commit};
}

export const LinkedDistricts=createContext<ReturnType<typeof useDistrictAnalysis>|null>(null);
export const useLinkedDistricts=()=>useContext(LinkedDistricts);
