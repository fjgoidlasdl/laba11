import { group } from './config.js';
import {html,json,send,readBody,parseJson,mediaType,problem} from './protocol.js';

function studentInput(data, partial) {
  if (!data || typeof data!=='object' || Array.isArray(data)) throw problem(400,'Ozhidaetsya obekt');
  const keys=Object.keys(data);
  if (!keys.length || keys.some(k=>!['name','group'].includes(k))) throw problem(400,'Nekorrektnye polya');
  const input={};
  for (const key of partial?keys:['name','group']) {
    if(typeof data[key]!=='string'||!data[key].trim()||data[key].length>120) throw problem(400,'Proverte pole '+key);
    input[key]=data[key].trim();
  }
  return input;
}
export function routes(stage) {
  const table=[];
  const add=(method,pattern,handler)=>table.push({method,pattern,handler});
  add('GET',/^\/$/,(req,res)=>html(res,'Laboratornaya rabota 20',['Gruppa: '+group,'Variant: 23','Metod: '+req.method,'URL: '+req.url]));
  add('GET',/^\/about$/,(_req,res)=>html(res,'O studente',['Timoshenko Egor Ivanovich','Gruppa: '+group,'Variant: 23']));
  if(stage>=2){
    add('GET',/^\/headers$/,(req,res)=>json(res,{headers:req.headers,method:req.method,url:req.url,httpVersion:req.httpVersion}));
    add('GET',/^\/headers\/set$/,(_req,res)=>{
      res.setHeader('X-Demo','lab20');
      res.setHeader('X-Temporary','udalit');
      res.removeHeader('X-Temporary');
      html(res,'Zagolovki ustanovleny',['X-Demo: '+res.getHeader('X-Demo')]);
    });
    add('GET',/^\/headers\/check$/,(_req,res)=>{
      res.setHeader('Content-Type','application/json; charset=utf-8');
      json(res,{hasContentType:res.hasHeader('Content-Type'),hasXGroup:res.hasHeader('X-Group'),hasUnknown:res.hasHeader('X-Unknown')});
    });
  }
  if(stage>=3){
    add('POST',/^\/(echo|form)$/,async(req,res,match)=>{
      const bytes=await readBody(req), type=mediaType(req);
      if(match[1]==='form' && type!=='application/x-www-form-urlencoded')throw problem(415,'Ozhidaetsya URL-kodirovannaya forma');
      if(type==='application/json'){
        const data=parseJson(bytes);
        return json(res,data && typeof data==='object' && !Array.isArray(data)?{...data,group}:{data,group});
      }
      if(type==='application/x-www-form-urlencoded')return json(res,Object.fromEntries(new URLSearchParams(bytes.toString('utf8'))));
      send(res,200,type,bytes);
    });
  }
  if(stage>=4){
    const students=new Map([[1,{id:1,name:'Egor',group}],[2,{id:2,name:'Mariya',group:'478'}]]);
    const cache=new Map();
    let nextId=3;
    add('GET',/^\/users\/([^/]+)$/,(_req,res,m)=>json(res,{id:decodeURIComponent(m[1])}));
    add('GET',/^\/users\/([^/]+)\/posts\/([^/]+)$/,(_req,res,m)=>json(res,{userId:decodeURIComponent(m[1]),postId:decodeURIComponent(m[2])}));
    add('GET',/^\/search$/,(_req,res,_m,url)=>{
      const q=url.searchParams.get('q')||'', limit=Number(url.searchParams.get('limit')??10);
      if(!Number.isSafeInteger(limit)||limit<1||limit>100)throw problem(400,'Limit ot 1 do 100');
      json(res,{q,limit,results:[...students.values()].filter(s=>s.name.toLowerCase().includes(q.toLowerCase())).slice(0,limit)});
    });
    const collection=/^\/api\/students$/, member=/^\/api\/students\/(\d+)$/;
    const find=m=>{const s=students.get(Number(m[1]));if(!s)throw problem(404,'Student ne naiden');return s;};
    const read=(pattern,select)=>add('GET',pattern,(_req,res,m,url)=>{
      if(stage<5)return json(res,select(m,url));
      const key=url.pathname+url.search, cached=cache.get(key);
      res.setHeader('Cache-Control','max-age=60');
      if(cached && cached.until>Date.now()){
        res.setHeader('X-Cache','HIT');return json(res,cached.data);
      }
      const data=select(m,url);
      if(cache.size>=128)cache.delete(cache.keys().next().value);
      cache.set(key,{data,until:Date.now()+60000});
      res.setHeader('X-Cache','MISS');json(res,data);
    });
    read(collection,(_m,url)=>[...students.values()].filter(s=>!url.searchParams.has('group')||s.group===url.searchParams.get('group')));
    read(member,m=>find(m));
    async function input(req,partial){
      if(mediaType(req)!=='application/json')throw problem(415,'Ozhidaetsya application/json');
      return studentInput(parseJson(await readBody(req)),partial);
    }
    add('POST',collection,async(req,res)=>{
      const fields=await input(req,false), id=nextId++;
      const s={id,...fields};students.set(id,s);cache.clear();json(res,s,201);
    });
    add('PUT',member,async(req,res,m)=>{
      const fields=await input(req,true),s=find(m);
      Object.assign(s,fields);cache.clear();json(res,s);
    });
    add('DELETE',member,(_req,res,m)=>{
      const s=find(m);students.delete(s.id);cache.clear();json(res,{deleted:true,id:s.id});
    });
  }
  return async(req,res)=>{
    const url=new URL(req.url,'http://localhost'), method=req.method==='HEAD'?'GET':req.method;
    const matching=table.filter(route=>route.pattern.test(url.pathname));
    const route=matching.find(route=>route.method===method);
    if(route)return route.handler(req,res,route.pattern.exec(url.pathname),url);
    if(matching.length){
      const allowed=new Set(matching.map(r=>r.method));
      if(allowed.has('GET'))allowed.add('HEAD');
      res.setHeader('Allow',[...allowed].join(', '));
      throw problem(405,'Metod ne podderzhivaetsya');
    }
    html(res,'404 Not Found',['Put ne naiden: '+url.pathname],404);
  };
}
