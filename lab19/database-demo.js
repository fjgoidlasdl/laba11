import {DatabaseConnection} from './database.js';
import {group} from './config.js';
const db=new DatabaseConnection();
for(const name of ['connect','query','close']){
  db.on(name,(...args)=>console.log('['+group+']',name,...args));
}
if(!process.argv.includes('--unhandled'))db.on('error',err=>console.error('['+group+'] Oshibka:',err.message));
db.connect();
db.query('SELECT 1');
db.close();
db.query('SELECT 1');
