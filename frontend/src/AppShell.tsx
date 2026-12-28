import {useEffect, useRef, useState, type ReactNode} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';
import {ArrowUpRight, ChevronRight, Database, GitCompareArrows, Heart, LayoutGrid,
  Map, MapPin, Menu, PanelLeftClose, PanelLeftOpen, Search, SlidersHorizontal, X} from 'lucide-react';
import {ComparisonTray, Link, NavLink, ShareButton, useFlow} from './ExploreFlow';
import {ThemeToggle} from './ThemeToggle';
import {useSaved} from './DecisionSupport';

const navigation = [
  ['/', 'ภาพรวม', LayoutGrid],
  ['/districts', 'สำรวจรายเขต', Map],
  ['/find', 'ค้นหาเขตที่เหมาะ', SlidersHorizontal],
  ['/compare', 'เปรียบเทียบ', GitCompareArrows],
  ['/saved', 'เขตที่บันทึก', Heart],
  ['/data', 'ข้อมูลและแหล่งที่มา', Database],
] as const;

function DistrictSearch(){
  const {rows, params} = useFlow();
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const normalize=(text:string)=>text.toLowerCase().replace(/^เขต/, '').replace(/[\s-]/g,'');
  const term = normalize(value);
  // The source spells Pathum Wan as “Parthum Wan”. Accept both names.
  const matches = rows.filter(r=>[r.name_th,normalize(r.name_en),r.district_code,...(r.district_code==='1007'?['pathumwan']:[])].some(v=>v.includes(term)))
    .sort((a,b)=>Number(b.name_th.startsWith(term))-Number(a.name_th.startsWith(term))||a.name_th.localeCompare(b.name_th,'th'));
  const active = matches[index];
  const expanded = open && rows.length > 0;
  useEffect(()=>{
    function shortcut(e:KeyboardEvent){
      if(!document.querySelector('dialog[open]')&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
        setOpen(true);
      }
    }
    window.addEventListener('keydown',shortcut);
    return ()=>window.removeEventListener('keydown',shortcut);
  },[]);
  useEffect(()=>{
    if(expanded)document.getElementById('result-'+active?.district_code)?.scrollIntoView({block:'nearest'});
  },[active,expanded]);
  function choose(id:string){
    const next = new URLSearchParams(params);
    next.set('district',id);
    if(!rows.some(r=>r.district_code===id&&r.zone===next.get('zone')))next.delete('zone');
    next.delete('q');
    next.delete('brush');
    next.delete('pick');
    setOpen(false);
    setValue('');
    setIndex(0);
    input.current?.blur();
    navigate('/?'+next,{state:{fromSearch:true}});
  }
  return <div className="district-search" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false);}}>
    <Search size={18}/>
    <input ref={input} type="text" role="combobox" autoComplete="off" aria-label="ค้นหาเขตทั่วกรุงเทพฯ"
      placeholder="ค้นหาเขต / รหัสเขต" aria-expanded={expanded} aria-controls="district-results"
      aria-autocomplete="list" aria-activedescendant={expanded&&active?'result-'+active.district_code:undefined}
      value={value} onFocus={()=>setOpen(true)} onClick={()=>setOpen(true)}
      onChange={e=>{setValue(e.target.value);setIndex(0);setOpen(true);}}
      onKeyDown={e=>{
        if(e.nativeEvent.isComposing)return;
        if(e.key==='Escape'){setOpen(false);input.current?.blur();}
        if(e.key==='Enter'&&expanded&&active)choose(active.district_code);
        if(['ArrowDown','ArrowUp'].includes(e.key)&&matches.length){
          e.preventDefault();setOpen(true);
          setIndex((index+(e.key==='ArrowDown'?1:-1)+matches.length)%matches.length);
        }
      }}/>
    {value?<button aria-label="ล้างช่องค้นหา" onMouseDown={e=>e.preventDefault()} onClick={()=>{setValue('');setIndex(0);input.current?.focus();}}><X size={16}/></button>:<kbd>Ctrl K</kbd>}
    {expanded&&<div id="district-results" role="listbox" aria-label="ผลการค้นหาเขต">
      {matches.map((r,i)=><div key={r.district_code} id={'result-'+r.district_code} role="option"
        aria-selected={index===i} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(r.district_code)}>
        <MapPin size={16}/><span>{r.name_th} <small>{r.name_en}</small></span><small>{r.district_code}</small>
      </div>)}
      {!matches.length&&<p>ไม่พบเขตที่ตรงกับคำค้น</p>}
    </div>}
  </div>;
}

export function AppShell({ready, error, children}:{ready:boolean;error:boolean;children:ReactNode}){
  const {pathname,state} = useLocation();
  const {selected,rows} = useFlow();
  const saved = useSaved().filter(id=>rows.some(r=>r.district_code===id));
  const [collapsed,setCollapsed] = useState(()=>{
    try{return localStorage.getItem('bkk-sidebar')==='compact';}catch{return false;}
  });
  const drawer=useRef<HTMLDialogElement>(null);
  const title=navigation.find(([path])=>path===pathname)?.[1] ??
    (pathname==='/tradeoffs'?'สรุปข้อแลกเปลี่ยน':rows.find(r=>pathname==='/district/'+r.district_code)?.name_th||'รายเขต');
  useEffect(()=>{
    if(state?.fromSearch){
      const target=matchMedia('(max-width:810px)').matches?'.district-preview':'.explore-layout';
      document.querySelector(target)?.scrollIntoView({block:'start'});
    }
  },[state,ready]);
  useEffect(()=>{
    if(!state?.fromSearch)window.scrollTo(0,0);
    drawer.current?.close();
  },[pathname]);
  useEffect(()=>{
    const large=matchMedia('(min-width:1031px)');
    const close=()=>{if(large.matches)drawer.current?.close();};
    large.addEventListener('change',close);
    return ()=>large.removeEventListener('change',close);
  },[]);
  function toggle(){
    setCollapsed(!collapsed);
    try{localStorage.setItem('bkk-sidebar',collapsed?'wide':'compact');}catch{/* session-only */}
  }
  const sidebar=<>
    <Link to="/" className="city-brand" aria-label="BKK Geospatial Intelligence" onClick={()=>drawer.current?.close()}>
      <svg width="38" height="38" viewBox="0 0 40 40" aria-hidden="true">
        <path fill="#67cfab" d="M2 27L20 17L38 27L20 37Z"/>
        <path fill="#103c35" d="M2 24L20 14L38 24L20 34Z"/>
        <path fill="#98e5b8" d="M2 20L20 10L38 20L20 30Z"/>
        <path fill="#103c35" d="M2 17L20 7L38 17L20 27Z"/>
        <path fill="#daffb7" d="M2 13L20 3L38 13L20 23Z"/>
      </svg>
      <span>BKK<small>Geospatial Intelligence</small></span>
    </Link>
    <nav aria-label="เมนูหลัก">{navigation.map(([path,label,Icon],i)=>{
      const count = path==='/saved'?saved.length:path==='/compare'?selected.length:0;
      return <div key={path}>
        {(i===0||i===3)&&<div className="nav-label">{i===0?'สำรวจเมือง':'พื้นที่ทำงาน'}</div>}
        <NavLink to={path} end={path==='/'} aria-label={label} title={label} onClick={()=>drawer.current?.close()}>
          <Icon size={19}/><span>{label}</span>{count>0&&<b>{count}</b>}
        </NavLink>
      </div>;
    })}</nav>
    <div className="rail-bottom">
      <div className="city-art" aria-hidden="true"/>
      <div className="data-state"><i className={error?'offline':ready?'online':''}/>{error?'เชื่อมต่อข้อมูลไม่ได้':ready?'ข้อมูลจากแหล่งสาธารณะ':'กำลังโหลดข้อมูล'}</div>
      <button className="collapse-rail" onClick={toggle} title={collapsed?'ขยายเมนู':'ย่อเมนู'} aria-label={collapsed?'ขยายเมนู':'ย่อเมนู'} aria-expanded={!collapsed}>
        {collapsed?<PanelLeftOpen size={19}/>:<PanelLeftClose size={19}/>}<span>ย่อเมนู</span>
      </button>
    </div>
  </>;
  return <div className={'city-shell'+(collapsed?' compact':'')}>
    <aside className="city-rail">{sidebar}</aside>
    <dialog className="city-drawer" ref={drawer} onClick={e=>{if(e.target===drawer.current)drawer.current.close();}} aria-label="เมนูนำทาง">
      <div className="rail-content"><button className="close-drawer" onClick={()=>drawer.current?.close()} aria-label="ปิดเมนู"><X size={19}/></button>{sidebar}</div>
    </dialog>
    <div className="workspace">
      <header className="city-header">
        <button className="menu-trigger" aria-label="เปิดเมนู" onClick={()=>drawer.current?.showModal()}><Menu size={22}/></button>
        <div className="breadcrumb"><MapPin size={17}/>กรุงเทพมหานคร<ChevronRight size={15}/><b>{title}</b></div>
        <DistrictSearch/>
        <ThemeToggle/><ShareButton/>
      </header>
      <main>{children}</main>
      <footer className="page-footer"><span>BKK GEOSPATIAL INTELLIGENCE</span>
        <a href="https://aoojunhappyman.github.io/My-Profile/" target="_blank" rel="noopener noreferrer">Built by Pattanachai Sawetbunchoed <ArrowUpRight size={13}/></a>
        <Link to="/data">แหล่งข้อมูลและวิธีวิเคราะห์ <ArrowUpRight size={13}/></Link>
      </footer>
      {ready&&<ComparisonTray/>}
    </div>
  </div>;
}
