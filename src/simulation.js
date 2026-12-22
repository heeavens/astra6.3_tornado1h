import {PI,RAD,sin,cos,abs,min,max,hypot,round,exp,clamp,smooth,mix,damping,wrap,dist,bearing,choose,meters} from './math.js'
import {Log} from './telemetry.js'
import {LIMIT,nearbyTown,nearestRoad,surface,towns} from './map.js'

export const vehicles=[
 {name:'Scout 4×4',type:'Внедорожник',price:0,top:172,acc:6.4,field:.56,limit:138,mass:2.1,armor:1,range:950,probes:2,
  desc:'Лёгкий внедорожник с метеостанцией на крыше. Манёврен на шоссе. Держите дистанцию от ядра.'},
 {name:'Outrider X',type:'Пикап',price:4200,top:198,acc:7.6,field:.75,limit:172,mass:3.2,armor:1.55,range:1100,probes:3,
  desc:'Быстрый пикап с длинноходной подвеской. Пройдёт по полю там, где шоссе уводит от грозы.'},
 {name:'Doppler 6',type:'Мобильный радар',price:7800,top:132,acc:4.2,field:.42,limit:191,mass:8.7,armor:2,range:2100,probes:4,
  desc:'Шести­колёсная лаборатория с поворотной антенной. Собирает данные издалека и удваивает доход с радара.'},
 {name:'Titan II',type:'Бронеперехватчик',price:11800,top:149,acc:4.7,field:.55,limit:252,mass:7.5,armor:3.8,range:1200,probes:3,
  desc:'Бронированная капсула с опускаемыми щитами. Остановитесь и нажмите X, чтобы закрепиться при ветре до 370 км/ч.'}
]
export const upgrades=[
 {name:'Усиленные зонды',desc:'Ещё один зонд и 30 дополнительных секунд записи.',price:1700},
 {name:'Спектрометр',desc:'На 45% больше дохода от всех измерений.',price:2850},
 {name:'Защита кузова',desc:'На 35% меньше урона от ветра и столкновений.',price:3300},
 {name:'Вездеходные шины',desc:'Выше сцепление и скорость на грунте и в поле.',price:2050}
]
export const types=[
 {name:'Канат',peak:161,radius:28,speed:14,ef:1},
 {name:'Конус',peak:220,radius:68,speed:11.5,ef:2},
 {name:'Колонна',peak:282,radius:121,speed:13,ef:4},
 {name:'Клин',peak:358,radius:260,speed:9,ef:5}
]
export const stages=['Ясно','Рост облаков','Суперъячейка','Воронка','Торнадо','Распад']
export const stageAges=[-10,6,19,29,60,158]
export const defaultProfile=()=>({cash:1200,car:0,owned:[0],mods:[],goal:0,earned:0,storms:0,peak:0,probeCount:0,km:0,losses:0,visited:[],log:[]})
export const objectives=[
 {text:'Войдите в зону сбора данных',reward:550},
 {text:'Поставьте зонд на пути грозы',reward:650},
 {text:'Замерьте зондом ветер от 100 км/ч',reward:1200},
 {text:'Снимите 30 с бортовых показаний',reward:950},
 {text:'Доберитесь до АЗС в любом городе',reward:900},
 {text:'Перехватите зондом порыв от 160 км/ч',reward:1800},
 {text:'Запишите 10 с при ветре от 90 км/ч',reward:1650},
 {text:'Разместите 3 зонда одновременно',reward:1500},
 {text:'Снимите зондом порыв от 240 км/ч',reward:2600},
 {text:'Исследуйте три городка',reward:3200}
]
export const defaultOptions=()=>({volume:.62,mute:false,quality:2,shake:.7,flashes:true,tips:true,autoWiper:true,units:0})
export const defaultSandbox=()=>({kind:1,stage:4,speed:38,heading:80,distance:1150,rain:-1,wind:100,hour:18.25,auto:false,damage:false})
export const ef=v=>v<105?'—':v<138?'EF0':v<178?'EF1':v<218?'EF2':v<267?'EF3':v<322?'EF4':'EF5'
export function makeStorm(x,z,kind,age,heading,speed){
 return {x,z,kind,age,heading,speed,vx:sin(heading)*speed,vz:-cos(heading)*speed,cover:0,drop:0,strength:0,radius:0,peak:0,stage:0,record:0,autoPay:0,probed:false,track:[],best:0,contact:false,damage:0}
}
export function grow(s,time,wind=1){
 const v=types[s.kind],a=s.age
 s.stage=a<0?0:a<13?1:a<25?2:a<39?3:a<146?4:5
 s.cover=smooth(-4,27,a)*(1-.83*smooth(155,186,a))
 s.drop=smooth(24,40,a)*(1-smooth(149,171,a))
 s.strength=smooth(32,57,a)*(1-smooth(140,167,a))
 s.contact=s.drop>.927
 s.radius=v.radius*(.32+.68*s.strength)*(1+.075*sin(time*.27)+.05*sin(time*.17+1))
 s.peak=(s.strength*(v.peak-47)*(.98+.052*sin(time*.43)+.028*cos(time*1.35))+s.cover*47)*wind
 s.vx=sin(s.heading)*s.speed;s.vz=-cos(s.heading)*s.speed
 return s
}
// Tangential core with inward flow, gust modulation, and a broad inflow skirt.
// Distances use metres. Wind speed is in km/h, vehicle velocity in m/s.
export function sampleWind(s,x,z,time,mult=1){
 const dx=x-s.x,dz=z-s.z,d=max(.01,hypot(dx,dz))
 const r=max(1,s.radius),k=d/r
 const gust=1+.09*sin(time*1.45+x*.013+z*.007)+.044*sin(time*3.13+x*.021)
 const back=(10+4*sin(time*.21)+s.cover*(11+22*exp(-d/1450)))*mult*gust
 const fall=k<1?.83+.17*k:powWind(k)
 const v=back+max(0,s.peak-back)*fall*(.72+.28*s.drop)*gust
 const angle=Math.atan2(dz,dx)-2.01
 const f=clamp(s.cover*1.2-d/5200)
 const direction=2.24+wrap(angle-2.24)*f
 return {v,d,x:v*cos(direction)/3.6,z:v*sin(direction)/3.6,pressure:1013-s.cover*11*exp(-d/1600)-s.peak*s.peak*.00062/(1+.53*k*k)+.35*sin(.54*time)}
}
const powWind=k=>Math.pow(k,-.76)
export function makePlayer(x=2.25,z=1120,yaw=0){
 return {x,z,yaw,speed:0,side:0,steer:0,roll:0,tilt:0,spin:0,lift:0,vy:0,air:0,hp:100,anchor:false,braking:false,throttle:0,lights:false,road:0,slide:0,impact:0,dust:0,odometer:0}
}
export class Session{
 constructor({mode='career',profile=defaultProfile(),sandbox=defaultSandbox(),event=()=>{},world=null}={}){
  this.free=mode==='free';this.profile=profile;this.event=event;this.world=world
  this.sandbox={...sandbox}
  this.rate=1
  this.car=profile.car;this.p=makePlayer();this.time=0;this.probes=[]
  this.waypoint=null;this.seq=0;this.dead=false;this.cooldown=0;this.lastPay=0;this.goalTime=0;this.goalId=profile.goal
  this.earnings=0;this.revenue=0;this.surge=0;this.pathTimer=0;this.impactTimer=0;this.stuckTimer=0
  this.wet=.08;this.flash=0;this.thunder=10;this.lastHit=0;this.gust=0;this.rain=0
  this.siren=0;this.station=null;this.stopTime=0;this.lastTown=null;this.fee=0
  this.log=new Log();this.spawn(true);this.refresh();this.log.read(this)
 }
 get spec(){return vehicles[this.car]}
 get capacity(){return this.spec.probes+(+this.has(0))}
 get range(){return this.spec.range}
 get hour(){return this.free?this.sandbox.hour:16.5+2.6*(.5-.5*cos(this.time*.008))}
 get lossEnabled(){return !this.free||this.sandbox.damage}
 has(i){return this.free || this.profile.mods.includes(i)}
 spawn(first=false,at=null){
  const p=this.p,b=this.sandbox
  if(this.free){
   const fwd={x:p.x+sin(p.yaw)*b.distance,z:p.z-cos(p.yaw)*b.distance}
   const target=at||(first?{x:fwd.x-226,z:fwd.z}:fwd)
   this.storm=makeStorm(clamp(target.x,-LIMIT-500,LIMIT+500),clamp(target.z,-LIMIT-500,LIMIT+500),b.kind,stageAges[b.stage],b.heading*RAD,b.speed/3.6)
  }else if(first){
   this.storm=makeStorm(-772,-54,1,3,77*RAD,11.5)
  }else{
   const kind=choose([0,2,3,1,2,3])
   const heading=bearing(p,{x:0,z:0})+(Math.random()-.5)*1.3
   const targetX=clamp(p.x+sin(heading)*1150,-3800,3800),targetZ=clamp(p.z-cos(heading)*1150,-3800,3800)
   let a=heading+(Math.random()<.5?1:-1)*1.25
   this.storm=makeStorm(targetX-700*sin(a),targetZ+700*cos(a),kind,0,a,types[kind].speed*(.82+.4*Math.random()))
  }
  this.seq++;this.thunder=3+Math.random()*5;this.pathTimer=0
  grow(this.storm,this.time,this.free?b.wind/100:1)
  this.refresh()
  if(!first)this.event('new',this.storm)
 }
 setSandbox(key,value){
  let b=this.sandbox,s=this.storm
  b[key]=value
  if(key==='kind')s.kind=value
  if(key==='stage'){s.age=stageAges[value];if(value===3||value===5)b.auto=true}
  if(key==='speed')s.speed=value/3.6
  if(key==='heading')s.heading=value*RAD
  grow(s,this.time,b.wind/100)
  this.refresh()
 }
 refresh(){
  const s=this.storm,p=this.p,b=this.sandbox
  this.wind=sampleWind(s,p.x,p.z,this.time,this.free?b.wind/100:1)
  this.rain=this.free&&b.rain>=0?b.rain/100:s.cover*smooth(2500,350,this.wind.d)*(.52+.28*sin(.07*this.time+1)+.14*cos(.04*this.time))
  this.rain=clamp(this.rain)
  this.town=nearbyTown(p)
  this.station=towns.find(t=>abs(p.x-t.x-33)<29&&abs(p.z-t.z-31)<24)
  this.scanning=s.cover>.38&&this.wind.d<this.range
  this.siren=s.contact?Math.max(...towns.map(t=>smooth(1550,300,dist(t,s))*smooth(1250,170,dist(t,p)))):0
 }
 get anchorLimit(){return this.p.anchor?370:this.spec.limit}
 anchor(){
  const p=this.p
  if(this.car!==3)return this.event('warn','Опоры есть только у Titan II')
  if(abs(p.speed)>1.4||p.air>0)return this.event('warn','Для установки опор остановитесь')
  p.anchor=!p.anchor;this.event('msg',p.anchor?'Опоры опущены · X  Убрать':'Опоры подняты')
 }
 setCar(i){
  if(this.car===i)return
  this.car=i
  if(!this.free)this.profile.car=i
  this.p.anchor=false;this.p.speed=0;this.p.side=0;this.p.steer=0;this.p.air=0;this.p.lift=0;this.p.roll=0
  this.refresh();this.event('car')
 }
 deploy(){
  if(this.cooldown>0)return this.event('warn','Подготовка зонда · '+Math.ceil(this.cooldown)+' с')
  if(this.probes.length>=this.capacity)return this.event('warn','Все зонды работают. Дождитесь конца записи.')
  if(abs(this.p.speed)>22)return this.event('warn','Снизьте скорость до 79 км/ч')
  if(this.p.air>0)return
  const p=this.p,life=this.has(0)?110:80
  const q={x:p.x-sin(p.yaw)*(this.car===2?5.86:3.9),z:p.z+cos(p.yaw)*(this.car===2?5.86:3.9),life,maxLife:life,peak:0,paid:0,record:0,minP:1020,serial:++this.lastPay}
  this.probes.push(q);this.cooldown=4
  if(!this.free)this.profile.probeCount++
  this.event('probe',q)
 }
 pay(value,label=''){
  if(this.free)return
  const amount=round(value)
  if(amount<=0)return
  this.earnings+=amount;this.profile.cash+=amount;this.profile.earned+=amount
  this.event('pay',{amount,label})
 }
 get mission(){
  const g=this.profile.goal
  if(g<objectives.length)return objectives[g]
  const n=125+((g-10)%5)*25
  return {text:'Запишите порыв от '+n+' км/ч новым зондом',reward:900+(n-125)*11,needed:n}
 }
 get hint(){
  const g=this.profile.goal
  return [
   'Радиус '+meters(this.range)+' · '+meters(this.wind.d)+' до ячейки',
   'На пунктире · E при скорости до 79 км/ч',
   (this.probes.length?'Отъезжайте · пик ':'Установите зонд · пик ')+round(this.probePeak||0)+' км/ч',
   Math.min(30,Math.floor(this.goalTime))+' / 30 с',
   'M · Выберите ближайшую АЗС на карте',
   'Пик на зондах  '+round(this.probePeak||0)+' км/ч',
   min(10,Math.floor(this.goalTime))+' / 10 с',
   this.probes.length+' / 3  ·  Дополнительный слот в гараже',
   'Пик на зондах  '+round(this.probePeak||0)+' км/ч',
   this.profile.visited.length+' / 3'
  ][g]||'Пик на зондах  '+round(this.probePeak||0)+' км/ч'
 }
 science(dt){
  const s=this.storm,pr=this.profile,boost=this.has(1)?1.45:1
  let gain=0
  if(this.scanning){
   const rate=(6+(.022*s.peak+35*s.strength)*(.27+.73*smooth(this.range,s.radius,this.wind.d)))*(this.car===2?2:1)
   const inc=min(rate*dt,max(0,2600*(this.car===2?2:1)-s.autoPay))
   s.record+=dt;s.autoPay+=inc;gain+=inc
   s.best=max(s.best,this.wind.v)
  }
  this.probePeak=0
  for(let i=this.probes.length-1;i>=0;i--){
   const q=this.probes[i]
   q.life-=dt
   const w=sampleWind(s,q.x,q.z,this.time,this.free?this.sandbox.wind/100:1)
   q.wind=w.v;q.pressure=w.pressure;q.sample=w;q.recording=w.d<780&&s.cover>.35
   if(q.recording){
    q.peak=max(q.peak,w.v);q.minP=min(q.minP,w.pressure);q.record+=dt
    s.best=max(s.best,q.peak)
    const total=powBonus(q.peak)+min(q.record,50)*5
    gain+=max(0,total-q.paid);q.paid=total
    if(!s.probed&&q.peak>=100){s.probed=true;if(!this.free)pr.storms++;this.event('capture',q)}
   }
   this.probePeak=max(this.probePeak,q.peak)
   if(q.life<=0){this.probes.splice(i,1);this.event('endprobe',q)}
  }
  this.log.read(this)
  if(this.free)return
  pr.peak=max(pr.peak,s.best)
  this.revenue+=gain*boost
  if(this.revenue>=1){const amount=Math.floor(this.revenue);this.revenue-=amount;this.pay(amount)}
  const g=pr.goal
  if(this.town&&!pr.visited.includes(this.town.name))pr.visited.push(this.town.name)
  if((g===3&&this.scanning)||(g===6&&this.wind.v>=90))this.goalTime+=dt
  let done=[this.scanning,this.probes.some(q=>dist(q,s)<1250),this.probePeak>=100,this.goalTime>=30,!!this.station,this.probePeak>=160,this.goalTime>=10,this.probes.length>=3,this.probePeak>=240,pr.visited.length>=3][g]
  if(g>=10)done=this.probes.some(q=>q.serial>(this.bonusCut||0)&&q.peak>=this.mission.needed)
  if(done){
   const m=this.mission
   this.pay(m.reward,m.text);pr.goal++;this.goalTime=0;this.bonusCut=this.lastPay
   this.event('goal',m)
  }
 }
 hurt(value){
  if(!this.lossEnabled)return
  this.p.hp=max(0,this.p.hp-value*(this.has(2)?.65:1)/this.spec.armor)
 }
 impact(speed){
  if(this.impactTimer>0||speed<2)return
  this.impactTimer=.45;this.p.impact=clamp(speed/17)
  this.hurt(1.02*max(0,speed-3)**1.17);this.event('hit',speed)
 }
 drive(dt,k){
  const p=this.p,s=this.storm,c=this.spec,w=this.wind
  p.road=surface(p.x,p.z);this.impactTimer-=dt
  const field=p.road===2,dirt=p.road===1,bad=p.road>0,tires=this.has(3)
  const grip=(field?.58:dirt?.75:1)*(bad&&tires?1.26:1)*(1-this.wet*(field?.31:.17))
  let top=c.top/3.6*(field?c.field:dirt?.82:1)*(bad&&tires?1.16:1)*(p.hp<30?.7:1)
  const throttle=(k.up?1:0)-(k.down?1:0)
  p.throttle=throttle;p.braking=k.brake||p.speed*throttle<-.4
  p.steer=mix(p.steer,(k.right?1:0)-(k.left?1:0),damping(7,dt))
  let v=abs(p.speed)
  let force=throttle*(throttle<0?min(4,c.acc):c.acc)*(.62+.38*grip)*(1-.72*clamp(v/top)**1.75)
  const rolling=(bad?1:.34)+.00085*v*v+(v>top?min(7,(v-top)*.9):0)
  const stop=(k.brake?13*grip+3:p.braking?11*grip+2:0)+rolling
  if(p.lift<.18){
   if(!p.braking&&!k.brake)p.speed+=force*dt
   p.speed=Math.sign(p.speed)*max(0,abs(p.speed)-stop*dt)
   p.speed=clamp(p.speed,-12.5,max(top,abs(p.speed)>top+1?abs(p.speed):top))
   const steering=p.steer*clamp(p.speed/6,-1,1)*(1.55/(1+v*.035))*(.7+.3*grip)*(k.brake?1.32:1)*(this.car===2?.78:1)
   p.yaw+=steering*dt
   p.slide=mix(p.slide,-steering*v*(k.brake?.41:.105)/grip,damping(6,dt))
  }
  const along=w.x*sin(p.yaw)-w.z*cos(p.yaw),across=w.x*cos(p.yaw)+w.z*sin(p.yaw)
  const stress=w.v/this.anchorLimit
  const windForce=clamp((stress-.22)*1.2,0,2.4)
  const lift=stress>1.17&&w.d<s.radius*1.68&&s.contact&&!p.anchor
  if(lift&&p.air<=0){p.air=.01;p.vy=4;this.event('lift')}
  if(p.anchor&&stress>1.04){p.anchor=false;this.event('warn','Ветер сорвал опоры')}
  if(p.anchor){
   p.speed=0;p.side=0;p.slide=0
  }else if(p.air>0){
   p.air+=dt;p.yaw+=dt*1.62
   p.vy+=dt*((lift&&p.air<2.8)?8*(stress-.7):-13)
   p.lift+=p.vy*dt
   p.roll+=2.9*dt;p.tilt+=1.24*dt
   p.speed=mix(p.speed,along*.7,damping(4,dt));p.side=mix(p.side,across*.7,damping(4,dt))
   if(p.lift<0){p.lift=0;p.air=0;p.roll=wrap(p.roll);p.tilt=wrap(p.tilt);p.vy=0;this.impact(30);p.speed*=.23;p.side=0}
  }else{
   p.side=mix(p.side,across*windForce*windForce*.16/grip,damping(5.2,dt))
   p.speed+=along*windForce*.07*dt
   p.yaw+=across*windForce*.003*dt
   const bump=bad?.009*v*sin(p.odometer*1.7):0
   p.roll=mix(p.roll,clamp(p.steer*v*.0026+across*.0015*windForce+bump*.16,-.42,.42),damping(6,dt))
   p.tilt=mix(p.tilt,clamp((p.braking?-.046:throttle*.018)*min(1,v/5)+bump*.19,-.1,.1),damping(7,dt))
  }
  if(stress>.77&&s.contact)this.hurt(dt*(stress-.77)**1.65*34)
  const lat=p.slide+p.side,dx=(p.speed*sin(p.yaw)+lat*cos(p.yaw))*dt,dz=(-p.speed*cos(p.yaw)+lat*sin(p.yaw))*dt
  p.x+=dx;p.z+=dz;p.odometer+=hypot(dx,dz);p.spin-=p.speed*dt/.44
  if(!this.free)this.profile.km+=hypot(dx,dz)*.001
  if(p.lift<2&&this.world)this.world.collide(this)
  if(abs(p.x)>LIMIT||abs(p.z)>LIMIT){
   p.x=clamp(p.x,-LIMIT+5,LIMIT-5);p.z=clamp(p.z,-LIMIT+5,LIMIT-5);p.speed*=-.2;p.side=0;p.yaw+=PI
   this.event('warn','Граница района. Курс развёрнут.')
  }
  p.impact=max(0,p.impact-dt*2.7);p.dust=mix(p.dust,clamp((v-3)/18)*(bad||this.wet>.3?1:0),damping(4,dt))
  this.stopTime=v<1?this.stopTime+dt:0
 }
 travel(point){
  if(!this.free)return
  const road=nearestRoad(point.x,point.z)
  const p=this.p
  this.p=Object.assign(makePlayer(clamp(road.x,-4765,4765),clamp(road.z,-4765,4765),road.yaw),{hp:p.hp,lights:p.lights,odometer:p.odometer})
  this.waypoint=dist(this.p,point)>29?point:null
  this.refresh();this.event('recover')
 }
 recover(failed=false){
  if(failed){
   if(!this.free&&this.car!==0)this.setCar(0)
   this.dead=false
   this.p=makePlayer(2.25,1120,0);this.probes=[];this.spawn(true)
  }else{
   const p=this.p
   let {x,z,yaw}=nearestRoad(p.x,p.z)
   if(dist({x,z},this.storm)<400&&this.storm.contact){x=2.25;z=1120;yaw=0}
   this.p=Object.assign(makePlayer(clamp(x,-4720,4720),clamp(z,-4720,4720),yaw),{hp:p.hp,lights:p.lights,odometer:p.odometer})
  }
  this.refresh();this.event('recover')
 }
 finishStorm(){
  const s=this.storm
  if(!this.free&&s.record+s.best>0){
   this.profile.log.unshift({kind:s.kind,peak:round(s.best),duration:round(s.record),damage:s.damage})
   this.profile.log.length=min(this.profile.log.length,10)
  }
 }
 step(dt,k={}){
  if(this.dead)return
  this.time+=dt;this.cooldown=max(0,this.cooldown-dt)
  const s=this.storm,b=this.sandbox
  if(!this.free||b.auto)s.age+=dt
  const prev=s.stage
  if(s.age>185||((abs(s.x)>LIMIT+950||abs(s.z)>LIMIT+950)&&s.stage!==0)){
   this.finishStorm()
   if(this.free){b.stage=0;b.auto=false}
   this.spawn();return
  }
  if(!this.free)s.heading+=.0023*sin(.11*this.time)*dt
  grow(s,this.time,this.free?b.wind/100:1)
  if(s.stage>0){s.x+=s.vx*dt;s.z+=s.vz*dt}
  if(prev!==s.stage){this.event('stage',s);if(this.free)b.stage=s.stage}
  this.refresh()
  this.wet=mix(this.wet,this.rain,damping(this.wet<this.rain?.17:.025,dt))
  this.drive(dt,k);this.science(dt)
  this.thunder-=dt;this.flash=max(0,this.flash-2.8*dt)
  if(this.thunder<0&&s.cover>.46){
   this.flash=1;this.thunder=3+Math.random()*10;this.event('flash',s)
  }
  this.pathTimer-=dt
  if(this.pathTimer<=0&&s.contact){
   this.pathTimer=.18
   if(!s.track.length||dist(s.track.at(-1),s)>max(6,s.radius*.24))s.track.push({x:s.x,z:s.z,r:s.radius})
   this.world?.destroy(this)
  }
  if(this.waypoint&&dist(this.waypoint,this.p)<22){this.waypoint=null;this.event('msg','Вы прибыли к метке')}
  if(this.p.hp<=0){
   this.dead=true;this.fee=this.free?0:min(450,this.profile.cash)
   if(!this.free){
    this.profile.losses++
    this.profile.cash-=this.fee
    this.profile.owned=this.profile.owned.filter(i=>i===0||i!==this.car)
    this.profile.car=0
   }
   this.event('lost')
  }
 }
}
function powBonus(v){return max(0,v-40)**1.42*1.72}

