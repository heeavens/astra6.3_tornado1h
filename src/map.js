import {sin,cos,abs,min,hypot,round,smooth} from './math.js'
export const LIMIT=4800, GRID=900, CROSS=-230
export const towns=[
 {i:0,j:0,name:'Ред-Рок',label:'RED ROCK',pop:1840},
 {i:-2,j:-2,name:'Харпер',label:'HARPER',pop:926},
 {i:2,j:-4,name:'Мидвелл',label:'MIDWELL',pop:1180},
 {i:4,j:0,name:'Оук-Гроув',label:'OAK GROVE',pop:785},
 {i:-4,j:2,name:'Лоусон',label:'LAWSON',pop:1272},
 {i:0,j:4,name:'Драй-Крик',label:'DRY CREEK',pop:958},
 {i:2,j:2,name:'Клейтон',label:'CLAYTON',pop:1640},
 {i:-4,j:-4,name:'Вичита',label:'WICHITA',pop:1124}
]
export function height(x,z){
 return 5.3*sin(x*.006+z*.002)*sin(.004*z)+3.6*sin(.007*z+.003*x)+1.2*sin(x*.015-z*.012)+
  (sin(.0018*x)*cos(.0017*z)+.35*sin(.003*z+.002*x))*(10+smooth(1000,4300,abs(z))*27)
}
export const bend=z=>smooth(0,1200,abs(z-340)-1100)*(sin(z*.0026)*74+sin(z*.005)*13)
export const skew=x=>sin(x*.003)*48+sin(x*.0014)*30
export const roadX=(i,z)=>i*GRID+bend(z)
export const roadZ=(j,x)=>CROSS+j*GRID+skew(x)
export function intersection(i,j){
 let x=i*GRID,z=CROSS+j*GRID
 for(let k=0;k<5;k++){x=roadX(i,z);z=roadZ(j,x)}
 return {x,z}
}
towns.forEach(t=>Object.assign(t,intersection(t.i,t.j)))
export const region=z=>z<-1450?'Канзас':z<2100?'Оклахома':'Техас'
export function surface(x,z){
 const u=x-bend(z),v=z-CROSS-skew(x)
 const a=min(abs(u-1800*round(u/1800)),abs(v-1800*round(v/1800)))
 const b=min(abs(u-900*round(u/900)),abs(v-900*round(v/900)))
 if(a<5.4)return 0
 if(b<4.2||a<6.7)return 1
 for(const t of towns){
   const dx=abs(x-t.x),dz=abs(z-t.z)
   if(dx<=174&&dz<=177&&(abs(dx-85)<4||abs(dz-85)<4||abs(dx-170)<4||abs(dz-170)<4))return 0
   if(dx<68&&dz<65&&x>t.x&&z>t.z)return 0
 }
 return 2
}
export function nearestRoad(x,z){
 const ix=round((x-bend(z))/1800)*2,iz=round((z-CROSS-skew(x))/1800)*2
 const dx=roadX(ix,z),dz=roadZ(iz,x)
 if(abs(dx-x)<abs(dz-z))return {x:dx+2.25,z,yaw:Math.atan2(roadX(ix,z-1)-dx,1)}
 return {x,z:dz+2.25,yaw:Math.atan2(1,dz-roadZ(iz,x+1))}
}
export function nearbyTown(p,range=290){return towns.find(t=>hypot(t.x-p.x,t.z-p.z)<range)}
export const mapGLSL=`
float bend(float z){return smoothstep(0.,1200.,abs(z-340.)-1100.)*(sin(z*.0026)*74.+sin(z*.005)*13.);}
float skew(float x){return sin(x*.003)*48.+sin(x*.0014)*30.;}
vec2 roadCoord(vec2 pos){return pos-vec2(bend(pos.y),skew(pos.x)-230.);}
float terrainY(vec2 p){float x=p.x,z=p.y;
return 5.3*sin(x*.006+z*.002)*sin(.004*z)+3.6*sin(.007*z+.003*x)+1.2*sin(x*.015-z*.012)+(sin(.0018*x)*cos(.0017*z)+.35*sin(.003*z+.002*x))*(10.+smoothstep(1000.,4300.,abs(z))*27.);}
vec2 roadDist(vec2 pos){vec2 off=roadCoord(pos);
 vec2 a=abs(mod(off+900.,1800.)-900.),b=abs(mod(off+450.,900.)-450.);
 return vec2(min(a.x,a.y),min(b.x,b.y));}
const vec2 towns[${towns.length}] = vec2[${towns.length}](${towns.map(t=>'vec2('+t.x.toFixed(2)+','+t.z.toFixed(2)+')').join(',')});
float townRoads(vec2 p){
 float v=500.;
 for(int i=0;i<${towns.length};i++){
  vec2 d=p-towns[i],a=abs(d);
  if(max(a.x,a.y)<185.){
   vec2 b=min(abs(a-85.),abs(a-170.));v=min(v,max(min(b.x,b.y)-4.,max(a.x,a.y)-174.));
   v=min(v,max(abs(d.x-36.)-32.,abs(d.y-34.)-31.));}}
 return v;
}`
