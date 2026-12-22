import {windPlot,approach,nearestStation} from './telemetry.js'
import {icon} from './icons.js'
import {PI,round,floor,dir,meters,usd,degrees} from './math.js'
import {vehicles,upgrades,types,stages,ef} from './simulation.js'
import {echoes,velocity} from './radar.js'
import {towns,region} from './map.js'
export const key=k=>'<kbd>'+k+'</kbd>'
export function btn(act,label,ico='',css='btn',attr=''){
 return '<button class="'+css+'" data-act="'+act+'" '+attr+'>'+(ico?icon(ico):'')+label+'</button>'
}
export function tool(act,title,ico,attr=''){
 return btn(act,'',ico,'tool','aria-label="'+title+'" title="'+title+'" '+attr)
}
export function timeOfDay(t){
 const mins=round(t*60)
 return String(floor(mins/60)%24).padStart(2,'0')+':'+String(mins%60).padStart(2,'0')
}
const tag=str=>'<div class="tag">'+str+'</div>'
const head=(title,sub='')=>'<div class="panelHead"><div>'+(sub?tag(sub):'')+'<h2>'+title+'</h2></div>'+tool('back','Назад · Esc','close')+'</div>'
const dialog=(name,body,cls='',subtitle='')=>'<div class="dialog '+cls+'">'+head(name,subtitle)+body+'</div>'
function check(key,label,checked,source='option',desc=''){
 return '<label class="switchLine"><div>'+label+(desc?'<small>'+desc+'</small>':'')+'</div><input type="checkbox" data-'+source+'="'+key+'" '+(checked?'checked':'')+'><span class="switch"></span></label>'
}
function slider(key,label,value,low,high,step,display,source='option'){
 return '<label class="slider"><div>'+label+'<output id="out-'+key+'">'+display+'</output></div><input type="range" min="'+low+'" max="'+high+'" step="'+step+'" value="'+value+'" data-'+source+'="'+key+'"></label>'
}
function stat(label,value,cls=''){
 return '<div class="pair '+cls+'"><span>'+label+'</span><b>'+value+'</b></div>'
}
function control(keys,action){
 return '<div class="bind"><div>'+action+'</div><div>'+keys.split(' ').map(key).join(' ')+'</div></div>'
}
export function controls(){
 let left=tag('Вождение')+
 control('W S','Газ и тормоз / реверс')+control('A D','Руль')+control('Пробел','Ручной тормоз')+control('L','Фары')+control('X','Опоры Titan II')+
 control('K','Вернуться на дорогу')+tag('Исследование')+control('E','Установить зонд')+control('M','Карта и прогноз')+control('R','Режим радара')+control('J','Журнал и данные CSV')+control('N','Камеры зондов / к машине')+control('G','Гараж')+control('B','Погода в свободном режиме')+control('T','Стоп-кадр в свободном режиме')
 let right=tag('Обзор и съёмка')+
 control('C','Салон / вид сзади')+control('ЛКМ','Удерживайте для обзора')+control('Колесо','Дистанция / приближение')+control('F','Следить за штормом')+control('Q','Взгляд назад')+control('Z','Приблизить')+control('V','Дрон')+control('Q E','Дрон вниз / вверх')+control('Shift','Ускорение дрона')+control('H','Скрыть интерфейс')+control('P','Снимок без интерфейса')+control('O','Запись видео / сохранить')+control('Esc','Пауза / назад')
 return dialog('Управление','<div class="bindGrid"><div>'+left+'</div><div>'+right+'</div></div><div class="note">'+icon('radar')+'<p>Ищите яркое ядро на радаре. Встаньте на пунктире впереди грозы, сбросьте скорость до 79 км/ч и нажмите E. Зонд сам передаст данные. Уезжайте до прихода воронки.</p></div>','wide')
}
export function settings(options){
 const o=options
 return dialog('Настройки',
  tag('Изображение')+'<div class="seg">'+['Экономно','Средне','Высоко'].map((s,i)=>btn('quality',s,'',i===o.quality?'chosen':'','data-val="'+i+'"')).join('')+'</div>'+
  slider('shake','Тряска камеры',round(o.shake*100),0,100,5,round(o.shake*100)+'%')+
  check('flashes','Вспышки молний',o.flashes)+check('autoWiper','Автоматические дворники',o.autoWiper)+
  check('tips','Подсказки во время погони',o.tips)+tag('Звук')+
  slider('volume','Громкость',round(o.volume*100),0,100,1,round(o.volume*100)+'%')+
  check('mute','Без звука',o.mute)+
  '<div class="barActions">'+btn('expand','Во весь экран','expand')+btn('back','Готово','check','btn primary')+'</div>','settings')
}
export function pause(g,recorder){
 return dialog('Пауза',
  '<div class="summary">'+stat('За поездку',g.free?'Свободный режим':'+ '+usd(g.earnings),'green')+stat('Пройдено',(g.p.odometer/1000).toFixed(2)+' км')+stat('Пик текущей грозы',round(g.storm.best)+' км/ч')+'</div>'+
  '<div class="stack">'+btn('back','Продолжить','play','btn primary')+btn('map','Метеорадар','radar')+btn('garage','Гараж','garage')+(g.free?btn('weather','Управление погодой','cloud'):'')+btn('log','Полевой журнал','stats')+btn('keys','Управление','keys')+btn('settings','Настройки','settings')+(recorder.supported?btn('record',recorder.active?'Сохранить видео · O':'Записать видео · O','cam'):'')+btn('exit','Завершить поездку','exit','btn soft')+'</div>','pause',g.free?'Свободный режим':'Карьера')
}
export function endDrive(g){
 return dialog('Завершить поездку?',
 '<p class="paragraph">'+(g.free?'При следующем выезде погода и карта вернутся к исходному состоянию.':'Деньги, рекорды, покупки и выполненные задания сохранятся. Следующая поездка начнётся на шоссе US 81.')+'</p>'+
 '<div class="barActions">'+btn('back','Назад','back')+btn('home','В меню','exit','btn primary')+'</div>')
}
export function logbook(g){
 const p=g.profile,s=g.storm,log=g.log
 let data='<section>'+tag('Ветер · км/ч · последние 2 мин')+windPlot(log)+
 '<div class="summary">'+stat('Пик за поездку',round(log.peak)+' км/ч')+stat('Минимум давления',round(log.minPressure)+' гПа')+stat('Максимум на зондах',round(log.peakProbe)+' км/ч')+stat('Разрушено объектов',s.damage)+'</div>'+
 '<div class="stack">'+btn('csv','Скачать измерения · CSV','stats','btn primary')+'</div><p class="smalldesc">Бортовая станция и зонды. Запись раз в секунду, до одного часа за поездку.</p></section>'
 let history=g.free?'':'<section>'+tag('Карьера')+'<div class="summary">'+stat('Заработано',usd(p.earned))+stat('Пробег',p.km.toFixed(1)+' км')+stat('Рекорд ветра',round(p.peak)+' км/ч')+stat('Перехвачено зондами',p.storms)+stat('Использовано зондов',p.probeCount)+stat('Списано машин',p.losses)+stat('Выполнено заданий',p.goal)+'</div>'+
 tag('Маршрут · '+p.visited.length+' / '+towns.length)+'<div class="chips">'+towns.map(t=>'<span class="'+(p.visited.includes(t.name)?'tagged':'')+'">'+t.name+'</span>').join('')+'</div>'+
 tag('Последние наблюдения')+'<div class="summary">'+stat('Сейчас',round(s.best)+' км/ч  ·  '+round(s.record)+' с')+p.log.slice(0,5).map(a=>stat(types[a.kind].name,a.peak+' км/ч  ·  '+a.duration+' с')).join('')+'</div></section>'
 return dialog('Полевой журнал','<div class="logGrid">'+data+history+'</div>',g.free?'logbook solo':'logbook',g.free?'Свободный режим':'Экспедиция')
}
export function lost(g){
 const writeoff=g.car!==0&&!g.free
 return dialog('Машина потеряна','<p class="paragraph">'+(writeoff?g.spec.name+' не подлежит восстановлению. На базе вас ждёт резервный Scout 4×4.':'Машина не подлежит восстановлению. На базе подготовили замену.')+'</p><div class="summary">'+stat('Пик наблюдений',round(g.storm.best)+' км/ч')+stat('Дистанция',meters(g.p.odometer))+(g.free?'':stat('Заработано',usd(g.earnings))+stat('Эвакуация','−'+usd(g.fee)))+'</div><div class="stack">'+btn('recover','Выехать снова','sync','btn primary')+btn('csv','Сохранить данные · CSV','stats')+btn('home','В главное меню','exit')+'</div>','pause','Сигнал потерян')
}
export function garage(state){
 const {game:g,profile:p,tab,index:i}=state,free=!!g?.free,car=g?g.car:p.car
 const unlocked=free||p.owned.includes(i),v=vehicles[i]
 const heading='<div class="garageBar"><div>'+tag('Мобильная лаборатория')+'<h2>Гараж</h2></div><div class="seg">'+btn('tab','Машины','car',tab===0?'chosen':'','data-val="0"')+btn('tab','Оборудование','probe',tab===1?'chosen':'','data-val="1"')+'</div><div class="gBalance">'+(free?'Все машины доступны':usd(p.cash))+'</div>'+tool('back','Назад · Esc','close')+'</div>'
 let body=''
 if(tab===0){
  const cards=vehicles.map((spec,j)=>'<button data-act="preview" data-val="'+j+'" class="carChoice '+(i===j?'chosen':'')+'"><small>0'+(j+1)+'</small><div><b>'+spec.name+'</b><span>'+spec.type+'</span></div><em>'+(car===j?icon('check'):(free||p.owned.includes(j)?'В гараже':usd(spec.price)))+'</em></button>').join('')
  const detail='<div class="detail"><div>'+tag(v.type)+'<h3>'+v.name+'</h3></div><p>'+v.desc+'</p></div>'
  const actions=(unlocked?(i===car?btn('back',g?'Продолжить':'В меню','check','btn primary'):btn('buy','Выбрать','check','btn primary')):btn('buy','Купить · '+usd(v.price),'car','btn primary',p.cash<v.price?'disabled':''))+
   '<span class="turnhint">'+icon('sync')+' Мышью можно вращать машину</span>'
  const stats=[['Скорость',v.top+' км/ч'],['Ветер',v.limit+' км/ч'],['Радиус',meters(v.range)],['Зонды',v.probes+(free||p.mods.includes(0)?1:0)]].map(([n,s])=>'<div><small>'+n+'</small><b>'+s+'</b></div>').join('')
  body='<div class="garageGrid"><div class="chooseList">'+cards+'</div><div class="garageInspect" id="rotatePad" aria-label="Обзор машины"></div></div><div class="vehicleFoot">'+detail+'<div class="carStats">'+stats+'</div><div class="purchase">'+actions+'</div></div>'
 }else{
  body='<div class="equipment">'+upgrades.map((m,j)=>{
   const bought=free||p.mods.includes(j)
   return '<div class="upgrade">'+icon(['probe','radar','shield','car'][j])+'<div><h4>'+m.name+'</h4><p>'+m.desc+'</p></div>'+btn('mod',bought?'Установлено':usd(m.price),bought?'check':'plus','btn '+(bought?'installed':'primary'),'data-val="'+j+'" '+(bought||p.cash<m.price?'disabled':''))+'</div>'
  }).join('')+'</div>'
 }
 return '<div class="garageBody '+(tab?'modding':'')+'">'+heading+body+'</div>'
}
export function weather(g){
 const b=g.sandbox,s=g.storm
 return '<div class="weatherDock">'+head('Погода','Свободный режим')+
 tag('Форма торнадо')+'<div class="seg">'+types.map((t,i)=>btn('kind',t.name,'',i===b.kind?'chosen':'','data-val="'+i+'"')).join('')+'</div>'+
 tag('Стадия шторма')+'<div class="seg stages">'+stages.map((t,i)=>btn('stage',t,'',i===s.stage?'chosen':'','data-val="'+i+'"')).join('')+'</div>'+
 check('auto','Развитие шторма',b.auto,'weather')+
 '<div class="seg timeScale" aria-label="Скорость времени">'+[0,.25,1,3].map(r=>btn('rate',r?'×'+String(r).replace('.',','):'Стоп','',r===g.rate?'chosen':'','data-val="'+r+'"')).join('')+'</div>'+
 slider('wind','Сила ветра',b.wind,15,160,5,b.wind+'%','weather')+
 slider('speed','Скорость ячейки',b.speed,0,110,1,b.speed+' км/ч','weather')+
 slider('heading','Направление движения',b.heading,0,359,1,b.heading+'° · '+dir(b.heading*PI/180),'weather')+
 slider('rain','Дождь',b.rain,-1,100,1,b.rain<0?'Авто':b.rain+'%','weather')+
 slider('hour','Время суток',b.hour,0,23.99,.25,timeOfDay(b.hour),'weather')+
 check('damage','Повреждения машины',b.damage,'weather')+
 tag('Новая ячейка')+slider('distance','Расстояние впереди',b.distance,100,3200,50,meters(b.distance),'weather')+
 '<div class="stack">'+btn('spawn','Создать шторм впереди','storm','btn primary')+btn('place','Указать место на карте','pin')+
 '<div class="barActions">'+btn('bolt','Молния','flash')+btn('back','В дорогу','play')+'</div></div></div>'
}
export function mapPanel(g,radar){
 const s=g.storm,mode=radar.mode,closest=approach(g),fuel=nearestStation(g.p,towns)
 return '<div class="mapPanel"><div class="chart"><canvas id="chart"></canvas><div class="mapTools">'+tool('plus','Приблизить','plus')+tool('minus','Отдалить','minus')+tool('locate','К машине','cross')+tool('overview','Весь район','map')+'</div><div class="chartHint">'+(radar.place==='travel'?'Укажите точку рядом с нужным шоссе':radar.place?'Укажите место для новой грозы':'Нажмите, чтобы поставить метку')+'</div></div><div class="mapAside">'+
 head('Метеорадар',region(g.p.z)+' · '+timeOfDay(g.hour))+
 '<div class="seg">'+btn('product','Осадки','cloud',!mode?'chosen':'','data-val="0"')+btn('product','Скорость','wind',mode?'chosen':'','data-val="1"')+'</div>'+
 '<div class="palette">'+(mode?velocity:echoes).map(color=>'<i style="background:'+color+'"></i>').join('')+'</div>'+
 '<div class="legend">'+(mode?'<span>−30 м/с</span><span>0</span><span>+30 м/с</span>':'<span>5 dBZ</span><span>35</span><span>70 dBZ</span>')+'</div>'+
 '<div class="summary">'+stat('Стадия',stages[s.stage])+(s.stage?stat('Дистанция',meters(g.wind.d))+stat('Курс',degrees(s.heading)+'° · '+dir(s.heading))+stat('Перемещение',round(s.speed*3.6)+' км/ч')+(s.contact?stat('Воронка',types[s.kind].name+' · '+ef(s.peak))+stat('Диаметр',round(s.radius*2)+' м'):''):'')+'</div>'+
 (mode?'<p class="smalldesc">Зелёный цвет означает движение к радару, красный — от него. Ищите контрастную пару вблизи ядра.</p>':'')+(s.stage>0?'<p class="smalldesc">Пунктир показывает путь грозы на 75 с. Круг вокруг машины обозначает радиус измерений.</p>'+(s.speed>0?stat('Ближе всего к машине',meters(closest.distance)+(closest.t?' · через '+closest.t+' с':' · сейчас')):''):'')+
 tag('Зонды · '+g.probes.length+' / '+g.capacity)+'<div class="summary">'+(g.probes.length?g.probes.map(q=>stat('З'+q.serial+' · '+Math.ceil(q.life)+' с',round(q.peak)+' км/ч  ·  '+round(q.pressure||1013)+' гПа')).join(''):'<p class="smalldesc">Нажмите E, чтобы поставить зонд.</p>')+'</div>'+
 '<div class="stack">'+(s.stage&&s.speed>0?btn('forecast','Метка на пути · +60 с','cross'):'')+btn('fuelPoint','АЗС · '+fuel.label+' · '+meters(fuel.d),'fix')+(g.free?btn('place',radar.place===true?'Отменить размещение':'Разместить шторм','storm','btn '+(radar.place===true?'primary':''))+btn('travel',radar.place==='travel'?'Отменить переезд':'Переместить машину','car','btn '+(radar.place==='travel'?'primary':'')):'')+(g.waypoint?btn('clearPoint','Снять метку','close'):'')+btn('back','Вернуться','back','btn primary')+'</div></div></div>'
}
