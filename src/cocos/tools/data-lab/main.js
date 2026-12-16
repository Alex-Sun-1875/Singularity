import {baseline,createRules} from './rules.js?v=__REVISION__';

const $=id=>document.getElementById(id);
const elem=(tag,text,cls)=>{
 const e=document.createElement(tag);
 if(text!=null)e.textContent=text;
 if(cls)e.className=cls;
 return e;
};
const format=v=>typeof v==='number'?v.toLocaleString('zh-CN',{maximumFractionDigits:3}):v??'—';
const icons={
 dice:'M12 2 22 8 22 17 12 22 2 17 2 8ZM12 2 6 15 18 15ZM2 8 6 15 12 22 18 15 22 8',
 box:'M3 10V7Q3 4 6 4H18Q21 4 21 7V19H3ZM3 11H10M14 11H21M10 9H14V14H10ZM7 4V19M17 4V19',
 gem:'M2 9 7 4H17L22 9 12 21ZM2 9H22M12 21 8 9 11 4M12 21 16 9 13 4',
 forge:'M3 6H21L18 11 14 12 13 16 17 19H6L10 16 9 12Q4 12 3 6ZM5 19H19',
 swords:'M3 3 8 4 20 16 16 20 4 8ZM14 20 20 14M18 18 22 22M15 7 19 3H21V6L18 9M4 14 10 20M2 22 9 15',
 trend:'M3 3V21H22M6 16 11 10 14 13 21 5M16 5H21V10',
 coins:'M3 6C3 1 21 1 21 6S3 11 3 6V18C3 23 21 23 21 18V6M3 12C3 17 21 17 21 12',
 bolt:'M14 2 4 14H11L10 22 20 9H13Z',
 map:'M2 5 9 2 15 5 22 2V19L15 22 9 19 2 22ZM9 2V19M15 5V22',
 search:'M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10M16 16 22 22',
 table:'M3 4H21V20H3ZM3 10H21M9 10V20M15 10V20M3 15H21'
};
function icon(id){
 const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
 s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');p.setAttribute('d',icons[id]);s.append(p);return s;
}
const tableNames={bounty:'悬赏点数',contract:'悬赏规则',chapter:'章节预算',chest:'宝箱基础奖励',quality:'宝箱品质',gem:'宝石等级',synthesis:'合成点数',shop:'商店与配方',forge:'强化消耗',rank:'强化阶数'};
const groups={achievements:'成就',automation:'悬赏与挂机',campaign:'战役',chapters:'章节与首领',cinematics:'过场',combat:'战斗与技能',crafting:'打造',economy:'经济',equipment:'装备',gems:'宝石',journey:'任务',pets:'宠物',progression:'成长',tables:'数值配表',trading:'商店',treasure:'宝箱与寻宝',world:'世界与地图'};
const installed=createRules(baseline);
let tables=structuredClone(baseline),rules=installed,selected=location.hash.slice(1),exportValue,returnTo;
const related={bounty:'bounty',chest:'chest',gems:'gem',forge:'forge',growth:'gem',economy:'chapter',simulation:'synthesis'};
const params=new Map();
const panels=()=>[{id:'catalog',name:'配置查询',icon:'search',source:'data/'},{id:'editor',name:'配表沙盒',icon:'table',source:'data/tables/'},...rules.planners];
const active=()=>panels().find(p=>p.id===selected);
function warn(message=''){
 $('warning').hidden=!message;
 $('warning').textContent=message;
}
function download(value,name){
 const link=elem('a'),url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'}));
 link.href=url;link.download=name+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function field({key,label,value,options,min,max},onchange){
 const root=elem('label',label,options?.some(o=>o[1].length>16)?'wide':'');
 const input=elem(options?'select':'input');input.name=key;
 if(key==='mode')root.classList.add('strategy');
 if(options){
  for(const [v,text] of options)input.add(new Option(text,String(v)));
  input.value=String(value);
  input.onchange=()=>onchange(options[input.selectedIndex][0]);
 }else{
  input.type='number';input.min=min;input.max=max;input.step=1;input.required=true;input.value=value;
  input.oninput=()=>onchange(input.valueAsNumber);
 }
 root.append(input);$('inputs').append(root);return input;
}
function chart({title,values,unit='',highlight}){
 const pane=elem('section',null,'chart'),head=elem('div',title,'row'),bars=elem('div',null,'bars');
 head.append(elem('small','点数 1 – 20'));
 const max=Math.max(...values);
 values.forEach((v,i)=>{
  const bar=elem('div',null,'bar'+(highlight?.[i]?' highlight':''));
  const fill=elem('i');fill.style.height=(v/Math.max(max,.001)*94)+'px';
  bar.title=(i+1)+' 点 · '+format(v)+unit;
  bar.append(elem('b',format(v)+unit),fill,elem('span',i+1));
  bars.append(bar);
 });
 pane.append(head,bars);
 return pane;
}
function renderResult(info,original){
 const {stats,columns,rows,note,picked}=info;
 const summary=elem('section',null,'stats');
 for(const [i,[name,v,unit]] of stats.entries()){
  const c=elem('div',null,'stat'),val=format(v);
  c.append(elem('p',name),elem('strong',val,typeof v==='string'&&v.length>5?'text':String(val).length>8?'long':''),elem('small',unit));
  const prior=original?.stats[i]?.[1];
  if(prior!=null&&prior!==v)c.append(elem('span','原值 '+format(prior),'prior'));
  summary.append(c);
 }
 const wrap=elem('div',null,'scroll'),table=elem('table'),head=table.createTHead().insertRow(),body=table.createTBody();
 columns.forEach(c=>head.append(elem('th',c)));
 rows.forEach((row,i)=>{
  const tr=body.insertRow();
  if(picked===i)tr.className='picked';
  row.forEach(v=>tr.append(elem('td',format(v))));
 });
 wrap.append(table);
 $('result').replaceChildren(summary,elem('p',note,'note'));
 if(info.chart)$('result').append(chart(info.chart));
 $('result').append(wrap);
 if(!rows.length)wrap.append(elem('p','该地点暂无交互或敌人配置。','empty'));
}
function compute(){
 warn();
 const p=active(),values=params.get(selected);
 $('export').hidden=true;
 const invalid=$('inputs').querySelector(':invalid');
 if(invalid){warn('请输入 '+invalid.min+' 到 '+invalid.max+' 之间的整数。');$('result').replaceChildren();return;}
 try{
  const result=p.calculate(values);
  const modifiedTables=changes();
  const original=Object.keys(modifiedTables).length?installed.planners.find(entry=>entry.id===selected).calculate(values):null;
  renderResult(result,original);
  exportValue={revision:'__REVISION__',source:p.source,parameters:values,result,originalStats:original?.stats,modifiedTables};
  $('export').hidden=false;
 }catch(e){warn(e.message);$('result').replaceChildren();}
}
function changes(){return Object.fromEntries(Object.entries(tables).filter(([k,v])=>JSON.stringify(v)!==JSON.stringify(baseline[k])));}
function applyTables(input){
 const next=rules.validate(input);
 const trial=createRules(next);
 tables=next;rules=trial;
 const count=Object.keys(changes()).length;
 $('restore').hidden=!count;
 $('mode').textContent=count?'沙盒 · '+count+' 张改动':'Web 测试';
 $('mode').classList.toggle('modified',!!count);
}
function editor(){
 const list=Object.keys(tables).map(k=>[k,(tableNames[k]||k)+' / '+k+'.json']);
 let name=params.get('editor')||'chest';
 field({key:'table',label:'选择源表',value:name,options:list},key=>{params.set('editor',key);name=key;show();});
 const apply=elem('button','应用并重算','primary'),reset=elem('button','还原本表'),save=elem('button','导出源表');
 const columns={id:'编号',level:'等级',dailyLimit:'每日上限',chapterBonus:'章节加成',criticalMultiplier:'满点倍率',unlock:'开放等级',gold:'金币',iron:'铁料',runes:'符文',cores:'核心',potions:'药水',gemChance:'宝石概率',units:'单位数',gemCap:'宝石上限',equipmentChance:'装备概率',alternateChance:'备用概率',tier:'箱阶',high:'点数上界',grade:'品质',total:'总预算',ordinaryGold:'普通击杀',one:'Ⅰ 级',two:'Ⅱ 级',three:'Ⅲ 级',four:'Ⅳ 级',five:'Ⅴ 级',socketLevel:'开孔等级',drillCost:'开孔消耗',price:'价格',tradeLevel:'交易等级',chapter:'交易章节',fee:'合成费',endStep:'末步骤',drills:'开孔材料',inputGems:'合成颗数',health:'生命药水',resource:'资源药水'};
 const box=elem('div',null,'scroll grid');
 const status=elem('p','','note');status.setAttribute('role','status');
 const show=()=>{
  warn();status.textContent='';
  const table=elem('table'),head=table.createTHead().insertRow(),body=table.createTBody();
  for(const key of Object.keys(tables[name][0])){
   const th=elem('th',columns[key]||key);th.title=key;head.append(th);
  }
  tables[name].forEach((record,i)=>{
   const tr=body.insertRow();
   for(const [key,value] of Object.entries(record)){
    const td=tr.insertCell();
    if(key==='id'){td.textContent=value;continue;}
    const input=elem('input');input.name=key;
    input.setAttribute('aria-label',(columns[key]||key)+' '+record.id);
    const type=rules.schema[name][key];
    input.type=Array.isArray(type)?'text':'number';
    if(input.type==='number'){input.min=0;input.step=type==='probability'?'any':1;}
    input.value=value;input.required=true;input.dataset.index=i;
    input.classList.toggle('dirty',baseline[name][i][key]!==value);
    input.oninput=()=>{input.classList.add('dirty');status.textContent='有未应用的修改，切换页面前请点击「应用并重算」。';};
    td.append(input);
   }
  });
  box.replaceChildren(table);
 };
 const draft=()=>{
  const rows=structuredClone(tables[name]);
  for(const input of box.querySelectorAll('input')){
   if(!input.checkValidity())throw Error('请检查 '+input.getAttribute('aria-label')+' 的值。');
   rows[input.dataset.index][input.name]=input.type==='number'?input.valueAsNumber:input.value;
  }
  return rows;
 };
 const commit=value=>{
  try{
   const data=value??draft();
   applyTables({...tables,[name]:data});
   show();status.textContent='已更新 '+name+'。切换到对应计算页即可查看结果。';
  }catch(e){status.textContent='';warn(e.message);}
 };
 apply.onclick=()=>commit();reset.onclick=()=>commit(baseline[name]);save.onclick=()=>download(tables[name],name);
 $('inputs').append(apply,reset,save);

 $('result').append(elem('p','修改表格后点「应用并重算」。概率填 0～1。仅影响当前页面，不写入游戏或存档。导出的 JSON 只含已应用的值。','note'),status,box);
 show();
}
function catalog(){
 const all=[];
 for(const [file,values] of Object.entries(rules.catalog)){
  for(const [name,value] of Object.entries(values)){
   if(value===undefined||typeof value==='function')continue;
   const data=JSON.stringify(value,(_,v)=>v instanceof Set?[...v]:v instanceof Map?Object.fromEntries(v):v,2);
   all.push({file,name,data,group:file.split('/')[0]});
  }
 }
 const group=field({key:'group',label:'数据分类',options:[['','全部系统'],...[...new Set(all.map(a=>a.group))].sort().map(k=>[k,groups[k]||k])],value:''},refresh);
 const search=elem('input');search.type='search';search.placeholder='输入名称、ID 或字段';search.oninput=refresh;
 const label=elem('label','全文搜索','wide');label.append(search);$('inputs').append(label);
 const result=elem('select'),select=elem('label','匹配的配置','wide');select.append(result);$('inputs').append(select);
 const preview=elem('pre'),box=elem('div',null,'inspect'),summary=elem('p','','note');box.append(preview);
 $('result').append(summary,box);
 let found=[];
 function display(){
  const entry=found[result.selectedIndex];
  $('export').hidden=!entry;
  exportValue=entry?{source:entry.file,name:entry.name,value:JSON.parse(entry.data)}:undefined;
  const term=search.value.trim();
  const offset=entry&&term?entry.data.toLowerCase().indexOf(term.toLowerCase()):-1;
  if(offset>=0){
   const mark=elem('mark',entry.data.slice(offset,offset+term.length));
   preview.replaceChildren(entry.data.slice(0,offset),mark,entry.data.slice(offset+term.length));
   box.scrollTop=mark.offsetTop-box.offsetTop-40;
  }else{
   preview.textContent=entry?.data||'没有匹配的配置，请更换关键词。';box.scrollTop=0;
  }
  summary.textContent='匹配 '+found.length+' / '+all.length+' 项'+(entry?' · data/'+entry.file+'.ts · '+entry.name:'');
 }
 function refresh(){
  const term=search.value.trim().toLowerCase();
  found=all.filter(a=>(!group.value||group.value===a.group)&&(!term||[a.file,a.name,a.data].some(s=>s.toLowerCase().includes(term))));
  result.replaceChildren(...found.map((a,i)=>new Option(a.name+' / '+a.file,i)));
  display();
 }
 result.onchange=display;refresh();
}
function show(id){
 selected=panels().some(p=>p.id===id)?id:'bounty';
 const p=active();
 history.replaceState(null,'','#'+selected);
 for(const link of $('nav').querySelectorAll('button'))link.setAttribute('aria-current',link.dataset.id===selected?'true':'false');
 $('nav').querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
 $('title').textContent=p.name;
 $('source').textContent=p.source+'   ·   '+('__REVISION__');
 $('inputs').replaceChildren();$('result').replaceChildren();warn();
 $('reset').hidden=!p.fields;$('export').hidden=true;
 $('related').hidden=!related[selected]&&!(selected==='editor'&&returnTo);
 $('related').textContent=selected==='editor'?'返回试算':'调整配表';
 document.querySelector('main').scrollTop=0;
 if(selected==='editor')return editor();
 if(selected==='catalog')return catalog();
 const values=params.get(selected)||{};
 params.set(selected,values);
 for(const f of p.fields){
  let v=values[f.key]??f.value;
  if(v>f.max||v<f.min||f.options&&!f.options.some(o=>o[0]===v))v=f.value;
  values[f.key]=v;
  field({...f,value:v},val=>{values[f.key]=val;compute();});
 }
 compute();
}
for(const p of panels()){
 const section={bounty:'游戏数值',pets:'未开放内容',proposal:'设计提案',catalog:'配置管理'}[p.id];
 if(section)$('nav').append(elem('p',section));
 const link=elem('button',p.name);link.prepend(icon(p.icon));link.dataset.id=p.id;
 link.onclick=()=>{returnTo=null;show(p.id);};$('nav').append(link);
}
$('related').onclick=()=>{
 if(selected==='editor'){show(returnTo);returnTo=null;return;}
 returnTo=selected;params.set('editor',related[selected]);show('editor');
};
$('reset').onclick=()=>{params.delete(selected);show(selected);};
$('restore').onclick=()=>{applyTables(structuredClone(baseline));show(selected);};
$('export').onclick=()=>download(exportValue,'sword-fire-'+selected);
if(window.parent!==window){
 const close=()=>window.parent.postMessage('sf-web-data-lab:close',location.origin);
 $('close').hidden=false;$('close').onclick=close;
 window.addEventListener('keydown',e=>{if(e.key==='Escape'||e.key==='F9'){e.preventDefault();close();}});
}
show(selected);
