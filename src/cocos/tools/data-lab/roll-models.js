import {elem,format as f} from './ui.mjs?v=__REVISION__';
import {decorate,equipmentArt,guildChestArt} from './resources.mjs?v=__REVISION__';

// A face describes a possible prize. Recorded draws are kept separate from previews.
const text=(value,art)=>decorate(elem('span',value),art);
const gold=n=>text(f(n)+' 金币','gold');
const gem=(tier,count=1)=>text(tier+'级 ×'+f(count),'tier-'+tier);
const materials=counts=>counts.flatMap((count,i)=>{
 const name=['铁料','符文','核心','生命药水'][i];
 return count?[text(name+' ×'+f(count),['iron','rune','core','health'][i])]:[];
});
function totals(title,items,extra){
 const box=elem('div',null,'roll-totals'),list=elem('div',null,'roll-prizes');
 list.append(...items);box.append(elem('p',title),list);
 if(extra)box.append(extra);
 return box;
}
function gems(r){
 const {simulation:s,outcomes}=r;
 return {
  label:r.recipe.attribute,count:s?.scores.length||0,
  faces:()=>[s.scores[0]],
  cell:i=>{
   const o=outcomes[i];
   return {kind:o.kind,lines:[o.count?gem(o.tier,o.count):text('失败')]};
  },
  result:i=>{
   const o=outcomes[i];
   return {kind:o.kind,name:{failed:'合成失败',normal:'普通成功',jump:'满点跳级',capped:'满点触顶'}[o.kind],
    prize:o.count?text(o.tier+' 级宝石 × '+o.count+' 颗','tier-'+o.tier):text('未获得宝石')};
  },
  summary(){
   const {tier,inputGems,fee}=r.recipe;
   return totals('本次消耗',[gem(tier-1,inputGems),gold(fee)],elem('small','成功或失败均扣除材料和工费'));
  }
 };
}
function bounty(r,v){
 const {sample:s,rows}=r;
 const box=i=>{
  const name=rows[i][6];
  return name==='—'?[]:[text(name+'箱',guildChestArt(name))];
 };
 return {
  label:'悬赏交差',dice:r.dice,legend:r.legend,ring:v.ring,count:s?.rolls.length||0,
  faces:()=>s.rolls[0].first,
  cell:i=>({lines:[gold(rows[i][2]),gem(rows[i][3]),...box(i)]}),
  common:[text('每单另得开孔材料 ×1','drill')],
  result:i=>({name:'交单完成',prize:gold(rows[i][2]),extra:gem(rows[i][3])}),
  summary:()=>totals('本单附加奖励',[text('开孔材料 ×1','drill'),...box(s.rolls[0].score-1)])
 };
}
function chest(r,v){
 if(r.site.blueprint)return;
 const {rows,rewards,site}=r;
 const loot=i=>rewards[i].gems.flatMap((n,tier)=>n?[gem(tier+1,n)]:[]);
 const extras=i=>{
  const gems=loot(i);
  return [gold(rows[i][1]),...gems,...materials(rows[i].slice(5))];
 };
 return {
  label:site.guild?'行会开箱':'地图开箱',dice:r.dice,ring:r.dice===2,count:v.faces?1:0,faces:()=>v.faces,
  cell:i=>{
   const quality=rows[i][3],name=(rewards[i].chooseItem?'自选':'')+quality;
   const lines=[text(name,'rank'),gold(rows[i][1])];
   lines.push(...loot(i));
   if(rewards[i].chooseGem)lines[1].append(' · 自选属性');
   return {quality,lines};
  },
  result:i=>({name:rows[i][3],prize:text(rows[i][2],equipmentArt(rewards[i].item))}),
  summary:()=>totals('随箱获得',extras(r.picked),rewards[r.picked].chooseGem?elem('small','可为其中一颗最高级宝石自选属性'):null)
 };
}
function proposal(r,v){
 const {rows}=r;
 const jewels=row=>row.slice(3,8).flatMap((n,i)=>n?[gem(i+1,n)]:[]);
 return {
  label:'宝箱收益',dice:r.dice,ring:r.dice===2,count:v.faces?1:0,faces:()=>v.faces,
  cell:i=>({quality:rows[i][1].split(' · ')[0],lines:[text(rows[i][1],'rank'),gold(rows[i][2]),...jewels(rows[i])]}),
  result:i=>({name:rows[i][1].split(' · ')[0],prize:gold(rows[i][2])}),
  summary:()=>totals(rows[r.picked][1],[...jewels(rows[r.picked]),...materials(rows[r.picked].slice(8))])
 };
}
function forge(r){
 const roll=r.enhancement;
 const row=r.rows[r.picked];
 return {
  label:'装备强化',count:roll?1:0,faces:()=>[roll.score],preview:r.preview,
  cell:(i,preview)=>{
   const {stat,gains}=preview||roll;
   return {lines:[text(stat,'rank'),text(gains[i])]};
  },
  result:i=>({name:(roll.added?'新增':'增强')+'词条',prize:text(roll.stat+' '+roll.gains[i],equipmentArt(r.itemType))}),
  summary:()=>totals('升至第 '+row[0]+' 阶 · 本阶消耗',[gold(row[2]),...materials(row.slice(3,6))])
 };
}
export function rollModel(id,r,v){
 switch(id){
  case 'gems':return gems(r);
  case 'bounty':return bounty(r,v);
  case 'chest':return chest(r,v);
  case 'proposal':return proposal(r,v);
  case 'forge':return forge(r);
 }
}
