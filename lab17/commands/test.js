const service=require('../services/project');
module.exports=cli=>cli.command('test').option('--config <put>','put k konfiguracii','config.json')
  .action(async opts=>console.log(await service.test(opts)));
