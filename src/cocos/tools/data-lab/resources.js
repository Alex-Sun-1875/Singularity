// Resource identity is independent of the displayed amount and of the exported numeric results.
const pictures={
 gold:'rpg-coin-v2',iron:'rpg-iron-v3',health:'health-bottle',potion:'focus-bottle',stamina:'rpg-attribute-strength',focus:'rpg-attribute-dexterity',mana:'rpg-family-thu-v3',
 hit:'rpg-stat-power-v3',armor:'rpg-stat-armor-v3',strength:'rpg-attribute-strength',bond:'rpg-attribute-vitality',
 xp:'rpg-stat-criticalChance-v3',rank:'rpg-forge-limit-v7',level:'rpg-forge-stage-v7',book:'rpg-attribute-intellect',
 gift:'rpg-equipment-source-v5',power:'rpg-family-thu-v3'
};
const paths={
 success:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM7 12l3.5 3.5L17 9',
 failure:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM8.5 8.5l7 7m0-7-7 7',
 timer:'M22 13A10 10 0 1 1 2 13a10 10 0 1 1 20 0ZM12 7v6l4 2M9 1h6',
 home:'M2 11 12 3 22 11M5 10v11h14V10M10 21v-7h4v7',
 door:'M3 21h18M6 21V4h12v17M6 4l8-2v20l-8-1M11 12v1',
 target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 2v5m0 10v5M2 12h5m10 0h5M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0Z',
 calendar:'M3 5h18v16H3ZM3 10h18M8 3v4m8-4v4M7 14h1m3 0h1m3 0h1m-9 3h1m3 0h1',
 gem:'M2 9 7 4H17L22 9 12 21 2 9ZM2 9H22M12 21 8 9 11 4M12 21 16 9 13 4',
 die:'M12 2 22 8 22 17 12 22 2 17 2 8ZM12 2 6 15 18 15ZM2 8 6 15 12 22 18 15 22 8'
};
const materials=new Set(['rune','core','drill','essence']);
export const chestArt=tier=>'chest'+['','-bronze','-silver','','-dragon','-divine'][tier]+'-closed';
export const guildChestArt=name=>chestArt(['','普通','精良','稀有','史诗','神铸'].indexOf(name));
export const equipmentArt=slot=>slot?'rpg-equipment-'+(slot.startsWith('ring')?'ring':slot):'gift';
export function gemSource(tier,stat){
 return './'+stat+'-'+tier+'.png?v=__REVISION__';
}
export function artSource(name){
 const tier=/^tier-([1-5])$/.exec(name);
 if(tier)return gemSource(tier[1],document.querySelector('#inputs [name=stat]')?.value||'power');
 return './'+name+'.png?v=__REVISION__';
}
export function picture(key){
 const ns='http://www.w3.org/2000/svg';
 let image;
 if(materials.has(key)||Object.hasOwn(paths,key)){
  image=document.createElementNS(ns,'svg');
  const use=materials.has(key),shape=document.createElementNS(ns,use?'use':'path');
  image.setAttribute('viewBox',use?'0 0 48 48':'0 0 24 24');
  shape.setAttribute(use?'href':'d',use?'#lab-'+key:paths[key]);
  if(use)image.style.stroke='none';
  image.append(shape);
 }else{
  image=document.createElement('img');
  image.alt='';
  image.src=artSource(pictures[key]||key);
 }
 image.setAttribute('class','resource');
 image.setAttribute('aria-hidden','true');
 image.dataset.resource=key;
 return image;
}
const labels={
 '宝石颗数':'gem','灵兽品阶':'die','合成所需碎片':'essence',
 '点数':'die','掷出点数':'die','取值':'die','金币':'gold','价格':'gold','单次金币':'gold','单阶金币':'gold','合成费':'gold','消耗金币':'gold','商店价格':'gold','基础金币':'gold',
 '本阶金币':'gold','预计金币':'gold','累计金币':'gold','工费（金币）':'gold','主线':'gold','探索上限':'gold','固定':'gold',
 '普通击杀':'gold','预计总额':'gold','总预算':'gold','首领':'gold','铁料':'iron','符文':'rune','核心':'core',
 '药水':'health','生命药水':'health','资源药水':'potion','开孔材料':'drill','开孔消耗':'drill','精华':'essence',
 '累计精华':'essence','本阶精华':'essence','所需羁绊':'bond','宝石':'gem','宝石概率':'gem','宝石等级':'gem',
 '宝石上限':'gem','超上限时颗数':'gem','合成颗数':'gem','获得等级':'gem','获得颗数':'gem','可开孔数':'drill',
 '属性点':'strength','累计经验':'xp','下级经验':'xp','技能解锁等级':'level','等级门槛':'level','所需等级':'level','装备':'gift','装备概率':'gift',
 '装备品质':'rank','阶数':'rank','冷却（秒）':'timer','防御值':'armor','玩家承伤':'level','理论伤害':'hit','手册阶数':'book',
 'Ⅰ 级':'tier-1','Ⅱ 级':'tier-2','Ⅲ 级':'tier-3','Ⅳ 级':'tier-4','Ⅴ 级':'tier-5'
};
export function labelArt(name){
 if(['武器宝箱','灵石宝箱','灵宠宝箱'].includes(name))return chestArt({'武器宝箱':5,'灵石宝箱':3,'灵宠宝箱':4}[name]);
 const tier=/^([1-5]) 级宝石$/.exec(name);
 return tier?'tier-'+tier[1]:Object.hasOwn(labels,name)?labels[name]:null;
}
export function decorate(node,key){
 if(key)node.prepend(picture(key));
 return node;
}
export function statArt(id,result){
 switch(id){
  case 'welcome':return [chestArt(1),chestArt(5),'die','die'];
  case 'bounty':return ['gold',chestArt(1),chestArt(result.tiers.at(-1).tier),'drill'];
  case 'chest':{
   const {item,tier}=result.rewards[result.picked];
   return result.site.blueprint?['iron','rune','core','health']:['gold',equipmentArt(item),'rank',tier?'tier-'+tier:'gem'];
  }
  case 'gems':return ['tier-'+(result.recipe.tier-1),'gold','success','failure'];
  case 'forge':return ['gold','iron','rune','core'];
  case 'combat':return ['hit','level','rpg-equipment-sword','armor'];
  case 'skills':return result.passive?[result.skillArt,'book','level','rank']:[result.skillArt,result.resourceKind||'power','timer','target'];
  case 'growth':return ['xp','hit','calendar','strength'];
  case 'boss-chests':return ['hit',chestArt(3),'rank',chestArt(5)];
  case 'economy':return ['gold','gold','gold','gold'];
  case 'maps':return ['home','door','hit',chestArt(1)];
  case 'pets':return ['gold','essence','bond','rank'];
  case 'proposal':return ['gold','gem','gem','rank'];
  case 'simulation':return ['calendar','tier-5','calendar','calendar'];
 }
}
