import http from 'node:http'; import { readFile } from 'node:fs/promises';
const html = await readFile(new URL('../public/index.html', import.meta.url));
http.createServer((req,res)=>{ if(req.url==='/health'){res.end('{"ok":true}');return;} res.setHeader('content-type','text/html'); res.end(html); }).listen(process.env.PORT||8787,()=>console.log('OrbitEscrow UI on',process.env.PORT||8787));
