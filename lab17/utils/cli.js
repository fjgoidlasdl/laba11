const {Command}=require('commander');
const fs=require('node:fs');
if(fs.existsSync('.env'))process.loadEnvFile();
const group=process.env.STUDENT_GROUP||'477';
function program(){
  const cli=new Command('my-cli').version('1.0.0','-V, --version','pokazat versiyu').helpOption('-h, --help','pokazat spravku').helpCommand(false);
  cli.configureOutput({outputError:(_text,write)=>write('Oshibka argumentov. Smotrite --help\n')});
  return cli;
}
function fail(err){
  console.error('Oshibka:',process.env.NODE_ENV==='development'?err.stack:err.message);
  process.exitCode=1;
}
module.exports={program,group,fail};
