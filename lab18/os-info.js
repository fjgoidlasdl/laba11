import { platform, group } from './system.js';
const p=platform();
console.log('Gruppa:',group);
console.log('Platforma:',p.platform,'| Tip:',p.type,'| Arhitektura:',p.arch);
console.log('Versiya:',p.release,'| Host:',process.argv.includes('--report') ? '[skryto]' : p.hostname);
console.log('Vremya raboty:',p.uptime,'sekund');
console.log('Vy rabotaete v sisteme:',p.system);
