import {EventEmitter} from 'node:events';
import {group} from './config.js';
const bus=new EventEmitter();
let regular=0,single=0;
function repeat(){console.log('on: tick',++regular);}
function first(){console.log('once: tick',++single);}
function team(){console.log('addListener: gruppa',group);}
bus.on('tick',repeat).once('tick',first).addListener('tick',team);
console.log('Poryadok:',bus.listeners('tick').map(fn=>fn.name).join(' -> '));
console.log('listenerCount do emit:',bus.listenerCount('tick'));
for(let i=1;i<=3;i++){console.log('Sobytie',i);bus.emit('tick');}
console.log('Itog: on =',regular,'| once =',single);
console.log('listenerCount posle emit:',bus.listenerCount('tick'));
bus.removeListener('tick',repeat);
console.log('Posle removeListener:',bus.listenerCount('tick'));
bus.removeAllListeners('tick');
console.log('Posle removeAllListeners:',bus.listenerCount('tick'));
