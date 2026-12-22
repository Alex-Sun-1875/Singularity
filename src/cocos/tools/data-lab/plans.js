import {picture as resource,decorate,labelArt,chestArt,guildChestArt,equipmentArt} from './resources.mjs?v=__REVISION__';
import {$,elem,format as f,art,button,details,tableView,tabs} from './ui.mjs?v=__REVISION__';

export const descriptions={
 'boss-chests':'各档首领的伤害、独立宝箱分布与武器品质。',
 welcome:'查看首次启程赠送的五档灵石、灵宠宝箱，以及各档开箱收益。',
 bounty:'查看悬赏交单奖励，或按天统计多笔交单的收益。',
 chest:'地图和行会宝箱共用装备、宝石与自选规则，金币与材料按来源结算。',
 forge:'从未强化开始，分别查看升到目标阶的总花费和最后一阶的花费。',
 combat:'用同一组伤害和防御值，对比玩家打出和受到的伤害。',
 skills:'选技能和阶数，比较升级后增加的伤害或效果。',
 growth:'从刚升到当前等级算起，查看升级所需经验和新解锁的能力。',
 economy:'按探索进度估算章节收入，查看各项奖励分别贡献多少金币。',
 maps:'选择地点，按类型查找建筑、敌人、交互点和宝箱。',
 pets:'当前未开放 · 试算手册研究成本和伙伴晋升条件。',
 proposal:'按 V5.2 实装奖励比较各级宝箱的点数和平均收益。',
 simulation:'按 V5.2 宝箱收益和八章规划估算全身镶满 5 级宝石需要多久。',
 catalog:'按中文名称、编号或字段搜索。先看整理后的内容，展开可查原始数据。',
 editor:'修改只对本次调试生效，刷新页面后还原。不会写入游戏或存档。'
};
const lookup={
 'boss-chests':'各箱独立掉落概率',
 welcome:'每箱的点数与收益',
 bounty:'各点数的交单奖励',chest:'各点数的开箱奖励',forge:'各阶材料与解锁条件',combat:'不同防御值的伤害',
 skills:'各阶技能参数',growth:'各等级的成长数据',economy:'各章节收入',pets:'各阶研究花费',proposal:'各点数的宝箱奖励'
};
const materialNames=['铁料','符文','核心','生命药水'];
const pct=n=>f(+(100*n).toFixed(2))+'%';
const points=(low,high)=>(low===high?low:low+'–'+high)+' 点';
const seed=()=>1+Math.floor(Math.random()*2147483646);
const note=text=>elem('p',text,'explain');

function pairs(entries){
 const list=elem('dl',null,'values');
 for(const [name,value] of entries){
  const item=elem('div');
  item.append(resource(labelArt(name)),elem('dt',name),elem('dd',f(value)));
  list.append(item);
 }
 return list;
}
function bars(rows,max,choose){
 const group=elem('div',null,'comparison');
 rows.forEach(({label,amount,unit='',hint,selected,picture,hintArt},index)=>{
  const row=choose?button(null,()=>choose(index)):elem('div');
  row.className='measure';
  row.classList.toggle('chosen',!!selected);
  if(choose)row.setAttribute('aria-pressed',String(!!selected));
  const title=elem('span'),track=elem('span',null,'track');
  if(picture)title.append(art(picture));
  title.append(label);
  track.style.setProperty('--portion',Math.max(0,Math.min(100,amount/(max||1)*100))+'%');
  row.append(title,track,decorate(elem('b',f(amount)+unit),unit===' 金币'?'gold':null));
  if(hint)row.append(decorate(elem('small',hint),hintArt));
  group.append(row);
 });
 return group;
}
function maps(r,open){
 const group=elem('div'),filters=elem('div'),list=elem('div');
 const types=['全部',...new Set(r.rows.map(row=>row[0]))];
 const show=kind=>{
  const rows=r.rows.filter(row=>kind==='全部'||row[0]===kind);
  filters.replaceChildren(tabs(types.map(t=>[t,t+' '+(t==='全部'?r.rows:r.rows.filter(row=>row[0]===t)).length]),kind,show));
  list.replaceChildren();
  for(const [type,name,x,z,ref,enemy] of rows){
   const entry=elem('div',null,'place');
   const title=elem('strong',type==='敌人'?enemy:name);
   const code=type==='敌人'?name:ref;
   if(code&&code!=='—'&&code!==title.textContent)title.append(elem('small',code));
   entry.append(decorate(elem('span',type),type==='宝箱'?chestArt(r.chestTiers[ref]):({建筑:'home',敌人:'hit',交互:'target'})[type]),title,elem('small','X '+f(x)+'　Z '+f(z)));
   if(type==='宝箱')entry.append(button('试开宝箱',()=>open('chest',{id:ref})));
   else if(type==='建筑'&&ref!=='—')entry.append(button('查看室内',()=>open('maps',{area:ref})));
   else if(type==='敌人')entry.append(elem('small',ref+' 级'));
   list.append(entry);
  }
  if(!rows.length)list.append(note('这里没有配置建筑、交互点、敌人或宝箱。'));
 };
 show('全部');group.append(filters,list);
 return group;
}
// Keep detailed comparisons where they add information to the chart or list above.
function comparisonTable(id,r){
 if(!lookup[id]||r.passive||r.site?.blueprint)return;
 const {columns,rows,picked}=r;
 if(id==='bounty'){
  return tableView(['点数','命中概率','金币','开孔材料','宝箱'],rows.map(([face,chance,gold,tier,,,box])=>[
   face,chance,gold,decorate(elem('span','×1'),'drill'),
   decorate(elem('span',box+'宝箱'),guildChestArt(box))
  ]));
 }
 // Random item names are only shown once the chest has been opened.
 const visible=columns.map((_,i)=>i).filter(i=>{
  if(id==='chest'&&i===2)return false;
  if(id==='skills'&&!r.dealsDamage&&(i===2||i===3))return false;
  if((id==='chest'&&i>=4)||(id==='proposal'&&i>=3))return rows.some(row=>row[i]&&row[i]!=='—');
  return true;
 });
 const select=row=>visible.map(i=>row[i]);
 return tableView(select(columns),rows.map(select),picked);
}
// Each page leads with its own conclusion. Per-face and per-level rows remain available for comparison.
export function renderPlan(id,v,r,summary,set,open,startRoll,icon){
 const area=$('result'),{rows,picked,stats}=r,row=rows[picked],stat=i=>stats[i][1];
 const host=elem('div');
 const headline=elem('section',null,'forecast'),lead=elem('div',null,'lead'),body=elem('section',null,'breakdown');
 const title=(image,text,sub)=>{
  const badge=elem('div',null,'emblem'),copy=elem('div');
  badge.append(image.startsWith('icon:')?icon(image.slice(5)):art(image));
  copy.append(elem('h2',text),note(sub));
  lead.append(badge,copy);
 };
 const section=(name,...content)=>body.append(elem('h3',name),...content);
 const action=(label,fn,primary=true)=>{
  const b=button(label,fn,primary?'primary':'');
  if(primary)b.prepend(icon('dice'));
  lead.append(b);
 };
 const outside=level=>level>r.levelCap?' · 超出当前 '+r.levelCap+' 级上限，仅供规划':'';
 switch(id){
  case 'welcome':{
   title(chestArt(v.tier),'本档灵石宝箱 ×'+r.counts[0]+' · 灵宠宝箱 ×'+r.counts[1],v.tier===5?'神铸固定单骰。':r.dice===2?'开箱时戴戒双骰取高。':'每箱独立掷一枚二十面骰。');
   section('灵兽碎片',note('每箱随机获得 1～5 片对应品阶的灵兽碎片，未合成也能同品阶 '+r.rate+' 换 1。'));
   section('契约培养',tableView(['契约星','本次同名碎片','累计碎片','备战加成'],r.contract));
   break;
  }
  case 'bounty':{
   title('rpg-coin-v2','交付一单悬赏', r.terms+' · '+(r.legend?'传奇悬赏 · ':'')+(r.dice>1?'掷 '+r.dice+' 枚骰子取最高点':'掷一枚 20 面骰')+'，每单获得一只宝箱和开孔材料'+outside(r.level)+'。');
   action(r.sample?'再交一单':'掷骰交单',startRoll);
   section('宝箱品质概率',bars(r.tiers.map(t=>({label:r.rows[t.hi-1][6]+'宝箱',picture:chestArt(t.tier),amount:t.probability*100,unit:'%',
     hint:points(t.lo,t.hi)})),100));
   for(const {grade,rows} of r.chestRules){
    const bands=[];
    rows.forEach(({stoneTier,stones,quality,stars,chooseStat,chooseWeapon,pieces},i)=>{
     const cells=[stoneTier+' 级 ×'+stones+(chooseStat?' 自选':''),quality+(chooseWeapon?' 自选':''),stars+' 星 ×'+pieces+' 随机'];
     if(bands.at(-1)?.cells.join()===cells.join())bands.at(-1).hi=i+1;
     else bands.push({lo:i+1,hi:i+1,cells});
    });
    section(grade+'宝箱 · 开箱另掷',tableView(['点数','灵石','灵宝','灵宠'],bands.map(b=>[points(b.lo,b.hi),...b.cells])));
   }
   break;
  }
  case 'chest':{
   const {site,natural}=r;
   const location=site.guild?(site.tier===5?'单骰 · 17–20 点可得神器，20 点可自选神器':r.dice===2?'幸运之戒 · 双骰取高':'单骰开箱'):'第 '+site.chapter+' 章 · '+site.area+'（'+f(site.at.x)+'，'+f(site.at.z)+'）';
   title(chestArt(site.tier),(site.guild?'行会 · ':'')+site.name+(site.blueprint?' · 钥匙开启':v.faces?' · '+v.score+' 点奖励':' · 预览 '+v.score+' 点'),location);
   if(!site.blueprint&&v.score!==natural)action('用种子点数 '+natural+' 点',()=>set({score:natural}),false);
   if(site.blueprint)action('换一组材料',()=>set({seed:seed()}),false);
   else action('随机开一次',startRoll);
   if(site.blueprint)section('图纸与额外材料',note('使用对应钥匙可获得图纸。上面列出额外材料，改变随机种子可查看另一组结果。'));
   else if(!site.guild)lead.children[1].append(note(site.tier===5?'神铸固定单骰 · 17–19 点随机补缺神器，20 点自选缺位。':r.dice===2?'幸运之戒 · 双骰取高':'单骰开箱'));
   break;
  }
  case 'forge':{
   const [rank,level,gold,iron,runes,cores,,affixes]=row;
   const cap=v.rank>r.cap?'已按装备上限 '+r.cap+' 阶计算。':'装备最高 '+r.cap+' 阶。';
   title(equipmentArt(r.itemType),r.itemName+' · 从未强化升到 '+rank+' 阶',cap+'需要角色 '+level+' 级，可获得 '+affixes+' 条词缀'+outside(level)+'。投掷展示最后一阶的词条增幅。');
   action('模拟强化',startRoll);
   section('单独升到第 '+rank+' 阶需要什么？',pairs([['本阶金币',gold],['铁料',iron],['符文',runes],['核心',cores]]));
   section('每阶分别花多少金币？',note('点击任一阶查看升到这一阶的总消耗。'),
    bars(rows.map(([i,l,g],j)=>({label:'第 '+i+' 阶',amount:g,unit:' 金币',selected:j===picked,hint:'需要 '+l+' 级'})),
     Math.max(...rows.map(x=>x[2])),i=>set({rank:i+1})));
   break;
  }
  case 'combat':{
   const [,base,hit,hurt]=row;
   title('rpg-equipment-offhand','打出 '+f(hit)+' 点伤害，受到 '+f(hurt)+' 点伤害',
    '双方防御均为 '+f(v.rating)+'，状态减伤 '+v.guard+'%。武器穿透使对敌伤害增加 '+f(hit-base)+' 点。');
   section('同一击经过减免后还剩多少？',bars([
    {label:'基础伤害',amount:v.damage},{label:'不计穿透',amount:base},{label:'计入武器穿透',amount:hit,selected:true},{label:'玩家受到',amount:hurt}
   ].map(item=>({...item,unit:' 点',hint:'保留 '+pct(item.amount/v.damage)})),v.damage));
   break;
  }
  case 'skills':{
   const [rank,level]=row;
   const top=r.dealsDamage?' · 单体上限 '+f(row[3])+' 点':r.passive?' · 被动':' · 功能技能';
   title(r.skillArt,stat(0)+' '+rank+' 阶'+top,'技能解锁等级 '+level+' 级'+(r.dealsDamage?' · 强度 '+f(v.power)+' × 倍率 '+f(row[2])+' = '+f(row[3]):' · 本技能无需填写强度')+outside(level));
   section('本阶效果',note(r.effects[picked]));
   if(r.dealsDamage)section('各阶单体理论伤害',bars(rows.map(([i,l,,amount,cooldown],j)=>({
    label:i+' 阶',amount,unit:' 点',hint:'冷却 '+f(cooldown)+' 秒 · '+(typeof rows[j][7]==='number'?'最多 '+rows[j][7]+' 个目标':rows[j][7]),selected:j===picked})),
    Math.max(...rows.map(x=>x[3])),i=>set({rank:i+1})));
   else{
    const ranks=elem('div',null,'effect-list');
    rows.forEach(([rank,level],i)=>{
     const entry=button(null,()=>set({rank}));
     entry.append(elem('b',rank+' 阶 · '+level+' 级解锁'),elem('span',r.effects[i]));
     entry.setAttribute('aria-pressed',String(i===picked));
     ranks.append(entry);
    });
    section('逐阶效果',ranks);
   }
   break;
  }
  case 'growth':{
   const from=rows[v.level-1];
   title('rpg-attribute-strength',v.level+' 级 → '+v.target+' 级'+(v.target>r.levelCap?'（规划）':'')+(v.target<=v.level?' · 已达到该等级':' · 还需 '+f(stat(0))+' 经验'),
    '按当前等级击杀 '+v.enemy+' 级'+(v.elite?'精英怪':'普通怪')+'，每次获得 '+f(stat(1))+' 经验'+outside(Math.max(v.level,v.target,v.enemy)));
   section('当前与目标对比',tableView(['成长项目','当前 '+v.level+' 级','目标 '+v.target+' 级'],[
    [decorate(elem('span','属性点'),'strength'),from[3],row[3]],[decorate(elem('span','可开孔数'),'drill'),from[4],row[4]],
    ['同级普通怪经验',from[6],row[6]],['宝石等级上限',decorate(elem('span',from[5]),'tier-'+from[5]),decorate(elem('span',row[5]),'tier-'+row[5])],[decorate(elem('span','累计经验'),'xp'),from[1],row[1]]
   ]),note('经验立即结算，主动巡猎可持续升级。挂机另有每日额度和衰减。'));
   break;
  }
  case 'boss-chests':{
   const names=['普通','困难','史诗'];
   title('icon:box',names[v.difficulty]+'首领 · 第 '+v.chapter+' 章','每战必掉武器宝箱，另外两类分别判定。');
   section('每次击败后获得宝箱的概率',tabs(names.map((n,i)=>[i,n]),v.difficulty,difficulty=>set({difficulty})),
    pairs(rows.map(([type,miss])=>[type+'宝箱',(100-parseInt(miss))+'%'])));
   break;
  }
  case 'economy':{
   const [chapter,main,boss,fixed,explore,total,status]=row;
   title('rpg-coin-v2','第 '+chapter+' 章 · 已计入预算的 '+(stat(1)?pct(total/stat(1)):'0%'),
    status+' · 探索完成 '+v.share+'%，还有 '+f(explore-stat(2))+' 探索金币未计入。');
   section('金币从哪里来？',tabs([0,50,100].map(n=>[n,'探索 '+n+'%']),v.share,share=>set({share})),
    bars([['主线',main],['首领',boss],['固定奖励',fixed],['探索奖励',stat(2)]].map(([label,amount])=>({
     label,amount,unit:' 金币',hint:'占收入 '+(total?pct(amount/total):'0%')})),total));
   break;
  }
  case 'maps':{
   const total=rows.filter(r=>r[0]==='交互').length;
   title('icon:map',r.areaName+' · '+v.area,rows.length?'共 '+rows.length+' 处配置，其中 '+total+' 处归入交互点，宝箱和建筑单列。点击类型筛选下方列表。':'此地点暂无资源配置。');
   section('地点与坐标',maps(r,open));
   break;
  }
  case 'pets':{
   title('rpg-attribute-intellect',v.books+' 本手册 · 从 1 阶升至 '+v.rank+' 阶',
    '伙伴等级影响成长和晋升门槛。研究费用由手册数量和目标阶数决定。');
   section('研究每一阶要花多少？',bars(rows.map(([i,gold,essence],j)=>({label:i+' 阶',amount:gold,unit:' 金币',hint:essence+' 份精华',hintArt:'essence',selected:picked===j})),
    Math.max(...rows.map(x=>x[1])),i=>set({rank:i+1})));
   section('晋升还需满足哪些条件？',tableView(['品质','等级门槛','所需羁绊','金币','精华'],r.promotions.map(p=>[
    p.quality,p.level+' 级'+(v.level>=p.level?' · 已达到':' · 未达到'),p.bond,p.gold,p.essence])));
   break;
  }
  case 'proposal':{
   title(chestArt(v.tier),r.name+' · '+v.score+' 点获得 '+row[1],
    (r.dice===1?'单骰结算。':'双骰取高。')+'最终掷出 '+v.score+' 点的概率为 '+pct(r.odds[picked].p)+'，每箱平均 '+f(r.meanGold)+' 金币。');
   action('模拟开箱',startRoll);
   const gems=row.slice(3,8).flatMap((n,i)=>n?[[i+1+' 级宝石',n+' 颗']]:[]);
   section('这次开箱获得什么？',pairs([...gems,...materialNames.map((name,i)=>[name,row[8+i]])]));
   section('对比不同点数',tabs([1,5,10,15,20].map(n=>[n,n+' 点']),v.score,score=>set({score})),
    note('切换点数会改变本次奖励。平均宝石数量和神器概率由箱阶及掷骰规则决定。'));
   break;
  }
  case 'simulation':{
   const n=Math.round(parseFloat(stat(1))*r.trials/100);
   title('tier-5',r.trials+' 次模拟中，'+n+' 次在 100 天内完成',
    '目标是全身镶满 5 级宝石。每次最多计算 '+r.limit+' 天，参数相同时结果可复现。');
   section('到这一天，有多少次已经达成？',bars(rows.map(([day,ratio])=>({
    label:'第 '+day+' 天',amount:parseFloat(ratio),unit:'%',hint:Math.round(parseFloat(ratio)*r.trials/100)+' / '+r.trials+' 次',selected:day===100})),100),
    note('半数达成用时指累计有一半模拟完成目标的那一天。'));
   break;
  }
 }
 headline.append(lead);
 // An actual chest draw shows its rewards on the dice panel. Keep the icon strip for previews only.
 const chestDraw=id==='chest'&&!r.site.blueprint&&!!v.faces;
 if(!chestDraw)headline.append(summary);
 if(id==='chest'&&!r.site.blueprint&&!chestDraw){
  const reward=r.rewards[picked];
  const slot=(key,label,value)=>{
   const tile=elem('div',null,'stat');
   tile.append(resource(key),elem('p',label),elem('strong',value));
   return tile;
  };
  summary.classList.add('chest-preview');
  summary.dataset.quality=row[3];
  summary.replaceChildren(summary.firstChild,slot('rank',reward.chooseItem?(row[3]==='神器'?'自选缺位':'自选部位'):row[3]==='神器'?'随机补缺':'随机装备',row[3]));
  for(const [i,n] of reward.gems.entries())if(n)summary.append(slot('tier-'+(i+1),(i+1)+' 级宝石','× '+n));
  for(const [i,name] of materialNames.entries())if(row[5+i])summary.append(slot(labelArt(name),name,'× '+f(row[5+i])));
  if(reward.chooseGem)lead.children[1].append(note('可为其中一颗最高级宝石自选属性。'));
 }
 const table=comparisonTable(id,r);
 const source=note('数据来源　'+area.dataset.source);
 source.classList.add('plan-source');
 const content=[headline,host,body,note(r.note)];
 if(table){
  const more=details(lookup[id],table);
  more.classList.add('plan-details');
  more.open=area.querySelector('.plan-details')?.open??true;
  content.push(more);
 }
 area.replaceChildren(...content,source);
 const trigger=lead.querySelector('.primary');
 if(id==='bounty'){
  const hit=r.sample?.rolls[0]?.score;
  return {host,trigger,pendingRoll(active){
   if(hit)table.querySelector('tbody').rows[hit-1].classList.toggle('picked',!active);
  }};
 }
 if(!['chest','proposal'].includes(id)||r.site?.blueprint)return {host,trigger};
 // Preserve the chest location and rules while the result is still private.
 const copy=chestDraw?lead.querySelector('h2'):lead.children[1];
 const pending=chestDraw?elem('h2',(r.site.guild?'行会 · ':'')+r.site.name+' · 投掷中'):elem('div');
 if(!chestDraw)pending.append(elem('h2',r.name),note('骰子停稳后显示装备和奖励。'));
 const secondary=lead.querySelector('button:not(.primary)');
 function pendingRoll(active){
  if(active){
   copy.replaceWith(pending);
   summary.remove();
  }else{
   pending.replaceWith(copy);
   if(id==='proposal')headline.append(summary);
  }
  if(secondary)secondary.hidden=active;
  body.hidden=active;
  table.querySelector('tbody').rows[picked].classList.toggle('picked',!active);
 }
 return {host,trigger,pendingRoll};
}
