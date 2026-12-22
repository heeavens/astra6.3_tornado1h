export default async ({page,snap,wait,key})=>{
 await page.click('[data-act=free]');await page.waitForSelector('#hud:not([hidden])')
 await page.evaluate(()=>{
 const d=window.demo,g=d.game,ren=d.engine
 d.state.screen='inspect'
 document.querySelector('#hud').hidden=true
 window.setScene=({kind=1,stage=4,heading=80,speed=0,dist=1050,dx=-182,hour=17.5,rain=0,t=42,car=0,follow=true,drone=false,first=false,x=2.24,z=1120,y=14,yaw=0,flash=0,wet=.45,quality=2})=>{
  Object.assign(g.sandbox,{kind,stage,hour,rain,heading,speed})
  if(d.state.options.quality!==quality){d.state.options.quality=quality;ren.resize()}
  g.time=t;g.car=car;Object.assign(g.p,{x,z,yaw})
  g.spawn(true,{x:x+dx,z:z-dist});g.wet=wet;g.flash=flash
  if(flash)ren.fx.strike(ren.light,g)
  const c=ren.cam;c.drone=drone;c.first=first;c.follow=follow;c.pos.set(x,y,z);c.look=0;c.pitch=0;c.resetOrbit()
  ren.play(g,0,{},true)
 }
 })
 const shots=[
 ['townNight',{z:-49,hour:21.5,follow:false,wet:.98}],['townDay',{z:-112,hour:16.5,follow:false,wet:.16}],['fuel',{x:20,z:-157,hour:21,follow:false}],['cone',{follow:false}],['close',{dist:510,dx:105,follow:false}],['touch',{dist:310,dx:104}],['rope2',{kind:0}],['column',{kind:2}],['wedge2',{kind:3}],['dusk',{hour:19.3,rain:45,car:3}],['night',{hour:22,car:2}],['dawn',{hour:6.7,car:1}],['dark',{hour:15,drone:true,y:39}],['sky',{hour:15,drone:true,y:199}],['high',{hour:15,drone:true,y:655}],['form',{stage:3}],['before',{stage:2}],['lightning',{flash:1}],['trucks',{car:2,follow:false}],['ride',{car:3,first:true,follow:false}],['low',{quality:0,car:1}]
 ]
 for(const [name,arg] of shots){
  await page.evaluate(arg=>window.setScene(arg),arg)
  await snap(name)
 }
}
