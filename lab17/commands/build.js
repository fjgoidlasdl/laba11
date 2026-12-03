const service=require('../services/project');
module.exports=cli=>cli.command('build').option('--dry-run','bez zapisi').option('--config <put>','put k konfiguracii','config.json')
  .action(async opts=>console.log(await service.build(opts)));
