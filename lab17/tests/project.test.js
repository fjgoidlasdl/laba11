const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const {projectName}=require('../services/project');
const {program}=require('../utils/cli');
const bin=path.resolve(__dirname,'../bin/my-cli.js');
const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'lab17-'));
const run=(...args)=>spawnSync(process.execPath,[bin,...args],{cwd,encoding:'utf8'});
after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
describe('Proverki servisa',()=>{
  it('prinimaet imya',()=>assert.equal(projectName('app-23'),'app-23'));
  for(const name of ['../test','','a/b'])it('otklonyaet '+JSON.stringify(name),()=>assert.throws(()=>projectName(name)));
  it('perehvat vyhoda Commander',()=>assert.throws(()=>program().exitOverride().configureOutput({writeOut:()=>{}}).parse(['node','cli','--version']),e=>e.exitCode===0));
});
describe('Proverki CLI',()=>{
  it('spravka',()=>assert.match(run('--help').stdout,/deploy/));
  it('versiya',()=>assert.equal(run('--version').stdout.trim(),'1.0.0'));
  it('neizvestnaya komanda',()=>assert.equal(run('unknown').status,1));
  it('net konfiguracii',()=>assert.equal(run('build').status,1));
  it('inicializaciya proekta',()=>assert.equal(run('init','--name','demo').status,0));
  const options=['--config','demo/config.json'];
  it('dry-run ne sozdaet dist',()=>{assert.equal(run('build',...options,'--dry-run').status,0);assert.ok(!fs.existsSync(path.join(cwd,'demo/dist')));});
  it('sborka',()=>assert.equal(run('build',...options).status,0));
  it('test proekta',()=>assert.equal(run('test',...options).status,0));
  it('deploy trebuet podtverzhdeniya',()=>assert.equal(run('deploy',...options).status,1));
  it('deploy kopiruet sobraninyi fail',()=>{assert.equal(run('deploy',...options,'--force').status,0);assert.ok(fs.existsSync(path.join(cwd,'demo/releases/production/demo.js')));});
});
