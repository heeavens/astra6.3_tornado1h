import * as T from 'three'
import {createCar,groundCar} from './car.js'
import {environment,vec,mesh,canvasTexture} from './geometry.js'
import {Atmosphere,updateLight} from './atmosphere.js'
import {Terrain} from './terrain.js'
import {County} from './world.js'
import {Effects} from './effects.js'
import {height,LIMIT} from './map.js'
import {makePlayer} from './simulation.js'
import {PI,RAD,clamp,sin,cos,min,max,abs,round,dist,atan2,smooth,mix,damping,wrap,bearing} from './math.js'

export class View{
 constructor(){
  this.first=false;this.drone=false;this.follow=false;this.dragging=false;this.probe=null
  this.pos=vec();this.look=0;this.camYaw=0;this.yaw=0;this.pitch=0;this.distance=1;this.timer=0
  this.zoom=1;this.wantedZoom=1;this.zoomed=false
 }
 cycleProbe(g){
  const n=this.probe?g.probes.indexOf(this.probe)+1:0
  this.probe=g.probes[n]||null
  this.first=this.drone=false
  this.follow=!!this.probe
  this.look=this.probe?bearing(this.probe,g.storm):g.p.yaw
  this.camYaw=g.p.yaw
  this.resetOrbit()
 }
 toggleCab(){
  this.probe=null
  this.first=!this.first;this.drone=false;this.follow=false;this.resetOrbit()
 }
 toggleDrone(g){
  this.probe=null
  this.drone=!this.drone;this.first=false;this.follow=false
  this.resetOrbit()
  if(this.drone){
   this.pos.y+=5;this.look=this.camYaw;this.pitch=.215
  }else this.camYaw=g.p.yaw
 }
 toggleFollow(){
  this.follow=!this.follow
  if(this.follow)this.first=false
  this.resetOrbit()
 }
 resetOrbit(){
  this.pitch=0;this.yaw=0;this.timer=0;this.distance=1;this.dragging=false;this.wantedZoom=1;this.zoomed=false
 }
 drag(dx,dy){
  this.timer=3.1
  if(this.drone||this.probe){
   this.follow=false;this.look+=dx*.004/this.zoom;this.pitch=clamp(this.pitch+dy*.004/this.zoom,-1.47,1.51)
  }else if(this.first){
   this.yaw=clamp(this.yaw+dx*.004,-1.27,1.27);this.pitch=clamp(this.pitch+dy*.003,-.51,.36)
  }else{
   this.follow=false;this.yaw+=dx*.006/this.zoom;this.pitch=clamp(this.pitch-dy*.004/this.zoom,-.221,1.095)
  }
 }
 wheel(delta){
  if(this.drone||this.first||this.probe)this.wantedZoom=clamp(this.wantedZoom*Math.exp(-delta*.0012),.74,4.7)
  else this.distance=clamp(this.distance*Math.exp(delta*.001),.69,2.526)
 }
 update(camera,g,car,dt,k,settings){
  const p=g.p,t=g.time,s=g.storm
  this.timer=max(0,this.timer-dt)
  if(this.probe&&!g.probes.includes(this.probe)){
   this.probe=null;this.follow=false;this.camYaw=p.yaw;this.resetOrbit()
  }
  const chase=this.follow&&s.stage!==0
  const auto=k.backView?PI:0
  if(!this.dragging&&!this.drone&&!this.probe&&this.timer<=0&&(abs(p.speed)>2||this.first)){
   this.yaw=wrap(this.yaw)*(1-damping(3.41,dt))
   this.pitch=mix(this.pitch,0,damping(3.4,dt))
  }
  this.zoom=mix(this.zoom,k.focus?max(1.7,this.wantedZoom):this.wantedZoom,damping(9,dt))
  let shake=settings.shake*(p.impact*.081+smooth(64,230,g.wind.v)*.0096+(p.road>0?.0032:.00072)*min(1,abs(p.speed)/20))
  const fov=this.probe?76:this.drone?59:this.first?73:58.5
  camera.fov=2/RAD*Math.atan(Math.tan(.5*fov*RAD)/this.zoom)+min(3,abs(p.speed)*.067)
  camera.near=this.first?.035:.105;camera.updateProjectionMatrix()
  if(this.probe){
   const q=this.probe
   this.pos.set(q.x,height(q.x,q.z)+1.597,q.z)
   camera.position.copy(this.pos)
   if(chase){
    this.look+=wrap(bearing(q,s)-this.look)*damping(7.5,dt)
    this.pitch=mix(this.pitch,-clamp(atan2(122,dist(q,s)),.09,.292),damping(6,dt))
   }
   const jitter=settings.shake*smooth(72,260,q.wind||0)*.021
   camera.rotation.set(-this.pitch+jitter*sin(t*34),-this.look+jitter*cos(t*71),jitter*sin(t*26),'YXZ')
   return
  }
  if(this.first){
   car.body.updateWorldMatrix(true,false)
   if(k.backView)this.pos.set(0,car.spec.roof-.206,car.spec.rear).applyMatrix4(car.body.matrixWorld)
   else this.pos.copy(car.cabin.pos).applyMatrix4(car.body.matrixWorld)
   camera.position.copy(this.pos)
   this.look=p.yaw+this.yaw+auto
   camera.quaternion.copy(car.body.getWorldQuaternion(new T.Quaternion()))
   camera.rotateY(-this.yaw-auto)
   camera.rotateX((k.backView?-.055:.061)-this.pitch+shake*sin(t*34))
   camera.rotateZ(shake*.72*cos(t*26))
   return
  }
  if(this.drone){
   let cruise=(k.boost?119:26)*dt
   let f=(+!!k.up)-(+!!k.down),r=(+!!k.right)-(+!!k.left)
   this.pos.x=clamp(this.pos.x+(f*sin(this.look)+r*cos(this.look))*cruise,-LIMIT,LIMIT)
   this.pos.z=clamp(this.pos.z+(-f*cos(this.look)+r*sin(this.look))*cruise,-LIMIT,LIMIT)
   this.pos.y=clamp(this.pos.y+((+!!k.ascend)-(+!!k.descend))*cruise,height(this.pos.x,this.pos.z)+.68,1050)
   if(chase){
    this.look+=wrap(bearing(this.pos,s)-this.look)*damping(4.87,dt)
    this.pitch=mix(this.pitch,atan2(this.pos.y-height(s.x,s.z)-149,dist(this.pos,s)),damping(4.1,dt))
   }
   camera.position.copy(this.pos);camera.rotation.set(-this.pitch,-this.look,0,'YXZ')
   return
  }
  let aim=chase?bearing(p,s):p.yaw
  if(p.air&&!chase)aim=bearing(p,s)
  let newYaw=aim+this.yaw+auto
  this.camYaw+=wrap(newYaw-this.camYaw)*damping(k.backView?16:p.air?2.1:chase?5.8:9.55,dt)
  if(dt>=1)this.camYaw=newYaw
  this.look=this.camYaw
  const truck=g.car===2,mult=[1,1.1,1.49,1.133][g.car]
  const D=(10.32+min(1.076,abs(p.speed)*.023))*mult*this.distance
  const a=.243+this.pitch+(truck?.046:0)
  const elev=truck?1.713:1.266
  const y=height(p.x,p.z)+max(p.lift*.46,0)+elev
  const dx=-sin(this.camYaw)*D*cos(a),dz=cos(this.camYaw)*D*cos(a)
  const limit=g.world?.clearance?.(p,y,dx,D*sin(a),dz)??1
  this.boom=min(limit,mix(this.boom??1,limit,damping(6,dt)))
  const compressed=smooth(7.7*mult,2.7*mult,this.boom*D)
  this.pos.set(p.x+dx*this.boom,y+sin(a)*D*this.boom+compressed*(truck?3.9:2.37),p.z+dz*this.boom)
  this.pos.y=max(this.pos.y,height(this.pos.x,this.pos.z)+.496)
  camera.position.copy(this.pos)
  const dy=chase?clamp(atan2(122-y,max(64,dist(p,s))),0,.186):0
  let pitch=.076+a-.243-dy*.545+(truck?.045:0)+compressed*.351
  pitch-=.089*smooth(1.12,1.63,this.zoom)
  if(p.air)pitch-=atan2(.71*p.lift,D)
  camera.rotation.set(-pitch+shake*sin(70*t),-this.camYaw+shake*.45*sin(44*t),shake*cos(t*48),'YXZ')
 }
}
export class Engine{
 constructor(element,options){
  this.options=options
  const renderer=this.renderer=new T.WebGLRenderer({canvas:element,antialias:true,powerPreference:'high-performance',alpha:false})
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=this.scene=new T.Scene()
  this.camera=new T.PerspectiveCamera(59,innerWidth/innerHeight,.1,8900)
  const env=this.env=environment(renderer)
  scene.environment=env
  const light=this.light={key:new T.DirectionalLight(),fill:new T.HemisphereLight(),dir:vec(),boltPos:vec()}
  scene.add(light.key,light.fill,light.key.target)
  light.key.castShadow=true;light.key.shadow.mapSize.set(2048,2048)
  Object.assign(light.key.shadow.camera,{left:-74,right:74,top:74,bottom:-74,near:.5,far:300})
  light.key.shadow.camera.updateProjectionMatrix();light.key.shadow.normalBias=.027;light.key.shadow.bias=-.0002
  this.cars=[0,1,2,3].map(createCar)
  this.cars.forEach(c=>{scene.add(c.root);c.root.visible=false})
  this.studio=new Studio(this.env)
  this.cam=new View();this.resize()
 }
 load(){
  if(!this.atm){
   this.atm=new Atmosphere(this.renderer)
   this.land=new Terrain(this.scene)
   this.county=new County(this.scene,this.land)
   this.fx=new Effects(this.scene)
  }else{this.county.reset();this.fx.clear()}
  this.cam=new View();this.resize()
 }
 resize(){
  let w=innerWidth,h=innerHeight,q=this.options.quality
  this.camera.aspect=w/h
  const scale=min([.8,1,1.4][q],devicePixelRatio,Math.sqrt([835000,1440000,2370000][q]/(w*h)))
  this.w=max(1,round(w*scale));this.h=max(1,round(h*scale))
  this.renderer.setSize(this.w,this.h,false)
  this.renderer.shadowMap.enabled=q>0
  if(this.atm)this.atm.resize(this.w,this.h,q)
  this.county&&(this.county.dirty=true)
 }
 select(id,studio=false){
  const scene=studio?this.studio.scene:this.scene
  for(let i=0;i<4;i++){
   const car=this.cars[i]
   if(car.root.parent!==scene)scene.add(car.root)
   car.root.visible=id===i
  }
  this.car=this.cars[id]
 }
 play(g,dt,keys,reset=false,viewDt=dt){
  if(!this.car||this.car.model!==g.car||this.car.root.parent!==this.scene)this.select(g.car)
  const {p}=g,{cam,camera,options,car,light,county}=this
  const first=cam.first
  groundCar(car,p)
  cam.update(camera,g,car,reset?1:viewDt,keys,options)
  updateLight(light,g,options,camera.position)
  this.scene.environmentIntensity=(.092+light.sun*.787)*(1-g.rain*.43)
  car.animate(dt,p,g.wind.v,g.time,first,light.sun<.47||g.rain>.46)
  const wipe=g.rain>.113&&options.autoWiper?clamp((sin(g.time*(3+g.rain*3.4))+1)*.52):0
  for(const w of car.cabin.wipers)w.rotation.set(.268,0,-1.67*wipe)
  this.land.update(camera.position,g,light,options.quality)
  county.update(g,dt,camera.position,options.quality,light.sun)
  this.fx.update(g,dt,light,camera)
  if(cam.probe)this.fx.probes[g.probes.indexOf(cam.probe)].root.visible=false
  if(first&&keys.backView)car.interior.visible=false
  if(first&&!keys.backView)this.atm.rearView(this.scene,car,g,light,options)
  else this.atm.lastRear=null
  this.atm.render(this.scene,camera,g,light,cam,options)
 }
 garage(id,dt,t){
  if(this.car?.model!==id||this.car.root.parent!==this.studio.scene)this.select(id,true)
  this.studio.draw(this.renderer,this.car,dt,t)
 }
}
class Studio{
 constructor(env){
  const scene=this.scene=new T.Scene()
  scene.environment=env;scene.environmentIntensity=.884;scene.background=new T.Color(0x101c23);scene.fog=new T.FogExp2(0x101c23,.033)
  this.camera=new T.PerspectiveCamera(31,1,.04,128)
  const sun=new T.DirectionalLight(0xffeed9,3.515)
  sun.position.set(-5.1,6.32,-3.14);sun.castShadow=true
  sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.011;sun.shadow.bias=-.00014
  Object.assign(sun.shadow.camera,{left:-7,right:7,bottom:-7,top:7})
  const rim=new T.DirectionalLight(0x91ceff,3.34)
  rim.position.set(1,4,7)
  const orange=new T.PointLight(0xff6812,60,15)
  orange.position.set(5,2.7,.74)
  scene.add(sun,rim,orange,new T.HemisphereLight(0xccedff,0x92745f,.681))
  const floor=canvasTexture(1024,1024,(ctx,w,h)=>{
   ctx.fillStyle='#212c31';ctx.fillRect(0,0,w,h)
   ctx.strokeStyle='#354047';ctx.lineWidth=1.3
   for(let i=0;i<32;i++){
    ctx.beginPath();ctx.moveTo(i*32,0);ctx.lineTo(i*32,1024);ctx.stroke()
    ctx.beginPath();ctx.moveTo(0,i*32);ctx.lineTo(1024,i*32);ctx.stroke()
   }
   for(let i=0;i<20000;i++){
    ctx.fillStyle='rgba(0,0,0,'+Math.random()*.24+')'
    ctx.fillRect(Math.random()*w,Math.random()*h,Math.random()*4,Math.random()*3)
   }
  })
  const mat=new T.MeshStandardMaterial({map:floor,roughness:.562,metalness:.48})
  const pad=mesh(scene,new T.PlaneGeometry(90,90),mat)
  pad.rotation.x=-PI/2;pad.castShadow=false
  mesh(scene,new T.CylinderGeometry(5.582,5.699,.161,96),new T.MeshStandardMaterial({color:0x263034,metalness:.582,roughness:.426}),0,.01,0)
  for(let i=0;i<2;i++){
   let radius=5.341+.156*i
   const ring=mesh(scene,new T.RingGeometry(radius,radius+.035,128),new T.MeshBasicMaterial({color:i?0xb1b5b4:0xff7c18}),0,.104,0,false)
   ring.rotation.x=-PI/2
  }
  this.yaw=-2.149;this.up=.277;this.timer=0;this.p=makePlayer(0,0)
 }
 draw(ren,car,dt,t){
  const cam=this.camera,n=car.model
  this.timer-=dt
  if(this.timer<0)this.yaw+=dt*.106
  let size=[1,1.099,1.71,1.155][n]
  car.root.position.set(0,.098,0);car.root.rotation.set(0,0,0);car.body.rotation.set(0,0,0);car.body.position.set(0,0,0)
  car.animate(dt,this.p,10,t,false);car.spot.intensity=0;car.shadow.visible=true
  const a=innerWidth/innerHeight
  const phone=a<1.01
  cam.aspect=a;cam.clearViewOffset()
  cam.setViewOffset(innerWidth,innerHeight,innerWidth*(phone?0:-.14),innerHeight*(phone?.138:-.023),innerWidth,innerHeight)
  const d=size*max(10.73,(phone?11.2:18.46)/a),aim=n===2?2.246:1.264
  cam.position.set(d*sin(this.yaw)*cos(this.up),aim+d*sin(this.up),d*cos(this.yaw)*cos(this.up))
  cam.lookAt(0,aim,0)
  ren.setRenderTarget(null);ren.render(this.scene,cam)
 }
}

