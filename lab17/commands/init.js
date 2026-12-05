const service=require('../services/project');
module.exports=cli=>cli.command('init').requiredOption('--name <imya>','imya proekta').option('--type <tip>','tip proekta','cli')
  .action(async opts=>console.log(await service.init(opts)));
