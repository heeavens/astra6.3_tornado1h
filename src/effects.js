import * as T from 'three'
import {Solid,group,glow,mesh,vec,canvasTexture} from './geometry.js'
import {PI,TAU,sin,cos,floor,min,clamp,smooth,dist,rng,choose} from './math.js'
import {height} from './map.js'
const obj=new T.Object3D()
function makeProbe(scene){
 const root=group(scene),s=new Solid(),vane=group(root,0,1.477,0)
 s.cyl(0x282e2f,0,.108,0,.618,.205,16,0,0,0,.783)
 s.cyl(0xf87216,0,.242,0,.474,.315,20,0,0,0,.58)
 s.cyl(0xecebdd,0,.307,0,.361,.056,20,0,0,0,.917)
 s.cyl(0xb7bdbe,0,.886,0,.043,1.054)
 s.cyl(0x2d3536,0,1.42,0,.067,.185)
 for(let i=0;i<5;i++){
  const a=TAU*i/5
  s.beam(0x2f3736,[0,.63,0],[.601*cos(a),.089,.601*sin(a)],.033)
  s.cyl(0xfaf5e9,0,.876+i*.059,0,.133,.029,16)
 }
 s.bake(root)
 const f=new Solid()
 for(let j=0;j<3;j++){
  const a=TAU*j/3
  f.beam(0x7d8486,[0,0,0],[.262*cos(a),0,.262*sin(a)],.016)
  f.oval(0x29302f,.263*cos(a),0,.263*sin(a),.079,.077,.081,1)
 }
 f.bake(vane)
 const led=glow(root,0,.486,0,0x14ffaa,1.435)
 return {root,vane,led}
}
function smokeTexture(){
 const random=rng(43)
 return canvasTexture(128,128,(c,w,h)=>{
  for(let i=0;i<80;i++){
   let a=random()*TAU,r=random()*36,x=64+cos(a)*r,y=64+sin(a)*r
   let g=c.createRadialGradient(x,y,0,x,y,12+random()*17)
   g.addColorStop(0,'rgba(255,255,255,.15)');g.addColorStop(1,'rgba(255,255,255,0)')
   c.fillStyle=g;c.fillRect(0,0,w,h)
  }
 })
}
export class Effects{
 constructor(scene){
  this.root=group(scene)
  this.probes=Array.from({length:6},()=>makeProbe(this.root))
  this.bolt=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.91,blending:T.AdditiveBlending,depthWrite:false}))
  this.bolt.frustumCulled=false;this.root.add(this.bolt)
  this.boltGeo=new T.BufferGeometry()
  this.lightning=mesh(this.root,this.boltGeo,new T.MeshBasicMaterial({color:0xe9ebff,transparent:true,depthWrite:false}),0,0,0,false)
  this.flashHalo=glow(this.root,0,0,0,0xc0c9ff,1)
  this.flashHalo.scale.set(326,740,1)
  const r=rng(93567)
  const debris=this.debris=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),960)
  this.root.add(debris);debris.frustumCulled=false
  this.scraps=Array.from({length:960},(_,i)=>{
   debris.setColorAt(i,new T.Color(choose([0x2d2c24,0x484035,0x463624,0x45473c,0x775342,0x3d3b39],r)))
   return {h:r(),speed:.32+r()*.61,off:r()*TAU,wide:r()*1.36+.81,a:r()*TAU,size:.21+r()**3*1.41}
  })
  const smoke=smokeTexture()
  this.spray=Array.from({length:54},()=>{
   const p=new T.Sprite(new T.SpriteMaterial({map:smoke,transparent:true,depthWrite:false,rotation:r()*PI}))
   this.root.add(p);p.visible=false;p.t=0;return p
  })
  this.sprayClock=0;this.next=0
  this.path=Array.from({length:220},()=>({x:0,z:0,s:0}))
  this.treads=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0x17130e,transparent:true,opacity:.37,depthWrite:false,side:T.DoubleSide}),440)
  this.treads.frustumCulled=false;this.root.add(this.treads)
  this.treadCount=0;this.last=null
 }
 strike(light,g){
  let s=g.storm
  const p=light.boltPos.set(s.x+(Math.random()<.5?-1:1)*(400+650*Math.random()),0,s.z+(Math.random()-.5)*760)
  const ground=height(p.x,p.z)
  p.y=ground+805
  this.flashHalo.position.set(p.x,ground+403,p.z)
  const verts=[],solid=new Solid()
  const zig=(a,b,depth,size,split)=>{
   if(depth<=0){
    verts.push(...a.toArray(),...b.toArray())
    if(size>.321)solid.beam(0xffffff,a.toArray(),b.toArray(),size,4)
    return
   }
   const center=a.clone().lerp(b,.5),span=a.distanceTo(b)*.29
   center.x+=(Math.random()-.5)*span*1.36;center.z+=(Math.random()-.5)*span
   zig(a,center,depth-1,size,split);zig(center,b,depth-1,size*.973,split)
   if(split&&depth>2&&Math.random()<.29)zig(center,center.clone().add(vec((Math.random()-.5)*span*5,-span*2.7,(Math.random()-.5)*span*3)),depth-1,size*.39,false)
  }
  zig(p,vec(p.x+Math.random()*168-84,ground,p.z),7,1.822,true)
  this.bolt.geometry.dispose();this.bolt.geometry=new T.BufferGeometry()
  this.bolt.geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  this.lightning.geometry.dispose();this.lightning.geometry=solid.geometry()
  return dist(p,g.p)
 }
 clear(){
  this.last=null;this.treadCount=0;this.treads.count=0
  for(const a of this.spray){a.t=0;a.visible=false}
 }
 update(g,dt,light,camera){
  const t=g.time,s=g.storm,p=g.p
  for(let i=0;i<this.probes.length;i++){
   const pr=this.probes[i],q=g.probes[i]
   pr.root.visible=!!q;if(!q)continue
   pr.root.position.set(q.x,height(q.x,q.z)+.033,q.z)
   pr.vane.rotation.y+=dt*(2+(q.wind||0)*.33);pr.led.material.opacity=.6+.4*sin(t*9)
  }
  this.lightning.visible=this.bolt.visible=this.flashHalo.visible=light.flash>.129
  this.flashHalo.material.opacity=light.flash*.65
  this.lightning.material.opacity=min(1,light.flash*2);this.bolt.material.opacity=this.lightning.material.opacity
  const debris=this.debris
  debris.visible=s.drop>.752&&s.peak>60
  if(debris.visible){
   let count=floor(smooth(.752,1,s.drop)*clamp(s.peak/268)*this.scraps.length)
   debris.count=count
   const base=height(s.x,s.z)
   for(let j=0;j<count;j++){
    const d=this.scraps[j],f=(d.h+t*d.speed*.097)%1,h=f*f*238
    const a=d.off-d.speed*t*(.65+50/(s.radius+52))+h*.016
    const r=(s.radius*1.117+16+.087*h)*d.wide
    obj.position.set(s.x+cos(a)*r+.19*h,base+.46+h,s.z+sin(a)*r)
    obj.rotation.set(d.a+t*1.67,a,t*4.3)
    const size=d.size*smooth(1,.773,f)
    obj.scale.set(size,.117*size,size*.58)
    obj.updateMatrix();debris.setMatrixAt(j,obj.matrix)
   }
   debris.instanceMatrix.needsUpdate=true
  }
  const moving=Math.abs(p.speed)>5&&!p.air
  this.sprayClock-=dt
  if(moving&&this.sprayClock<0&&p.dust>.07){
   this.sprayClock=.036
   for(let d of [-1,1]){
    const f=this.spray[this.next++%this.spray.length]
    const b=g.car===2?3.45:g.car===3?2.54:1.946
    f.position.set(p.x+d*.832*cos(p.yaw)-b*sin(p.yaw),height(p.x,p.z)+.341,p.z+d*.832*sin(p.yaw)+b*cos(p.yaw))
    f.t=1;f.visible=true;f.size=.94+p.dust*.7;f.opacity=p.dust*(p.road===0?.139:.334)
    f.material.color.set(g.wet>.24?0x99a5aa:0xc9a170)
   }
  }
  for(const f of this.spray)if(f.visible){
   f.t-=dt*(g.wet>.22?1.86:1.27)
   if(f.t<=0){f.visible=false;continue}
   f.position.x+=g.wind.x*.113*dt;f.position.y+=dt*.81;f.position.z+=g.wind.z*.116*dt
   f.scale.setScalar((1.711-1.304*f.t)*f.size)
   f.material.opacity=f.opacity*f.t
  }
  if(moving&&(p.braking||p.road!==0)&&(!this.last||dist(this.last,p)>.452)){
   const yaw=p.yaw
   for(let side of [-.897,.897]){
    const x=p.x+cos(yaw)*side-sin(yaw)*1.58,z=p.z+sin(yaw)*side+cos(yaw)*1.58
    const y=height(x,z)
    obj.position.set(x,y+.059,z)
    obj.rotation.set(-PI/2+height(x+sin(yaw),z-cos(yaw))-y,-yaw,0,'YXZ')
    obj.scale.set(.346,clamp(Math.abs(p.speed)*dt+.88,.96,2.1),1);obj.updateMatrix()
    this.treads.setMatrixAt((this.treadCount++)%440,obj.matrix)
   }
   this.treads.count=min(this.treadCount,440);this.treads.instanceMatrix.needsUpdate=true;this.last={x:p.x,z:p.z}
  }
 }
}

