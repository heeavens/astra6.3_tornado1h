import puppeteer from 'puppeteer-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true, args:['--no-first-run','--disable-background-timer-throttling','--enable-unsafe-swiftshader','--disable-renderer-backgrounding']
})
try {
 const page=await browser.newPage()
 await page.setViewport({width:+process.env.WIDTH||1440,height:+process.env.HEIGHT||900})
 const errors=[]
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text()); if(m.type()!=='debug') console.log(m.text().slice(0,2500))})
 page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 console.log(await page.evaluate(()=>{let gl=document.createElement('canvas').getContext('webgl2');return gl && gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}))
 const url=pathToFileURL(resolve('index.html')).href
 const wait=ms=>new Promise(r=>setTimeout(r,ms))
 const snap=async(name)=>{await page.screenshot({path:'output/'+name+'.jpg',quality:92})}
 const key=async key=>page.keyboard.press(key)
 const scenario=process.argv[2]||'tour'
 if(scenario!=='gpu') {
 await mkdir('output',{recursive:true})
 await page.goto(url+'?test=1')
 await page.evaluate(()=>document.fonts.ready)
 await (await import('./'+scenario+'.mjs')).default({page,url,wait,snap,key,errors})
 }
 if(errors.length)process.exitCode=1
} finally {
 await browser.close()
}
