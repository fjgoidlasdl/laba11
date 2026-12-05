const fs=require('node:fs/promises');
const path=require('node:path');
const inquirer=require('inquirer');
const {program,fail}=require('./utils/cli');
const cli=program();
const types=['web','cli','library','service'];
const features=['typescript','eslint','prettier','jest'];
const cmd=cli.command('init').option('--name <imya>').option('--type <tip>').option('--git').option('--no-interactive');
for(const feature of features)cmd.option('--'+feature);
cmd.action(async opts=>{
  let {name,type}=opts;
  let selected=features.filter(f=>opts[f]),git=Boolean(opts.git);
  const interactive=process.stdin.isTTY && opts.interactive && (!name||!type);
  if(interactive){
    const answers=await inquirer.prompt([
      {type:'input',name:'name',message:'Imya proekta:',when:!name,validate:v=>/^[\w-]+$/.test(v)||'Ispolzuite bukvy, cifry ili defis'},
      {type:'list',name:'type',message:'Tip proekta:',choices:types,when:!type},
      {type:'checkbox',name:'features',message:'Dopolnitelnye opcii:',choices:features,default:selected},
      {type:'confirm',name:'git',message:'Ispolzovat Git?',default:true},
      {type:'password',name:'token',message:'Token (neobyazatelno):',mask:'*'}]);
    name=name||answers.name;type=type||answers.type;selected=answers.features;git=answers.git;
  }else if(!process.stdin.isTTY && (!name||!type)){
    const parts=[];for await(const part of process.stdin)parts.push(part);
    const input=Buffer.concat(parts).toString().trim().replace(/^\uFEFF/,'');
    if(input.startsWith('{')){const obj=JSON.parse(input);name=name||obj.name;type=type||obj.type;}
    else name=name||input;
  }
  if(!name||!type)throw Error('Nedostatochno dannyh: ukazhite --name i --type');
  if(!/^[\w-]+$/.test(name)||!types.includes(type))throw Error('Nekorrektnoe imya ili tip');
  const target=path.join('output','projects',name);
  await fs.mkdir(target,{recursive:true});
  await fs.writeFile(path.join(target,'project.json'),JSON.stringify({name,type,features:selected,git},null,2));
  if(git)require('node:child_process').execFileSync('git',['init','-q',target]);
  console.log('Proekt sozdan:',target,'\nTip:',type,'\nOpcii:',selected.join(', ')||'net','\nGit:',git?'da':'net');
});
cli.parseAsync().catch(fail);
