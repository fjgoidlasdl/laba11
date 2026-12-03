import Koa from 'koa';
import Router from '@koa/router';
import bodyParser from 'koa-bodyparser';

try { process.loadEnvFile(); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const group = process.env.STUDENT_GROUP || '477';
const student = process.env.STUDENT_NAME || 'Timoshenko Egor Ivanovich';
const escape = text => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function generate(count) {
  const first = ['Anna','Egor','Ivan','Mariya','Aleksandr','Elena','Dmitriy','Olga','Pavel','Sofiya'];
  const last = ['Ivanova','Petrov','Sidorov','Smirnova','Volkov','Kuznetsova','Sokolov','Orlova','Morozov','Lebedeva'];
  const seed = [...group].reduce((n,c) => n+c.charCodeAt(0),0);
  return Array.from({length:count}, (_,i) => ({id:i+1,name:`${first[(i+seed)%10]} ${last[(Math.floor(i/10)+i)%10]}`,group:i%3===0?group:`${Number(group.replace(/\D/g,''))+(i%3)}`,course:i%4+1}));
}

function validate(ctx, partial, withCourse) {
  const body = ctx.request.body;
  if (!body || Array.isArray(body) || typeof body !== 'object' || !Object.keys(body).length) ctx.throw(400,'Ozhidaetsya obekt s dannymi');
  const allowed = withCourse ? ['name','group','course'] : ['name','group'];
  if (Object.keys(body).some(key=>!allowed.includes(key))) ctx.throw(400,'Neizvestnoe pole');
  const result = {};
  for (const key of allowed) {
    if (partial && body[key] === undefined) continue;
    if (key === 'course') {
      if (!Number.isInteger(body[key]) || body[key]<1 || body[key]>4) ctx.throw(400,'Kurs dolzhen byt ot 1 do 4');
      result[key]=body[key];
    } else {
      if (typeof body[key]!=='string' || !body[key].trim() || body[key].length>120) ctx.throw(400,`Oshibka validacii: ${key}`);
      result[key]=body[key].trim();
    }
  }
  return result;
}

export function createApp(stage) {
  const app = new Koa();
  const router = new Router();
  let users = [{id:1,name:'Иванов Иван',group:'ББМО-01-23'},{id:2,name:student,group}];
  let students = generate(stage===5?50:5);
  let nextUser=3, nextStudent=students.length+1;
  if (stage>=3) app.use(async (ctx,next) => {
    const start=performance.now();
    console.log(`[${new Date().toISOString()}] Nachalo ${ctx.method} ${ctx.path}`);
    try { await next(); } finally { console.log(`[${new Date().toISOString()}] Konec ${ctx.method} ${ctx.path} ${ctx.status} - ${(performance.now()-start).toFixed(2)}ms`); }
  });
  app.use(async (ctx,next) => {
    try { await next(); } catch (error) {
      ctx.status=error.status || 500;
      ctx.body={error:ctx.status===500?'Vnutrennyaya oshibka servera':error.type==='entity.parse.failed'?'Nekorrektnyi JSON':error.message,status:ctx.status};
    }
  });
  app.use(bodyParser({enableTypes:['json'],jsonLimit:'1mb',onerror:(_error,ctx)=>ctx.throw(400,'Nekorrektnyi JSON')}));
  router.get('/',ctx=>{
    ctx.type='html';
    ctx.body=`<!doctype html><html lang="en"><meta charset="utf-8"><title>Laboratornaya rabota 15</title><style>body{font:20px system-ui;background:#edf3f8;color:#18354c;margin:0;padding:64px}main{max-width:900px;margin:auto;background:white;border-radius:20px;padding:48px}h1{font-size:38px;color:#0b7189}p{line-height:1.6}a{color:#0b7189}</style><main><p>NODE.JS / KOA</p><h1>Laboratornaya rabota №15</h1><p>Privet! Server Koa rabotaet.</p><p>Student: ${escape(student)}<br>Gruppa: ${escape(group)}<br>Variant: 23<br>Zadanie: ${stage}</p><p>Data i vremya: ${new Date().toISOString()}</p><a href="/students">/students</a> · <a href="/api/users">/api/users</a></main></html>`;
  });
  if (stage>=2) {
    router.get('/api/users',ctx=>{ctx.body=users;});
    router.get('/api/users/:id',ctx=>{ctx.body=find(ctx,users);});
    router.post('/api/users',ctx=>{const user={id:nextUser++,...validate(ctx,false,false)};users.push(user);ctx.status=201;ctx.body=user;});
    router.put('/api/users/:id',ctx=>{const user=find(ctx,users);Object.assign(user,validate(ctx,true,false));ctx.body=user;});
    router.delete('/api/users/:id',ctx=>{const user=find(ctx,users);users=users.filter(item=>item.id!==user.id);ctx.body={message:'Polzovatel udalen',id:user.id};});
  }
  if (stage>=3) {
    router.get('/protected',async (ctx,next)=>{if(!ctx.get('Authorization').trim())ctx.throw(401,'Trebuetsya zagolovok Authorization');await next();},ctx=>{ctx.body={message:'Dostup razreshen'};});
    router.get('/error',()=>{throw new Error('Testovaya oshibka');});
  }
  if (stage>=4) {
    router.get('/students',ctx=>{
      let result=[...students];
      if(ctx.query.group)result=result.filter(item=>item.group===ctx.query.group);
      if(stage===5){
        if(ctx.query.search)result=result.filter(item=>item.name.toLowerCase().includes(String(ctx.query.search).toLowerCase()));
        const sort=ctx.query.sort || 'id';
        if(!['id','name','-name','course','-course'].includes(sort))ctx.throw(400,'Nekorrektnaya sortirovka');
        const field=sort.replace('-','');
        result.sort((a,b)=>(typeof a[field]==='string'?a[field].localeCompare(b[field]):a[field]-b[field])*(sort.startsWith('-')?-1:1));
        const limit=integer(ctx,'limit',10,1,100),offset=integer(ctx,'offset',0,0,Number.MAX_SAFE_INTEGER);
        ctx.body={total:result.length,limit,offset,data:result.slice(offset,offset+limit)};
      }else ctx.body=result;
    });
    router.get('/students/:id',ctx=>{ctx.body=find(ctx,students);});
    router.post('/students',ctx=>{const data=validate(ctx,false,true);const item={id:nextStudent++,...data};students.push(item);ctx.status=201;ctx.body=item;});
    router.put('/students/:id',ctx=>{const item=find(ctx,students);Object.assign(item,validate(ctx,true,true));ctx.body=item;});
    router.delete('/students/:id',ctx=>{const item=find(ctx,students);students=students.filter(s=>s.id!==item.id);ctx.body={message:'Student udalen',id:item.id};});
  }
  app.use(router.routes());
  app.use(router.allowedMethods());
  app.use(ctx=>{ctx.status=404;ctx.body={error:'Marshrut ne naiden',status:404};});
  return app;
}

function find(ctx,items){
  if(!/^[1-9]\d*$/.test(ctx.params.id))ctx.throw(400,'Nekorrektnyi ID');
  const item=items.find(item=>item.id===Number(ctx.params.id));
  if(!item)ctx.throw(404,'Zapis ne naidena');
  return item;
}

function integer(ctx,key,fallback,min,max){
  const raw=ctx.query[key];
  if(raw===undefined)return fallback;
  if(!/^\d+$/.test(raw))ctx.throw(400,`Nekorrektnyi parametr ${key}`);
  const value=Number(raw);
  if(!Number.isSafeInteger(value)||value<min||value>max)ctx.throw(400,`Nekorrektnyi parametr ${key}`);
  return value;
}

export function start(stage){
  const port=Number(process.env.PORT||3000);
  const server=createApp(stage).listen(port,()=>{
    console.log(`Koa: zadanie ${stage}, gruppa ${group}, variant 23`);
    if(stage===5)console.log('Sozdano 50 studentov');
    console.log(`Server zapushchen: http://localhost:${port}`);
  });
  server.on('error',error=>{console.error(`Oshibka servera: ${error.code}`);process.exitCode=1;});
}
