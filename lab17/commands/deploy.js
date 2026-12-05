const service=require('../services/project');
module.exports=cli=>cli.command('deploy').option('--env <sreda>','sreda','production').option('--force','podtverdit razvertyvanie').option('--config <put>','put k konfiguracii','config.json')
  .action(async opts=>console.log(await service.deploy(opts)));
