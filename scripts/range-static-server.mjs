// Test-only static server with single byte-range support, matching media hosting semantics.
import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import path from 'node:path';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.mp3':'audio/mpeg','.wav':'audio/wav','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.jpg':'image/jpeg'};
export async function startStaticServer(){
 const base=process.cwd(),prefix='/Ayer-StarRadio/';
 const server=createServer(async(req,res)=>{
  try{
   if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return}
   const url=new URL(req.url,'http://127.0.0.1');
   if(!url.pathname.startsWith(prefix)){res.writeHead(404);res.end();return}
   let file=path.resolve(base,decodeURIComponent(url.pathname.slice(prefix.length))||'index.html');
   if(!file.startsWith(base+path.sep)&&file!==base){res.writeHead(403);res.end();return}
   let info=await stat(file);
   if(info.isDirectory()){file=path.join(file,'index.html');info=await stat(file);}
   if(!info.isFile()){res.writeHead(404);res.end();return}
   const total=info.size;
   const headers={'Content-Type':types[path.extname(file).toLowerCase()]||'application/octet-stream','Accept-Ranges':'bytes','Cache-Control':'no-cache'};
   let start=0,end=total-1,status=200;
   if(req.headers.range){
    const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if(match&&(match[1]||match[2])&&total){
     if(!match[1]){start=Math.max(0,total-Number(match[2]));end=total-1}
     else{start=Number(match[1]);end=match[2]?Math.min(Number(match[2]),total-1):total-1}
    }else{start=total}
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=total||end<start){
     res.writeHead(416,{...headers,'Content-Range':'bytes */'+total,'Content-Length':0});res.end();return
    }
    status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+total;
   }
   headers['Content-Length']=Math.max(0,end-start+1);
   res.writeHead(status,headers);
   if(req.method==='HEAD'||!total){res.end();return}
   const stream=createReadStream(file,{start,end});
   res.on('close',()=>stream.destroy());
   stream.on('error',()=>res.destroy());stream.pipe(res);
  }catch(e){if(!res.headersSent){res.writeHead(e.code==='ENOENT'?404:500);res.end()}else res.destroy()}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 return {root:'http://127.0.0.1:'+server.address().port+prefix,close:()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections?.()})};
}
