const fs=require('node:fs/promises');
const chalk=require('chalk'),ora=require('ora'),{SingleBar}=require('cli-progress');
const {setTimeout:wait}=require('node:timers/promises');
const {program,fail}=require('./utils/cli');
const cli=program();
cli.command('process').requiredOption('--files <puti...>','vhodyashchie faily').option('--quiet','bez vyvoda pri uspehe').option('--demo','zamedlit indikator').action(async options=>{
  const files=[];
  for(const pattern of options.files){
    if(!pattern.includes('*') && !pattern.includes('?')){files.push(pattern);continue;}
    const matches=await Array.fromAsync(fs.glob(pattern,{exclude:['node_modules/**']}));
    files.push(...(matches.length?matches:[pattern]));
  }
  const tty=Boolean(process.stdout.isTTY && process.stderr.isTTY);
  const color=new chalk.Instance({level:tty?1:0});
  const visual=tty && !options.quiet;
  const spin=ora({text:'Poisk failov',isEnabled:visual,discardStdin:false});
  if(visual){spin.start();await wait(options.demo?1800:140);spin.succeed('Spisok failov poluchen');}
  const bar=new SingleBar({stream:process.stderr,format:'Obrabotka [{bar}] {percentage}% | {value}/{total} | ETA {eta}s',hideCursor:true});
  const results=[],errors=[];
  if(visual)bar.start(files.length,0);
  try{
    for(const [index,file] of files.entries()){
      try{const data=await fs.readFile(file);results.push({file,bytes:data.length});}
      catch(e){errors.push({file,code:e.code});}
      if(visual){bar.update(index+1);await wait(options.demo?780:65);}
    }
  }finally{if(visual)bar.stop();}
  if(visual)console.error(color.blue('Vhodnyh failov: '+files.length));
  if(visual && results.length)console.error(color.green('Uspeshno: '+results.length));
  for(const entry of errors)console.error(color.red('Oshibka: '+entry.file+' ('+entry.code+')'));
  if(errors.length){console.error(color.yellow('Preduprezhdenie: propushcheno '+errors.length));process.exitCode=1;}
  if(!options.quiet)console.log(JSON.stringify(results,null,2));
});
cli.parseAsync().catch(fail);
