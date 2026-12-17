/* Exercise the exported Cocos bundle. Script transforms can change asset paths. */
const {chromium}=require('playwright');
const url=process.argv[2]||'http://127.0.0.1:7496/?view=2d&player=3d';

async function run(){
 const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'});
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:3,isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url);
  await page.waitForFunction(()=>!!globalThis.System);
  await page.evaluate(async()=>{
   const cc=await System.import('cc');
   globalThis.prefetchGame=()=>cc.director.getScene()?.getChildByName('ChapterGame')?.getComponent('ChapterGame');
  });
  await page.waitForFunction(()=>globalThis.prefetchGame()?.actors&&!globalThis.prefetchGame().loading);
  const result=await page.evaluate(async()=>{
   const mod=name=>System.import('chunks:///_virtual/'+name+'.ts');
   const [cc,{AREAS},{MapResources},{FlatActors},{gameResources},{getMapArt}]=await Promise.all([
    System.import('cc'),mod('WorldData'),mod('MapResources'),mod('FlatActors'),mod('GameResources'),mod('MapArt'),
   ]);
   const check=(ok,msg)=>{if(!ok)throw Error(msg);};
   const scope=new MapResources(),original=gameResources.load;
   const select=id=>scope.select(AREAS[id],key=>AREAS[key]);
   const predict=id=>scope.predict(AREAS[id],()=>({...FlatActors.destinationArt(AREAS[id].enemies),firstImage:FlatActors.firstImage}));
   const load=(id,path)=>new Promise((resolve,reject)=>scope.load(id,path,cc.Texture2D,(error,asset)=>error?reject(error):resolve(asset)));
   try{
    select('S01');
    const ids=new Set(['S02','S01-T1']);
    if(AREAS.B16)ids.add('B16');
    for(const area of Object.values(AREAS)){
     const {cast,native}=FlatActors.destinationArt(area.enemies);
     check([...cast,...native].every(path=>typeof path==='string'&&path),'Invalid path in '+area.id);
     if(area.enemies.some(e=>e.bossId))ids.add(area.id);
    }
    for(const id of ids){
     predict(id);
     const region=scope.predicted.region;
     await Promise.all(region.pending.values());
     // Character manifests schedule the first image after they resolve.
     await Promise.all(region.pending.values());
     check(region.assets.size>0,'No art in '+id);
     select(id);
     check(!scope.predicted&&scope.regions.get(id)===region,'Lost resources on entry to '+id);
    }
    select('S01');
    predict('S04');
    const stale=scope.predicted.region,pending=Array.from(stale.pending.values());
    predict('S02');
    await Promise.allSettled(pending);
    check(!stale.assets.size&&scope.inspect().predicted==='S02','Stale destination survived a change');
    const ground=getMapArt(AREAS.S02).ground.resource+'/texture';
    const warm=scope.predicted.region.pending.get(cc.Texture2D.name+':'+ground);
    check(warm,'Missing ground');
    select('S02');
    check(await load('S02',ground)===await warm&&scope.inspect().predictionHits>0,'Did not reuse the texture');
    predict('S04');scope.trimNeighbors();
    check(!scope.predicted,'Ignored memory warning');
    predict('S04');scope.predicted.last-=31000;scope.expirePrediction();
    check(!scope.predicted,'Expired prediction retained');

    select('S01');
    let attempts=0;
    gameResources.load=function(path,type,complete,priority){
     if(path===ground&&++attempts===1){setTimeout(()=>complete(Error('Simulated network failure')),40);return;}
     return original.call(gameResources,path,type,complete,priority);
    };
    predict('S02');select('S02');
    check((await load('S02',ground))?.isValid&&attempts===2,'Failed to retry on entry');
    return {routes:Object.keys(AREAS).length,destinations:ids.size,attempts};
   }finally{gameResources.load=original;scope.destroy();}
  });
  if(errors.length)throw Error(errors.join('\n'));
  console.log('Map prefetch passed',result);
 }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
