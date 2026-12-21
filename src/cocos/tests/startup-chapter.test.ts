import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {GameSession} from '../assets/scripts/core/GameSession';
import {AREAS} from '../assets/scripts/data/world/WorldData';
import {startCheckpoint} from '../assets/scripts/debug/common/QuickJourney';
import {CHECKPOINTS} from '../assets/scripts/shared/QuickData';
import {STARTUP_CHAPTER_KEY,StartupChapterPreference,startupChapter} from '../assets/scripts/loading/runtime/StartupChapter';

const {installStartupPosters}=require('../tools/startup-posters.cjs');
const world={move:(p:{x:number;z:number},d:{x:number;z:number})=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0};

test('startup follows story access across old maps, rollback, and a new journey',()=>{
 const preference=new StartupChapterPreference(),writes:string[]=[];
 const storage={getItem:()=>null,setItem(key:string,value:string){assert.equal(key,STARTUP_CHAPTER_KEY);writes.push(value);}};
 const first=new GameSession(123,world),second=startCheckpoint(CHECKPOINTS.find(n=>n.id==='highland-front@11')!,'WAR',world);
 const third=startCheckpoint(CHECKPOINTS.find(n=>n.id==='complete@30')!,'WAR',world);
 first.enter(AREAS.S01);second.enter(AREAS.S01);third.enter(AREAS.S01);
 assert.deepEqual([first,second,third].map(g=>startupChapter(g.state)),[1,2,3]);
 first.state.progression.level=30;
 assert.equal(startupChapter(first.state),1);
 preference.remember({...storage,setItem(){throw Error('storage full');}},second.state);
 for(const g of [second,second,third,second,first])preference.remember(storage,g.state);
 preference.remember(storage,third.state);
 preference.remember(storage);
 assert.deepEqual(writes,['2','3','2','1','3','1']);
});

const mini=readFileSync('build-templates/wechatgame/first-screen.js','utf8');
test('minigame selects one scoped poster before login and falls back on a failed decode',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'chapter-poster-'));
 try{
  const entry=join(dir,'game.js');writeFileSync(entry,'');
  for(const [target,profile,saved,expected] of [
   ['taptap','test','2','split-peaks'],['wechat','test','3','storm-estuary'],
   ['wechat','release','2','split-peaks'],['taptap','release','3','white-stag'],
   ['taptap','test','bad','white-stag'],['wechat','test','','white-stag'],
  ]){
   installStartupPosters(dir,profile);
   const urls:string[]=[],keys:string[]=[];
   const context={module:{exports:{} as any},window:{canvas:{getContext:()=>({clearColor(){},clear(){}})}},setTimeout,clearTimeout,
    __SINGULARITY_MINIGAME_TARGET__:target,[target==='taptap'?'tap':'wx']:{getStorageSync(key:string){keys.push(key);if(!saved)throw Error('blocked');return saved;}},
    Image:class {onerror?:()=>void;set src(url:string){urls.push(url);this.onerror?.();}},
   };
   runInNewContext(readFileSync(entry,'utf8')+'\n'+mini,context);
   await context.module.exports.start('default','default','true');
   assert.deepEqual(keys,[(profile==='test'?'singularity.test.normal.':'')+STARTUP_CHAPTER_KEY]);
   assert.deepEqual(urls,expected==='white-stag'?['white-stag.jpg']:[expected+'.jpg','white-stag.jpg']);
  }
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('Web templates choose only the matching local image and hand it to the first scene',()=>{
 const dir=mkdtempSync(join(tmpdir(),'web-poster-'));
 try{
  const index=join(dir,'index.html');
  for(const surface of ['web-mobile','web-desktop']){
   writeFileSync(index,readFileSync('build-templates/'+surface+'/index.ejs','utf8'));
   for(const [profile,value,art] of [['test','3','storm-estuary'],['release','3','white-stag'],['release','2','split-peaks']]){
    installStartupPosters(dir,profile);
    const html=readFileSync(index,'utf8');
    const keys:string[]=[],image={src:'',onload:undefined as undefined|(()=>void)};
    const context={document:{getElementById:()=>image},localStorage:{getItem(key:string){keys.push(key);return value;}},
     __SINGULARITY_POSTER__:undefined as undefined|{image?:unknown}};
    for(const [,script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))runInNewContext(script,context);
    assert.equal(html.match(/globalThis\.__SINGULARITY_POSTER__ = /g)?.length,1);
    assert.deepEqual(keys,[(profile==='test'?'singularity.test.normal.':'')+STARTUP_CHAPTER_KEY]);
    assert.equal(image.src,'branding/'+art+'.jpg');
    image.onload?.();
    assert.equal(context.__SINGULARITY_POSTER__?.image,art==='white-stag'?undefined:image);
   }
  }
 }finally{rmSync(dir,{recursive:true,force:true});}
});
