import {EventEmitter} from 'node:events';
export class DatabaseConnection extends EventEmitter {
  connected=false;
  connect(){this.connected=true;this.emit('connect');}
  query(sql){
    if(!this.connected)return this.error('Net soedineniya');
    const result=sql.trim().toUpperCase()==='SELECT 1' ? [{value:1}] : null;
    if(!result)return this.error('Zapros ne podderzhivaetsya');
    this.emit('query',sql,result);
    return result;
  }
  close(){this.connected=false;this.emit('close');}
  error(message){this.emit('error',new Error(message));}
}
