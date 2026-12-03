const fs=require('node:fs/promises');
const path=require('node:path');
const {program,group,fail}=require('./utils/cli');
const cli=program().description('Otchety laboratornoi 17').option('-v, --verbose','podrobnyi vyvod');
async function generate(data,options){
  const type=options.type;
  if(!['html','pdf','json','csv'].includes(type))throw Error('Nedopustimyi tip: '+type+'. Dostupny html, pdf, json, csv');
  const target=options.output || './output.'+type;
  if(options.dryRun){console.log('Proverka: tip '+type+', put '+target+'; zapis ne vypolnena');return;}
  if(cli.opts().verbose)console.error('Generaciya: '+type+' -> '+target);
  let contents;
  if(type==='pdf'){
    const PDF=require('pdfkit'),doc=new PDF(),parts=[];
    contents=await new Promise((resolve,reject)=>{
      doc.on('data',part=>parts.push(part)).on('end',()=>resolve(Buffer.concat(parts))).on('error',reject);
      doc.fontSize(14).text(JSON.stringify(data,null,2));doc.end();
    });
  }else if(type==='html'){
    const safe=JSON.stringify(data,null,2).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    contents='<!doctype html><meta charset="utf-8"><pre>'+safe+'</pre>';
  }else if(type==='csv'){
    const fields=Object.entries(data).map(([k,v])=>[k,String(v)].map(x=>'"'+x.replaceAll('"','""')+'"').join(','));
    contents='pole,znachenie\n'+fields.join('\n')+'\n';
  }else contents=JSON.stringify(data,null,2)+'\n';
  await fs.mkdir(path.dirname(target),{recursive:true});
  await fs.writeFile(target,contents,{flag:options.force?'w':'wx'});
  console.log('Otchet sohranen:',target);
}
for(const [cmd,desc] of [['generate','sgenerirovat otchet'],['convert <input>','preobrazovat JSON-fail']]){
  cli.command(cmd).description(desc).option('-t, --type <tip>','tip otcheta','html').option('-o, --output <put>','put dlya zapisi')
    .option('-f, --force','perezapisat fail').option('--dry-run','proverit bez zapisi').action(async(...args)=>{
      if(cmd==='generate')return generate({gruppa:group,variant:23,lab:17},args[0]);
      const data=JSON.parse(await fs.readFile(args[0],'utf8'));await generate(data,args[1]);
    });
}
cli.parseAsync().catch(fail);
