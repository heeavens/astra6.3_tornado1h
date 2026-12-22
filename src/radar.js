import {TAU,PI,sin,cos,abs,min,max,floor,round,hypot,clamp,smooth,mix,dist,meters,bearing,rng} from './math.js'
import {towns,roadX,roadZ,height,LIMIT} from './map.js'
import {stages,ef,types,sampleWind} from './simulation.js'

export const echoes=['#3285ce','#00a6b0','#079953','#46c934','#d6dc21','#ffaa14','#f53420','#c30738','#f058ca','#ffe4f9']
export const velocity=['#80f4ec','#2cec9f','#00ac73','#137e50','#436956','#63554d','#9e4236','#ed3d31','#ff8272','#ffb9cf']
const rng0=rng(54)
const noiseValues=Float32Array.from({length:65536},()=>rng0())
function noise(x,y){
 const i=floor(x),j=floor(y),d=(i&255)+256*(j&255)
 return mix(mix(noiseValues[d],noiseValues[(d+1)&65535],x-i),mix(noiseValues[(d+256)&65535],noiseValues[(d+257)&65535],x-i),y-j)
}
function buffer(size){
 const el=document.createElement('canvas');el.width=el.height=size;return el
}
const BASE=1024
function basemap(){
 let el=buffer(BASE),c=el.getContext('2d')
 for(let j=0;j<BASE;j+=3)for(let i=0;i<BASE;i+=3){
  let x=i*10-5120,z=j*10-5120,a=height(x,z)
  let v=round(a*.21+noise(i*.04,j*.04)*2.5+noise(i*.008,j*.008)*3.9)
  c.fillStyle='rgb('+(15+v)+','+(29+v*1.35)+','+(34+v*1.5)+')';c.fillRect(i,j,3,3)
 }
 return el
}
function line(c,x,y,xx,yy){
 c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke()
}
function ring(c,x,y,r,fill=false){
 c.beginPath();c.arc(x,y,r,0,TAU);fill?c.fill():c.stroke()
}
function arrow(c,x,y,a,scale,color){
 c.save();c.translate(x,y);c.rotate(a)
 c.lineJoin='round';c.lineWidth=2;c.strokeStyle='#041420';c.fillStyle=color
 c.beginPath();c.moveTo(0,-scale*1.28);c.lineTo(scale*.72,scale*.86);c.lineTo(0,scale*.47);c.lineTo(-scale*.72,scale*.86);c.closePath()
 c.stroke();c.fill();c.restore()
}
const hex=color=>parseInt(color.slice(1),16)
export class Radar{
 constructor(){
  this.back=basemap();this.patch=buffer(256)
  this.last=-10;this.lastMode=0;this.mode=0;this.radius=2200;this.zoom=5100
  this.center={x:0,z:0};this.follow=true;this.place=false
 }
 // Simulated reflectivity of the main cell with a hooked rain band and
 // a second product for line-of-sight velocity relative to the player's radar.
 raster(g,force=false){
  const s=g.storm
  if(!force&&this.lastMode===this.mode&&this.age===s.age&&this.last===g.time)return
  if(!force&&this.lastMode===this.mode&&g.time>=this.last&&g.time-this.last<.41&&this.stage===s.stage)return
  this.last=g.time;this.lastMode=this.mode;this.stage=s.stage;this.age=s.age
  const w=this.patch.width,c=this.patch.getContext('2d'),texture=c.createImageData(w,w)
  const pal=(this.mode?velocity:echoes).map(hex)
  const rot=s.heading-PI/2,cs=cos(rot),sn=sin(rot)
  const f=s.cover,span=4800
  const mult=g.free?g.sandbox.wind/100:1
  for(let i=0,k=0;i<w;i++)for(let j=0;j<w;j++,k+=4){
   let u=(j/w-.5)*span,v=(i/w-.5)*span
   let x=(u*cs+v*sn)/1100,z=(-u*sn+v*cs)/1100
   let d=hypot(x,z),a=Math.atan2(z,x)
   let n=(noise(x*5+.013*g.time,z*6)-.5)*.49+(noise(x*14,z*14-g.time*.039)-.5)*.258+(noiseValues[(k/4)&65535]-.5)*.26
   let blob=1.03-hypot((x-.335-z*.56)*.719,(z+.68)*1.138)
   let tail=.714-hypot((x-.81)*.625,(z+1.151)*1.334)
   let spiral=.092+.066*((a+PI*2)%TAU)
   let hook=.962-abs(d-spiral)*4.37
   let intensity=max(blob,tail,hook-1.6*(1-smooth(.0,.51,f)*smooth(.626,.04,z)))
   intensity=(intensity+n+.14)*(.43+.61*f)-.45*(1-f)
   if(intensity<.019||f<.003||d>2.112)continue
   let idx=clamp(floor(intensity*7.58),0,9)
   if(this.mode){
    // Project the wind at each reflecting bin onto its own line of sight.
    const wx=s.x+u,wz=s.z+v,dx=wx-g.p.x,dz=wz-g.p.z
    const air=sampleWind(s,wx,wz,g.time,mult)
    const radial=(air.x*dx+air.z*dz)/max(1,hypot(dx,dz))
    idx=clamp(floor(5+radial*.151+n*1.35),0,9)
   }
   const col=pal[idx]
   texture.data[k]=col>>>16;texture.data[k+1]=(col>>>8)&255;texture.data[k+2]=col&255
   texture.data[k+3]=255*smooth(.0,.25,intensity)*(.52+.38*f)*smooth(2.112,1.721,d)
  }
  c.putImageData(texture,0,0)
 }
 draw(canvas,g,full=false,now=0,force=false){
  if(!canvas)return
  this.raster(g,force)
  const width=canvas.clientWidth,height=canvas.clientHeight
  const px=min(2,window.devicePixelRatio||1)
  if(!width||!height)return
  if(canvas.width!==round(width*px)||canvas.height!==round(height*px)){
   canvas.width=round(width*px);canvas.height=round(height*px)
  }
  const c=canvas.getContext('2d')
  c.setTransform(px,0,0,px,0,0)
  c.clearRect(0,0,width,height)
  const w=width,h=height,half=min(w,h)*.5,p=g.p,s=g.storm
  const radius=full?this.zoom:this.radius,scale=half/radius
  const ctr=full&&!this.follow?this.center:p
  const X=x=>(x-ctr.x)*scale+w*.5,Z=z=>(z-ctr.z)*scale+h*.5
  const cx=X(p.x),cz=Z(p.z)
  const sz=full?1:max(.68,width/246)
  const R=half-3
  const text=(x,y,n,col='#d8e0de',size=12,weight=550)=>{
   c.save();c.font=weight+' '+size*sz+'px Golos, sans-serif';c.lineWidth=3.1*sz;c.strokeStyle='rgba(6,15,19,.85)';c.lineJoin='round'
   c.strokeText(n,x,y);c.fillStyle=col;c.fillText(n,x,y);c.restore()
  }
  c.save();c.textAlign='center'
  if(!full){c.beginPath();c.arc(w*.5,h*.5,R,0,TAU);c.clip()}
  c.fillStyle='#0b1318';c.fillRect(0,0,w,h)
  c.drawImage(this.back,X(-5120),Z(-5120),10240*scale,10240*scale)
  c.strokeStyle='#6179865c';c.lineWidth=.5
  const gap=radius>1200?500:250
  for(let value=-5000;value<=5000;value+=gap){
   line(c,X(value),0,X(value),h);line(c,0,Z(value),w,Z(value))
  }
  c.strokeStyle='#ced4b767';c.lineWidth=1;c.setLineDash([6,7])
  c.strokeRect(X(-LIMIT),Z(-LIMIT),9600*scale,9600*scale);c.setLineDash([])
  for(let i=-5;i<=5;i++){
   c.strokeStyle=i%2?'#94876894':'#b2c0c995';c.lineWidth=full?(i%2?1:1.55):.85
   if(i%2)c.setLineDash([4,3])
   c.beginPath()
   for(let v=-4850;v<=4850;v+=50)c.lineTo(X(roadX(i,v)),Z(v))
   c.stroke();c.beginPath()
   for(let v=-4850;v<=4850;v+=50)c.lineTo(X(v),Z(roadZ(i,v)))
   c.stroke();c.setLineDash([])
  }
  for(const t of towns){
   const x=X(t.x),z=Z(t.z),size=max(7,344*scale)
   c.strokeStyle='#e7e8d95c';c.lineWidth=.66
   for(let j=-2;j<=2;j++){
    line(c,x+j*size/4,z-size/2,x+j*size/4,z+size/2)
    line(c,x-size/2,z+j*size/4,x+size/2,z+j*size/4)
   }

  }
  c.imageSmoothingEnabled=false
  if(s.stage>0)c.drawImage(this.patch,X(s.x-2400),Z(s.z-2400),4800*scale,4800*scale)
  c.imageSmoothingEnabled=true
  c.lineWidth=.92;c.strokeStyle='#ceebff4a'
  if(!full){
   for(let k=1;k<=3;k++)ring(c,cx,cz,(R-1)*k/3)
   line(c,cx-R,cz,cx+R,cz);line(c,cx,cz-R,cx,cz+R)
   const theta=(now/3500%1)*TAU
   const beam=c.createConicGradient?c.createConicGradient(theta,cx,cz):null
   if(beam){
    beam.addColorStop(0,'#a5e6da00');beam.addColorStop(.87,'#a5e6da00');beam.addColorStop(1,'#a5e6da2c')
    c.fillStyle=beam;ring(c,cx,cz,half,true)
   }
   c.strokeStyle='#b9eed986';line(c,cx,cz,cx+R*cos(theta),cz+R*sin(theta))
  }else{
   c.strokeStyle='#8bb2bb55';c.lineWidth=1
   for(let i=gap;i<=radius*2;i+=gap*(radius>1800?2:1)){
    ring(c,cx,cz,i*scale)
    if(i<radius)text(cx+i*scale-3,cz-4,meters(i),'#a2b9c3',10)
   }
   c.strokeStyle='#e1ecce98';c.setLineDash([3,5]);ring(c,cx,cz,g.range*scale);c.setLineDash([])
  }
  if(s.stage>0){
   const x=X(s.x),z=Z(s.z),forecast=75
   const xe=x+s.vx*forecast*scale,ze=z+s.vz*forecast*scale
   if(s.track.length>1){
    c.lineWidth=max(3,s.radius*scale*1.68);c.strokeStyle='#f692473c'
    c.beginPath();s.track.forEach(q=>c.lineTo(X(q.x),Z(q.z)));c.stroke()
   }
   if(s.speed>0){
    let ox=cos(s.heading)*(s.radius+142)*scale,oz=sin(s.heading)*(s.radius+142)*scale
    c.fillStyle='#ffe0b139';c.beginPath();c.moveTo(x,z);c.lineTo(xe+ox,ze+oz);c.lineTo(xe-ox,ze-oz);c.fill()
    c.lineWidth=2;c.strokeStyle='#fff4d1';c.setLineDash([5,4]);line(c,x,z,xe,ze);c.setLineDash([])
    arrow(c,xe,ze,s.heading,full?8:5,'#fff6d8')
    if(full)text(xe,ze-13,'+75 с','#fff5d6',11)
   }
   if(hypot(x-cx,z-cz)>R-12&&!full){
    let a=bearing(p,s);arrow(c,cx+sin(a)*(R-14),cz-cos(a)*(R-14),a,8,'#ff912a')
   }else{
    c.strokeStyle='#fff0d6';c.lineWidth=2
    const r=max(full?9:5,s.radius*scale)
    ring(c,x,z,r);c.fillStyle=s.contact?'#db2528':'#fb831a';ring(c,x,z,r-1,true)
    c.fillStyle='white';ring(c,x,z,2.1,true)
    if(full)text(x,z+r+16,s.contact?ef(s.peak)+' · '+types[s.kind].name:stages[s.stage],'#fff4df',12,700)
   }
  }
  for(const t of towns){
   let x=X(t.x),z=Z(t.z)
   if(x<-100||x>w+100||z<-40||z>h+40||!full&&hypot(x-cx,z-cz)<27)continue
   if(full){
    const fx=x+35*scale,fz=z+31*scale
    c.fillStyle='#151b20';c.fillRect(fx-6,fz-5,12,11)
    c.fillStyle='#ffae52';c.fillRect(fx-4,fz-3,8,7)
    if(radius<2900||!g.free&&g.profile.goal===4)text(fx,fz+17,'АЗС','#ffc886',11,700)
   }
   if(!full&&hypot(x-X(s.x),z-Z(s.z))<27)continue
   text(x,z-8,t.name,full?'#e7ebea':'#e0e5e3',full?12:11)
  }
  if(g.waypoint){
   const x=X(g.waypoint.x),z=Z(g.waypoint.z)
   c.strokeStyle='#67e3ff';c.lineWidth=2.24;c.setLineDash([4,5]);line(c,cx,cz,x,z);c.setLineDash([])
   c.fillStyle='#6ed8ff';c.save();c.translate(x,z);c.rotate(.7854);c.fillRect(-6,-6,12,12);c.restore()
   if(full)text(x,z+19,meters(dist(p,g.waypoint)),'#88dff4',13)
  }
  for(const q of g.probes){
   const x=X(q.x),z=Z(q.z)
   c.fillStyle='#17fad3';c.strokeStyle='#123035';c.lineWidth=2;ring(c,x,z,5,true);ring(c,x,z,5)
   if(full)text(x,z+20,'З'+q.serial+'  '+round(q.wind||0),'#86ffeb')
  }
  c.fillStyle='#0d19265c';ring(c,cx,cz,12,true)
  arrow(c,cx,cz,p.yaw,full?12:9,'#ffffff')
  if(!full){
   c.lineWidth=1.65;c.strokeStyle='#b2cad36b';ring(c,cx,cz,R-1)
   c.strokeStyle='#d5dee4ab';c.lineWidth=1
   for(let i=0;i<36;i++){
    let a=i*TAU/36,r=R-(i%9?5:9)
    line(c,cx+sin(a)*r,cz+cos(a)*r,cx+sin(a)*R,cz+cos(a)*R)
   }
   text(cx,cz-R+16,'С','#ffe1b9',12,800)
  }else{
   arrow(c,w-35,40,0,10,'#f6efe0');text(w-35,21,'С','#ffb76a',12,750)
   const length=gap*scale
   c.strokeStyle='#d1dce4';c.lineWidth=2;line(c,19,h-20,19+length,h-20)
   text(19+length/2,h-27,meters(gap),'#dae3eb',11)
  }
  c.restore()
 }
 worldAt(canvas,event,player){
  const rect=canvas.getBoundingClientRect(),size=min(rect.width,rect.height)
  let ctr=this.follow?player:this.center
  return {x:clamp(ctr.x+(event.clientX-rect.x-rect.width*.5)*2*this.zoom/size,-LIMIT,LIMIT),z:clamp(ctr.z+(event.clientY-rect.y-rect.height*.5)*2*this.zoom/size,-LIMIT,LIMIT)}
 }
}

