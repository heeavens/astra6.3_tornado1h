import {build} from 'esbuild'
import {readFileSync as read, writeFileSync as write} from 'node:fs'
const js=(await build({entryPoints:['src/main.js'],bundle:true,format:'iife',target:'es2021',minify:true,write:false,legalComments:'none'})).outputFiles[0].text
const css=(await build({entryPoints:['src/style.css'],bundle:true,minify:true,loader:{'.woff2':'dataurl','.jpg':'dataurl','.png':'dataurl'},write:false})).outputFiles[0].text
const license=['three','@fontsource/oswald','@fontsource-variable/golos-text'].map(pkg=>read('node_modules/'+pkg+'/LICENSE','utf8')).join('\n')
const html=read('src/shell.html','utf8').replace('/*STYLES*/',()=>css).replace('/*SCRIPT*/',()=>js.replace(/<\/script/gi,'<\\/script')).replace('<!--LICENSES-->',()=>'<!--\n'+license.replace(/--/g,'—')+'\n-->')
write('index.html',html)
console.log('index.html',Math.round(Buffer.byteLength(html)/1024),'KB • автономная сборка')
