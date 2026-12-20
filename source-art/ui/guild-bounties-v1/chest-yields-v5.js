// Offline reward design. Run the calculator without a game save or a network connection.
// The standalone design archive retains its V5.2 baseline. The CLI and Web lab inject live tables.
function createChestYields(game) {
  const names = ['青铜','白银','黄金','龙纹','神铸'];
  const quality = ['普通','精良','稀有','史诗','传奇','神器'];
  const art = ['chest-bronze','chest-silver','chest','chest-dragon','chest-divine'];
  const mapCounts = game?.mapCounts ?? [[5,7,4,2,2],[3,5,9,3,2],[4,6,8,4,2]];
  const currentGold = game?.currentGold ?? [8,16,30,60,100];
  const bases = {map:currentGold.slice(0,4),repeat:[2,4,8,14]};
  const gemTier=game?.gemTier ?? (level=>[1,16,32,48,64].filter(n=>n<=level).length);
  const bountyFaces=game?.bountyFaces ?? [
    [19,20],[15,19,20],[12,19,20],[8,18,20],[4,16,20],
    [0,13,19,20],[0,11,18,20],[0,8,16,19,20],[0,6,15,19,20]
  ];
  // Row layout: last face, equipment quality, gems [previous, current, next],
  // then map and repeatable materials [scrap, runes, cores]. Only divine uses fixed gold.
  const bands = [
    [
      [10,0,[0,0,0],[1,0,0],[0,0,0]],
      [17,1,[0,0,0],[1,0,0],[0,0,0]],
      [19,1,[1,0,0],[1,0,0],[0,0,0]],
      [20,2,[1,0,0],[2,0,0],[1,0,0]]
    ],
    [
      [15,1,[0,0,0],[1,0,0],[0,0,0]],
      [19,2,[1,0,0],[2,0,0],[0,0,0]],
      [20,2,[1,1,0],[3,0,0],[1,0,0]]
    ],
    [
      [10,1,[1,0,0],[1,0,0],[0,0,0]],
      [15,2,[0,1,0],[2,0,0],[0,0,0]],
      [19,2,[1,1,0],[3,0,0],[1,0,0]],
      [20,3,[1,2,0],[4,1,0],[2,0,0]]
    ],
    [
      [10,2,[1,1,0],[3,0,0],[0,0,0]],
      [15,2,[2,1,0],[3,1,0],[1,0,0]],
      [19,3,[2,2,0],[4,2,0],[1,0,0]],
      [20,4,[2,3,1],[6,3,1],[2,1,0]]
    ],
    // Divine map caches include the exploration bonus in their material totals.
    [
      [1, 3,[0,8,4],[8,2,2],[5,2,1],100],
      [5, 3,[0,7,3],[8,2,1],[5,2,0],100],
      [10,3,[0,6,2],[7,1,1],[4,1,0],80],
      [16,4,[0,4,1],[5,1,1],[2,1,0],60],
      [19,5,[0,2,1],[4,0,1],[1,0,0],30],
      [20,5,[0,1,1],[4,0,1],[1,0,0],30]
    ]
  ];
  const blank = () => ({
    gold:0,iron:0,runes:0,cores:0,potions:0,drills:0,gems:0,g1:0,g2:0,g3:0,g4:0,g5:0,
    boxes:0,b1:0,b2:0,b3:0,b4:0,b5:0,q0:0,q1:0,q2:0,q3:0,q4:0,q5:0,
    choice:0,slotChoice:0,gemChoice:0
  });
  function add(sum,row,factor=1) {
    for(const key of Object.keys(row)) sum[key] += row[key]*factor;
    return sum;
  }
  function dice(n) {
    return Array.from({length:20},(_,i) => ({score:i+1,p:((i+1)/20)**n-(i/20)**n}));
  }
  function rollCount(tier,ring) {return game?.chestDiceCount?.(tier,ring)??(tier===5?1:1+Number(ring))}
  function reward(tier,score,{source='map',chapter=2,level=20,legacy=false}={}) {
    if(![tier,score,chapter,level].every(Number.isInteger)||tier<1||tier>5||score<1||score>20||
       chapter<1||chapter>8||level<1||level>80||!['map','repeat'].includes(source))throw Error('Invalid chest');
    const i=tier-1, result=blank(),map=source==='map';
    if(game?.chestPrize){
      const p=game.chestPrize(tier,score,Math.min(level,chapter*10),map?chapter:undefined);
      Object.assign(result,{gold:p.gold,iron:p.iron,runes:p.runes,cores:p.cores,potions:p.healthPotions,boxes:1,gems:p.gems.length});
      for(const t of p.gems)result['g'+t]++;
      result['b'+tier]=1;result['q'+quality.indexOf(p.quality)]=1;
      result.choice=Number(p.chooseItem&&p.quality==='神器');
      result.slotChoice=Number(p.chooseItem&&p.quality==='史诗');
      result.gemChoice=Number(p.chooseGem);
      return result;
    }
    const [,q,[low,mid,high],fixedMats,repeatMats,gold]=bands[i].find(([hi])=>score<=hi);
    const [iron,runes,cores]=map?fixedMats:repeatMats;
    if(tier===5)result.gold=gold+(map?50*chapter:0);
    else{
      const base=bases[source][i]*(map?chapter:1);
      result.gold=Math.floor((base*(50+4*score+(score===20?40:0))+50)/100);
    }
    Object.assign(result,{iron,runes,cores,boxes:1,gems:low+mid+high});
    const recorded=Math.min(level,chapter*10),rank=gemTier(recorded);
    // The socket unlocks and the reward ceilings are independent. Legacy is V5.1.
    const cap=legacy?rank:Math.min(rank,[1,3,4,4,4][i]);
    result['g'+(tier===1?1:Math.max(1,cap-1))]+=low;
    result['g'+cap]+=mid;
    result['g'+Math.min(legacy?5:4,cap+1)]+=high;
    if(!legacy&&rank>=4&&tier===5){
      const premium=score===1?7:score<=5?6:score<=10?5:score<=16?3:score<=19?2:1;
      result.g5=Number(recorded>=64&&score===1)+Number(recorded>=70&&score<=5);
      result.g4=premium-result.g5;
      result.g3=result.gems-premium;
    }
    if(!legacy&&recorded>=70&&tier===4&&score===20){result.g4--;result.g5=1}
    result.potions=map&&tier<=2?(score===20?2:1):0;
    result['b'+tier]=1;
    result['q'+q]=1;
    result.choice=Number(tier===5&&score===20);
    result.slotChoice=Number(tier===5&&score>=6&&score<=10);
    result.gemChoice=Number(tier===5&&score===1);
    return result;
  }
  function grade(r) {
    if(r.q5)return r.choice?'神器 · 自选缺位':'神器 · 随机补缺';
    return quality.find((_,i)=>r['q'+i])+(r.slotChoice?' · 自选部位':'');
  }
  function roomCount(days,ordinary,weekly=2) {
    const basic=Math.floor(days*Math.min(weekly,2)/7);
    // The optional third visit is scheduled at the end of each completed week.
    return basic+(weekly===3&&ordinary*7>=(game?.weeklyOrders??6)?Math.floor(days/7):0);
  }
  function mean(tier,cfg) {
    const row=blank();
    for(const {score,p} of dice(rollCount(tier,cfg.ring))) add(row,reward(tier,score,cfg),p);
    return row;
  }
  function fixed(chapter,ring,level=chapter*10) {
    const next=blank(),current=blank();
    mapCounts[chapter-1].forEach((count,i)=>{
      add(next,mean(i+1,{source:'map',chapter,level,ring}),count);
      add(current,game?game.current(i,chapter):{gold:currentGold[i]*chapter,iron:[1,2,3,5,8][i],runes:Math.max(0,i-1),
        cores:Number(i===4),gems:[0,.35,1,1,2][i],potions:Number(i<2),boxes:1},count);
    });
    return {next,current};
  }
  // Each ordinary turn-in is independent. The next delivery cannot change an opening.
  function tierFor(kind,d) {
    if(game?.guildTier&&kind!=='story')return game.guildTier(kind,d);
    if(kind==='ordinary')return d<15?0:d<18?2:d<20?3:4;
    if(kind==='story')return d<=10?0:d<=16?3:d<=19?4:5;
    if(kind==='room'&&d<=5)return 0;
    return d<=12?2:d<=16?3:d<=18?4:5;
  }
  const rollsFor=(kind,ring)=>1+Number(ring)+Number(kind==='legend');
  const bountyGold=game?.bountyGold ?? ((chapter,d)=>(d+3*(chapter-1))*(d===20?2:1));
  function settlement(kind,cfg,means) {
    const base=blank(),loot=blank(),{level,chapter,ring}=cfg;
    const thresholds=bountyFaces[Math.floor(level/10)];
    const rolls=rollsFor(kind,ring);
    for(const {score,p} of dice(rolls)){
      const tier=tierFor(kind,score);
      if(kind==='ordinary'||kind==='legend'){
        if(game?.bountyContents){
          add(base,{gold:bountyGold(chapter,score),drills:1},p);
          add(loot,{boxes:1,['b'+tier]:1},p);
          const share=kind==='legend'?1:level>=game.stoneUnlock?1/3:0;
          for(const d of dice(rollCount(tier,ring))){
            const r=game.bountyContents(tier,d.score,level,chapter);
            add(loot,{gems:r.stones,['g'+r.stoneTier]:r.stones},share*p*d.p);
          }
          continue;
        }
        const gem=1+thresholds.findIndex(h=>score<=h);
        add(base,{gold:bountyGold(chapter,score),drills:1,gems:1,['g'+gem]:1},p);
      }else if(!tier&&kind==='room')base.iron+=p;
      if(tier)add(loot,means[tier-1],p);
    }
    return {base,loot};
  }
  // Optional V4 stage rewards only. No value assigned to unspecified story materials.
  function exploration(chapter,ring,story=false) {
    const current=blank(),fixedLoot=blank(),extra=blank(),rows=[];
    let noArtifact=1;
    for(let i=1;i<=chapter;i++){
      const f=fixed(i,ring),cfg={level:i*10,chapter:i,ring,source:'repeat'};
      add(current,f.current);add(fixedLoot,f.next);rows.push(f.next);
      noArtifact*=(1-mean(5,cfg).q5)**f.next.b5;
      if(story){
        const {loot}=settlement('story',cfg,names.map((_,j)=>mean(j+1,cfg)));
        add(extra,loot,2);
        noArtifact*=(1-loot.q5)**2;
      }
    }
    return {current,fixed:fixedLoot,extra,rows,total:add(add(blank(),fixedLoot),extra),atLeast:1-noArtifact};
  }
  function plan({level=20,chapter=2,ordinary=9,legend=true,ring=true,days=1,rooms=0,legacy=false}={}) {
    if(![ordinary,days,chapter,level,rooms].every(Number.isInteger)||rooms<0||ordinary<0||
       ordinary+Number(legend)>(game?.dailyLimit??10)||level<(game?.unlock??6)||level>chapter*10||
       (legend&&(level<20||chapter<2))||chapter<1||chapter>8||days<1)throw Error('Invalid plan');
    const cfg={level,chapter,ring,source:'repeat',legacy};
    const means=names.map((_,i)=>mean(i+1,cfg));
    const base=blank(),loot=blank(),total=blank();
    const times={ordinary:ordinary*days,legend:legend?days:0,room:rooms};
    const parts={};let noArtifact=1;
    for(const kind of Object.keys(times)){
      const part=settlement(kind,cfg,means);
      const n=times[kind];
      parts[kind]=part;
      add(base,part.base,n);add(loot,part.loot,n);
      noArtifact*=(1-part.loot.q5)**n;
    }
    add(total,base);add(total,loot);
    return {base,loot,total,times,parts,atLeast:1-noArtifact};
  }
  // Convolve the per-turn distributions. A high turn-in pays more AND gives a better chest.
  function quantiles(field,times,cfg,includeBase=false) {
    let pmf=Float64Array.of(1);
    for(const [kind,n] of Object.entries(times)) {
      if(!n)continue;
      const outcomes=new Map();
      for(const {score,p} of dice(rollsFor(kind,cfg.ring))) {
        const tier=tierFor(kind,score);
        const base=!includeBase?0:kind==='room'?Number(!tier&&field==='iron'):
          field==='gold'?bountyGold(cfg.chapter,score):Number(field==='gems');
        const record=(v,w)=>outcomes.set(v,(outcomes.get(v)||0)+w);
        if(!tier)record(base,p);
        else for(const d of dice(rollCount(tier,cfg.ring)))
          record(base+reward(tier,d.score,{...cfg,source:'repeat'})[field],p*d.p);
      }
      const max=Math.max(...outcomes.keys());
      for(let j=0;j<n;j++) {
        const next=new Float64Array(pmf.length+max);
        for(const [v,w] of outcomes)for(let i=0;i<pmf.length;i++)next[i+v]+=pmf[i]*w;
        pmf=next;
      }
    }
    const results=[.1,.5,.9].map(p=>{
      let mass=0;
      return pmf.findIndex(v=>(mass+=v)>=p);
    });
    return {p10:results[0],median:results[1],p90:results[2],zero:pmf[0],
      mean:pmf.reduce((s,w,i)=>s+i*w,0)};
  }
  return {names,art,quality,mapCounts,bases,bands,bountyFaces,gemTier,grade,roomCount,dice,rollCount,reward,mean,fixed,exploration,tierFor,plan,quantiles,add,blank};
}
const ChestYields = createChestYields();
ChestYields.withGame = createChestYields;
if(typeof module!=='undefined') module.exports=ChestYields;
