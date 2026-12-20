import {decorate,labelArt} from './resources.mjs?v=__REVISION__';
import {$,button,elem,tableView,format,details,tabs} from './ui.mjs?v=__REVISION__';

export const tableNames={bounty:'悬赏点数',guild:'悬赏宝箱',contract:'悬赏规则',chapter:'章节预算',chest:'宝箱基础奖励',quality:'宝箱点数奖励',gem:'宝石等级',synthesis:'合成点数',shop:'商店与配方',forge:'强化消耗',rank:'强化阶数'};
export const columns={id:'编号',stoneCap:'宝石上限',base:'1～10 点颗数',bonus:'11～19 点颗数',perfect:'满点颗数',level:'等级',dailyLimit:'每日上限',chapterBonus:'章节加成',criticalMultiplier:'满点倍率',unlock:'开放等级',gold:'金币',iron:'铁料',runes:'符文',cores:'核心',potions:'药水',guildGold:'行会基数',lowGems:'低阶颗数',midGems:'本阶颗数',highGems:'上阶颗数',premium:'高等级进阶颗数',guildIron:'行会废铁',guildRunes:'行会符纹',guildCores:'行会核心',divineGold:'神铸基础金',choice:'选择权',units:'单位数',levels:'提升等级',cappedGems:'超上限时颗数',gemCap:'宝石上限',tier:'箱阶',high:'点数上界',grade:'品质',total:'总预算',ordinaryGold:'普通击杀',one:'Ⅰ 级',two:'Ⅱ 级',three:'Ⅲ 级',four:'Ⅳ 级',five:'Ⅴ 级',socketLevel:'开孔等级',drillCost:'开孔消耗',price:'价格',tradeLevel:'交易等级',chapter:'交易章节',fee:'合成费',endStep:'末步骤',drills:'开孔材料',inputGems:'合成颗数',health:'生命药水',resource:'资源药水'};
Object.assign(tableNames,{welcome:'启程赠礼',spirit:'灵兽合成'});
Object.assign(columns,{stoneBoxes:'灵石宝箱数量',spiritBoxes:'灵宠宝箱数量',fragmentGoal:'每星所需碎片',boxHigh:'碎片数量骰上限',ordinaryHigh:'灵宠交单点数上限',standbyBase:'备战基础加成（万分比）'});
export const help={
 welcome:'首次启程时一次发放。1～5 行对应普通、精良、稀有、史诗、神铸，各档分别保存。开箱奖励使用悬赏宝箱表。',
 spirit:'编号依次对应灵兽、珍兽、玄兽、圣兽、神兽。合成即一星，每次升星与合成消耗相同，从零到五星共需合成用量的 5 倍。',
 bounty:'普通悬赏、传奇悬赏各一行。Ⅰ～Ⅴ 对应普通至神铸箱的点数上界。0 表示跳过，最高档填 20。',
 guild:'普通至神铸各一行。灵石按列配置品级上限和颗数。灵宠碎片品质等于宝箱档位，同品质随机，按点数给 1～5 片。灵宝使用宝箱点数表的武器品质。',
 contract:'每日上限控制可交单数。章节加成按超过第 1 章的章数累加，掷出 20 点再乘满点倍率。',
 chapter:'每行对应一章。总预算分配给主线、首领、固定和探索奖励，普通击杀另计。',
 chest:'前四阶按点数加成。地图金币基数乘章节，神铸只将这一项加到专表金币上。行会用独立基数。',
 quality:'每档包含上界点数，地图与行会各用一组材料。神铸高等级进阶颗数表示 48 级起四级与五级宝石合计。',
 gem:'每行对应一级宝石。合成费指从本级升到下一级的单次工费。开孔消耗按标准部位计算。',
 synthesis:'点数上界包含该点。提升 0 级表示失败，提升 1 级为普通成功，20 点提升 2 级。超过上限时按最后一列发放上限等级的宝石。',
 shop:'药水与开孔材料列填金币单价。合成颗数是每次消耗的低级宝石数量，每颗固定为 5 单位。',
 forge:'每行是一小步的消耗。每阶包含哪些步骤由「强化阶数」的末步骤决定。',
 rank:'每行对应一阶。末步骤是本阶最后一个消耗步骤的编号，从上一阶的末步骤之后开始累计。'
};
const groups={achievements:'成就',automation:'悬赏与挂机',campaign:'战役',chapters:'章节与首领',cinematics:'过场',combat:'战斗与技能',crafting:'打造',economy:'经济',equipment:'装备',gems:'宝石',journey:'任务',pets:'宠物',progression:'成长',tables:'数值配表',trading:'商店',treasure:'宝箱与寻宝',world:'世界与地图'};
const labels={...columns,essence:'精华',bond:'所需羁绊',healthPotions:'生命药水',resourceCost:'资源消耗',name:'名称',type:'类型',quality:'品质',requiredLevel:'需求等级',hp:'生命',damage:'伤害',description:'说明',power:'攻击力',armor:'护甲',slot:'部位',title:'标题',area:'地点',kind:'种类',x:'横坐标 X',z:'纵坐标 Z',rank:'阶数',cost:'消耗',price:'价格',attack:'攻击',enabled:'启用',amount:'数量',stat:'属性',value:'数值',source:'来源',hidden:'隐藏',at:'坐标',maxHp:'生命上限',criticalChance:'暴击率',criticalDamage:'暴击伤害',role:'定位'};
const names={EQUIPMENT:'装备清单',AREAS:'地图地点',CHESTS:'宝箱位置',COMBAT_SKILL_LIST:'战斗技能清单',PET_SPECIES:'伙伴种类',CAMPAIGN_PHASES:'章节开放与等级',STORY_REVISIONS:'剧情版本',ACHIEVEMENTS:'成就清单'};
const plain=v=>v===true?'是':v===false?'否':typeof v==='number'?String(v):v??'—';
const nested=value=>value!==null&&typeof value==='object';
function valueView(value,term){
 if(!nested(value))return plain(value);
 const list=Object.entries(value);
 if(list.length<=6&&list.every(([,v])=>!nested(v)))return list.map(([k,v])=>(Array.isArray(value)?'':(labels[k]||k)+' ')+plain(v)).join('、')||'—';
 const more=details('展开 '+list.length+' 项');
 more.ontoggle=()=>{
  if(more.open&&!more.querySelector('dl'))more.append(properties(value,term));
 };
 return more;
}
function properties(obj,term){
 const list=elem('dl',null,'properties');
 for(const [key,value] of Object.entries(obj)){
  const line=elem('div'),desc=elem('dd');
  line.append(decorate(elem('dt',labels[key]||key),labelArt(labels[key])));
  desc.append(valueView(value,term));
  if(term&&[key,labels[key],nested(value)?null:value].some(v=>String(v??'').toLowerCase().includes(term)))line.className='match';
  line.append(desc);list.append(line);
 }
 return list;
}
function records(entry,term){
 const host=elem('div',null,'records'),{value,table}=entry;
 if(!nested(value)){host.append(elem('strong',plain(value)));return host;}
 if(!Array.isArray(value)&&Object.keys(value).length<20&&!Object.values(value).every(nested)){
  host.append(properties(value,term));return host;
 }
 const all=Object.entries(value),matches=term?all.filter(([k,v])=>(k+' '+JSON.stringify(v)).toLowerCase().includes(term)):[];
 const items=matches.length?matches:all;
 const size=10;
 let page=0;
 const controls=elem('div',null,'row'),content=elem('div');
 function draw(){
  const start=page*size,slice=items.slice(start,start+size);
  controls.replaceChildren(elem('small',items.length?'显示第 '+(start+1)+'–'+(start+slice.length)+' 项，共 '+format(items.length)+' 项':'此配置为空'));
  if(items.length>size){
   const prev=button('上一页',()=>{page--;draw();}),next=button('下一页',()=>{page++;draw();});
   prev.disabled=!page;next.disabled=start+size>=items.length;
   const pager=elem('div',null,'actions');pager.append(prev,next);controls.append(pager);
  }
  content.replaceChildren();
  if(table){
   const keys=Object.keys(value[0]);
   content.append(tableView(keys.map(k=>labels[k]||k),slice.map(([,v])=>keys.map(k=>k.endsWith('Chance')?format(v[k]*100)+'%':plain(v[k])))));
  }else{
   for(const [k,v] of slice){
    if(!nested(v)){
     const row=elem('div',null,'property');
     row.append(decorate(elem('b',Array.isArray(value)?'第 '+(+k+1)+' 项':labels[k]||k),labelArt(labels[k])),elem('span',plain(v)));
     content.append(row);continue;
    }
    const name=v.name||v.title||v.label||v.id||(!Array.isArray(value)?k:'第 '+(+k+1)+' 项');
    const detail=details(String(name)+(v.id&&name!==v.id?' · '+v.id:''));
    detail.ontoggle=()=>{if(detail.open&&!detail.querySelector('dl'))detail.append(properties(v,term));};
    detail.open=slice.length===1;
    content.append(detail);
   }
  }
 }
 host.append(controls,content);draw();return host;
}

export function catalog({rules,field,onExport,onEdit,state}){
 const all=[];
 for(const [file,values] of Object.entries(rules.catalog)){
  for(const [name,raw] of Object.entries(values)){
   if(raw===undefined||typeof raw==='function')continue;
   const data=JSON.stringify(raw,(_,v)=>v instanceof Set?[...v]:v instanceof Map?Object.fromEntries(v):v,2);
   if(data===undefined)continue;
   const group=file.split('/')[0],table=group==='tables'?name.replace(/_ROWS$/,'').toLowerCase():null;
   const title=tableNames[table]||names[name]||groups[group]||group;
   const aliases=[...new Set(Array.from(data.matchAll(/"([a-zA-Z]+)"\s*:/g),m=>labels[m[1]]).filter(Boolean))];
   all.push({file,name,data,group,table,title,search:(title+' '+(groups[group]||group)+' '+file+' '+name+' '+aliases.join(' ')+' '+data).toLowerCase()});
  }
 }
 all.sort((a,b)=>Number(!!b.table)-Number(!!a.table));
 const group=field({key:'group',label:'数据分类',options:[['','全部系统'],...[...new Set(all.map(a=>a.group))].sort().map(k=>[k,groups[k]||k])],value:state.group||''},refresh);
 const search=elem('input');search.type='search';search.placeholder='例如 宝石、攻击力、DG_A01';search.oninput=refresh;
 search.value=state.term||'';
 const label=elem('label','全文搜索','wide');label.append(search);$('inputs').append(label);
 const result=elem('select'),select=elem('label','匹配的配置','wide');select.append(result);$('inputs').append(select);
 const links=elem('div'),display=elem('section',null,'lookup');
 $('result').append(links,display);
 let found=[];
 function show(){
  const entry=found[result.selectedIndex];
  display.replaceChildren();
  result.disabled=!entry;
  if(!entry){
   onExport(null);
   display.append(elem('h2','没有找到匹配的配置'),elem('p','试试更短的关键词，或切换到全部系统。','note'),button('清空筛选',()=>{group.value='';search.value='';refresh();}));
   return;
  }
  const value=JSON.parse(entry.data),head=elem('div',null,'row');
  state.key=entry.file+'/'+entry.name;
  onExport({source:entry.file,name:entry.name,value});
  head.append(elem('h2',entry.title),elem('small','匹配 '+found.length+' / '+all.length+' 项'));
  if(entry.table)head.append(button('到沙盒调整',()=>onEdit(entry.table)));
  display.append(head,elem('p',help[entry.table]||entry.name,'explain'),records({...entry,value},search.value.trim().toLowerCase()));
  const raw=elem('pre'),box=elem('div',null,'inspect');
  const term=search.value.trim(),offset=term?entry.data.toLowerCase().indexOf(term.toLowerCase()):-1;
  const mark=elem('mark',entry.data.slice(offset,offset+term.length));
  if(offset>=0)raw.append(entry.data.slice(0,offset),mark,entry.data.slice(offset+term.length));
  else raw.textContent=entry.data;
  box.append(raw);
  const source=details('查看原始 JSON 和来源',elem('p','data/'+entry.file+' · '+entry.name,'note'),box);
  source.ontoggle=()=>{if(source.open&&offset>=0)box.scrollTop=mark.offsetTop-box.offsetTop-40;};
  display.append(source);
 }
 function refresh(){
  const term=search.value.trim().toLowerCase();
  found=all.filter(a=>(!group.value||group.value===a.group)&&(!term||a.search.includes(term)));
  if(state.term!==search.value||state.group!==group.value)state.key=null;
  state.term=search.value;state.group=group.value;
  result.replaceChildren(...found.map((a,i)=>new Option(a.title+' · '+a.name,i)));
  const saved=found.findIndex(a=>a.file+'/'+a.name===state.key);
  if(saved>=0)result.selectedIndex=saved;
  links.replaceChildren(tabs(['','宝石','宝箱','强化','悬赏','装备','技能'].map(s=>[s,s||'全部']),group.value?null:search.value,s=>{group.value='';search.value=s;refresh();}));
  show();
 }
 result.onchange=show;refresh();
}
