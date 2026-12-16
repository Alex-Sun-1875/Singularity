import {$,elem,button,details,format as f,setChestOptions,showBountyChapter} from './ui.mjs?v=__REVISION__';
import {decorate,chestArt,equipmentArt} from './resources.mjs?v=__REVISION__';
import {dice} from './dice.mjs?v=__REVISION__';
import {mountRoll} from './roll.mjs?v=__REVISION__';
import {rollModel} from './roll-models.mjs?v=__REVISION__';

const units={gems:'次',bounty:'单',forge:'件',chest:'箱',proposal:'箱'};
const actions={gems:'合成',bounty:'交付',forge:'强化',chest:'开启',proposal:'开启'};
const materialNames=['铁料','符文','核心','生命药水'];
const tag=(image,value)=>decorate(elem('span',value),image);
const materials=counts=>counts.flatMap((n,i)=>n?[tag(['iron','rune','core','health'][i],materialNames[i]+' × '+f(n))]:[]);
const gem=(tier,n)=>tag('tier-'+tier,tier+' 级宝石 × '+f(n));
const gold=n=>tag('gold',f(n)+' 金币');
const pct=(n,count)=>f(+(100*n/count).toFixed(2))+'%';

function plan(id,v,r,count){
 const {site,recipe}=r;
 switch(id){
  case 'bounty':return ['gold',v.days+' 天 × 每天 '+count/v.days+' 单',
   r.terms+'。'+(r.legend?'传奇悬赏每日限 1 单。':'')+(r.dice>1?'每单 '+r.dice+' 骰取高。':'每单掷一次。')+'附加箱单独统计，不计箱内奖励。',
   [tag('gold','预计收入 '+f(+(count*r.averageGold).toFixed(2))+' 金币'),tag('gem',f(count)+' 颗宝石'),tag('drill','开孔材料 × '+f(count))]];
  case 'gems':return ['tier-'+recipe.tier,recipe.attribute+' · '+(recipe.tier-1)+' 级合成 '+recipe.tier+' 级',
   '每次消耗 '+recipe.inputGems+' 颗材料和 '+f(recipe.fee)+' 金币，失败照扣。20 点获得 '+r.outcomes[19].tier+' 级宝石 × '+r.outcomes[19].count+'。',
   [gem(recipe.tier-1,count*recipe.inputGems),tag('gold','总工费 '+f(count*recipe.fee)+' 金币')]];
  case 'forge':return [equipmentArt(r.itemType),r.itemName+' · 每件从 0 阶升到 '+(r.picked+1)+' 阶',
   '消耗按全部阶数累计，点数和词条只统计最后一阶。'+(v.rank>r.cap?'已按装备上限计算。':''),
   [gold(count*r.stats[0][1]),...materials(r.stats.slice(1).map(s=>s[1]*count))]];
  case 'chest':return [chestArt(site.tier),(site.guild?'行会':site.area)+' · '+site.name,
   site.blueprint?'每箱使用对应钥匙，统计图纸以外的额外材料。':(r.dice>1?'双骰取高。':'每箱独立投一枚骰子。')+'不计重复折算。'+(site.guild?'按全装备池试算。':''),
   site.blueprint?[]:qualityRange(r.rows,3)];
  case 'proposal':return [chestArt(v.tier),r.name+' · V5.2',r.dice===2?'每箱双骰取高。':'每箱独立掷一次。',qualityRange(r.rows,1)];
 }
}
function qualityRange(rows,key){
 const groups=new Map();
 for(const row of rows){
  const name=row[key].split(' · ')[0];
  groups.set(name,1+(groups.get(name)||0));
 }
 return [...groups].map(([name,n])=>tag('rank',name+' '+n+' 个点数'));
}
function winnings(id,result){
 const t=result.totals,lines=[];
 if(id==='gems')lines.push(tag('success','成功 '+f(t.successes)+' 次'),tag('failure','失败 '+f(t.failures)+' 次'),tag('die','其中满点 '+f(t.fullRolls)+' 次'));
 if(id==='forge')lines.push(tag('rank','新增词条 '+f(result.records.filter(r=>r.added).length)+' 件'),tag('power','增强词条 '+f(result.records.filter(r=>!r.added).length)+' 件'));
 if(t.gold)lines.push(gold(t.gold));
 if(t.equipment)lines.push(tag('gift','装备 × '+f(t.equipment)));
 for(const [tier,n] of Object.entries(t.gems))lines.push(gem(tier,n));
 if(id==='gems'&&!Object.keys(t.gems).length)lines.push(tag('gem','未获得宝石'));
 if(t.drills)lines.push(tag('drill','开孔材料 × '+f(t.drills)),tag(chestArt(3),'附加箱 × '+f(t.boxes)));
 lines.push(...materials(t.materials));
 return lines;
}
const groupTitles={gems:'合成结果',chest:'装备品质',proposal:'装备品质',forge:'最后一阶词条',bounty:'附加箱种类'};
const kinds={failed:'合成失败',normal:'普通成功',jump:'满点跳级',capped:'满点触顶'};
function distribution(id,{count,histogram,totals}){
 const box=elem('section',null,'batch-chart');
 if(!histogram.length)return box;
 const groups=elem('div',null,'batch-groups');
 for(const [key,n] of Object.entries(totals.groups).sort((a,b)=>b[1]-a[1])){
  const item=elem('div'),name=id==='gems'?kinds[key]:key;
  item.style.setProperty('--rate',n/count*100+'%');
  item.append(elem('span',name),elem('b',f(n)+(id==='bounty'?' 箱':' '+units[id])),elem('small',pct(n,count)));
  groups.append(item);
 }
 if(groups.childElementCount)box.append(elem('h3',groupTitles[id]+(id==='bounty'?' · 占全部交单的比例':'')),groups);
 const head=elem('div',null,'row'),bars=elem('div',null,'batch-bars'),max=Math.max(...histogram);
 head.append(elem('h3','点数分布'),elem('small','共 '+f(count)+' 次结算 · 柱上为命中次数'));
 histogram.forEach((n,i)=>{
  const col=elem('div'),meter=elem('span');
  col.title=(i+1)+' 点 · '+n+' 次 · '+pct(n,count);
  col.setAttribute('aria-label',col.title);
  meter.style.height=n/max*100+'%';
  col.append(elem('b',f(n)),meter,elem('small',String(i+1)));
  bars.append(col);
 });
 box.append(head,bars);
 return box;
}

function historyView(id,result,inspect){
 const size=10,{records,count}=result;
 const history=details('逐条记录 · '+f(count)+' '+units[id]);
 history.classList.add('batch-history');
 history.open=true;
 const list=elem('div',null,'roll-records'),pages=elem('div',null,'roll-pages');
 const prev=button('上一页',()=>draw(page-1)),next=button('下一页',()=>draw(page+1)),info=elem('span');
 let page=0;
 pages.append(prev,info,next);pages.hidden=count<=size;
 function draw(p){
  page=p;list.replaceChildren();
  const start=p*size;
  for(let i=start;i<Math.min(start+size,count);i++){
   const r=records[i],entry=r.score?button(null,()=>inspect(i)):elem('div',null,'key-reward');
   entry.append(elem('small','第 '+f(i+1)+' '+units[id]));
   if(r.score)entry.append(elem('b',r.score+' 点'));
   if(id==='gems')entry.append(r.count?gem(r.tier,r.count):tag('failure','失败'));
   else if(id==='forge')entry.append(elem('span',r.stat+' '+r.gain));
   else if(id==='bounty')entry.append(gold(r.gold),gem(r.tier,1),elem('small',r.box==='—'?'无附加箱':r.box+'宝箱'));
   else if(r.score)entry.append(tag('rank',r.quality),gold(r.gold));
   else entry.append(...materials(r.materials));
   list.append(entry);
  }
  prev.disabled=!p;next.disabled=start+size>=count;
  info.textContent=f(p+1)+' / '+f(Math.ceil(count/size))+' 页';
 }
 draw(0);
 if(result.histogram.length)history.append(elem('p','点选一条记录，查看该次点数和奖励。','explain'));
 history.append(list,pages);
 return history;
}

export function mountBatch({p,rules,values:v,field,icon,warn,chestField,chestSource,refresh,onExport}){
 const id=p.id,unit=units[id],bounty=id==='bounty',inputs=$('inputs'),area=$('result');
 const setup=elem('section',null,'forecast batch-setup'),lead=elem('div',null,'lead'),copy=elem('div'),badge=elem('div',null,'emblem');
 const run=button(null,simulate,'primary'),budget=elem('div',null,'batch-items'),output=elem('div');
 const presets=elem('div',null,'batch-presets'),controls={};
 let player,base,count;
 const dispose=()=>{player?.dispose();player=null;};
 function edit(key,value){
  v[key]=value;delete v.seed;
  if(key==='id'&&id==='chest')return refresh();
  update();
 }
 if(id==='chest'){
  v.id??=p.fields[0].value;
  chestSource(p,v,value=>edit('id',value));
 }
 const fields=p.fields.filter(f=>!['score','seed'].includes(f.key));
 if(!bounty&&id!=='gems')fields.push({key:'n',label:id==='forge'?'装备件数':'开箱数量',value:10,min:1,max:1000});
 for(let entry of fields){
  if(id==='chest')entry=chestField(entry,v.id);
  if(!entry)continue;
  const {key,value,options,min,max}=entry;
  if(v[key]==null||Number.isNaN(v[key])||v[key]<min||v[key]>max||options&&!options.some(([k])=>v[key]===k))v[key]=value;
  controls[key]=field({...entry,value:v[key]},val=>edit(key,val));
 }
 const amount=bounty?'days':'n';
 for(const n of bounty?[1,7,30]:[10,100,1000]){
  const b=button(f(n)+' '+(bounty?'天':unit),()=>{controls[amount].value=n;edit(amount,n);});
  b.value=n;presets.append(b);
 }
 inputs.append(presets);
 lead.append(badge,copy,run);setup.append(lead,budget);area.append(setup,output);
 function update(){
  dispose();warn();onExport();output.replaceChildren();
  run.disabled=false;
  for(const b of presets.children)b.setAttribute('aria-pressed',String(+b.value===v[amount]));
  if(bounty)controls.orders.disabled=false;
  if(id==='chest')controls.level.disabled=false;
  const invalid=inputs.querySelector(':invalid');
  if(invalid){
   setup.hidden=true;
   return warn('「'+invalid.parentElement.firstChild.textContent+'」请填 '+invalid.min+' 到 '+f(+invalid.max)+' 之间的整数。');
  }
  setup.hidden=false;
  try{
   if(id==='proposal')setChestOptions(inputs,v);
   base=p.calculate({...v,seed:id==='chest'?42:undefined,score:1});
   if(id==='gems'){
    for(const option of controls.tier.options)option.disabled=+option.value>v.cap;
    controls.tier.value=v.tier=base.recipe.tier;
   }
   if(id==='chest')controls.level.disabled=base.site.blueprint;
   if(bounty){
    showBountyChapter(inputs,v,base);
    controls.orders.disabled=base.legend;
    controls.orders.value=base.legend?1:v.orders;
   }
   count=bounty?base.count:v.n;
   const [image,title,hint,items]=plan(id,v,base,count);
   badge.replaceChildren();decorate(badge,image);
   copy.replaceChildren(elem('h2',title),elem('p',hint,'explain'));
   budget.replaceChildren(elem('b',bounty?'预计收获':base.site||id==='proposal'?'可得品质':'合计消耗'),...items);
   budget.hidden=!items.length;
   run.replaceChildren(icon('trend'),'模拟'+actions[id]+' '+f(count)+' '+unit);
   if(v.seed!=null)show(rules.batchSamples(id,v,v.seed));
  }catch(error){warn(error.message);run.disabled=true;}
 }
 function simulate(){
  dispose();warn();onExport();output.replaceChildren();
  const seed=1+Math.floor(Math.random()*2147483646);
  let result;
  try{result=rules.batchSamples(id,v,seed);}catch(error){warn(error.message);return;}
  const finish=()=>{dispose();v.seed=seed;show(result);};
  if(!result.histogram.length)return finish();
  run.disabled=true;
  const panel=elem('section',null,'roll-panel batch-pending'),report=elem('div',null,'roll-report'),stage=elem('div',null,'roll-stage');
  const die=elem('button',null,'roll-die'),skip=elem('button',null,'roll-skip'),verdict=elem('div',null,'roll-verdict');
  die.dataset.label='批量模拟';
  verdict.append(elem('h3','正在模拟 '+f(count)+' '+unit),skip);
  stage.append(die,verdict);report.append(stage);panel.append(report);output.append(panel);
  player=dice(die,skip,finish,base.legend);player.play(result.records[0].faces,true);
  panel.scrollIntoView({block:'nearest'});
 }
 function show(result){
  run.disabled=false;
  run.replaceChildren(icon('trend'),'再模拟 '+f(count)+' '+unit);
  onExport(bounty?{...v,chapter:base.chapter,orders:count/v.days}:{...v},result);
  const panel=elem('section',null,'batch-results'),items=elem('div',null,'batch-items'),detail=elem('section',null,'batch-detail');
  items.append(...winnings(id,result));
  panel.append(elem('h2','本批'+actions[id]+' '+f(count)+' '+unit+(base.site?.blueprint?' · 额外材料':'')),items,distribution(id,result),historyView(id,result,inspect));
  output.replaceChildren(panel,detail);
  function inspect(i){
   const record=result.records[i];
   const trial=rules.trialInputs(id,v,record.seed??result.seed);
   const r=id==='gems'?{...base,simulation:{scores:[record.score]}}:
    bounty?{...base,sample:{rolls:[{first:record.faces,score:record.score}]}}:p.calculate(trial);
   const host=elem('div'),back=button('返回批量结果',()=>{
    dispose();detail.replaceChildren();panel.hidden=false;
    panel.querySelector('details').scrollIntoView({block:'nearest'});
   });
   const head=elem('div',null,'row');
   head.append(elem('h3','第 '+f(i+1)+' '+unit+' · 记录详情'),back);
   panel.hidden=true;detail.replaceChildren(head,host);
   player=mountRoll(host,rollModel(id,r,trial),false,()=>{});
   head.scrollIntoView({block:'start'});
  }
 }
 update();
 return {dispose};
}
