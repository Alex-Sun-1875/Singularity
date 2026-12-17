/** One lease per key. Visible sprites and the world hold their own references. */
export type Retention='common'|'frequent'|'predicted'|'occasional';
const lifetime:Record<Retention,number>={common:Infinity,frequent:600_000,predicted:120_000,occasional:45_000};
type Entry<T>={until:number;last:number;retention:Retention;pending:Promise<T>;value?:T};

export class ResidentCache<T extends object>{
 private entries=new Map<string,Entry<T>>();
 private disposed=false;
 constructor(private readonly cost:(value:T)=>number,private readonly release:(value:T)=>void,
  readonly budget:number,private readonly now:()=>number=Date.now){}
 acquire(key:string,retention:Retention,load:()=>Promise<T>):Promise<T>{
  if(this.disposed)return Promise.reject(new Error('Cache disposed'));
  const last=this.now(),until=last+lifetime[retention],existing=this.entries.get(key);
  if(existing){
   // Speculation must not shorten a foreground lease or turn it into a permanent one.
   if(existing.until<=until){existing.until=until;existing.retention=retention;}
   existing.last=last;
   return existing.pending;
  }
  const entry:Entry<T>={last,until,retention,pending:Promise.resolve().then(load).then(value=>{
   if(this.entries.get(key)!==entry)this.release(value);
   else entry.value=value;
   return value;
  },error=>{if(this.entries.get(key)===entry)this.entries.delete(key);throw error;})};
  this.entries.set(key,entry);
  return entry.pending;
 }
 forEach(visit:(value:T,key:string,retention:Retention)=>void){
  for(const [key,entry] of this.entries)if(entry.value)visit(entry.value,key,entry.retention);
 }
 private drop(key:string,entry:Entry<T>){
  this.entries.delete(key);
  if(entry.value)this.release(entry.value);
 }
 /** Reclaim expired entries first, then the least recently used of the lowest tier. */
 trim(pressure=false){
  const now=this.now(),candidates:[string,Entry<T>][]=[];
  let bytes=0;
  for(const [key,entry] of this.entries){
   if(entry.retention!=='common'&&(pressure||entry.until<=now)){this.drop(key,entry);continue;}
   if(!entry.value)continue;
   bytes+=this.cost(entry.value);
   if(entry.retention!=='common')candidates.push([key,entry]);
  }
  if(bytes<=this.budget)return;
  candidates.sort(([,a],[,b])=>lifetime[a.retention]-lifetime[b.retention]||a.last-b.last);
  for(const [key,entry] of candidates){
   if(bytes<=this.budget)break;
   bytes-=this.cost(entry.value!);this.drop(key,entry);
  }
 }
 destroy(){this.disposed=true;for(const [key,entry] of this.entries)this.drop(key,entry);}
}
