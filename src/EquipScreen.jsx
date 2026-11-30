/**
 * <EquipScreen /> – React port of the Unity "EquipButtonTimeline" Timeline (1920x1080 design canvas, scaled to fit its parent).
 * Plays once when mounted and holds its last frame. Up/Down moves the red selector between the three names, Esc calls onExit().
 *
 * assets = { bg:{src,cols,rows,frames,fps}, command:{src}, yen:{src}, equipcat:{src,cols,rows}, teto:{src} }
 * fonts  = { ui:'"Flap Jacks", sans-serif', wild:'"CC Wild Words", sans-serif' }
 *
 * Rotation note (checked against a Unity screenshot): the quaternion curve of "mask" and the euler curve of white_background_equip
 * are relative to the object's scene rotation; the euler curves of COMMAND_text / DESC_text are absolute.
 * Masks (MaskProjectionUI + UiShader) are done with clip-path: "mask" slab -> Background stars + EQUIP_cat (inside),
 * equip_cat_mask2 -> EQUIP_cat (1), the red cat (inside), white_background_equip rect -> EQUIP_cat (2) (inside),
 * black_background_equip rect -> white_background_equip (inside).
 */
import {useEffect,useRef,useState} from 'react';
import {W,H,evF,evQ,box,tf,WRAP,sheetPos,sheetStyle,rectPts,inside,active,stepFrame} from './unity';
import {SHAKE,noise} from './timeline';
import {EQ_DUR,EQ_CURVES as C,EQ_ACT,EQ_CAT_FRAMES} from './equipTimeline';

const RECT={w:1170,h:653,sx:1.8113143,sy:2.8076897};
const CAT={x:623,y:-154,w:200,h:200,sx:6.525,sy:6.525,r:-7.232};
const BASE={
 be:{...RECT,x:-598,y:102,r:41.751},
 we:{...RECT,x:858,y:-1283,r:-54.974},
 mask2:{...RECT,x:-598,y:102,r:41.751},
 bg:{x:0,y:0,w:1170,h:653,sx:1.66,sy:1.67,r:0},
 mask:{x:2756,y:64,w:100,h:100,sx:47.56025,sy:90.68977,r:-25},
 cat:{...CAT},cat1:{...CAT},cat2:{...CAT},
 cmd:{x:30,y:-251,w:2107,h:747,sx:.3432,sy:.3432,r:14.475},
 desc:{x:338,y:-413,w:200,h:50,sx:1,sy:1,r:0},
 teto:{x:0,y:0,w:554,h:554,sx:.55807,sy:.55807,r:0},
 ttxt:{x:435.1,y:-413,w:394.2,h:50,sx:.55807,sy:.55807,r:0},
 c1:{x:428.7,y:-337.2,w:86.62,h:33.27,sx:1,sy:1,r:0},c2:{x:251.4,y:-443.1,w:199.62,h:33.27,sx:1,sy:1,r:0},c3:{x:344.7,y:-271.7,w:167.08,h:33.27,sx:1,sy:1,r:0},
 money:{x:-294,y:-384,w:200,h:50,sx:1,sy:1,r:0},yen:{x:-378.9,y:-386.2,w:284,h:384,sx:.33,sy:.33,r:0}};
const CURVE_OF={cat1:'cat1',cat2:'cat2'};
const MASK2_ABS=false;           // equip_cat_mask2: euler 31.4 deg is relative to its 41.75 deg scene rotation (false) or absolute (true)
const PAD=15,rnd=m=>(Math.random()*2-1)*m;

function value(id,tl){const b=BASE[id]||{x:0,y:0,sx:1,sy:1,r:0},c=C[id]||{};
 const v={x:b.x,y:b.y,r:b.r,sx:b.sx,sy:b.sy,a:1};
 if(c.x)v.x=evF(c.x,tl);if(c.y)v.y=evF(c.y,tl);if(c.a)v.a=evF(c.a,tl);
 if(c.s)v.sx=v.sy=evF(c.s,tl);
 if(c.q)v.r=b.r+evQ(c.q,tl);                                   // quaternion curve on top of the scene rotation
 else if(id==='we'&&c.r)v.r=b.r+evF(c.r,tl);                    // white_background_equip: 2.9 -> 23.9 deg on top of -54.97
 else if(id==='mask2'&&c.r)v.r=MASK2_ABS?evF(c.r,tl):b.r+evF(c.r,tl);
 else if(c.r)v.r=evF(c.r,tl);
 return v}
const rectOf=(id,tl)=>{const v=value(id,tl),b=BASE[id];return rectPts(v.x,v.y,v.r,b.w/2*b.sx,b.h/2*b.sy)};
const slab=m=>rectPts(m.x,m.y,m.r,50*BASE.mask.sx,50*BASE.mask.sy);
const NAMES=[['c1','Ren'],['c2','Morgana'],['c3','Makoto']];
const nameRect=id=>{const v=value(id,EQ_DUR),b=BASE[id];return{cx:v.x,cy:v.y,hw:b.w/2+18,hh:b.h/2+8}};   // a little looser than the text box so the red shape shows around the name

export default function EquipScreen({assets={},fonts={},onExit,onEnd,onSelect,speed=1,style}){
 const boxRef=useRef(null),stage=useRef(null),E=useRef({}),live=useRef({}),sel=useRef({cur:0,pts:[]}),seed=useRef(Math.random()*100);live.current={assets,onExit,onEnd,onSelect,speed};
 const reg=id=>el=>{if(el)E.current[id]=el;else delete E.current[id]};
 const [cur,setCur]=useState(0);
 useEffect(()=>{
  let raf,last=performance.now(),t=0,ended=false;
  const set=(id,css)=>{const e=E.current[id];if(e)Object.assign(e.style,css)};
  const resetSel=()=>{const{cx,cy,hw,hh}=nameRect(NAMES[sel.current.cur][0]),c=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>[cx+a*hw,cy+b*hh]);
   sel.current.pts=c.map(p=>{const b=[p[0]+rnd(PAD),p[1]+rnd(PAD)];return{b,f:b,t:[b[0]+rnd(PAD),b[1]+rnd(PAD)],t0:performance.now()/1e3}})};
  resetSel();
  const selPoints=now=>sel.current.pts.map(q=>{let u=(now-q.t0)/.2;if(u>=1){q.f=q.t;q.t=[q.b[0]+rnd(PAD),q.b[1]+rnd(PAD)];q.t0=now;u=0}
   return(W/2+q.f[0]+(q.t[0]-q.f[0])*u)+','+(H/2-(q.f[1]+(q.t[1]-q.f[1])*u))}).join(' ');
  const draw=now=>{const tl=Math.min(t,EQ_DUR),as=live.current.assets;
   const sh=tl-SHAKE.start;let sx=0,sy=0;
   if(sh>=0&&sh<SHAKE.dur){const f=1-sh/SHAKE.dur;sx=noise(seed.current,sh*SHAKE.freq)*SHAKE.mag*f;sy=noise(seed.current+50,sh*SHAKE.freq)*SHAKE.mag*f}
   set('shake',{transform:`translate(${sx}px,${-sy}px)`});
   const mk=slab(value('mask',tl)),BE=rectOf('be',tl),M2=rectOf('mask2',tl),WE=rectOf('we',tl);
   set('w_bg',{clipPath:inside(mk)});set('w_c0',{clipPath:inside(mk)});set('w_c1',{clipPath:inside(M2)});set('w_c2',{clipPath:inside(WE)});set('w_we',{clipPath:inside(BE)});
   for(const id of Object.keys(BASE)){const e=E.current[id];if(!e)continue;const v=value(CURVE_OF[id]||id,tl);
    e.style.transform=tf(v);e.style.opacity=v.a;e.style.visibility=active(EQ_ACT,id,tl)?'visible':'hidden'}
   for(const[w,id]of[['w_we','we'],['w_c0','cat'],['w_c1','cat1'],['w_c2','cat2']])set(w,{visibility:active(EQ_ACT,id,tl)?'visible':'hidden'});
   const bg=as.bg;if(bg&&bg.frames>1&&E.current.bg){const f=Math.floor(now*bg.fps)%bg.frames;E.current.bg.style.backgroundPosition=sheetPos(f,bg.cols||1,bg.rows||1)}
   const ec=as.equipcat;if(ec){const p=sheetPos(stepFrame(EQ_CAT_FRAMES,tl),ec.cols,ec.rows);for(const id of['cat','cat1','cat2'])set(id,{backgroundPosition:p})}
   const sv=active(EQ_ACT,'sel',tl),pg=E.current.pr;if(pg){pg.style.display=sv?'':'none';if(sv)pg.setAttribute('points',selPoints(now))}};
  const tick=n=>{const dt=Math.min(.05,(n-last)/1e3);last=n;
   if(t<EQ_DUR){t+=dt*live.current.speed;if(t>=EQ_DUR&&!ended){ended=true;live.current.onEnd&&live.current.onEnd()}}
   draw(n/1e3);raf=requestAnimationFrame(tick)};
  raf=requestAnimationFrame(tick);
  const ro=new ResizeObserver(()=>{if(stage.current&&boxRef.current)stage.current.style.transform=`scale(${boxRef.current.clientWidth/W})`});
  ro.observe(boxRef.current);
  const key=e=>{const k=e.key,n=NAMES.length;
   if(k==='Escape'){e.preventDefault();live.current.onExit&&live.current.onExit()}
   else if(k==='ArrowDown'||k==='ArrowUp'){e.preventDefault();sel.current.cur=(sel.current.cur+(k==='ArrowDown'?1:n-1))%n;resetSel();setCur(sel.current.cur);live.current.onSelect&&live.current.onSelect(sel.current.cur,NAMES[sel.current.cur][1])}};
  addEventListener('keydown',key);
  return()=>{cancelAnimationFrame(raf);ro.disconnect();removeEventListener('keydown',key)}
 },[]);

 // TMP text: box w x h anchored at its centre; the text area starts at the box's left/top, a negative right margin widens it
 const tmp=(id,text,{fs,color,font,mr=0,ha='center',lh=1.2,stroke})=><div ref={reg(id)} style={{...box(BASE[id]),display:'block'}}>
  <div style={{position:'absolute',left:0,top:0,width:BASE[id].w+mr,height:BASE[id].h,textAlign:ha,whiteSpace:'pre',fontSize:fs,lineHeight:lh,color,fontFamily:font,textTransform:'uppercase',...(stroke?{WebkitTextStroke:stroke,paintOrder:'stroke fill'}:null)}}>{text}</div></div>;
 const img=(id,a)=><div ref={reg(id)} style={{...box(BASE[id]),...sheetStyle(a)}}/>;
 const cat=id=><div ref={reg(id)} style={{...box(BASE[id]),...sheetStyle(assets.equipcat)}}/>;
 return <div ref={boxRef} style={{position:'relative',width:'100%',aspectRatio:`${W}/${H}`,overflow:'hidden',...style}}>
  <svg width="0" height="0" style={{position:'absolute'}}><filter id="eqCatRed" colorInterpolationFilters="sRGB">
   <feColorMatrix type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"/></filter></svg>
  <div ref={stage} style={{...WRAP,transformOrigin:'0 0',background:'#1b1b22',overflow:'hidden'}}>
   {/* Shake_holder children, in hierarchy order */}
   <div ref={reg('shake')} style={WRAP}>
    <div style={{...box({w:W,h:H}),transform:'scale(2.1492)',background:'rgba(255,0,0,.67)'}}/>
    <div ref={reg('be')} style={{...box(BASE.be),background:'#000'}}/>
    <div ref={reg('w_we')} style={WRAP}><div ref={reg('we')} style={{...box(BASE.we),background:'#fff'}}/></div>
    <div ref={reg('w_bg')} style={WRAP}>{img('bg',assets.bg)}</div>
    <div ref={reg('w_c0')} style={WRAP}>{cat('cat')}</div>
    <div ref={reg('w_c1')} style={{...WRAP,filter:'url(#eqCatRed)'}}>{cat('cat1')}</div>
    <div ref={reg('w_c2')} style={WRAP}>{cat('cat2')}</div>
    {img('cmd',assets.command)}
   </div>
   {/* Canvas-level objects. The red selector sits under the names so they stay readable. */}
   <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{position:'absolute',left:0,top:0}}>
    <polygon ref={reg('pr')} fill="rgb(252,0,3)" style={{display:'none'}}/></svg>
   {NAMES.map(([id,name])=>tmp(id,name,{fs:36,color:'#fff',font:fonts.wild,mr:0}))}
   {img('teto',assets.teto)}
   {tmp('ttxt','She ate\nthem all',{fs:100,color:'#000',font:fonts.wild,mr:169.15,lh:.86,stroke:'2.5px #000'})}
   {tmp('desc','What\nequipment\nwould you like\nto wear?',{fs:34.6,color:'#fff',font:fonts.wild,mr:150.23,lh:.95,stroke:'1.2px #000'})}
   <div ref={reg('money')} style={{...box(BASE.money),fontSize:55,color:'#fff',fontFamily:fonts.ui}}>143,461 </div>
   {img('yen',assets.yen)}
  </div></div>}
