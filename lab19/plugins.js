import {EventEmitter} from 'node:events';
import {setImmediate as later} from 'node:timers/promises';
import {group} from './config.js';
const log=(...args)=>console.log('['+group+']',...args);
class PluginManager extends EventEmitter {
  constructor(){
    super();
    this.on('newListener',(name,fn)=>{if(name!=='scratch')log('newListener:',name,fn.name);});
    this.on('removeListener',(name,fn)=>{if(name!=='scratch')log('removeListener:',name,fn.name);});
  }
  register(name,handler){
    this.on('run',handler);
    this.emit('plugin:registered',name);
    return ()=>this.removeListener('run',handler);
  }
}
const manager=new PluginManager();
manager.on('plugin:registered',name=>log('Plagin zaregistrirovan:',name));
const unregister=manager.register('report',function report(){log('Otchet sozdan');});
manager.emit('run');
unregister();
const pending=[];
for(let i=0;i<10;i++){
  const handler=()=>i;
  pending.push(handler);manager.on('scratch',handler);
  if(i===0 || i===4 || i===9)log('Rost listenerCount:',manager.listenerCount('scratch'));
}
for(const handler of pending)manager.removeListener('scratch',handler);
log('Posle ochistki:',manager.listenerCount('scratch'));
manager.on('async-work',async()=>{log('Nachalo async');await later();log('Posle setImmediate');});
manager.emit('async-work');
log('emit vernulsya do zaversheniya async');
