import path from 'node:path';
import { createReadStream } from 'node:fs';
import { mkdir,open,realpath,stat } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { randomUUID } from 'node:crypto';
import { local,group } from './config.js';
import { json,problem } from './protocol.js';

const publicDir=local('public/');
const streamFile=local('output/stream-demo.bin');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.txt':'text/plain; charset=utf-8','.png':'image/png'};
export function checkLocation(root, candidate) {
  const relative=path.relative(root,candidate);
  if(relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative))throw problem(403,'Dostup vne public zapreshchen');
}
export async function prepareStream(){
  await mkdir(local('output/'),{recursive:true});
  let file;
  try { file=await open(streamFile,'wx'); }
  catch(e){if(e.code==='EEXIST')return;throw e;}
  try {await file.truncate(8*1024*1024);} finally {await file.close();}
}
async function staticFile(req,res,raw){
  const decoded=decodeURIComponent(raw);
  if(decoded.includes('\\') || decoded.includes('\0') || decoded.split('/').includes('..') || decoded.includes(':'))throw problem(403,'Dostup vne public zapreshchen');
  const root=await realpath(publicDir);
  const target=path.resolve(root,decoded||'index.html');
  checkLocation(root,target);
  const resolved=await realpath(target);
  checkLocation(root,resolved);
  const info=await stat(resolved);
  if(!info.isFile())throw problem(404,'Fail ne naiden');
  const tag='W/"'+info.size.toString(16)+'-'+Math.trunc(info.mtimeMs).toString(16)+'"';
  res.setHeader('ETag',tag);
  res.setHeader('Last-Modified',info.mtime.toUTCString());
  res.setHeader('Cache-Control','max-age=60');
  res.setHeader('Content-Type',mime[path.extname(resolved)]||'application/octet-stream');
  const etags=req.headers['if-none-match'], modified=Date.parse(req.headers['if-modified-since']);
  const unchanged=etags ? etags.split(',').some(t=>t.trim()==='*'||t.trim().replace(/^W\//,'')===tag.slice(2))
    : Number.isFinite(modified) && Math.floor(info.mtimeMs/1000)<=Math.floor(modified/1000);
  if(unchanged){res.statusCode=304;return res.end();}
  res.setHeader('Content-Length',info.size);
  if(req.method==='HEAD')return res.end();
  await pipeline(createReadStream(resolved),res);
}
async function stream(req,res){
  const {size}=await stat(streamFile);
  res.setHeader('Content-Type','application/octet-stream');
  res.setHeader('Content-Length',size);
  if(req.method==='HEAD')return res.end();
  const input=createReadStream(streamFile);
  let bytes=0,next=25;
  input.on('data',chunk=>{
    bytes+=chunk.length;
    if(bytes*100>=size*next){console.log('Potok:',next+'%',bytes,'iz',size,'bait');next+=25;}
  });
  await pipeline(input,res);
}
export function advanced(metrics){
  const layers=[
    (req,res,next)=>{
      const id=randomUUID();
      res.setHeader('X-Request-Id',id);
      console.log('Middleware:',id,req.method,req.url);
      return next();
    },
    (req,res,next)=>{
      const raw=req.url.split('?')[0];
      if(!(raw.startsWith('/static/')||raw==='/metrics'||raw==='/stream'))return next();
      if(req.method!=='GET'&&req.method!=='HEAD'){res.setHeader('Allow','GET, HEAD');throw problem(405,'Metod ne podderzhivaetsya');}
      if(raw.startsWith('/static/'))return staticFile(req,res,raw.slice(8));
      if(raw==='/stream')return stream(req,res);
      return json(res,{group,total:metrics.total,byMethod:metrics.byMethod,byStatus:metrics.byStatus,uptime:Math.floor(process.uptime())});
    }
  ];
  return (req,res,last)=>{
    function dispatch(i){return i<layers.length?layers[i](req,res,()=>dispatch(i+1)):last(req,res);}
    return dispatch(0);
  };
}
