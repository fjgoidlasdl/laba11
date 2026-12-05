import os from 'node:os';
import { appendFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import {group,platform,resources,network,user,ticks} from './system.js';
const args=process.argv.slice(2), demo=args.includes('--demo-anomaly'), limited=args.includes('--once');
const snapshot={time:new Date().toISOString(),group,platform:platform(),resources:resources(),network:network(),user:user()};
console.log('Pervichnyi snimok:',snapshot.time,'| Gruppa:',group,'| OS:',snapshot.platform.system);
console.log('CPU:',snapshot.resources.model,'| RAM:',snapshot.resources.totalGiB.toFixed(2),'GiB | Interfeis:',snapshot.network.primary);
console.log('Monitoring kazhdye 2 sekundy. Ctrl+C dlya vyhoda.');
let warnings=0,stopped=false,samples=0;
const limit=Number(args.find(arg=>arg.startsWith('--samples='))?.split('=')[1]||0);
const stop=()=>{if(!stopped){stopped=true; console.log('\nMonitoring ostanovlen. Preduprezhdenii:',warnings);}};
process.on('SIGINT',stop);
if(demo)console.log('Testovyi primer: 5% svobodnoi pamyati');
while(!stopped){
  const before=ticks(); await wait(2000); if(stopped)break;
  const after=ticks(),total=after.total-before.total,busy=total-(after.idle-before.idle);
  const cpu=total ? 100*busy/total : 0;
  const ram=resources(demo?os.totalmem()*.05:undefined);
  const status=cpu>80?'Kritichno':cpu>50?'Preduprezhdenie':'Norma';
  if(args.includes('--details'))console.log('busy_diff:',busy,'| total_diff:',total,'| CPU = busy_diff / total_diff * 100');
  const line='CPU: '+cpu.toFixed(1)+'% ('+status+') | RAM: '+ram.usedPercent.toFixed(1)+'% | Svobodno: '+ram.freeGiB.toFixed(2)+' GiB';
  process.stdout.write('\r'+line.padEnd(75));
  if(cpu>50 || ram.usedPercent>90){
    warnings++;
    appendFileSync('monitor.log','['+new Date().toISOString()+'] ['+group+'] Preduprezhdenie: '+(demo?'test; ':'')+line+'\n');
  }
  samples++;
  if(limited || (limit>0 && samples>=limit))stop();
}
