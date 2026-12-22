import http from 'node:http'
import {readFile} from 'node:fs/promises'
const port=process.env.PORT || 4173
http.createServer(async(req,res)=>{
 if(!['/','/index.html'].includes(req.url.split('?')[0]))return res.writeHead(404).end()
 try{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(await readFile('./index.html'))}
 catch{res.end('npm run build')}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port))
