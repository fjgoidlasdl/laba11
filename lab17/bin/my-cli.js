#!/usr/bin/env node
const {program,fail}=require('../utils/cli');
process.on('uncaughtException',fail);
process.on('unhandledRejection',fail);
const cli=program().description('Upravlenie proektom gruppy 477');
require('../commands/init')(cli);
require('../commands/build')(cli);
require('../commands/test')(cli);
require('../commands/deploy')(cli);
cli.parseAsync();
