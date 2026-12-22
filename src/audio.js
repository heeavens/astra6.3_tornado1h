import {clamp,sin,min,abs,smooth,dist,rng} from './math.js'

// All sounds originate here. Short envelopes avoid clicks when a tab loses
// focus, and the storm mix follows distance even when the camera is airborne.
export class Sound{
 constructor(options){
  this.options=options;this.ready=false;this.suspended=false;this.running=false
 }
 start(){
  if(this.ready){if(this.c.state==='suspended')this.c.resume().catch(()=>{});return}
  if(!window.AudioContext&&!window.webkitAudioContext)return
  const c=this.c=new (window.AudioContext||window.webkitAudioContext)()
  this.master=c.createGain();this.master.gain.value=.0001
  const limiter=c.createDynamicsCompressor()
  limiter.threshold.value=-14;limiter.knee.value=9;limiter.ratio.value=5;limiter.attack.value=.012;limiter.release.value=.22
  this.master.connect(limiter);limiter.connect(c.destination)
  this.limiter=limiter
  this.field=c.createGain();this.field.gain.value=.001;this.field.connect(this.master)
  this.out=c.createBiquadFilter();this.out.type='lowpass';this.out.frequency.value=17000;this.out.connect(this.field)
  this.buffers={}
  const r=rng(9882)
  for(const name of ['air','low','rain']){
   let buffer=c.createBuffer(2,c.sampleRate*5,c.sampleRate)
   for(let j=0;j<2;j++){
    const a=buffer.getChannelData(j)
    let low=0,shower=0
    for(let i=0;i<a.length;i++){
     const n=r()*2-1
     low=(low+.023*n)*.983
     shower=r()<.0018?r():shower*.967
     a[i]=name==='air'?n:name==='low'?low*2.83:n*(.24+shower)
    }
   }
   this.buffers[name]=buffer
  }
  this.wind=this.loop('low','bandpass',386,.69)
  this.howl=this.loop('air','bandpass',754,8)
  this.air=this.loop('air','bandpass',2135,.85)
  this.rain=this.loop('rain','highpass',2100,.59)
  this.roof=this.loop('rain','bandpass',1180,1.9)
  this.track=this.loop('low','bandpass',135,.8,this.field)
  this.ground=this.loop('rain','lowpass',375,.7,this.field)
  this.roar=this.loop('low','lowpass',122,1.14)
  this.turbulence=this.loop('air','bandpass',298,1.69)
  this.crackle=this.loop('rain','bandpass',1086,3)
  this.tornado=this.tone('sine',43,this.out)
  this.whistle=this.tone('sine',144,this.out)
  this.siren=this.tone('sawtooth',413,this.out,1050)
  this.siren2=this.tone('triangle',611,this.out)
  this.engine=this.tone('sawtooth',46,this.field,485)
  this.motor=this.tone('triangle',78,this.field,920)
  this.exhaust=this.tone('sine',29,this.field)
  this.valves=this.loop('air','bandpass',274,5,this.field)
  this.drone=this.tone('sine',188,this.field)
  this.chime=this.tone('sine',73.41,this.master)
  this.pad=this.tone('triangle',110.12,this.master,384)
  this.ready=true;this.volume()
 }
 volume(){
  if(!this.ready)return
  this.fade(this.master.gain,this.options.mute||this.suspended?.00001:this.options.volume*.81,.067)
 }
 fade(node,val,t=.047){node.setTargetAtTime(val,this.c.currentTime,t)}
 node(source,filter,freq,q,output){
  const c=this.c,eq=c.createBiquadFilter(),gain=c.createGain()
  eq.type=filter;eq.frequency.value=freq;eq.Q.value=q;gain.gain.value=.00001
  source.connect(eq);eq.connect(gain);gain.connect(output);source.start()
  return {source,eq,gain,g:(a,t)=>this.fade(gain.gain,a,t),f:(a,t)=>this.fade(source.frequency||eq.frequency,a,t),filter:(a,t)=>this.fade(eq.frequency,a,t)}
 }
 loop(name,type,freq,q,output=this.out){
  const src=this.c.createBufferSource()
  src.buffer=this.buffers[name];src.loop=true
  return this.node(src,type,freq,q,output)
 }
 tone(type,freq,output,cut=3400){
  const src=this.c.createOscillator()
  src.type=type;src.frequency.value=freq
  return this.node(src,'lowpass',cut,.48,output)
 }
 ping(frequency=748,duration=.11,volume=.073,delay=0,end=null,type='sine'){
  if(!this.ready||this.options.mute)return
  const c=this.c,o=c.createOscillator(),t=c.currentTime+delay,e=c.createGain()
  o.type=type;o.frequency.setValueAtTime(frequency,t)
  if(end)o.frequency.exponentialRampToValueAtTime(end,t+duration)
  e.gain.setValueAtTime(.00001,t);e.gain.linearRampToValueAtTime(volume,t+.008);e.gain.exponentialRampToValueAtTime(.00001,t+duration)
  o.connect(e);e.connect(this.master);o.start(t);o.stop(t+duration+.01)
 }
 burst(type,peak,cut,range,attack,sustain,delay,dest=this.out){
  if(!this.ready||this.options.mute)return
  const c=this.c,o=c.createBufferSource(),g=c.createGain(),f=c.createBiquadFilter(),t=c.currentTime+delay
  o.buffer=this.buffers[type];o.loop=true
  f.type='lowpass';f.Q.value=1;f.frequency.setValueAtTime(cut,t)
  f.frequency.exponentialRampToValueAtTime(range,t+attack+sustain)
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(peak,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+attack+sustain)
  o.connect(f);f.connect(g);g.connect(dest)
  o.start(t,Math.random()*1.37);o.stop(t+attack+sustain+.033)
 }
 thunder(distance){
  const delay=min(5,distance/343),strength=clamp(1.38-distance/2460,.32,1)
  this.burst('air',strength,3100,87,.013,.59,delay)
  this.burst('low',1.22*strength,434,65,.066,2.1,delay+.033)
  for(let i=0;i<6;i++)this.burst('low',strength*(.94-i*.114),162+Math.random()*116,44,.18+Math.random()*.38,3.8+Math.random()*2,delay+.29+i*.42)
 }
 impact(v){
  if(!this.ready)return
  this.burst('low',min(1.23,v*.062),626,47,.012,.685,0,this.field)
  this.burst('rain',min(1,v*.049),3526,317,.007,.32,.022,this.field)
 }
 ui(type){
  if(type==='select'){this.ping(343,.128,.081,0,227);this.ping(656,.089,.036,.034)}
  if(type==='over')this.ping(660,.052,.025,0,570)
  if(type==='success'){this.ping(556,.24);this.ping(778,.32,.071,.104);this.ping(1112,.29,.069,.195)}
  if(type==='warn'){this.ping(290,.182,.098,0,247,'triangle');this.ping(290,.182,.077,.16,247,'triangle')}
  if(type==='radio'){this.ping(855,.16);this.ping(1024,.129,.054,.148)}
  if(type==='start'&&this.ready){this.burst('low',.522,380,135,.06,1.38,0,this.master);this.ping(76,1.2,.122,0,43,'triangle')}
 }
 update(g,cam,active){
  if(!this.ready)return
  this.volume()
  this.fade(this.field.gain,active?1:.0001,.075)
  this.chime.g(!g?.032:0,.51);this.pad.g(!g?.014:0,.64)
  if(!active)return
  const p=g.p,t=g.time,v=abs(p.speed),wind=cam.probe?.wind??g.wind.v,air=clamp(wind/132),rain=g.rain,s=g.storm
  this.fade(this.out.frequency,cam.first?2260:16800,.21)
  const speed=v/(g.spec.top/3.6),gear=min(5,Math.floor(v/9.3)),revs=(v*.138+1.47)/(1+.271*gear)
  const rpm=(p.throttle?1:.51)*.13+revs+.019*sin(t*31)+.032*sin(t*11)
  const base=(g.car===2?24:31)*rpm
  const traction=(v>1&&p.throttle&&!p.braking?.11:.056)+.046*speed
  const near=cam.drone||cam.probe?smooth(129,4,dist(cam.pos,p)):.99
  this.engine.f(base,.073);this.engine.filter(110+base*2.39+traction*478);this.engine.g(traction*near)
  this.motor.f(base*2.012,.086);this.motor.g(traction*.39*near)
  this.exhaust.f(base*.518);this.exhaust.g(traction*.86*near)
  this.valves.f(base*2.54);this.valves.g(traction*.42*near)
  this.track.g(near*speed*(p.road===0?.37:.64));this.track.f(175+speed*113)
  this.ground.g(near*speed*(p.road===0?.074:.451));this.ground.f(260+580*g.wet)
  const buff=.82+.135*sin(t*1.63)+.079*sin(t*3.1)
  this.wind.g((.049+air*.52)*buff);this.wind.f(173+air*213+32*sin(t*.718))
  this.howl.g(.092*air**2*buff);this.howl.f(380+air*345+71*sin(.829*t),.18)
  this.air.g(.081*(air+.37*speed));this.air.f(1260+air*769)
  this.rain.g(rain*.48,.176);this.roof.g(rain*(cam.first?.66:.211),.18)
  const d=cam.drone||cam.probe?dist(cam.pos,s):g.wind.d
  const howl=smooth(2e3,s.radius,d)*s.drop*(.47+.56*clamp(s.peak/320)),close=smooth(650,s.radius,d)*howl
  this.roar.g(howl*.602+close*.337);this.roar.f(72+113*howl+16*sin(t*3.6))
  this.turbulence.g(howl*.42);this.turbulence.f(141+howl*188+22*sin(t*1.31))
  this.crackle.g(close*.248)
  this.tornado.g(howl*.123*buff);this.tornado.f(34+11*howl+2.7*sin(t*1.74))
  this.whistle.g(close*.044*buff);this.whistle.f(91+close*34+8*sin(t*2.514))
  const siren=383+81*sin(t*1.251),amp=g.siren*(.52+.366*sin(t*1.5))
  this.siren.g(amp*.082,.28);this.siren.f(siren,.16)
  this.siren2.g(amp*.04,.29);this.siren2.f(siren*1.33,.16)
  this.drone.g(cam.drone?.008:0,.215)
 }
}
