import {icon} from './icons.js'
import {key,btn,tool,timeOfDay} from './panels.js'
import {PI,min,max,round,dist,degrees,meters,usd,dir,bearing,wrap,clamp} from './math.js'
import {region} from './map.js'
import {ef,stages,types} from './simulation.js'

export const $=sel=>document.querySelector(sel)
export const byID=id=>document.getElementById(id)
const text=(id,value)=>{const e=byID(id);if(e.textContent!==String(value))e.textContent=value}

const shortcut=(action,k,label)=>btn(action,key(k)+label,'','shortcut')
export function drawHUD(g){
 const h=byID('hud')
 h.innerHTML=`
 <div class="topShade"></div><div class="botShade"></div>
 <div class="topLeft">
  <div class="area">${icon('pin')}<span id="region"></span><span id="hour"></span></div>
  <div class="task">
   <div id="taskTag"></div>
   <div id="taskTitle"></div>
   <div id="taskHint"></div>
  </div>
 </div>
 <div class="topCenter">
  <canvas id="compass" width="800" height="82"></canvas>
  <div id="navigation"></div>
 </div>
 <div class="topRight">
  ${g.free?shortcut('weather','B','Погода'):btn('log','<span id="bank"></span>','money','balance')}
  ${tool('garage','Гараж · G','garage')}${tool('pause','Пауза · Esc','pause')}
 </div>
 <div id="liveData"></div>
 <div class="bottomLeft">
  <button id="mini" aria-label="Открыть карту" data-act="map"><canvas id="radar"></canvas></button>
  <div class="miniCaption">${shortcut('map','M','Карта')}<b id="radarMode"></b></div>
 </div>
 <div class="bottomRight">
  <div class="windRow">${icon('wind')}<b id="wind"></b> <span>км/ч</span><em id="windArrow">${icon('nav')}</em></div>
  <div class="baro">${icon('pressure')}<span id="pressure"></span> гПа</div>
  <div class="speedRow"><em id="gear"></em><b id="speed">0</b><span>км/ч</span></div>
  <div class="health">${icon('shield')}<div><div id="hp"></div></div><b id="health"></b></div>
 </div>
 <div class="bottomCenter">
  <div id="alert"></div>
  <div id="sensor"></div>
  <div class="shortcuts">
   ${shortcut('camera','C','Камера')}${shortcut('probe','E','<span id="deploy"></span>')}${shortcut('track','F','<span id="tracking">Шторм</span>')}
   ${g.car===3?shortcut('anchor','X','Опоры'):''}
  </div>
 </div>
 <div id="probeBlock"><div id="probeList"></div><button hidden id="probeToggle" class="shortcut" data-act="probeCam">${key('N')}<span id="probeLabel"></span></button></div>
 <div id="controlsTip"></div>
 <div id="dot"></div>`
 byID('touch').innerHTML=`<div class="driveLeft">${btn('','', 'left','touchKey','data-key="left"')}${btn('','','right','touchKey','data-key="right"')}</div>
 <div class="driveRight">${btn('','Тормоз','','touchKey','data-key="down"')}${btn('','Газ','','touchKey touchGo','data-key="up"')}</div>`
}
function compass(canvas,yaw,g,point){
 const c=canvas.getContext('2d')
 c.clearRect(0,0,800,82);c.textAlign='center'
 const deg=degrees(yaw)
 for(let i=-54;i<=54;i++){
  const n=(deg+i+360)%360,x=400+i*7.26
  if(n%5!==0)continue
  c.globalAlpha=clamp(1.7-absNum(i)*.032)
  const major=n%45===0
  c.fillStyle='#edeee9'
  c.fillRect(x,14,major?4:2,major?21:n%15===0?13:7)
  if(major){c.font='bold 27px Golos';c.fillText(dir(n*PI/180),x,67)}
 }
 c.globalAlpha=1;c.fillStyle='#ff8927'
 c.beginPath();c.moveTo(388,4);c.lineTo(412,4);c.lineTo(400,19);c.closePath();c.fill()
 function mark(target,color){
  let x=clamp(400+wrap(bearing(point,target)-yaw)*180/PI*7.26,14,786)
  c.fillStyle=color;c.strokeStyle='#192630';c.lineWidth=3
  c.beginPath();c.moveTo(x,18);c.lineTo(x+10,31);c.lineTo(x,44);c.lineTo(x-10,31);c.closePath();c.stroke();c.fill()
 }
 if(g.storm.stage>0)mark(g.storm,'#ff912a')
 if(g.waypoint)mark(g.waypoint,'#67dffa')
}
const absNum=Math.abs
export function updateHUD(g,cam,radar,options,now,recorder){
 const s=g.storm,p=g.p,pr=g.profile,w=cam.probe?.sample||g.wind,t=g.time,origin=cam.probe||p
 text('region',cam.probe?'Зонд '+cam.probe.serial+' · '+region(origin.z):(g.town?g.town.name+' · ':'')+region(p.z))
 text('hour',timeOfDay(g.hour))
 if(!g.free){
  text('bank',usd(pr.cash))
  text('taskTag','Задание '+String(pr.goal+1).padStart(2,'0')+'   /   +'+usd(g.mission.reward))
  text('taskTitle',g.mission.text)
  text('taskHint',g.hint)
 }else{
  text('taskTag',g.rate===0?'Стоп-кадр  ·  T  Продолжить':'Свободный режим'+(g.rate!==1?' · ×'+String(g.rate).replace('.',','):''))
  text('taskTitle',s.stage===4?types[s.kind].name+'  ·  '+ef(s.peak):stages[s.stage])
  text('taskHint',s.stage?dir(s.heading)+'  ·  '+round(s.speed*3.6)+' км/ч'+(s.contact?'  ·  Ø '+meters(s.radius*2):''):'Осмотр местности')
 }
 compass(byID('compass'),cam.look,g,origin)
 const nav=byID('navigation')
 nav.innerHTML=(s.stage?'<span class="stormDist">'+icon(s.contact?'storm':'cloud')+(g.free?'':stages[s.stage]+' · ')+meters(w.d)+'</span>':'')+(g.waypoint?'<span class="wayDist">'+icon('pin')+meters(dist(origin,g.waypoint))+'</span>':'')
 text('speed',round(absNum(p.speed)*3.6))
 text('gear',p.anchor?'P':p.speed<-.16?'R':p.speed>.18?'D':'N')
 text('wind',round(w.v))
 byID('wind').parentElement.style.color=w.v>g.anchorLimit*.82?'#ff643a':w.v>78?'#ffaf50':''
 byID('windArrow').style.transform='rotate('+(Math.atan2(w.x,-w.z)-cam.look)+'rad)'
 text('pressure',round(w.pressure))
 text('health',Math.ceil(p.hp)+'%')
 byID('hp').style.width=p.hp+'%'
 byID('hp').style.background=p.hp<35?'#ff4a26':p.hp<70?'#ff992a':'#dfeeea'
 text('deploy',cam.drone?'Подъём':g.cooldown>0?'Зонд · '+Math.ceil(g.cooldown)+' с':'Зонд  '+max(0,g.capacity-g.probes.length)+'/'+g.capacity)
 text('tracking',cam.follow?'Отпустить':'За штормом')
 const hazard=g.wind.v>g.anchorLimit*.83&&s.contact
 const alert=byID('alert')
 const prompt=g.station&&p.hp<99&&absNum(p.speed)<1.32
 let warning=prompt?btn('repair','Ремонт · '+(g.free?'Бесплатно':usd(min(pr.cash,Math.ceil(4*(100-p.hp))))),'fix','btn primary'):
  p.air?icon('warning')+' Потеря контакта с дорогой':hazard&&g.lossEnabled?icon('warning')+' Опасный ветер · покиньте зону':p.anchor?icon('anchor')+' Опоры опущены':''
 if(alert.dataset.message!==warning){alert.dataset.message=warning;alert.innerHTML=warning}
 alert.hidden=!warning;alert.className=hazard?'hazard':''
 const sensor=byID('sensor')
 const revenue=round(g.earnings)
 sensor.innerHTML=cam.probe?icon('cam')+' Зонд '+cam.probe.serial+' · '+Math.ceil(cam.probe.life)+' с · машина в '+meters(dist(cam.probe,p)):
 cam.drone?icon('cam')+' Дрон · WASD &nbsp; Q / E &nbsp; Shift':
 g.scanning?'<span class="led"></span> Идёт запись &nbsp; '+(g.free?round(s.record)+' с':'+'+usd(revenue)):
 !g.free&&g.earnings>0?'За поездку &nbsp; +'+usd(revenue):''
 sensor.hidden=!sensor.innerHTML
 const live=byID('liveData')
 live.innerHTML=(recorder.active?'<span class="rec">● '+Math.floor(recorder.seconds/60)+':'+String(recorder.seconds%60).padStart(2,'0')+' · O</span>':'')+(p.lights?'<span>Фары</span>':'')+(p.road?'<span>'+(p.road===1?'Грунт':'Поле')+'</span>':'')+(cam.follow?'<span>Слежение</span>':'')
 const tips=byID('controlsTip')
 tips.hidden=!options.tips||t>13||cam.drone||cam.probe||p.odometer>66
 if(!tips.hidden)tips.innerHTML=key('W')+key('A')+key('S')+key('D')+'<span>Движение</span>'+key('Пробел')+'<span>Ручник</span>'
 const list=byID('probeList')
 const toggle=byID('probeToggle')
 toggle.hidden=!g.probes.length
 if(!toggle.hidden)text('probeLabel',cam.probe?cam.probe===g.probes.at(-1)?'К машине':'Ещё зонд':'Камера зонда')
 list.innerHTML=g.probes.map(q=>'<div class="probeRow '+(cam.probe===q?'selected':q.recording?'online':'')+'">'+icon('probe')+' З'+q.serial+' <b>'+round(q.peak)+' км/ч</b> <span>'+Math.ceil(q.life)+' с</span></div>').join('')
 text('radarMode',(radar.mode?'VEL':'dBZ')+'  ·  '+meters(radar.radius))
 radar.draw(byID('radar'),g,false,now)
}

