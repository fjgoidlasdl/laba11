import {EventEmitter} from 'node:events';
export class EventBus extends EventEmitter {
  #any=new Set();
  #priority=new WeakMap();
  #stats=new Map();
  on(name,listener,priority=0){
    const wrapped=(...args)=>listener.apply(this,args);
    wrapped.listener=listener;
    this.#priority.set(wrapped,priority);
    super.on(name,wrapped);
    return this;
  }
  once(name,listener,priority=0){
    let fired=false;
    const wrapped=(...args)=>{
      if(fired)return;
      fired=true;
      super.removeListener(name,wrapped);
      return listener.apply(this,args);
    };
    wrapped.listener=listener;
    this.#priority.set(wrapped,priority);
    super.on(name,wrapped);
    return this;
  }
  onAny(listener){this.#any.add(listener);return ()=>this.#any.delete(listener);}
  off(name,listener){return super.removeListener(name,listener);}
  emit(name,...args){
    const list=this.rawListeners(name).sort((a,b)=>(this.#priority.get(b)||0)-(this.#priority.get(a)||0));
    if(name==='error' && !list.length)throw args[0];
    const stat=this.#stats.get(name) || {calls:0,errors:0,last:null};
    this.#stats.set(name,stat);
    stat.calls++;
    stat.last=new Date().toISOString();
    const failed=error=>{
      stat.errors++;
      if(name==='error')throw error;
      this.emit('error',error,name);
    };
    for(const fn of [...list,...Array.from(this.#any,listener=>(...values)=>listener(name,...values))]){
      try{
        const pending=fn.apply(this,args);
        if(pending && typeof pending.then==='function')Promise.resolve(pending).catch(failed);
      }catch(error){failed(error);}
    }
    return list.length>0 || this.#any.size>0;
  }
  getMetrics(){
    const stats=Object.fromEntries(this.#stats);
    return {events:Object.fromEntries([...this.#stats].map(([k,v])=>[k,v.calls])),
      total:[...this.#stats.values()].reduce((sum,v)=>sum+v.calls,0),details:stats,
      listeners:Object.fromEntries(this.eventNames().map(k=>[k,this.listenerCount(k)]))};
  }
}
