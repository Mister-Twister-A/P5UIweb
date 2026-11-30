/** Small helpers shared by the timeline screens (Unity curve evaluation + rotated-rect clip paths). */
import {W,H} from './timeline';
export {W,H};

/* Unity Hermite curves with the stored in/out slopes. */
function seg(k,t){const n=k.length-1;if(t<=k[0][0])return[0,0,0];if(t>=k[n][0])return[n,n,1];
 let i=0;while(t>=k[i+1][0])i++;return[i,i+1,(t-k[i][0])/(k[i+1][0]-k[i][0])]}
function hermite(k,t,v,ins,outs){const[i,j,u]=seg(k,t);if(i===j)return k[i][v];
 const dt=k[j][0]-k[i][0],u2=u*u,u3=u2*u;
 return(2*u3-3*u2+1)*k[i][v]+(u3-2*u2+u)*dt*k[i][outs]+(-2*u3+3*u2)*k[j][v]+(u3-u2)*dt*k[j][ins]}
export const evF=(k,t)=>hermite(k,t,1,2,3);   // [t,value,inSlope,outSlope]
export function evQ(k,t){let z=hermite(k,t,1,3,5),w=hermite(k,t,2,4,6);if(w<0){z=-z;w=-w}return 2*Math.atan2(z,w)*180/Math.PI} // [t,z,w,inZ,inW,outZ,outW] -> degrees ccw

/* DOM helpers (design canvas 1920x1080, origin = canvas centre, y up, rotation counter-clockwise). */
const NB={position:'absolute',left:'50%',top:'50%',display:'flex',alignItems:'center',justifyContent:'center',whiteSpace:'nowrap',backgroundRepeat:'no-repeat'};
export const box=o=>({...NB,width:o.w,height:o.h,marginLeft:-o.w/2,marginTop:-o.h/2});
export const tf=v=>`translate(${v.x}px,${-v.y}px) rotate(${-v.r}deg) scale(${v.sx},${v.sy})`;
export const WRAP={position:'absolute',left:0,top:0,width:W,height:H};
export const sheetPos=(f,c,r)=>(c>1?(f%c)/(c-1)*100:0)+'% '+(r>1?Math.floor(f/c)/(r-1)*100:0)+'%';
export const sheetStyle=a=>a&&a.src?{backgroundImage:`url(${a.src})`,backgroundSize:`${(a.cols||1)*100}% ${(a.rows||1)*100}%`}:{};

/* Corners of a rotated rect (centre cx,cy in canvas units, half sizes hw,hh, angle r in degrees ccw) in canvas pixels. */
export function rectPts(cx,cy,r,hw,hh){const th=r*Math.PI/180,co=Math.cos(th),si=Math.sin(th);
 return[[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>{const x=a*hw,y=b*hh;return[W/2+cx+x*co-y*si,H/2-(cy+x*si+y*co)]})}
export const inside=p=>'polygon('+p.map(q=>q[0].toFixed(1)+'px '+q[1].toFixed(1)+'px').join(',')+')';
export const outside=p=>'path(evenodd,"M-200 -200H2200V1300H-200Z M'+p.map(q=>q[0].toFixed(1)+' '+q[1].toFixed(1)).join(' L')+'Z")';
export const active=(table,id,tl)=>{const r=table[id];return!r||r.some(([a,b])=>tl>=a&&tl<b)};
export function stepFrame(frames,tl){let f=0;for(const[t,i]of frames){if(tl>=t)f=i;else break}return f}
