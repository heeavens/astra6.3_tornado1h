import {round,min,max,dist,clamp} from './math.js'

// Sample the actual simulation once a second. A circular buffer keeps even
// a multi-hour free drive bounded. Measurements never leave the browser.
const capacity=3600
export class Log {
 constructor(){
  this.data=[]
  this.count=0
  this.next=0
  this.peak=0
  this.minPressure=Infinity
  this.peakProbe=0
 }
 read(g){
  if(g.time<this.next)return
  const p=g.p,s=g.storm,w=g.wind
  const row={seconds:this.next++,storm:g.seq,kind:s.kind,stage:s.stage,records:[]}
  const sensor=(id,point,wind,pressure,active)=>{
   if(!Number.isFinite(wind)||!Number.isFinite(pressure))return
   if(id)this.peakProbe=max(this.peakProbe,wind)
   this.peak=max(this.peak,wind)
   this.minPressure=min(this.minPressure,pressure)
   row.records.push({id,x:point.x,z:point.z,wind,pressure,active,d:dist(s,point)})
  }
  sensor(0,p,w.v,w.pressure,g.scanning)
  for(const q of g.probes)sensor(q.serial,q,q.wind,q.pressure,q.recording)
  this.data[this.count++%capacity]=row
 }
 tail(n=capacity){
  const out=[]
  for(let i=max(0,this.count-min(n,capacity));i<this.count;i++)out.push(this.data[i%capacity])
  return out
 }
 csv(types,stages){
  const out=['Время (с);Ячейка;Форма;Стадия;Прибор;Восток (м);Север (м);Расстояние (м);Ветер (км/ч);Давление (гПа);В зоне измерений']
  const decimal=n=>n.toFixed(2).replace('.',',')
  for(const r of this.tail())for(const q of r.records){
   out.push([r.seconds,r.storm,r.stage>=3?types[r.kind].name:'',stages[r.stage],q.id?'Зонд '+q.id:'Борт',decimal(q.x),decimal(-q.z),decimal(q.d),decimal(q.wind),decimal(q.pressure),q.active?'Да':'Нет'].join(';'))
  }
  return '\uFEFF'+out.join('\r\n')+'\r\n'
 }
}
export function approach(g){
 const s=g.storm,p=g.p
 const t=clamp(((p.x-s.x)*s.vx+(p.z-s.z)*s.vz)/max(.001,s.speed*s.speed),0,75)
 const x=s.x+s.vx*t,z=s.z+s.vz*t
 return {x,z,t:round(t),distance:dist({x,z},p)}
}
export function nearestStation(car,towns){
 let best=null,dd=Infinity
 for(const t of towns){
  const place={x:t.x+19,z:t.z+34,label:t.name}
  let d=dist(place,car)
  if(d<dd){best=place;dd=d}
 }
 return {...best,d:dd}
}
const formatTime=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
export function windPlot(log){
 const rows=log.tail(121)
 const maxWind=rows.reduce((v,r)=>max(v,...r.records.map(q=>q.wind)),1)
 const ceil=Math.ceil(maxWind/50)*50
 const traces=new Map()
 const colors=['#ffc16b','#68e1de','#fa817a','#b5b2ff','#ceed83','#f699d8']
 let svg='<svg class="windPlot" viewBox="0 0 472 176" role="img" aria-label="График скорости ветра в километрах в час">'
 const first=rows[0]?.seconds||0,last=rows.at(-1)?.seconds||0,range=max(10,last-first)
 for(let j=0;j<=4;j++){
  const y=15+(4-j)*32
  svg+='<path d="M37 '+y+'h415" stroke="#688496" opacity=".28"/><text x="30" y="'+(y+4)+'" text-anchor="end">'+round(ceil*j/4)+'</text>'
  const xx=37+415*j/4
  svg+='<path d="M'+xx+' 15v128" stroke="#688496" opacity=".19"/><text x="'+xx+'" y="163" text-anchor="middle">'+formatTime(first+round(range*j/4))+'</text>'
 }
 for(const r of rows)for(const q of r.records){
  const id=q.id
  if(!traces.has(id))traces.set(id,{color:colors[id?1+(id-1)%5:0],d:'',peak:0})
  const trace=traces.get(id),x=37+(r.seconds-first)/range*415,y=143-q.wind/ceil*128
  trace.peak=max(trace.peak,q.wind)
  trace.d+=(trace.d?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)
  trace.x=x;trace.y=y
 }
 let legend=''
 for(const [id,t] of traces){
  svg+='<path fill="none" stroke="'+t.color+'" stroke-width="2.2" stroke-linejoin="round" d="'+t.d+'"/><circle cx="'+t.x+'" cy="'+t.y+'" r="3" fill="'+t.color+'"/>'
  legend+='<span style="color:'+t.color+'">'+(id?'З'+id:'Борт')+' · '+round(t.peak)+'</span>'
 }
 return svg+'</svg><div class="traceKeys">'+legend+'</div>'
}
