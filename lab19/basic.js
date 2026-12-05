import {EventEmitter} from 'node:events';
import {group} from './config.js';
const bus=new EventEmitter();
bus.on('greet',name=>console.log('Privet, '+name+'!'));
bus.on('info',()=>console.log('Gruppa:',group));
bus.on('bye',name=>console.log('Do svidaniya, '+name+'!'));
for(const event of ['greet','info','bye','unknown']){
  console.log('emit('+event+') ->',bus.emit(event,'Egor'));
}
