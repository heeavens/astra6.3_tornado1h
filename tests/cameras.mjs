import assert from 'node:assert/strict'
export default async ({page,snap,wait,key})=>{
 page.setDefaultTimeout(7500)
 const frame=async label=>{await wait(430);await snap(label)}
 await page.click('[data-act=free]');await page.waitForSelector('#hud:not([hidden])')
 await page.evaluate(()=>{
  const g=demo.game
  g.setSandbox('rain',20);g.setSandbox('speed',0)
  g.spawn(false,{x:87,z:542})
 })
 await key('e')
 await page.keyboard.down('s');await wait(3150);await page.keyboard.up('s')
 await key('n');await frame('lens')
 assert.equal(await page.evaluate(()=>demo.engine.cam.probe?.serial),1)
 await page.evaluate(()=>{
  const g=demo.game
  g.spawn(false,{x:86,z:939});g.probes[0].life=2
 })
 await frame('edge')
 await page.waitForFunction(()=>!demo.engine.cam.probe)
 await key('c');await frame('mirror')
 console.log('Mirror',await page.evaluate(()=>demo.engine.car.cabin.mirror.value?.image.width))
 assert.equal(await page.evaluate(()=>demo.engine.car.cabin.mirror.value.image.width),384)
 const bench=()=>page.evaluate(async()=>{
  let t=performance.now()
  for(let i=0;i<80;i++)await new Promise(r=>requestAnimationFrame(r))
  return {fps:Math.round(80000/(performance.now()-t)),calls:demo.engine.renderer.info.render.calls,geometry:demo.engine.renderer.info.memory.geometries}
 })
 console.log('Cabin high',await bench())
 await key('c')
 console.log('Chase high',await bench())
 await page.evaluate(()=>{
  demo.state.options.quality=0;demo.engine.resize()
  demo.game.setSandbox('kind',3)
 })
 console.log('Chase low',await bench())
 await key('v');await key('f')
 await page.keyboard.down('Shift');await page.keyboard.down('e');await wait(1200)
 await page.keyboard.up('e');await page.keyboard.up('Shift');await frame('flight')
 assert.equal(await page.evaluate(()=>demo.game.probes.length),0)
 console.log('Probe feed, expiry, cockpit, mirror, drone OK')
}
