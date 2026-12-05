const fs=require('node:fs/promises');
const path=require('node:path');
const vm=require('node:vm');
const {execFileSync}=require('node:child_process');
function projectName(name){
  if(typeof name!=='string'|| !/^[a-zA-Z0-9_-]+$/.test(name))throw Error('Nedopustimoe imya proekta');
  return name;
}
async function init({name,type}){
  projectName(name);
  if(!['cli','web','library','service'].includes(type))throw Error('Nedopustimyi tip proekta');
  await fs.mkdir(name);
  await fs.mkdir(path.join(name,'src'));
  await fs.writeFile(path.join(name,'config.json'),JSON.stringify({name,type},null,2));
  await fs.writeFile(path.join(name,'package.json'),JSON.stringify({name,version:'1.0.0',private:true},null,2));
  await fs.writeFile(path.join(name,'src','index.js'),'console.log("Privet iz '+name+'");\n');
  execFileSync('git',['init','-q',name]);
  return 'Proekt sozdan: '+name+' | Git: da | Vneshnie zavisimosti: 0';
}
async function project(config){
  const filename=path.resolve(config||'config.json');
  const data=JSON.parse(await fs.readFile(filename,'utf8'));
  return {root:path.dirname(filename),name:projectName(data.name)};
}
async function build(opts){
  const {root,name}=await project(opts.config);
  const target=path.join(root,'dist',name+'.js');
  const source=await fs.readFile(path.join(root,'src','index.js'),'utf8');
  new vm.Script(source);
  if(opts.dryRun)return 'Proverka bez zapisi: '+target;
  await fs.mkdir(path.dirname(target),{recursive:true});
  await fs.writeFile(target,source);
  return 'Sborka zavershena: '+target;
}
async function test(opts){
  const {root,name}=await project(opts.config);
  const src=await fs.readFile(path.join(root,'src','index.js'),'utf8');
  const result=[];
  new vm.Script(src).runInNewContext({console:{log:text=>result.push(text)}},{timeout:1000});
  if(!result.includes('Privet iz '+name))throw Error('Proverka privetstviya ne proidena');
  return 'Test proiden: programma vyvela '+result[0];
}
async function deploy(opts){
  if(!opts.force)throw Error('Podtverdite razvertyvanie flagom --force');
  if(!['production','staging'].includes(opts.env))throw Error('Nedopustimaya sreda');
  const {root,name}=await project(opts.config);
  const target=path.join(root,'releases',opts.env);
  await fs.mkdir(target,{recursive:true});
  await fs.copyFile(path.join(root,'dist',name+'.js'),path.join(target,name+'.js'));
  return 'Lokalnoe razvertyvanie podtverzhdeno: '+target;
}
module.exports={projectName,init,build,test,deploy};
