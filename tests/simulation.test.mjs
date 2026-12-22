import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaultProfile,defaultSandbox,Session,grow,sampleWind,makeStorm,types,stages,ef} from '../src/simulation.js'
import {towns,nearbyTown,nearestRoad,surface,roadX,height,LIMIT} from '../src/map.js'
import {approach,nearestStation,windPlot} from '../src/telemetry.js'
import {dist} from '../src/math.js'

const tick=(g,seconds,keys={},fps=90)=>{
 for(let i=0;i<Math.round(fps*seconds);i++)g.step(1/fps,keys)
}
const manual=extra=>new Session({mode:'free',sandbox:{...defaultSandbox(),...extra}})
test('descent, touchdown, maintenance and rope-out follow the storm clock',()=>{
 const s=makeStorm(0,0,1,0,0,0)
 let prev=-1
 for(const [age,stage] of [[-10,0],[6,1],[19,2],[29,3],[61,4],[158,5],[184,5]]){
  s.age=age;grow(s,age)
  assert.equal(s.stage,stage)
  if(stage===3)assert.ok(s.drop>0&&s.drop<1&&!s.contact)
  if(stage===4)assert.ok(s.contact&&s.peak>185)
  if(stage===5)assert.ok(s.drop<prev)
  prev=s.drop
 }
 assert.equal(s.strength,0)
})
test('width, peak wind and low pressure track the selected vortex',()=>{
 let previous=0
 for(let k=0;k<4;k++){
  const s=grow(makeStorm(0,0,k,60,Math.PI/2,10),0)
  const core=sampleWind(s,s.radius,0,0),outside=sampleWind(s,3000,0,0)
  assert.ok(core.v>outside.v*3&&core.pressure<outside.pressure)
  assert.ok(s.radius>previous);previous=s.radius
  assert.ok(Math.abs(core.v-3.6*Math.hypot(core.x,core.z))<1e-8)
  assert.equal(s.vx,10)
 }
 assert.deepEqual([104,105,138,178,218,267,322].map(ef),['—','EF0','EF1','EF2','EF3','EF4','EF5'])
})
test('a highway intercept is reachable and profitable in the starter SUV',()=>{
 const g=new Session()
 while(g.p.z>12&&g.time<50)g.step(1/90,{up:true})
 tick(g,2.47,{brake:true})
 g.deploy();assert.equal(g.probes.length,1)
 tick(g,15.4,{down:true});tick(g,45,{brake:true})
 assert.ok(!g.dead&&g.profile.peak>=100&&g.profile.goal>=4)
 assert.ok(g.profile.cash>4200&&g.profile.storms===1)
 assert.equal(g.profile.cash,1200+g.earnings)
 tick(g,41);assert.equal(g.probes.length,0)
 g.finishStorm();assert.equal(g.profile.log.length,1)
})
test('surface, tires, braking and reverse change vehicle motion',()=>{
 const drive=(x,mods=[])=>{
  const g=new Session({profile:{...defaultProfile(),mods}})
  g.p.x=x
  tick(g,10,{up:true})
  return g
 }
 const asphalt=drive(2),field=drive(113),improved=drive(113,[3])
 assert.ok(asphalt.p.speed>improved.p.speed&&improved.p.speed>field.p.speed)
 tick(asphalt,5,{brake:true});assert.equal(asphalt.p.speed,0)
 tick(asphalt,2,{down:true});assert.ok(asphalt.p.speed<0)
})
test('deployment enforces maximum speed, cooldown, capacity and lifetime',()=>{
 const g=new Session();g.p.speed=24;g.deploy();assert.equal(g.probes.length,0)
 g.p.speed=0;g.deploy();g.deploy();assert.equal(g.probes.length,1)
 tick(g,4.1);g.deploy();tick(g,4.1);g.deploy();assert.equal(g.probes.length,2)
 g.profile.mods.push(0);g.deploy();assert.equal(g.probes[2].life,110)
 tick(g,81);assert.equal(g.probes.length,1)
})
test('free vehicle changes, storm control and measurements leave career untouched',()=>{
 const g=manual({speed:0,stage:3,auto:true})
 const initial=structuredClone(g.profile)
 g.setCar(2);g.deploy();tick(g,14);assert.ok(g.scanning&&g.storm.contact)
 g.setSandbox('kind',3);g.setSandbox('rain',65);g.setSandbox('auto',false)
 assert.equal(g.rain,.65)
 const age=g.storm.age
 tick(g,12);assert.equal(g.storm.age,age)
 assert.deepEqual(g.profile,initial)
 g.setSandbox('stage',5);tick(g,32);assert.equal(g.storm.stage,0)
})
test('Titan II anchors hold in a cone, an unprotected SUV goes airborne',()=>{
 const stop=g=>{g.spawn(true,{x:g.p.x+70,z:g.p.z});tick(g,1,{up:true})}
 const a=manual({speed:0}),b=manual({speed:0})
 a.setCar(3);a.anchor();stop(a);stop(b)
 assert.ok(a.p.anchor&&a.p.speed===0&&a.p.lift===0)
 assert.ok(b.p.lift>0)
})
test('vehicle loss charges once, resets ownership, and a fresh vehicle can drive',()=>{
 const g=new Session({profile:{...defaultProfile(),owned:[0,1,2],car:1}})
 g.hurt(9999);g.step(.01);assert.ok(g.dead)
 assert.deepEqual(g.profile.owned,[0,2]);assert.equal(g.profile.car,0)
 const after=g.profile.cash
 assert.equal(after,750);tick(g,2);g.recover(true)
 assert.equal(g.profile.cash,after);assert.equal(g.p.hp,100)
 tick(g,1,{up:true});assert.ok(g.p.speed>0&&!g.dead)
})
test('map roads and nearest station coincide with the physics model',()=>{
 for(const t of towns){
  assert.equal(surface(t.x,t.z),0);assert.equal(nearbyTown(t),t)
  const stop=nearestStation(t,towns);assert.equal(surface(stop.x,stop.z),0)
  const g=new Session()
  Object.assign(g.p,stop);g.refresh();assert.equal(g.station,t)
 }
 for(let z=-LIMIT;z<=LIMIT;z+=383){
  const u=nearestRoad(Math.sin(z)*4000,z)
  assert.ok(Number.isFinite(height(u.x,u.z)));assert.equal(surface(u.x,u.z),0)
  assert.equal(surface(roadX(0,z),z),0)
 }
})
test('wind record exports chronological time, pressure, location and instrument',()=>{
 const g=manual({speed:0})
 g.deploy();tick(g,10.12)
 const rows=g.log.tail()
 assert.equal(rows.length,11);assert.equal(rows.at(-1).records.length,2)
 const csv=g.log.csv(types,stages)
 assert.ok(csv.includes('Зонд 1')&&csv.includes('Борт')&&csv.includes('гПа'))
 assert.ok(!windPlot(g.log).includes('NaN'))
 for(let i=11;i<3701;i++){g.time=i;g.log.read(g)}
 assert.equal(g.log.tail().length,3600);assert.equal(g.log.tail()[0].seconds,101)
})
test('motion forecast finds the perpendicular projection, clamped to 75 seconds',()=>{
 const g=manual({heading:90,speed:36});g.spawn(true,{x:g.p.x-500,z:g.p.z+50})
 const q=approach(g);assert.equal(q.t,50);assert.ok(Math.abs(q.distance-50)<.01)
 g.storm.x-=1500;assert.equal(approach(g).t,75)
 g.setSandbox('speed',0);assert.equal(approach(g).t,0)
})
test('storm cycles keep running even when the observer stays parked',()=>{
 const g=new Session();tick(g,195,{brake:true})
 assert.equal(g.seq,2);assert.ok(!g.dead&&g.storm.age<=14)
 assert.ok(dist(g.storm,g.p)<3100)
})
test('different common frame rates yield similar straight-line travel',()=>{
 const g=manual({stage:0}),h=manual({stage:0})
 tick(g,9,{up:true},120);tick(h,9,{up:true},60)
 assert.ok(dist(g.p,h.p)<1)
})
