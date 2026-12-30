import {createServer} from 'node:http';
import fs from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const root=resolve(process.env.GAME_DIR||'dist')+sep;
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.mp3':'audio/mpeg','.woff2':'font/woff2','.webp':'image/webp','.txt':'text/plain'};
const server=createServer(async(req,res)=>{
  try{
    let path=decodeURIComponent(new URL(req.url,'http://localhost/').pathname);
    if(path==='/')path='/index.html';
    const file=resolve(root,'.'+path);
    if(!file.startsWith(root)||!(extname(file) in mime))throw Error();
    const data=await fs.readFile(file);
    res.writeHead(200,{'Content-Type':mime[extname(file)],'Content-Length':data.length,
        'X-Content-Type-Options':'nosniff','Cache-Control':['.mp3','.webp','.woff2'].includes(extname(file))?'private, max-age=1200':'no-cache'});
    res.end(data);
  }catch{res.writeHead(404);res.end('Not found');}
}).listen(Number(process.env.PORT??3000),process.env.HOST||'0.0.0.0',()=>console.log('Duskwake is ready on port '+server.address().port));
