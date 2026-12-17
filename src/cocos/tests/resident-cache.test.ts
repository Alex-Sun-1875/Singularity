import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ResidentCache,type Retention} from '../assets/scripts/shared/assets/ResidentCache';

function fixture(budget=10){
 let time=0,loads=0;
 const released:string[]=[];
 const cache=new ResidentCache<{name:string;size:number}>(v=>v.size,v=>released.push(v.name),budget,()=>time);
 const request=(name:string,tier:Retention,size=1)=>cache.acquire(name,tier,async()=>{loads++;return {name,size};});
 return {cache,released,request,get loads(){return loads;},advance:(ms:number)=>time+=ms};
}
test('a click joins pending speculation and upgrades the lease without loading twice',async()=>{
 const f=fixture();
 const request=f.request('bag','predicted');
 assert.equal(request,f.request('bag','frequent'));
 await request;
 f.advance(130_000);f.cache.trim();
 assert.equal(request,f.request('bag','occasional'));
 assert.equal(f.loads,1);
 f.advance(480_000);f.cache.trim();
 assert.deepEqual(f.released,['bag']);
 assert.notEqual(request,f.request('bag','frequent'));
});
test('under budget pressure evict low frequency first, then least recently used within a tier',async()=>{
 const f=fixture(4);
 await f.request('core','common');
 await f.request('sheet','frequent');
 await f.request('skills','predicted');
 f.advance(1);await f.request('map','predicted');
 f.advance(1);await f.request('skills','predicted');
 await f.request('inventory','frequent');await f.request('shop','occasional');
 f.cache.trim();
 assert.deepEqual(f.released,['shop','map']);
 f.cache.trim(true);assert.equal(f.released.length,5);assert.ok(!f.released.includes('core'));
 f.cache.destroy();f.cache.destroy();assert.equal(f.released.filter(v=>v==='core').length,1);
});
test('inactive entries expire without evicting shared art and retries cannot evict a newer request',async()=>{
 const f=fixture();
 await f.request('chrome','common');await f.request('merchant','occasional');await f.request('atlas','predicted');
 f.advance(46_000);f.cache.trim();assert.deepEqual(f.released,['merchant']);
 f.advance(75_000);f.cache.trim();assert.deepEqual(f.released,['merchant','atlas']);
 const missed=f.cache.acquire('icon','predicted',async()=>{throw Error('offline');});
 f.cache.trim(true);
 const retry=f.request('icon','frequent');
 await assert.rejects(missed,/offline/);await retry;
 assert.equal(f.request('icon','frequent'),retry);
 const late=f.request('late','predicted');f.cache.destroy();await late;
 assert.deepEqual(f.released,['merchant','atlas','chrome','icon','late']);
 await assert.rejects(f.request('new','common'),/disposed/);
});
