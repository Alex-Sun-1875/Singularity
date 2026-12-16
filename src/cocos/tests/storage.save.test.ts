import {encodeJourneySnapshot} from '../assets/scripts/persistence/common/JourneySnapshot';
import test from 'node:test';
import assert from 'node:assert/strict';
import {GameSession} from '../assets/scripts/core/GameSession';
import {SaveStore,checksum,CAMPAIGN_SAVE_PREFIX,type KeyValueStore} from '../assets/scripts/persistence/common/SaveStore';
import {AutoSavePolicy} from '../assets/scripts/persistence/common/AutoSavePolicy';
import {AREAS,getArea} from '../assets/scripts/data/world/WorldData';
import {MAIN_STORY_BOSSES,MAIN_STORY_BOSS_PACKS} from '../assets/scripts/data/chapters/MainStoryBosses';
import {supplyDrop,supplySource} from '../assets/scripts/data/equipment/Supplies';
const world={move:(p:any,d:any)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0};
class Memory implements KeyValueStore {
 data=new Map<string,string>();fail=false;truncate=false;
 getItem(k:string){return this.data.get(k)??null;}
 setItem(k:string,v:string){if(this.fail)throw new Error('disk full');this.data.set(k,this.truncate?v.slice(0,20):v);}
 keys(){return [...this.data.keys()];}
 removeItem(k:string){this.data.delete(k);}
}
test('dual slots restore the newest complete revision with rewards unchanged',()=>{const m=new Memory(),s=new SaveStore(m),g=new GameSession(7,world);assert.equal(s.write(g).ok,true);g.state.player.gold=20;g.state.receipts.reward=true;assert.equal(s.write(g).ok,true);const loaded=new SaveStore(m).load(world);assert.equal(loaded.session!.state.player.gold,20);assert.equal(loaded.session!.state.receipts.reward,true);assert.equal(m.data.size,2);});
test('compact saves refresh ordinary encounters on reload and preserve fixed kills and Boss progress',()=>{
 const game=new GameSession(7,world),arena=Object.values(AREAS).find(area=>area.enemies.some(enemy=>enemy.bossId==='BOSS_R1'))!;
 const encounter=MAIN_STORY_BOSS_PACKS.find(pack=>pack.area===MAIN_STORY_BOSSES.mordran.area)!;
 for(const flag of encounter.requires)game.state.flags[flag]=true;
 game.state.receipts['campaign:c1-exit-test']=true;
 game.enter(arena);
 const boss=game.state.enemies.find(enemy=>enemy.bossId==='BOSS_R1')!;
 boss.hp=Math.floor(boss.maxHp/2);
 const field=getArea('S02'),spawn=field.enemies.find(enemy=>enemy.packId&&supplyDrop(game.state.seed,field.id,enemy,3))!;
 const position={x:Math.sign(-spawn.x||1)*(field.width/2-2),z:Math.sign(-spawn.z||1)*(field.depth/2-2)};
 game.enter({...field,enemies:[...field.enemies,{id:'save-guard',kind:'raider',x:0,z:3,hp:40}]},position);
 const hunted=game.state.enemies.find(enemy=>enemy.id===spawn.id)!,guard=game.state.enemies.find(enemy=>enemy.id==='save-guard')!;
 Object.assign(hunted,{hp:0,phase:'dead',diedAt:game.state.time,respawnAt:123,respawnCount:2});
 Object.assign(guard,{hp:0,phase:'dead',diedAt:game.state.time});
 const huntReceipt='hunt-cycle:S02:'+hunted.id;
 game.state.receipts[huntReceipt]=3;
 game.state.receipts['supply-cycle:S02:'+hunted.id]=3;
 const drop=supplyDrop(game.state.seed,field.id,hunted,3)!;
 game.state.groundLoot.push({id:'loot:'+ ++game.state.sequence,area:field.id,source:supplySource(field.id,hunted.id,3),x:spawn.x,z:spawn.z,createdAt:0,supplyVersion:3,...drop});
 game.state.receipts['kill:S02:'+guard.id]=true;
 game.state.receipts['count:projectile:1']=true;
 game.state.receipts['use:action:2']='T01';
 game.state.effectCounters.oath=2;
 game.state.player.gold=312;
 const memory=new Memory(),store=new SaveStore(memory);
 assert.ok(store.write(game).ok);
 assert.equal(hunted.hp,0);
 const saved=JSON.parse(memory.getItem(CAMPAIGN_SAVE_PREFIX+'.a')!);
 assert.equal(saved.version,2);
 assert.equal('enemies' in saved.payload,false);
 assert.equal('projectiles' in saved.payload,false);
 assert.equal('count:projectile:1' in saved.payload.receipts,false);
 assert.equal('use:action:2' in saved.payload.receipts,false);
 assert.deepEqual(saved.payload.encounters.S02.find((enemy:{id:string})=>enemy.id===hunted.id),{id:hunted.id,defeated:true,diedAt:0,respawnCount:2});
 const loaded=new SaveStore(memory).load(world).session!;
 const refreshed=loaded.state.enemies.find(enemy=>enemy.id===hunted.id)!;
 assert.equal(refreshed.hp,refreshed.maxHp);
 assert.equal(refreshed.respawnCount,3);
 assert.equal(loaded.state.receipts[huntReceipt],3);
 assert.equal(loaded.state.effectCounters.oath,2);
 assert.equal(loaded.state.player.gold,312);
 assert.deepEqual(loaded.state.groundLoot,game.state.groundLoot);
 assert.equal(loaded.state.enemies.find(enemy=>enemy.id===guard.id)?.hp,0);
 assert.equal(loaded.state.encounters[arena.id].find(enemy=>enemy.id===boss.id)?.hp,boss.hp);
 assert.ok(new SaveStore(memory).write(loaded).ok);
});
test('a torn write leaves the previous complete slot and never marks session saved',()=>{const m=new Memory(),s=new SaveStore(m),g=new GameSession(7,world);s.write(g);g.state.player.gold=20;g.dirty=true;m.truncate=true;assert.equal(s.write(g).ok,false);assert.equal(g.dirty,true);const loaded=new SaveStore(m).load(world);assert.equal(loaded.session!.state.player.gold,0);assert.match(loaded.warning!,/保留/);const before=[...m.data];assert.equal(new SaveStore(m).write(g).ok,false);assert.deepEqual([...m.data],before);});
test('unknown schema and corrupt originals remain byte-for-byte until explicit new journey',()=>{const m=new Memory();m.data.set(CAMPAIGN_SAVE_PREFIX+'.a',JSON.stringify({version:99,payload:'future',hash:'x',revision:100}));m.data.set(CAMPAIGN_SAVE_PREFIX+'.b','{broken');const s=new SaveStore(m);assert.equal(s.load(world).session,null);const before=[...m.data];assert.equal(s.write(new GameSession(1,world)).ok,false);assert.deepEqual([...m.data],before);assert.equal(s.startFresh(new GameSession(2,world)).ok,true);assert.ok([...m.data.values()].includes('{broken'));assert.ok([...m.data.values()].includes(before[0][1]));assert.equal(new SaveStore(m).load(world).session!.state.seed,3);});
test('version-one envelopes are rejected and preserved beside the current slot',()=>{
 const memory=new Memory(),game=new GameSession(7,world);
 assert.equal(new SaveStore(memory).write(game).ok,true);
 const payload=JSON.stringify(game.snapshot());
 const stale=JSON.stringify({version:1,revision:2,payload,hash:checksum(payload)}),slot=CAMPAIGN_SAVE_PREFIX+'.b';
 memory.data.set(slot,stale);
 const store=new SaveStore(memory),loaded=store.load(world);
 assert.equal(loaded.session?.state.seed,game.state.seed);
 assert.equal(store.recoveryRequired,true);
 assert.match(loaded.warning??'',/版本未知/);
 assert.equal(store.write(game).ok,false);
 assert.equal(memory.getItem(slot),stale);
 const fresh=new GameSession(8,world);
 assert.equal(store.startFresh(fresh).ok,true);
 assert.equal(new SaveStore(memory).load(world).session?.state.seed,fresh.state.seed);
 assert.ok([...memory.data].some(([key,contents])=>key.includes('backup')&&contents===stale));
});
test('valid hash cannot legitimize a malformed or forged inventory snapshot',()=>{const m=new Memory(),g=new GameSession(7,world),bad=g.snapshot();bad.inventory.W02=1;const payload=encodeJourneySnapshot(bad);m.data.set(CAMPAIGN_SAVE_PREFIX+'.a',JSON.stringify({version:2,revision:1,payload,hash:checksum(JSON.stringify(payload))}));const s=new SaveStore(m);assert.equal(s.load(world).session,null);assert.equal(s.write(g).ok,false);});
test('failed backup preserves original slots and aborts explicit reset',()=>{const m=new Memory(),s=new SaveStore(m),g=new GameSession(7,world);s.write(g);s.write(g);const before=[...m.data];m.fail=true;assert.equal(s.startFresh(new GameSession(8,world)).ok,false);assert.deepEqual([...m.data],before);});
test('retry after a failed write durably saves the latest session in that single call',()=>{const m=new Memory(),s=new SaveStore(m),g=new GameSession(7,world);assert.ok(s.write(g).ok);m.fail=true;g.advance(.1,{x:1,z:0});assert.equal(s.write(g).ok,false);g.advance(.2,{x:1,z:0});const latest=g.snapshot();m.fail=false;assert.ok(s.write(g).ok);assert.equal(g.dirty,false);assert.deepEqual(new SaveStore(m).load(world).session!.snapshot(),latest);});
test('new journey owns the first verified commit even if its mirror write fails',()=>{
 const m=new Memory(),s=new SaveStore(m),old=new GameSession(7,world);
 assert.ok(s.write(old).ok);assert.ok(s.write(old).ok);
 const write=m.setItem.bind(m);
 m.setItem=(k,v)=>{if(k===CAMPAIGN_SAVE_PREFIX+'.b')throw new Error('mirror full');write(k,v);};
 const fresh=new GameSession(99,world),result=s.startFresh(fresh);
 assert.equal(result.ok,true);assert.match(result.warning!,/新旅程|镜像/);
 assert.equal(new SaveStore(m).load(world).session!.state.seed,fresh.state.seed);
 assert.equal(m.keys().filter(k=>k.includes('backup')).length,1);
});
test('two live slots and three latest journey backups rotate even at quota',()=>{
 const m=new Memory(),store=new SaveStore(m),write=m.setItem.bind(m);
 m.setItem=(k,v)=>{if(m.data.size>=5&&!m.data.has(k))throw new Error('QuotaExceededError');write(k,v);};
 for(let i=1;i<=7;i++){
  const g=new GameSession(i,world);
  assert.ok(store.startFresh(g).ok);
  g.state.player.gold=i;assert.ok(store.write(g).ok);
  assert.equal(m.data.size,2+Math.min(3,i-1));
 }
 const gold=m.keys().filter(k=>k.includes('backup')).map(k=>JSON.parse(m.getItem(k)!).payload.player.gold);
 assert.deepEqual(gold.sort(),[4,5,6]);
 const before=new Map(m.data);
 m.setItem=(k,v)=>{if(k.includes('backup'))throw new Error('read only');write(k,v);};
 assert.equal(store.startFresh(new GameSession(8,world)).ok,false);
 assert.deepEqual(m.data,before);
 m.setItem=(k,v)=>{if(!k.includes('backup'))throw new Error('commit failed');write(k,v);};
 assert.equal(store.startFresh(new GameSession(8,world)).ok,false);
 const afterBackup=new Map(m.data);
 assert.equal(store.startFresh(new GameSession(9,world)).ok,false);
 assert.deepEqual(m.data,afterBackup);
 assert.equal(new SaveStore(m).load(world).session!.state.player.gold,7);
});
test('startup trims only this campaign’s timestamped backups, preferring newer revisions in old pairs',()=>{
 const m=new Memory(),store=new SaveStore(m),g=new GameSession(7,world);
 assert.ok(store.write(g).ok);g.state.player.gold=12;assert.ok(store.write(g).ok);
 const prefix=CAMPAIGN_SAVE_PREFIX+'.backup-',a=m.getItem(CAMPAIGN_SAVE_PREFIX+'.a')!,b=m.getItem(CAMPAIGN_SAVE_PREFIX+'.b')!;
 for(const batch of ['100-10','100-9','99-20'])for(const slot of ['a','b'])m.setItem(prefix+batch+'-'+slot,slot==='a'?a:b);
 const unrelated=['singularity.dev.'+prefix+'99-1-a',prefix+'99-1-a-other','sword-fire-chart:7','sword-fire-ui-skill-names'];
 for(const k of unrelated)m.setItem(k,'keep');
 assert.equal(new SaveStore(m).load(world).session!.state.player.gold,12);
 assert.deepEqual(m.keys().filter(k=>k.startsWith(prefix)&&!unrelated.includes(k)).sort(),['100-10-a','100-10-b','100-9-b'].map(k=>prefix+k));
 for(const k of unrelated)assert.equal(m.getItem(k),'keep');
});
test('title management protects the loaded backup, rejects stale actions and deletes both live slots together',()=>{
 const m=new Memory(),store=new SaveStore(m);
 for(let i=1;i<=4;i++){
  const game=new GameSession(i,world);game.state.player.gold=i;
  assert.ok(store.startFresh(game).ok);
 }
 const list=store.catalog(),oldest=list.entries[3];
 const otherTab=new SaveStore(m);otherTab.load(world);
 assert.equal(otherTab.titleChanged(),false);
 assert.deepEqual(list.entries.map(item=>item.detail?.gold),[4,3,2,1]);
 const loaded=store.manage('load',oldest.id,list.stamp,world);
 assert.equal(loaded.session?.state.player.gold,1);
 assert.equal(otherTab.titleChanged(),true);
 assert.equal(store.titleChanged(),false);
 assert.equal(new SaveStore(m).load(world).session?.state.player.gold,1);
 assert.equal(m.data.size,5);
 assert.equal(store.manage('delete','current',list.stamp,world).ok,false);
 assert.deepEqual(store.catalog().entries.map(item=>item.detail?.gold),[1,4,3,1]);
 assert.ok(store.manage('delete','current',store.catalog().stamp,world).ok);
 assert.equal(new SaveStore(m).load(world).session,null);
 assert.equal(m.data.size,3);
 const history=store.catalog();
 assert.ok(store.manage('load',history.entries[0].id,history.stamp,world).ok);
 assert.equal(store.catalog().entries[0].detail?.gold,4);
 assert.ok(store.manage('delete',oldest.id,store.catalog().stamp,world).ok);
 assert.equal(store.catalog().entries.length,3);
});
test('manual backups are idempotent and damaged backups cannot replace a working journey',()=>{
 const m=new Memory(),store=new SaveStore(m),g=new GameSession(5,world);
 assert.ok(store.write(g).ok);
 const key=CAMPAIGN_SAVE_PREFIX+'.a',legacy=JSON.parse(m.getItem(key)!);
 delete legacy.savedAt;m.setItem(key,JSON.stringify(legacy));
 assert.equal(store.catalog().entries[0].time,0);
 for(let n=0;n<2;n++)assert.ok(store.manage('copy','current',store.catalog().stamp,world).ok);
 assert.equal(store.catalog().entries.length,2);
 const backup=store.catalog().entries[1].id;
 m.setItem(CAMPAIGN_SAVE_PREFIX+'.'+backup,'{broken');
 assert.equal(store.catalog().entries[1].detail,undefined);
 assert.equal(store.manage('load',backup,store.catalog().stamp,world).ok,false);
 assert.equal(m.getItem(key),JSON.stringify(legacy));
 assert.equal(store.manage('delete',backup,store.catalog().stamp,world).ok,true);
});
test('a full store can commit a larger journey in the alternate slot and reload it without touching the previous save',()=>{
 const m=new Memory(),store=new SaveStore(m),game=new GameSession(7,world);
 assert.ok(store.write(game).ok);assert.ok(store.write(game).ok);
 const a=CAMPAIGN_SAVE_PREFIX+'.a',b=CAMPAIGN_SAVE_PREFIX+'.b',previous=m.getItem(b)!;
 const write=m.setItem.bind(m);
 m.setItem=(key,text)=>{
  if(text.length>previous.length)throw Object.assign(new Error(),{name:'QuotaExceededError'});
  write(key,text);
 };
 game.advance(.1,{x:1,z:0});game.state.receipts.recent='回风隼 🪶';
 assert.ok(store.write(game).ok);assert.equal(game.dirty,false);
 assert.equal(m.getItem(b),previous);
 assert.deepEqual(new SaveStore(m).load(world).session!.snapshot(),game.snapshot());
 m.data.set(a,m.getItem(a)!.slice(0,-1));
 const recovery=new SaveStore(m);
 assert.equal(recovery.load(world).session!.state.receipts.recent,undefined);
 assert.equal(recovery.recoveryRequired,true);
});
test('periodic autosave commits dirty exploration every fifteen seconds and restores its latest position',()=>{
 const m=new Memory(),store=new SaveStore(m),game=new GameSession(7,world),policy=new AutoSavePolicy();let commits=0;
 for(let second=1;second<=60;second++){
  game.advance(.1,{x:1,z:0});policy.advance(1);
  if(policy.due(game.dirty)){const result=store.write(game);policy.committed(result.ok);assert.ok(result.ok);commits++;}
 }
 assert.equal(commits,4);assert.equal(game.dirty,false);
 assert.equal(new SaveStore(m).load(world).session!.state.player.x,game.state.player.x);
 policy.advance(60);assert.equal(policy.due(false),false);
});
test('continuous reward requests retain the first three-second deadline and a critical commit clears it',()=>{
 const policy=new AutoSavePolicy();
 for(let second=0;second<3;second++){
  assert.equal(policy.observe([{type:'reward'}]),false);assert.equal(policy.due(true),false);policy.advance(1);
 }
 assert.equal(policy.due(true),true);
 assert.equal(policy.observe([{type:'experience',levels:1},{type:'item'},{type:'journey_complete'}]),true);
 policy.committed(true);policy.advance(3);assert.equal(policy.due(true),false);
 assert.equal(policy.observe([{type:'experience',levels:0},{type:'attack'}]),false);
 policy.advance(3);assert.equal(policy.due(true),true);
});
test('failed autosave keeps dirty data and retries after two seconds with the newest state',()=>{
 const m=new Memory(),store=new SaveStore(m),game=new GameSession(7,world),policy=new AutoSavePolicy();
 assert.ok(store.write(game).ok);game.advance(.1,{x:1,z:0});policy.advance(15);assert.equal(policy.due(game.dirty),true);
 m.fail=true;policy.committed(store.write(game).ok);assert.equal(game.dirty,true);
 policy.advance(1);policy.observe([{type:'reward'}]);assert.equal(policy.due(game.dirty),false);
 game.advance(.1,{x:1,z:0});policy.advance(1);assert.equal(policy.due(game.dirty),true);
 m.fail=false;const result=store.write(game);policy.committed(result.ok);assert.ok(result.ok);
 assert.equal(game.dirty,false);assert.equal(new SaveStore(m).load(world).session!.state.player.x,game.state.player.x);
 // A lifecycle/manual save is allowed before any periodic deadline.
 game.advance(.1,{x:1,z:0});assert.equal(policy.due(game.dirty),false);
 policy.committed(store.write(game).ok);assert.equal(new SaveStore(m).load(world).session!.state.player.x,game.state.player.x);
});
