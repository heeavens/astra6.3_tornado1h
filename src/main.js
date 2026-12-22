import {Recorder} from './recorder.js'
import {icons,icon} from './icons.js'
import {intro} from './home.js'
import {Engine} from './engine.js'
import {Session,vehicles,upgrades,types,stages,defaultProfile,defaultOptions,defaultSandbox} from './simulation.js'
import {Sound} from './audio.js'
import {Radar} from './radar.js'
import {byID,$,drawHUD,updateHUD} from './hud.js'
import * as panels from './panels.js'
import {PI,clamp,min,abs,round,dist,meters,usd,dir} from './math.js'
import {nearestStation} from './telemetry.js'
import {towns,LIMIT} from './map.js'

const home=byID('home'),hud=byID('hud'),overlay=byID('overlay'),canvas=byID('world'),load=byID('loading'),status=byID('status'),touch=byID('touch')
const saveKey='tornado-alley.session.v1'
let data={},storageBlocked=false
try{data=JSON.parse(localStorage.getItem(saveKey)||'{}')||{}}catch{storageBlocked=true}
function restoreProfile(saved){
 const p={...defaultProfile(),...saved}
 if(!Array.isArray(p.owned)||!Array.isArray(p.mods)||!Array.isArray(p.log)||!Array.isArray(p.visited)||!vehicles[p.car]||!Number.isFinite(p.cash))return defaultProfile()
 return p
}
const profile=restoreProfile(data.profile),options={...defaultOptions(),...data.options}
const state={game:null,profile,options,index:profile.car,tab:0,screen:'home',clean:false,returnTo:[]}
const sound=new Sound(options)
const radar=new Radar()
const recorder=new Recorder(canvas,sound,toast)
let engine=null,game=null,busy=false,keys={},lastT=0,uiTime=0,lastSync=0,statusTime,visible=true,capture=false
const controls={KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'brake',ShiftLeft:'boost',ShiftRight:'boost',KeyZ:'focus',KeyQ:'backView'}
const finePointer=matchMedia('(pointer:coarse)')
const isPlay=()=>state.screen==='play'
const isLive=()=>isPlay()||state.screen==='weather'
const homeDraw=intro()
icons()
function save(){
 try{
  localStorage.setItem(saveKey,JSON.stringify({profile,options}));storageBlocked=false
 }catch{storageBlocked=true}
}
function toast(message,style='',duration=3050){
 if(state.clean)return
 clearTimeout(statusTime)
 status.className=style;status.textContent=message;status.hidden=false
 statusTime=setTimeout(()=>{status.hidden=true},duration)
}
function updateButtons(){
 const mute=$('[data-act="mute"]'),full=$('[data-act="expand"]')
 mute.innerHTML=icon(options.mute?'mute':'sound')
 mute.title=options.mute?'Включить звук':'Выключить звук'
 mute.setAttribute('aria-label',mute.title)
 full.innerHTML=icon(document.fullscreenElement?'shrink':'expand')
 full.title=document.fullscreenElement?'Выйти из полноэкранного режима':'Во весь экран'
 full.setAttribute('aria-label',full.title)
}
updateButtons()
function renderHUD(){
 if(!game)return
 updateHUD(game,engine.cam,radar,options,performance.now(),recorder)
}
function syncHUD(){
 hud.hidden=!isPlay()||state.clean
 touch.hidden=hud.hidden||!finePointer.matches
 if(!hud.hidden)renderHUD()
}
function ui(name,remember=true){
 if(remember&&name!==state.screen)state.returnTo.push(state.screen)
 state.screen=name
 keys={}
 status.hidden=true
 home.hidden=!!game||name==='garage'
 syncHUD()
 const panel=!['play','home'].includes(name)
 overlay.hidden=!panel
 overlay.className='is-'+name+(!game?' over-home':'')
 if(name==='garage')overlay.className='is-garage'
 if(panel)renderPanel()
 else{
  state.returnTo.length=0;overlay.innerHTML=''
  if(name==='play'&&engine){
   engine.play(game,0,keys)
   if(!state.clean)renderHUD()
  }
  if(name==='home')updateButtons()
 }
}
function renderPanel(keep=false){
 const name=state.screen
 let markup=''
 const old=overlay.querySelector('.weatherDock,.dialog,.mapAside'),scroll=keep&&old?old.scrollTop:0
 switch(name){
  case 'keys':markup=panels.controls();break
  case 'settings':markup=panels.settings(options);break
  case 'pause':markup=panels.pause(game,recorder);break
  case 'exit':markup=panels.endDrive(game);break
  case 'log':markup=panels.logbook(game);break
  case 'lost':markup=panels.lost(game);break
  case 'garage':markup=panels.garage(state);break
  case 'weather':markup=panels.weather(game);break
  case 'map':markup=panels.mapPanel(game,radar);break
 }
 overlay.innerHTML=markup
 if(keep){
  overlay.firstElementChild.style.animation='none'
  const el=overlay.querySelector('.weatherDock,.dialog,.mapAside')
  if(el)el.scrollTop=scroll
 }
 if(name==='map')radar.draw(byID('chart'),game,true,performance.now(),true)
}
function back(){
 if(state.screen==='lost'){redeploy();return}
 if(busy)return
 if(isPlay()){ui('pause');return}
 if(state.screen==='home')return
 if(state.screen==='garage'&&game)engine.play(game,0,keys)
 const next=state.returnTo.pop()||(game?'play':'home')
 ui(next,false)
}
function gameEvent(type,d){
 if(type==='warn'){toast(d,'warn');sound.ui('warn')}
 if(type==='msg')toast(d)
 if(type==='probe'){sound.ui('radio');toast('Зонд '+d.serial+' · '+d.maxLife+' с   /   N  Камера зонда','good')}
 if(type==='endprobe')toast('Зонд '+d.serial+' · пик '+round(d.peak)+' км/ч'+(game.free?'':' · +'+usd(d.paid*(game.has(1)?1.45:1))),'good')
 if(type==='goal'){sound.ui('success');toast('Задание выполнено  ·  +'+usd(d.reward),'good',3600);save()}
 if(type==='capture'){sound.ui('success');toast('Перехват!  ·  Зонд '+d.serial+' в потоке торнадо','good')}
 if(type==='new')toast(game.free?'Положение ячейки обновлено':'На радаре новая грозовая ячейка')
 if(type==='stage'){
  if(d.stage===4){sound.ui('warn');toast('Касание земли · '+types[d.kind].name,'warn')}
  if(d.stage===3){sound.ui('radio');toast('Обнаружена воронка. Следите за радаром.')}
  if(d.stage===5)toast('Вращение ослабевает')
  if(state.screen==='weather')renderPanel(true)
 }
 if(type==='hit')sound.impact(d)
 if(type==='lift'){sound.impact(13);toast('Машину подхватил ветер','warn')}
 if(type==='flash')sound.thunder(engine.fx.strike(engine.light,game))
 if(type==='car')drawHUD(game)
 if(type==='recover'){engine.cam.probe=null;engine.cam.camYaw=game.p.yaw;engine.cam.resetOrbit();engine.fx.clear();toast('Машина на шоссе')}
 if(type==='lost'){
  recorder.stop()
  state.clean=false
  state.returnTo=[]
  save();ui('lost',false);sound.ui('warn')
 }
}
const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve))
async function prepare(full){
 busy=true;keys={};load.hidden=false
 byID('loadText').textContent=full?'Подготовка экспедиции':'Открываем гараж'
 await raf();await raf()
 try{
  engine??=new Engine(canvas,options)
  if(full)engine.load()
  return true
 }catch(error){
  console.error(error)
  toast('Не удалось запустить 3D. Включите аппаратное ускорение и WebGL 2.','warn',7200)
  return false
 }finally{busy=false;load.hidden=true;lastT=performance.now()}
}
async function start(free){
 sound.ui('start')
 if(!await prepare(true))return
 const b=defaultSandbox()
 game=state.game=new Session({mode:free?'free':'career',profile,sandbox:b,event:gameEvent,world:engine.county})
 radar.follow=true;radar.mode=0;radar.radius=2200;radar.zoom=2200;radar.place=false;radar.last=-15
 state.clean=false;state.returnTo.length=0
 drawHUD(game)
 engine.play(game,0,keys,true)
 ui('play',false)
 if(storageBlocked)toast('Сохранение недоступно. Прогресс останется до закрытия страницы.','warn',5300)
 lastT=performance.now()
}
function finish(){
 recorder.stop()
 if(game?.dead)game.recover(true)
 game?.finishStorm()
 save()
 state.clean=false;game=state.game=null;ui('home',false)
}
function redeploy(){
 game.recover(true)
 engine.cam.first=engine.cam.drone=engine.cam.follow=false
 drawHUD(game);engine.play(game,0,{},true);ui('play',false);save()
}
function buy(){
 const i=state.index,cost=vehicles[i].price
 if(!game?.free&&!profile.owned.includes(i)){
  if(profile.cash<cost)return
  profile.cash-=cost;profile.owned.push(i);sound.ui('success')
 }
 if(game)game.setCar(i)
 else profile.car=i
 save();renderPanel(true);toast(vehicles[i].name+' готов к выезду','good')
}
function mod(i){
 if(game?.free||profile.mods.includes(i)||profile.cash<upgrades[i].price)return
 profile.mods.push(i);profile.cash-=upgrades[i].price
 save();sound.ui('success');renderPanel(true)
}
function openMap(place=false){
 radar.place=place
 if(state.screen==='map')renderPanel(true)
 else ui('map')
}
function centreMap(){
 radar.follow=true;radar.zoom=min(2200,radar.zoom);redrawMap()
}
function redrawMap(){if(state.screen==='map')radar.draw(byID('chart'),game,true,performance.now())}
function zoomRadar(factor){
 if(state.screen==='map'){radar.zoom=clamp(radar.zoom*factor,360,5400);redrawMap()}
 else radar.radius=clamp(radar.radius*factor,450,5000)
}
function keyAction(name,value){
 const v=Number(value)
 switch(name){
  case 'career':start(false);break
  case 'free':start(true);break
  case 'back':back();break
  case 'pause':case 'settings':case 'keys':case 'exit':case 'log':ui(name);break
  case 'recover':redeploy();break
  case 'record':back();recorder.toggle();break
  case 'home':finish();break
  case 'garage':{
   const go=()=>{state.index=game?game.car:profile.car;state.tab=0;ui('garage')}
   if(engine)go()
   else prepare(false).then(ok=>{if(ok)go()})
   break
  }
  case 'tab':state.tab=v;renderPanel();break
  case 'preview':state.index=v;renderPanel(true);break
  case 'buy':buy();break
  case 'mod':mod(v);break
  case 'expand':
   if(document.fullscreenElement)document.exitFullscreen?.()
   else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>toast('Полноэкранный режим недоступен в этом окне'))
   else toast('Используйте полноэкранный режим браузера')
   break
  case 'mute':options.mute=!options.mute;sound.volume();updateButtons();save();break
  case 'quality':options.quality=v;engine?.resize();renderPanel(true);save();break
  case 'map':openMap();break
  case 'product':radar.mode=v;renderPanel(true);break
  case 'locate':centreMap();break
  case 'overview':radar.follow=false;radar.center={x:0,z:0};radar.zoom=5050;redrawMap();break
  case 'plus':zoomRadar(.74);break
  case 'minus':zoomRadar(1.35);break
  case 'csv':{
   const blob=new Blob([game.log.csv(types,stages)],{type:'text/csv;charset=utf-8;'})
   const a=document.createElement('a')
   a.href=URL.createObjectURL(blob)
   a.download='Alley-Data-'+Date.now()+'.csv'
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),12000);break
  }
  case 'forecast':case 'fuelPoint':{
   const s=game.storm
   const dest=name==='forecast'?{x:s.x+60*s.vx,z:s.z+60*s.vz}:nearestStation(game.p,towns)
   if(Math.max(abs(dest.x),abs(dest.z))>LIMIT){toast('Точка за пределами района','warn');break}
   game.waypoint={x:dest.x,z:dest.z}
   radar.place=false;radar.follow=true;radar.zoom=clamp(dist(game.p,dest)*1.17,450,5350)
   renderPanel(true);sound.ui('radio');break
  }
  case 'travel':openMap(radar.place==='travel'?false:'travel');break
  case 'clearPoint':game.waypoint=null;renderPanel(true);break
  case 'place':
   if(state.screen==='map')openMap(radar.place!==true)
   else openMap(true)
   break
  case 'camera':engine.cam.toggleCab();break
  case 'track':
   if(game.storm.stage===0&&!engine.cam.follow)return toast('В небе нет активной ячейки')
   engine.cam.toggleFollow();break
  case 'drone':
   engine.cam.toggleDrone(game)
   if(!engine.cam.drone)toast('Камера погони')
   break
  case 'probeCam':
   if(!game.probes.length){toast('Установите зонд клавишей E');break}
   engine.cam.cycleProbe(game);keys={};sound.ui('radio')
   toast(engine.cam.probe?'Камера зонда '+engine.cam.probe.serial+' · машина тормозит':'Камера погони')
   break
  case 'probe':if(engine.cam.probe)toast('Для установки вернитесь к машине · N')
   else if(!engine.cam.drone)game.deploy();else toast('Для установки зонда вернитесь к машине · V');break
  case 'anchor':game.anchor();break
  case 'repair':{
   if(!game.station||abs(game.p.speed)>1.33)break
   if(!game.free)profile.cash-=min(profile.cash,Math.ceil(4*(100-game.p.hp)))
   game.p.hp=100;toast('Машина отремонтирована','good');save();break
  }
  case 'weather':if(game.free)ui('weather');else toast('Управление погодой доступно в свободном режиме');break
  case 'rate':
   if(!game.free)break
   game.rate=v
   if(state.screen==='weather')renderPanel(true)
   else toast(v?'Ход времени · ×'+String(v).replace('.',','):'Время остановлено · T  Продолжить')
   break
  case 'kind':case 'stage':
   game.setSandbox(name,v);radar.last=-100;renderPanel(true);break
  case 'spawn':
   if(game.sandbox.stage===0){game.sandbox.stage=3;game.sandbox.auto=true}
   game.spawn();game.p.speed=0;engine.cam.probe=null;engine.cam.drone=false;engine.cam.first=false;engine.cam.follow=true;engine.cam.resetOrbit()
   ui('play',false);toast('Новая ячейка · '+meters(game.wind.d));break
  case 'bolt':game.flash=1;gameEvent('flash');break
 }
}
document.addEventListener('pointerover',e=>{
 if(e.target.closest('#home button')&&!busy)sound.ui('over')
})
document.addEventListener('click',e=>{
 const button=e.target.closest('button[data-act]')
 if(!button||busy||button.disabled||!button.dataset.act)return
 if(button.matches(':focus'))button.blur()
 sound.start();if(button.dataset.act!=='mute')sound.ui('select')
 keyAction(button.dataset.act,button.dataset.val)
})
document.addEventListener('input',e=>{
 const inp=e.target,value=inp.type==='checkbox'?inp.checked:Number(inp.value)
 const k=inp.dataset.option
 if(k){
  options[k]=inp.type==='range'?value/100:value
  if(k==='volume'&&value>0){options.mute=false;const box=$('[data-option=mute]');if(box)box.checked=false}
  if(inp.type==='range')byID('out-'+k).value=value+'%'
  sound.volume();updateButtons();save()
 }
 const w=inp.dataset.weather
 if(w&&game?.free){
  game.setSandbox(w,value)
  if(inp.type==='range'){
   const display={heading:value+'° · '+dir(value*PI/180),speed:value+' км/ч',rain:value<0?'Авто':value+'%',wind:value+'%',hour:panels.timeOfDay(value),distance:meters(value)}
   byID('out-'+w).value=display[w]
  }
 }
})

function down(e){
 if(busy||e.metaKey||e.ctrlKey||e.altKey)return
 const code=e.code
 if(code==='Escape'){e.preventDefault();if(!e.repeat)back();return}
 if(!isPlay()){
  if(e.target.matches('input,select')||e.repeat)return
  if(state.screen==='home'&&code==='Enter'&&!e.target.matches('button')){sound.start();keyAction('career');return}
  if((state.screen==='log'&&code==='KeyJ')||(state.screen==='map'&&code==='KeyM')||(state.screen==='weather'&&code==='KeyB')||(state.screen==='garage'&&code==='KeyG')||(state.screen==='keys'&&code==='F1'))back()
  if(state.screen==='map'&&code==='KeyR'){radar.mode=1-radar.mode;renderPanel(true)}
  if(state.screen==='garage'&&(code==='ArrowRight'||code==='ArrowLeft')){
   state.index=(state.index+(code==='ArrowRight'?1:3))%4;renderPanel(true)
  }
  return
 }
 if(controls[code]){keys[controls[code]]=true;e.preventDefault()}
 if(e.repeat)return
 sound.start()
 if(engine.cam.drone&&(code==='KeyQ'||code==='KeyE')){
  keys[code==='KeyE'?'ascend':'descend']=true;return
 }
 const actions={KeyC:'camera',KeyN:'probeCam',KeyJ:'log',KeyM:'map',KeyV:'drone',KeyF:'track',KeyE:'probe',KeyB:'weather',KeyG:'garage',KeyX:'anchor',F1:'keys'}
 if(actions[code]){
  e.preventDefault();keyAction(actions[code]);return
 }
 switch(code){
  case 'KeyR':radar.mode=1-radar.mode;toast(radar.mode?'Радар · радиальная скорость':'Радар · отражаемость');break
  case 'KeyL':game.p.lights=!game.p.lights;toast(game.p.lights?'Фары включены':'Фары в автоматическом режиме');break
  case 'KeyT':if(game.free)keyAction('rate',game.rate?0:1);break
  case 'KeyH':state.clean=!state.clean;status.hidden=true;syncHUD();break
  case 'KeyP':capture=true;break
  case 'KeyO':recorder.toggle();break
  case 'KeyK':game.recover();engine.cam.drone=false;break
  case 'Enter':if(game.station)keyAction('repair');break
  case 'Equal':case 'NumpadAdd':zoomRadar(.75);break
  case 'Minus':case 'NumpadSubtract':zoomRadar(1.33);break
 }
}
document.addEventListener('keydown',down)
document.addEventListener('keyup',e=>{
 if(controls[e.code])keys[controls[e.code]]=false
 if(e.code==='KeyQ')keys.descend=false
 if(e.code==='KeyE')keys.ascend=false
})
let drag=null
document.addEventListener('pointerdown',e=>{
 if(busy)return
 sound.start()
 const el=e.target.closest('[data-key]')
 if(el){keys[el.dataset.key]=true;el.setPointerCapture(e.pointerId);e.preventDefault();return}
 if(e.target!==canvas&&e.target.id!=='rotatePad'&&e.target.id!=='chart')return
 if(e.target===canvas&&!isLive())return
 if(e.button===2&&e.target===canvas){keys.focus=true;return}
 drag={x:e.clientX,y:e.clientY,moved:false,which:e.target.id,id:e.pointerId}
 e.target.setPointerCapture(e.pointerId)
 if(e.target===canvas)engine.cam.dragging=true
})
document.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId)return
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(!drag.moved&&abs(dx)+abs(dy)<3)return
 drag.moved=true
 if(drag.which==='rotatePad'){
  const st=engine.studio;st.yaw-=dx*.008;st.up=clamp(st.up+dy*.004,.02,.89);st.timer=5
 }else if(drag.which==='chart'&&state.screen==='map'){
  if(radar.follow){radar.center={x:game.p.x,z:game.p.z};radar.follow=false}
  const el=byID('chart'),scale=radar.zoom*2/min(el.clientWidth,el.clientHeight)
  radar.center.x=clamp(radar.center.x-dx*scale,-LIMIT,LIMIT);radar.center.z=clamp(radar.center.z-dy*scale,-LIMIT,LIMIT)
  redrawMap()
 }else if(drag.which==='world'&&engine)engine.cam.drag(dx,dy)
 drag.x=e.clientX;drag.y=e.clientY
})
function endDrag(e){
 const el=e.target.closest?.('[data-key]')
 if(el)keys[el.dataset.key]=false
 if(e.button===2)keys.focus=false
 if(!drag||drag.id!==e.pointerId)return
 if(engine)engine.cam.dragging=false
 if(e.type==='pointerup'&&drag.which==='chart'&&!drag.moved&&state.screen==='map'){
  const point=radar.worldAt(byID('chart'),e,game.p)
  if(radar.place==='travel'&&game.free){
   radar.place=false;radar.follow=true;engine.cam.follow=false;engine.cam.drone=false;engine.cam.first=false
   game.travel(point);ui('play',false)
   toast('Машина на ближайшем шоссе')
  }else if(radar.place&&game.free){
   if(game.sandbox.stage===0){game.sandbox.stage=3;game.sandbox.auto=true}
   game.spawn(false,point);radar.place=false;engine.cam.probe=null;engine.cam.follow=true;engine.cam.first=false;engine.cam.resetOrbit();ui('play',false)
   toast('Шторм создан · '+meters(game.wind.d))
  }else{
   game.waypoint=point;renderPanel(true);sound.ui('radio')
  }
 }
 drag=null
}
document.addEventListener('pointerup',endDrag)
document.addEventListener('pointercancel',endDrag)
canvas.addEventListener('contextmenu',e=>e.preventDefault())
document.addEventListener('wheel',e=>{
 if(busy)return
 if(e.target.id==='chart'||e.target.closest('#mini')){e.preventDefault();zoomRadar(e.deltaY<0?.85:1.174)}
 else if(e.target===canvas&&isLive()){e.preventDefault();engine.cam.wheel(e.deltaY)}
},{passive:false})
function snapshot(){
 capture=false
 canvas.toBlob(blob=>{
  if(!blob)return
  const link=document.createElement('a');link.download='Tornado-'+Date.now()+'.png';link.href=URL.createObjectURL(blob)
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),4000)
  toast('Кадр сохранён без интерфейса','good')
 })
}
window.addEventListener('blur',()=>{
 keys={};drag=null;save()
 if(engine)engine.cam.dragging=false
 if(isPlay()&&!busy)ui('pause')
 sound.suspended=true;sound.volume()
})
window.addEventListener('focus',()=>{lastT=performance.now();sound.suspended=false;sound.volume()})
document.addEventListener('visibilitychange',()=>{
 visible=!document.hidden;lastT=performance.now()
 if(!visible){keys={};save();if(isPlay()&&!busy)ui('pause')}
})
window.addEventListener('pagehide',save)
document.addEventListener('fullscreenchange',updateButtons)
window.addEventListener('resize',()=>{
 engine?.resize()
 if(game&&!isLive()&&state.screen!=='garage')engine.play(game,0,keys)
 if(state.screen==='map')redrawMap()
 syncHUD()
})
canvas.addEventListener('webglcontextlost',event=>{
 event.preventDefault()
 save();toast('Потерян контекст WebGL. Прогресс сохранён. Обновите страницу.','warn',18000)
})
function frame(now){
 requestAnimationFrame(frame)
 if(!visible||busy){recorder.tick(0,false);return}
 const dt=clamp((now-lastT)/1000,0,.105);lastT=now
 recorder.tick(dt,isPlay())
 if(!home.hidden)homeDraw(now,options)
 if(state.screen==='garage')engine.garage(state.index,dt,now*.001)
 if(game&&isLive()){
  const drive=engine.cam.drone||engine.cam.probe||state.screen==='weather'?{brake:true}:keys
  const delta=dt*game.rate
  let remain=delta
  while(remain>0){
   const h=min(remain,1/90);game.step(h,drive);remain-=h
  }
  engine.play(game,delta,keys,false,dt)
  if(capture)snapshot()
  if(!hud.hidden&&now-uiTime>=47){uiTime=now;renderHUD()}
  if(now-lastSync>4000){lastSync=now;save()}
 }
 sound.update(game,engine?.cam,!!game&&isLive()&&game.rate>0)
}
requestAnimationFrame(frame)
if(new URLSearchParams(location.search).has('test')){
 window.demo={state,radar,sound,recorder,get engine(){return engine},get game(){return game},setKeys:a=>keys=a,action:keyAction,refresh:()=>{if(game)engine.play(game,0,keys,true);renderHUD()},ui}
}

