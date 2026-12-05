import { group,network,user } from './system.js';
const n=network(), u=user(), report=process.argv.includes('--report');
console.log('Gruppa:',group);
for(const a of n.addresses){
  const ip=report && !a.internal ? (a.family==='IPv4'? a.address.split('.').slice(0,2).join('.')+'.*.*' : a.address.split(':')[0]+':****') : a.address;
  console.log(a.name,'|',a.family,ip,'| MAC:',a.mac);
}
console.log('Osnovnoi interfeis:',n.primary);
console.log('Polzovatel:',u.username,'| Domashnii katalog:',u.homedir);
console.log('Obolochka:',u.shell);
console.log('UID/GID:',u.uid<0?'Nedostupny v Windows':[u.uid,u.gid].join('/'));
console.log('Proverka root:',u.uid<0?'UID root ne primenim v Windows':u.root?'root':'Ne root');
