import {rng,clamp} from './math.js'
const random=rng(4139)
export function intro(){
 const dust=document.createElement('canvas')
 dust.width=960;dust.height=540
 const g=dust.getContext('2d')
 g.fillStyle='white';g.fillRect(0,0,960,540);g.globalCompositeOperation='destination-out'
 for(let i=0;i<13300;i++){
  const x=random()*960,y=random()*540
  let scale=.38+random()**5*2.7
  g.globalAlpha=random()*.91
  g.fillRect(x,y,scale,scale*(.24+random()*.91))
  if(i<395){
   g.beginPath();g.moveTo(x,y);g.lineTo(x+random()*11,y-random()*2.9);g.lineWidth=.2+random()*1.04;g.stroke()
  }
 }
 document.querySelector('h1').style.setProperty('--scratch','url('+dust.toDataURL()+')')
 const rain=document.querySelector('#squall'),ctx=rain.getContext('2d')
 const specks=Array.from({length:400},()=>({x:random(),y:random(),v:.34+random()*.87}))
 const glow=document.querySelector('.skyshine')
 let last=0,start=0
 return function draw(now,options){
  if(now-last<30)return
  const w=innerWidth,h=innerHeight
  if(rain.width!==w||rain.height!==h){rain.width=w;rain.height=h}
  ctx.clearRect(0,0,w,h)
  const dt=clamp((now-last)*.001,0,.043);last=now
  ctx.lineWidth=.72
  ctx.strokeStyle='#c2dae577'
  for(let d of specks){
   d.y+=d.v*dt*.79;d.x-=d.v*dt*.145
   if(d.y>1.1){d.y=-.12;d.x=random()*1.25}
   const x=d.x*w,y=d.y*h,L=d.v*h*.023
   ctx.globalAlpha=.046+d.v*.093
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-L*.34,y+L);ctx.stroke()
  }
  if(now-start>9240)start=now
  const t=(now-start)/1000
  glow.style.opacity=options.flashes?(t<.08?.41:t<.165?.09:t<.245?.47:t<.84?.24*(.84-t):0):0
 }
}
