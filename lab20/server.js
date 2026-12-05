import http from 'node:http';
import https from 'node:https';
import {appendFileSync,readFileSync} from 'node:fs';
import {once} from 'node:events';
import {local,group,httpPort,httpsPort} from './config.js';
import {routes} from './routes.js';
import {advanced,prepareStream} from './advanced.js';
import {json} from './protocol.js';

export async function start(stage){
  const route=routes(stage), metrics={total:0,byMethod:Object.create(null),byStatus:Object.create(null)};
  const middleware=stage===5?advanced(metrics):null;
  const servers=[];
  function log(message){
    console.log(message);
    if(stage===5)appendFileSync(local('access.log'),message+'\n');
  }
  async function handle(req,res){
    if(stage>=2){
      res.setHeader('X-Group',group);
      res.setHeader('X-Powered-By','Node.js');
      res.setHeader('Cache-Control','no-cache');
    }
    res.once('finish',()=>{
      metrics.total++;
      metrics.byMethod[req.method]=(metrics.byMethod[req.method]||0)+1;
      metrics.byStatus[res.statusCode]=(metrics.byStatus[res.statusCode]||0)+1;
      log('['+new Date().toISOString()+'] ['+group+'] '+req.method+' '+req.url+' '+res.statusCode);
    });
    try {
      if(middleware)await middleware(req,res,route);
      else await route(req,res);
    } catch(e) {
      if(res.headersSent || res.destroyed){res.destroy();return;}
      const status=e.status || (e instanceof URIError?400:['ENOENT','ENOTDIR'].includes(e.code)?404:500);
      const message=e.status?e.message:({400:'Nekorrektnyi URL',404:'Fail ne naiden',500:'Vnutrennyaya oshibka servera'})[status];
      json(res,{status,error:message},status);
    }
  }
  async function listen(server,port,scheme){
    servers.push(server);
    server.on('clientError',(_error,socket)=>{
      if(socket.writable)socket.end('HTTP/1.1 400 Bad Request\r\nX-Group: '+group+'\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
    });
    server.on('error',e=>console.error('Oshibka servera:',e.code));
    server.listen(port,'127.0.0.1');
    await once(server,'listening');
    console.log('Server zapushchen:',scheme+'://localhost:'+server.address().port,'| Zadanie:',stage,'| Gruppa:',group);
  }
  try{
    let tls;
    if(stage===5){
      tls={key:readFileSync(local('certs/key.pem')),cert:readFileSync(local('certs/cert.pem'))};
      await prepareStream();
    }
    await listen(http.createServer(handle),httpPort,'http');
    if(tls)await listen(https.createServer(tls,handle),httpsPort,'https');
    let closing=false;
    const shutdown=async()=>{
      if(closing)return;
      closing=true;
      console.log('Zavershenie: ostanovka priema zaprosov');
      const timer=setTimeout(()=>servers.forEach(s=>s.closeAllConnections()),5000);
      timer.unref();
      await Promise.all(servers.map(s=>new Promise(resolve=>s.close(resolve))));
      clearTimeout(timer);
      console.log('Server ostanovlen korrektno');
    };
    process.on('SIGINT',shutdown);
    process.on('SIGTERM',shutdown);
  }catch(e){
    for(const s of servers)if(s.listening)s.close();
    console.error('Oshibka zapuska:',e.code||e.message,stage===5?'| Proverte porty i sertifikat (npm run cert)':'');
    process.exitCode=1;
  }
}
