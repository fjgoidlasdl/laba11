import express from 'express';
import compression from 'compression';
import { rateLimit } from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import swaggerUi from 'swagger-ui-express';
import multer from 'multer';
import { parse } from 'csv-parse/sync';
import { randomBytes,scrypt as scryptCallback,timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import { generateBooks } from './data.js';
import { validate,bookSchema,registerSchema,loginSchema,reviewSchema,fail,numberQuery } from './validation.js';
import { documentation } from './docs.js';

try { process.loadEnvFile(); } catch(error) { if(error.code!=='ENOENT')throw error; }
const scrypt=promisify(scryptCallback);
const group=process.env.STUDENT_GROUP||'477';
const student=process.env.STUDENT_NAME||'Timoshenko Egor Ivanovich';
const escape=text=>String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

async function passwordHash(password,salt=randomBytes(16).toString('hex')) {
  return {salt,hash:(await scrypt(password,salt,64)).toString('hex')};
}

export async function createApp(stage) {
  const app=express();
  app.disable('x-powered-by');
  const {spec,route}=documentation(app);
  let books=generateBooks(stage===5?100:10,group),nextBook=books.length+1;
  const users=[],cache=new Map();
  const secret=process.env.JWT_SECRET||randomBytes(48).toString('hex');
  if(stage===5&&secret.length<32)fail(500,'JWT_SECRET dolzhen soderzhat minimum 32 simvola');
  if(stage===5&&process.env.ADMIN_PASSWORD)users.push({id:1,email:process.env.ADMIN_EMAIL||'admin@example.com',name:'Administrator',role:'admin',...await passwordHash(process.env.ADMIN_PASSWORD)});
  let nextUser=users.length+1;
  let logQueue=Promise.resolve();
  if(stage>=4)await fs.mkdir(path.join('output'),{recursive:true});
  if(stage>=3) {
    app.use((req,res,next)=>{
      const start=performance.now();
      console.log(`[${new Date().toISOString()}] Nachalo ${req.method} ${req.path}`);
      res.on('finish',()=>{
        const line=`[${new Date().toISOString()}] Konec ${req.method} ${req.path} ${res.statusCode} - ${(performance.now()-start).toFixed(2)}ms`;
        console.log(line);
        if(stage>=4)logQueue=logQueue.then(()=>fs.appendFile(path.join('output','operations.log'),line+'\n')).catch(()=>console.error('Oshibka zapisi zhurnala'));
      });
      next();
    });
    app.use(compression({threshold:0}));
    app.use(rateLimit({windowMs:60000,limit:100,standardHeaders:'draft-8',legacyHeaders:false,message:{error:'Prevyshen limit zaprosov',status:429}}));
  }
  app.use(express.json({limit:'1mb'}));
  app.use(express.text({type:'text/csv',limit:'1mb'}));
  const secure=stage===5;
  const authenticate=(req,_res,next)=>{
    const header=req.get('Authorization')||'';
    if(!/^Bearer \S+$/.test(header))fail(401,'Trebuetsya Bearer token');
    try { req.user=jwt.verify(header.slice(7),secret,{algorithms:['HS256'],issuer:'lab16'}); } catch { fail(401,'Token neveren ili prosrochen'); }
    next();
  };
  const admin=(req,_res,next)=>{if(req.user.role!=='admin')fail(403,'Trebuetsya rol admin');next();};
  const protect=secure?[authenticate]:[];
  const mutate=secure?[authenticate,admin]:[];
  const invalidate=()=>cache.clear();
  const getBook=req=>{
    if(!/^[1-9]\d*$/.test(req.params.id))fail(400,'Nekorrektnyi ID');
    const book=books.find(book=>book.id===Number(req.params.id));
    if(!book)fail(404,'Kniga ne naidena');
    return book;
  };
  const duplicate=(data,except)=>books.some(book=>book.id!==except&&(book.title.toLowerCase()===data.title.toLowerCase()&&book.author.toLowerCase()===data.author.toLowerCase() || data.isbn&&book.isbn===data.isbn));
  const html=(title,content)=>`<!doctype html><html lang="en"><meta charset="utf-8"><title>${title}</title><style>body{font:20px system-ui;background:#edf3f8;color:#193750;margin:0;padding:64px}main{max-width:900px;margin:auto;background:#fff;border-radius:20px;padding:48px}h1{font-size:38px;color:#0b7189}p{line-height:1.6}a{color:#0b7189}nav{display:flex;gap:24px;flex-wrap:wrap}</style><main><p>NODE.JS / EXPRESS</p><h1>${title}</h1>${content}<nav><a href="/">Glavnaya</a><a href="/about">O razrabotchike</a><a href="/contacts">Kontakty</a><a href="/api/books">Knigi</a>${stage===5?'<a href="/api-docs">Swagger UI</a>':''}</nav></main></html>`;
  route('get','/','Glavnaya stranica',{},(_req,res)=>res.type('html').send(html('Laboratornaya rabota №16',`<p>Privet! Server Express rabotaet.</p><p>Student: ${escape(student)}<br>Gruppa: ${escape(group)}<br>Variant: 23<br>Zadanie: ${stage}</p><p>Data i vremya: ${new Date().toISOString()}</p>`)));
  route('get','/about','Informaciya o razrabotchike',{},(_req,res)=>res.type('html').send(html('O razrabotchike',`<p>${escape(student)}<br>Gruppa: ${escape(group)}<br>Variant: 23</p><p>Izuchenie servernoi razrabotki na Node.js i Express.</p>`)));
  route('get','/contacts','Kontaktnaya informaciya',{},(_req,res)=>res.type('html').send(html('Kontakty',`<p>GitHub: ${escape(process.env.STUDENT_CONTACT||'https://github.com/fjgoidlasdl')}</p>`)));
  if(stage>=3){
    route('get','/error','Proverka sinhronnoi oshibki',{},()=>{throw new Error('Test');});
    route('get','/async-error','Proverka asinhronnoi oshibki',{},async()=>{await Promise.resolve();throw new Error('Test');});
  }
  if(stage===5){
    route('post','/auth/register','Registraciya polzovatelya',{body:'Register'},async(req,res)=>{
      const data=validate(registerSchema,req.body),email=data.email.toLowerCase();
      if(users.some(user=>user.email===email))fail(409,'Email uzhe zaregistrirovan');
      const hashed=await passwordHash(data.password);
      if(users.some(user=>user.email===email))fail(409,'Email uzhe zaregistrirovan');
      const user={id:nextUser++,email,name:data.name,role:'user',...hashed};users.push(user);
      res.status(201).json({message:'Registraciya uspeshna',id:user.id,email,role:user.role});
    });
    route('post','/auth/login','Vhod i poluchenie JWT',{body:'Login'},async(req,res)=>{
      const data=validate(loginSchema,req.body),user=users.find(user=>user.email===data.email.toLowerCase());
      const candidate=await passwordHash(data.password,user?.salt||'dummy-login-salt');
      if(!user||!timingSafeEqual(Buffer.from(candidate.hash,'hex'),Buffer.from(user.hash,'hex')))fail(401,'Nevernyi email ili parol');
      res.json({token:jwt.sign({id:user.id,name:user.name,role:user.role},secret,{expiresIn:'2h',issuer:'lab16',algorithm:'HS256'}),user:{id:user.id,name:user.name,role:user.role}});
    });
    route('get','/api/admin/status','Panel administratora',{secure},authenticate,admin,(_req,res)=>res.json({message:'Dostup administratora razreshen',books:books.length,users:users.length}));
    route('get','/api/books/export','Eksport CSV ili JSON',{secure,query:['format']},...protect,(req,res)=>{
      const format=req.query.format||'json';
      if(format==='json')return res.json(books);
      if(format!=='csv')fail(400,'Format dolzhen byt csv ili json');
      const columns=['title','author','year','genre','isbn','available','copies'];
      const quote=value=>'"'+String(value).replace(/"/g,'""')+'"';
      res.attachment('books.csv').type('text/csv').send([columns.join(','),...books.map(book=>columns.map(key=>quote(book[key])).join(','))].join('\r\n'));
    });
    const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:1048576,files:1}});
    route('post','/api/books/import','Import knig iz CSV',{secure,csv:true},...mutate,upload.single('file'),(req,res)=>{
      const csv=req.file?.buffer.toString('utf8')||(typeof req.body==='string'?req.body:null);
      if(!csv)fail(400,'Trebuetsya CSV fail v pole file ili text/csv');
      let records;
      try {records=parse(csv,{columns:true,skip_empty_lines:true,bom:true,trim:true,max_record_size:20000});}catch{fail(400,'Nekorrektnyi CSV');}
      if(!records.length||records.length>1000)fail(400,'Dopustimo ot 1 do 1000 knig');
      const prepared=records.map(record=>{
        const data={...record,year:Number(record.year)};
        if(record.copies!==undefined)data.copies=Number(record.copies);
        if(record.available!==undefined){if(!['true','false'].includes(record.available))fail(400,'Nekorrektnoe available');data.available=record.available==='true';}
        return validate(bookSchema(false,true),data);
      });
      const seen=new Set(),isbns=new Set();
      for(const data of prepared){
        const key=JSON.stringify([data.title.toLowerCase(),data.author.toLowerCase()]);
        if(duplicate(data)||seen.has(key)||isbns.has(data.isbn))fail(409,'Dublikat knigi v importe');
        seen.add(key);isbns.add(data.isbn);
      }
      for(const data of prepared)books.push({id:nextBook++,...data,available:data.available??true,copies:data.copies??1,reviews:[]});
      invalidate();res.status(201).json({message:'Import zavershen',imported:prepared.length,total:books.length});
    });
    route('get','/api/books/recommendations','Rekomendacii po zhanru',{secure,query:['genre']},...protect,(req,res)=>res.json({data:books.filter(book=>!req.query.genre||book.genre===req.query.genre).slice(0,5)}));
    route('get','/api/books/available','Dostupnye knigi',{secure},...protect,(_req,res)=>{const data=books.filter(book=>book.available&&book.copies>0);res.json({total:data.length,data});});
  }
  if(stage>=2){
    route('get','/api/books/search','Poisk po avtoru',{secure,query:['author']},...protect,(req,res)=>{
      if(typeof req.query.author!=='string'||!req.query.author.trim())fail(400,'Trebuetsya parametr author');
      res.json(books.filter(book=>book.author.toLowerCase().includes(req.query.author.toLowerCase())));
    });
    if(stage>=4)route('get','/api/books/stats','Statistika biblioteki',{secure},...protect,(_req,res)=>res.json({total:books.length,authors:books.reduce((acc,b)=>(acc[b.author]=(acc[b.author]||0)+1,acc),{}),genres:books.reduce((acc,b)=>(acc[b.genre]=(acc[b.genre]||0)+1,acc),{}),oldestYear:books.length?Math.min(...books.map(b=>b.year)):null,newestYear:books.length?Math.max(...books.map(b=>b.year)):null}));
    route('get','/api/books','Spisok knig s filtrami i paginaciei',{secure,query:['author','year','yearFrom','yearTo','limit','page','sort','search','genre']},...protect,(req,res)=>{
      if(stage<4)return res.json(books);
      const key=req.originalUrl,cached=cache.get(key);
      if(stage===5&&cached&&cached.expires>Date.now()){res.set('X-Cache','HIT');return res.json(cached.data);}
      let result=[...books];
      const q=req.query;
      for(const name of ['author','search','genre','sort'])if(q[name]!==undefined&&typeof q[name]!=='string')fail(400,'Nekorrektnyi parametr zaprosa');
      if(q.author)result=result.filter(b=>b.author.toLowerCase().includes(q.author.toLowerCase()));
      if(q.genre)result=result.filter(b=>b.genre===q.genre);
      const year=numberQuery(q.year,undefined,1,new Date().getFullYear());
      const from=numberQuery(q.yearFrom,1,1,new Date().getFullYear()),to=numberQuery(q.yearTo,new Date().getFullYear(),1,new Date().getFullYear());
      if(from>to)fail(400,'Nekorrektnyi diapazon let');
      result=result.filter(b=>(year===undefined||b.year===year)&&b.year>=from&&b.year<=to);
      if(q.search)result=result.filter(b=>`${b.title} ${b.author}`.toLowerCase().includes(q.search.toLowerCase()));
      const sort=q.sort||'id';
      if(!['id','title','-title','year','-year'].includes(sort))fail(400,'Nekorrektnaya sortirovka');
      const field=sort.replace('-','');result.sort((a,b)=>(typeof a[field]==='string'?a[field].localeCompare(b[field]):a[field]-b[field])*(sort.startsWith('-')?-1:1));
      const limit=numberQuery(q.limit,10,1,100),page=numberQuery(q.page,1,1,1000000);
      const data={total:result.length,page,limit,totalPages:Math.ceil(result.length/limit),data:result.slice((page-1)*limit,page*limit)};
      if(stage===5){if(cache.size>=100)cache.clear();cache.set(key,{data,expires:Date.now()+300000});res.set('X-Cache','MISS');}
      res.json(data);
    });
    route('get','/api/books/:id','Kniga s otzyvami',{secure},...protect,(req,res)=>res.json(getBook(req)));
    route('post','/api/books','Dobavlenie knigi',{secure,body:'Book'},...mutate,(req,res)=>{
      const data=validate(bookSchema(false,secure),req.body);
      if(stage>=4&&duplicate(data))fail(409,'Kniga uzhe sushchestvuet');
      const book={id:nextBook++,...data,...(secure?{available:data.available??true,copies:data.copies??1,reviews:[]}:{})};books.push(book);invalidate();res.status(201).json(book);
    });
    route('put','/api/books/:id','Obnovlenie knigi',{secure,body:'Book',partial:true},...protect,(req,res)=>{
      const book=getBook(req),data=validate(bookSchema(true,secure),req.body);
      if(stage>=4&&duplicate({...book,...data},book.id))fail(409,'Kniga uzhe sushchestvuet');
      Object.assign(book,data);invalidate();res.json(book);
    });
    route('delete','/api/books/:id','Udalenie knigi',{secure},...mutate,(req,res)=>{const book=getBook(req);books=books.filter(b=>b.id!==book.id);invalidate();res.json({message:'Kniga udalena',id:book.id});});
    if(stage===5)route('post','/api/books/:id/reviews','Dobavlenie otzyva',{secure,body:'Review'},...protect,(req,res)=>{
      const book=getBook(req),data=validate(reviewSchema,req.body);
      const review={id:book.reviews.length+1,author:req.user.name,...data,createdAt:new Date().toISOString()};book.reviews.push(review);invalidate();res.status(201).json(review);
    });
  }
  if(stage===5){
    route('get','/api-docs.json','Specifikaciya OpenAPI',{},(_req,res)=>res.json(spec));
    app.use('/api-docs',swaggerUi.serve,swaggerUi.setup(spec));
  }
  app.use((_req,_res,next)=>next(Object.assign(new Error('Marshrut ne naiden'),{status:404})));
  app.use((error,_req,res,_next)=>{
    const status=error.status||((error instanceof multer.MulterError)?400:500);
    const message=status>=500?'Vnutrennyaya oshibka servera':error.type==='entity.parse.failed'?'Nekorrektnyi JSON':error instanceof multer.MulterError?'Oshibka zagruzki CSV':status===413?'Slishkom bolshoe telo zaprosa':error.message;
    res.status(status).json({error:message,status});
  });
  return app;
}

export async function start(stage){
  try{
    const app=await createApp(stage),port=Number(process.env.PORT||3000);
    const server=app.listen(port,()=>{
      console.log(`Express: zadanie ${stage}, gruppa ${group}, variant 23`);
      if(stage===5)console.log('Sozdano 100 knig s unikalnymi ISBN\nSwagger: /api-docs');
      console.log(`Server zapushchen: http://localhost:${port}`);
    });
    server.on('error',error=>{console.error(`Oshibka servera: ${error.code}`);process.exitCode=1;});
  }catch(error){console.error(`Oshibka: ${error.code||error.message}`);process.exitCode=1;}
}
