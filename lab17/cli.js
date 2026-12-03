const {group}=require('./utils/cli');
const [command,...args]=process.argv.slice(2);
if(!command || command==='--help'){
  console.log('Ispolzovanie: node cli.js <komanda> [argumenty]\ngreet <imya> - privetstvie\ninfo - informaciya o gruppe');
}else if(command==='greet' && args.length){
  console.log('Privet, '+args.join(' ')+'! Dobro pozhalovat v CLI gruppy '+group+'.');
}else if(command==='info'){
  console.log('Gruppa:',group,'\nStudent: Timoshenko Egor Ivanovich\nLaboratornaya: 17\nVariant: 23\nData:',new Date().toISOString());
}else{
  console.error(command==='greet'?'Oshibka: ukazhite imya':'Oshibka: neizvestnaya komanda '+command);
  process.exitCode=1;
}
