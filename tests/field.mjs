import {resolve} from 'node:path'
import {readdir,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
export default async ({page,snap,wait,key} )=>{
 page.setDefaultTimeout(7500)
 const cd=await page.createCDPSession()
 await cd.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:resolve('output')})
 const act=async action=>{await page.click('#overlay button[data-act="'+action+'"]');await wait(190)}
 const session=async mode=>{await page.click('#home [data-act="'+mode+'"]');await page.waitForSelector('#hud:not([hidden])')}
 const frame=async label=>{await wait(300);await snap(label)}
 await session('career')
 await key('m');await act('forecast')
 assert.ok(await page.evaluate(()=>Math.abs(demo.game.waypoint.x-demo.game.storm.x-demo.game.storm.vx*60)<.1))
 await act('fuelPoint')
 assert.deepEqual(await page.evaluate(()=>demo.game.waypoint),{x:19,z:-196})
 await frame('route');await key('m')
 await page.evaluate(()=>{
  const g=demo.game
  g.p.x=2.2;g.p.z=-74
  g.setCar(1);g.profile.owned.push(1)
  g.deploy()
  for(let k=0;k<88*90;k++)g.step(1/90,{brake:true})
  demo.refresh()
 })
 await key('j')
 await frame('log')
 const begin=Date.now()
 await act('csv');await wait(500)
 const name=(await readdir('output')).filter(f=>/^Alley-Data-.*csv$/.test(f)).sort().at(-1)
 assert.ok(+name.split('-')[2].slice(0,-4)>=begin)
 const csv=await readFile('output/'+name,'utf8')
 assert.ok(csv.includes('Зонд 1')&&csv.includes('Борт')&&csv.split('\n').length>145)
 console.log('CSV records',csv.split('\n').length-2)
 await key('j')
 await page.evaluate(()=>{
  const g=demo.game
  Object.assign(g.p,{hp:64,x:19,z:-196,speed:0})
  g.storm.x=3000;g.refresh()
 })
 await page.waitForSelector('[data-act=repair]',{visible:true})
 await page.click('[data-act=repair]')
 assert.equal(await page.evaluate(()=>demo.game.p.hp),100)
 await page.evaluate(()=>{
  const g=demo.game;g.storm.kind=3;g.storm.x=g.p.x-228;g.storm.z=g.p.z
  for(let i=0;i<600;i++)g.step(1/90,{})
 })
 await page.waitForSelector('.is-lost');await frame('loss')
 assert.deepEqual(await page.evaluate(()=>[demo.game.profile.car,...demo.game.profile.owned]),[0,0])
 await act('recover')
 await page.waitForSelector('#hud:not([hidden])')
 assert.ok(await page.evaluate(()=>!demo.game.dead&&demo.game.p.hp===100))
 const profile=await page.evaluate(()=>JSON.stringify(demo.state.profile))
 await key('Escape');await act('exit');await act('home')
 await session('free')
 const base=await page.evaluate(()=>JSON.stringify(demo.state.profile))
 await key('g')
 await page.click('#overlay [data-act=preview][data-val="3"]');await act('buy');await key('Escape')
 await key('x')
 assert.ok(await page.evaluate(()=>demo.game.p.anchor))
 await key('b')
 await page.click('[data-act=stage][data-val="0"]')
 await act('spawn')
 assert.ok(await page.evaluate(()=>demo.game.sandbox.auto&&demo.game.storm.stage===3))
 await key('m');await act('place');await page.click('#chart',{offset:{x:270,y:170}})
 assert.equal(await page.evaluate(()=>demo.state.screen),'play')
 await page.evaluate(()=>{
  const g=demo.game
  g.setSandbox('kind',3);g.setSandbox('stage',4);g.setSandbox('speed',0)
  g.spawn(false,{x:0,z:-230})
  for(let i=0;i<600;i++)g.step(1/90,{})
 })
 await frame('wreck')
 const damage=await page.evaluate(()=>demo.game.storm.damage)
 assert.ok(damage>20)
 await key('j');await frame('freelog')
 assert.equal(await page.evaluate(()=>JSON.stringify(demo.state.profile)),base)
 console.log('Map, CSV, repair, loss, recovery, armor, engineering controls passed. Damage count',damage)
}
