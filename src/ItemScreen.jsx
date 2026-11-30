/**
 * <ItemScreen /> – React port of the Unity "ItemButtonTimelien" Timeline (1920x1080 design canvas, scaled to fit its parent).
 * Plays once when mounted and holds its last frame. Esc calls onExit().
 *
 * assets = { bg:{src,cols,rows,frames,fps}, command:{src}, yen:{src}, itemcat:{src,cols,rows}, itemicons:{src,cols,rows} }
 * fonts  = { ui:'"Flap Jacks", sans-serif' }
 *
 * Rotation note: the quaternion rotation curves of this clip (mask, white_line) are relative to the object's scene rotation
 * (checked against a Unity screenshot: the star/cat edge and the white line only land on the right angle that way).
 *
 * Mask rules (MaskProjectionUI + UiShader): a graphic is drawn only inside its mask rect (or only outside it when _MaskInvert=1);
 * here done with clip-path on an untransformed full-canvas wrapper. Masks used by this timeline:
 *   "mask" (animated slab)  -> Background stars (inside), iTEM_cat (inside), iTEM_cat (2) (outside)
 *   black_background rect   -> white_background_s (inside)
 *   black_background_S rect -> iTEM_cat (1), the red-tinted cat (inside)
 */
import {useEffect,useRef} from 'react';
import {noise} from './timeline';
import {W,H,evF,evQ,box,tf,WRAP,sheetPos,sheetStyle,rectPts,inside,outside,active,stepFrame} from './unity';
import {IT_DUR,IT_CURVES as C,IT_ACT,IT_CAT_FRAMES,IT_SHAKE} from './itemTimeline';

/* white_background_s has both m_AnchoredPosition and m_LocalPosition curves in the clip and they disagree
   (slide-in towards the bottom-right corner vs. a fixed spot near the centre). false = follow m_AnchoredPosition. */
const WS_USE_LOCAL_POSITION=false;

const CAT={x:-380,y:119,w:200,h:219,sx:7.5539,sy:7.5539,r:12.245};
const BASE={
 bb:{x:-286,y:303,w:1170,h:653,sx:1.8113143,sy:2.8076897,r:17.912},
 bs:{x:-129,y:-184,w:1170,h:653,sx:1.8113143,sy:1.2304701,r:17.912},
 ws:{x:1122,y:-921,w:1170,h:653,sx:1.6375,sy:1.6625,r:41.068},
 bg:{x:0,y:0,w:1170,h:653,sx:1.66,sy:1.67,r:0},
 mask:{x:2756,y:64,w:100,h:100,sx:47.56025,sy:90.68977,r:-25},
 cat2:{...CAT},cat1:{...CAT},cat0:{...CAT},
 cmd:{x:30,y:-251,w:2107,h:747,sx:.3432,sy:.3432,r:14.475},
 l1:{x:469,y:-463,w:100,h:100,sx:.125,sy:16.958,r:-59.959},
 desc:{x:338,y:-413,w:200,h:50,sx:1,sy:1,r:0},
 itxt:{x:70,y:-18,w:200,h:50,sx:1,sy:1,r:0},
 money:{x:-294,y:-384,w:200,h:50,sx:1,sy:1,r:0},yen:{x:-378.9,y:-386.2,w:284,h:384,sx:.33,sy:.33,r:0},
 i1:{x:-1,y:-1,w:373.4,h:28.71,sx:2.5733,sy:2.5733,r:0,tl:1},i2:{x:-1,y:-1,w:373.4,h:28.71,sx:2.5733,sy:2.5733,r:0,tl:1},i3:{x:-1,y:-1,w:373.4,h:28.71,sx:2.5733,sy:2.5733,r:0,tl:1}};
const CURVE_OF={cat2:'cat',cat1:'cat',cat0:'cat'};   // the three cats share one position animation
const ACT_OF={cat2:'cat',cat1:'cat',cat0:'cat'};
const ROWS=[['i1','Subway food','x     9'],['i2','Teto music disk','x     3'],['i3','takemedic-All Z','x     1']];
const PAD=15,rnd=m=>(Math.random()*2-1)*m;
const itemRect=id=>{const b=BASE[id],v=value(id,IT_DUR);return{cx:v.x+20*v.sx,cy:v.y-7*v.sy,hw:207.5*v.sx,hh:22.5*v.sy}};

function value(id,tl){const b=BASE[id]||{x:0,y:0,sx:1,sy:1,r:0},c=C[CURVE_OF[id]||id]||{};
 const v={x:b.x,y:b.y,r:b.r,sx:b.sx,sy:b.sy,a:1};
 if(b.tl){v.x=0;v.y=0}                                  // anchored to the top-left corner of the canvas
 if(c.x)v.x=evF(c.x,tl);if(c.y)v.y=evF(c.y,tl);if(c.a)v.a=evF(c.a,tl);
 if(id==='ws'&&WS_USE_LOCAL_POSITION&&c.lx){v.x=evF(c.lx,tl);v.y=evF(c.ly,tl)}
 if(c.s){v.sx=v.sy=evF(c.s,tl)}
 if(c.q)v.r=b.r+evQ(c.q,tl);                          // quaternion curves are applied on top of the object's scene rotation
 else if(id==='ws'&&c.r)v.r=b.r+(evF(c.r,tl)-360);   // white_background_s: euler curve 344->359 deg is likewise relative to its 41.07 deg
 else if(c.r)v.r=evF(c.r,tl);
 if(b.tl){v.x-=W/2;v.y+=H/2}                            // top-left anchored (1920x1080) -> canvas-centre coordinates
 return v}
const rectOf=id=>{const b=BASE[id];return rectPts(b.x,b.y,b.r,b.w/2*b.sx,b.h/2*b.sy)};
const slab=m=>rectPts(m.x,m.y,m.r,50*BASE.mask.sx,50*BASE.mask.sy);

export default function ItemScreen({assets={},fonts={},onExit,onEnd,speed=1,style}){
 const boxRef=useRef(null),stage=useRef(null),E=useRef({}),live=useRef({}),seed=useRef(Math.random()*100),sel=useRef({cur:0,pts:[]});live.current={assets,onExit,onEnd,speed};
 const reg=id=>el=>{if(el)E.current[id]=el;else delete E.current[id]};
 useEffect(()=>{
  let raf,last=performance.now(),t=0,ended=false;
  const set=(id,css)=>{const e=E.current[id];if(e)Object.assign(e.style,css)};
  const resetSel=()=>{const{cx,cy,hw,hh}=itemRect(['i1','i2','i3'][sel.current.cur]),c=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>[cx+a*hw,cy+b*hh]);
   sel.current.pts=c.map(p=>{const b=[p[0]+rnd(PAD),p[1]+rnd(PAD)];return{b,f:b,t:[b[0]+rnd(PAD),b[1]+rnd(PAD)],t0:performance.now()/1e3}})};
  resetSel();
  const selPoints=now=>sel.current.pts.map(q=>{let u=(now-q.t0)/.2;if(u>=1){q.f=q.t;q.t=[q.b[0]+rnd(PAD),q.b[1]+rnd(PAD)];q.t0=now;u=0}
   return(W/2+q.f[0]+(q.t[0]-q.f[0])*u)+','+(H/2-(q.f[1]+(q.t[1]-q.f[1])*u))}).join(' ');
  const draw=now=>{const tl=Math.min(t,IT_DUR),as=live.current.assets;
   const mk=slab(value('mask',tl)),BB=rectOf('bb'),BS=rectOf('bs');
   // Shake_holder shake (Signal Emitter @0.3333 -> UIShake)
   const sh=tl-IT_SHAKE.start;let sx=0,sy=0;
   if(sh>=0&&sh<IT_SHAKE.dur){const f=1-sh/IT_SHAKE.dur;sx=noise(seed.current,sh*IT_SHAKE.freq)*IT_SHAKE.mag*f;sy=noise(seed.current+50,sh*IT_SHAKE.freq)*IT_SHAKE.mag*f}
   set('shake',{transform:`translate(${sx}px,${-sy}px)`});
   set('w_bg',{clipPath:inside(mk)});set('w_c0',{clipPath:inside(mk)});set('w_c2',{clipPath:outside(mk)});
   set('w_ws',{clipPath:inside(BB)});set('w_c1',{clipPath:inside(BS)});
   for(const id of Object.keys(BASE)){const e=E.current[id];if(!e)continue;const v=value(id,tl);
    e.style.transform=tf(v);e.style.opacity=v.a;e.style.visibility=active(IT_ACT,ACT_OF[id]||id,tl)?'visible':'hidden'}
   for(const[w,id]of[['w_ws','ws'],['w_c0','cat'],['w_c1','cat'],['w_c2','cat']])set(w,{visibility:active(IT_ACT,id,tl)?'visible':'hidden'});
   const bg=as.bg;if(bg&&bg.frames>1&&E.current.bg){const f=Math.floor(now*bg.fps)%bg.frames;E.current.bg.style.backgroundPosition=sheetPos(f,bg.cols||1,bg.rows||1)}
   const ic=as.itemcat;if(ic){const p=sheetPos(stepFrame(IT_CAT_FRAMES,tl),ic.cols,ic.rows);for(const id of['cat0','cat1','cat2'])set(id,{backgroundPosition:p})}
   const pg=E.current.pr;if(pg){const visible=active(IT_ACT,'i1',tl);pg.style.display=visible?'':'none';if(visible){pg.style.opacity=value('i1',tl).a;pg.setAttribute('points',selPoints(now))}}};
  const tick=n=>{const dt=Math.min(.05,(n-last)/1e3);last=n;
   if(t<IT_DUR){t+=dt*live.current.speed;if(t>=IT_DUR&&!ended){ended=true;live.current.onEnd&&live.current.onEnd()}}
   draw(n/1e3);raf=requestAnimationFrame(tick)};
  raf=requestAnimationFrame(tick);
  const ro=new ResizeObserver(()=>{if(stage.current&&boxRef.current)stage.current.style.transform=`scale(${boxRef.current.clientWidth/W})`});
  ro.observe(boxRef.current);
  const key=e=>{const k=e.key,n=ROWS.length;
   if(k==='Escape'){e.preventDefault();live.current.onExit&&live.current.onExit()}
   else if(k==='ArrowDown'||k==='ArrowUp'){e.preventDefault();sel.current.cur=(sel.current.cur+(k==='ArrowDown'?1:n-1))%n;resetSel()}};
  addEventListener('keydown',key);
  return()=>{cancelAnimationFrame(raf);ro.disconnect();removeEventListener('keydown',key)}
 },[]);

 // TMP text: box w x h anchored at its centre, left/top of the text area = box left/top, right margin extends the area (negative margin in Unity)
 const tmp=(id,text,{fs,color,font,mr=0,ha='left'})=><div ref={reg(id)} style={{...box(BASE[id]),display:'block',transform:tf({...BASE[id],a:1})}}>
  <div style={{position:'absolute',left:0,top:0,width:BASE[id].w+mr,height:BASE[id].h,textAlign:ha,whiteSpace:'pre',fontSize:fs,lineHeight:1.2,color,fontFamily:font,textTransform:'uppercase'}}>{text}</div></div>;
 const txt=(id,text,fs,color)=><div ref={reg(id)} style={{...box(BASE[id]),fontSize:fs,color,fontFamily:fonts.ui,transform:tf({...BASE[id],a:1})}}>{text}</div>;
 const img=(id,a)=><div ref={reg(id)} style={{...box(BASE[id]),...sheetStyle(a)}}/>;
 const cat=id=><div ref={reg(id)} style={{...box(BASE[id]),...sheetStyle(assets.itemcat)}}/>;
 // one list row (ITEM_n): children are laid out from the row's top-left corner, sizes already include their scale
 const row=([id,name,num],n)=>{const b=BASE[id],at=(cx,cy,w,h,extra)=>({position:'absolute',left:cx-w/2,top:-cy-h/2,width:w,height:h,whiteSpace:'pre',lineHeight:1.2,...extra});
  return <div key={id} ref={reg(id)} style={{...box(b),display:'block',transform:tf({...b,a:1})}}>
   <div style={at(42,-14.7,183*.409,10*2.179,{...sheetStyle(assets.itemicons),backgroundPosition:sheetPos(n,1,3)})}/>
   <div style={at(322.4,-15.3,183*.544,29,{background:'#d6d6d6',borderRadius:4,boxShadow:'0 2px 0 rgba(0,0,0,.35)'})}/>
   <div style={at(149,-21.7,200*.655,50*.655,{fontSize:27.9*.655*.955,color:'#fff',fontFamily:fonts.wild,textTransform:'uppercase',overflow:'visible'})}>{name}</div>
   <div style={at(353.1,-20.8,200*.655,50*.655,{fontSize:36*.655*.955,color:'#fff',fontFamily:fonts.wild,textTransform:'uppercase',overflow:'visible',WebkitTextStroke:'1.2px #000',paintOrder:'stroke fill'})}>{num}</div>
  </div>};
 return <div ref={boxRef} style={{position:'relative',width:'100%',aspectRatio:`${W}/${H}`,overflow:'hidden',...style}}>
  <svg width="0" height="0" style={{position:'absolute'}}><filter id="itCatRed" colorInterpolationFilters="sRGB">
   <feColorMatrix type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"/></filter></svg>
  <div ref={stage} style={{...WRAP,transformOrigin:'0 0',background:'#1b1b22',overflow:'hidden'}}>
   {/* Shake_holder (shakes as one), children in hierarchy order */}
   <div ref={reg('shake')} style={WRAP}>
    <div style={{...box({w:W,h:H}),transform:'scale(2.1492)',background:'rgba(255,0,0,.67)'}}/>
    <div ref={reg('bb')} style={{...box(BASE.bb),background:'#000'}}/>
    <div ref={reg('bs')} style={{...box(BASE.bs),background:'#000'}}/>
    <div ref={reg('w_bg')} style={WRAP}>{img('bg',assets.bg)}</div>
    <div ref={reg('w_ws')} style={WRAP}><div ref={reg('ws')} style={{...box(BASE.ws),background:'#fff'}}/></div>
    <div ref={reg('w_c2')} style={WRAP}>{cat('cat2')}</div>
    <div ref={reg('w_c1')} style={{...WRAP,filter:'url(#itCatRed)'}}>{cat('cat1')}</div>
    <div ref={reg('w_c0')} style={WRAP}>{cat('cat0')}</div>
    {img('cmd',assets.command)}
   </div>
   {/* Canvas-level objects */}
   <div ref={reg('l1')} style={{...box(BASE.l1),background:'#fff'}}/>
   {tmp('desc','What item\nwould you like\nto use?',{fs:36*.88,color:'#fff',font:fonts.wild,mr:150.23,ha:'center'})}
   {tmp('itxt','Items & Tools',{fs:36,color:'#000',font:fonts.wild,mr:228.94,ha:'left'})}
   <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{position:'absolute',left:0,top:0,pointerEvents:'none'}}><polygon ref={reg('pr')} fill="rgb(252,0,3)" style={{display:'none'}}/></svg>
   {ROWS.map(row)}
   {txt('money','143,461 ',55,'#fff')}
   {img('yen',assets.yen)}
  </div></div>}
