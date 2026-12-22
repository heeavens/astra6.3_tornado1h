import assert from 'node:assert/strict'
export default async ({page,snap,wait,key,errors})=>{
 page.setDefaultTimeout(20000)
 await page.click('[data-act=career]')
 await page.waitForSelector('#hud:not([hidden])')
 const read=()=>page.evaluate(()=>{
 const g=demo.game,p=g.p
 return {time:g.time,z:p.z,x:p.x,v:p.speed,peak:g.profile.peak,hp:p.hp,cash:g.profile.cash,goal:g.profile.goal,probeCount:g.probes.length,d:g.wind.d,s:g.storm.stage,damage:g.storm.damage,screen:demo.state.screen}
 })
 await page.keyboard.down('w')
 for(let i=0;i<60;i++){
  const q=await read()
  if(q.z<12||q.hp<70||q.time>40)break
  if(i%10===0)console.log(q)
  if(i===22)await snap('run'+i)
  await wait(660)
 }
 await page.keyboard.up('w')
 await page.keyboard.down('Space')
 await wait(2470);await page.keyboard.up('Space')
 console.log(await read());await key('e');await wait(250);await key('f');await wait(750)
 await snap('runInt')
 console.log(await read())
 await page.keyboard.down('s');await wait(15400);await page.keyboard.up('s')
 await page.keyboard.down('Space');await wait(1550);await page.keyboard.up('Space')
 await snap('runRetreat')
 for(let i=0;i<42;i++){
  let a=await read()
  if(i%5===0)console.log(a)
  if(a.time>80||a.hp<1||a.goal>=4)break
  await wait(1000)
 }
 await snap('runResult')
 const last=await read();console.log(last)
 assert.ok(last.cash>=4200)
 assert.ok(last.goal>=3)
 assert.ok(last.hp>0)
 await key('g')
 const docked=await read()
 await page.click('[data-act=preview][data-val="1"]')
 await page.click('[data-act=buy]')
 const cash=await page.evaluate(()=>demo.game.profile.cash)
 assert.equal(cash,docked.cash-4200)
 await key('Escape')
 await wait(1000)
 await snap('runEnd')
 await page.reload()
 assert.deepEqual(await page.evaluate(()=>demo.state.profile.owned),[0,1])
 assert.equal(await page.evaluate(()=>demo.state.profile.car),1)
 console.log('Career complete, ownership persisted')
}
