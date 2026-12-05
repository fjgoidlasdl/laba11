import http from 'node:http';
import os from 'node:os';
import {EventBus} from './event-bus.js';
import {group} from './config.js';
const bus=new EventBus();
bus.on('error',(err,event)=>console.error('['+group+'] Oshibka v '+event+':',err.message),100);
for(const p of [0,10,5])bus.on('greet',()=>console.log('Prioritet:',p),p);
bus.onAny((name,...args)=>console.log('onAny:',name,...args.map(v=>v instanceof Error?v.message:v)));
bus.emit('greet','Egor');
bus.emit('info',group);
let count=0;
bus.once('tick',()=>count++);
for(let i=1;i<=3;i++)bus.emit('tick',i);
console.log('Once vyzvan:',count,'raz');
bus.on('test',()=>{throw new Error('Testovyi sboi');});
bus.emit('test');
bus.on('test2',async()=>{throw new Error('Asinhronnyi sboi');});
bus.emit('test2');
await new Promise(resolve=>setImmediate(resolve));
bus.emit('system',{platform:os.platform(),cores:os.cpus().length,freeMiB:Math.round(os.freemem()/2**20)});
console.log('Metriki:',JSON.stringify(bus.getMetrics().events));
if(!process.argv.includes('--demo')){
  const port=Number(process.env.PORT||3000);
  http.createServer((req,res)=>{
    bus.emit('request',req.method,req.url);
    const ok=req.method==='GET' && req.url==='/metrics';
    res.writeHead(ok?200:404,{'Content-Type':'application/json; charset=utf-8'});
    res.end(JSON.stringify(ok?{group,...bus.getMetrics()}:{error:'Marshrut ne naiden'}));
  }).listen(port,'127.0.0.1',()=>console.log('Server: http://127.0.0.1:'+port+'/metrics'));
}
