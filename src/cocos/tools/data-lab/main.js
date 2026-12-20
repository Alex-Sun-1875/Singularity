import {paletteButton} from './palette.mjs?v=__REVISION__';
import {mountBatch} from './batch.mjs?v=__REVISION__';
import {decorate,labelArt,picture,statArt} from './resources.mjs?v=__REVISION__';
import {baseline,createRules} from './rules.mjs?v=__REVISION__';
import {mountRoll} from './roll.mjs?v=__REVISION__';
import {rollModel} from './roll-models.mjs?v=__REVISION__';
import {mountGems} from './gems.mjs?v=__REVISION__';

import {$,elem,button,format,setChestOptions,showBountyChapter} from './ui.mjs?v=__REVISION__';
import {renderPlan,descriptions} from './plans.mjs?v=__REVISION__';
import {catalog,tableNames,columns,help} from './catalog.mjs?v=__REVISION__';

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
const installed=createRules(baseline);
let tables=structuredClone(baseline),rules=installed,selected=location.hash.slice(1),exportValue,returnTo;
let gemView,board;
const related={welcome:'welcome',bounty:'bounty',chest:'chest',gems:'gem',forge:'forge',growth:'gem',economy:'chapter',simulation:'synthesis'};
const params=new Map(),batches=new Map(),batchMode=new Set();
if(selected==='chest'&&new URLSearchParams(location.search).get('pool')==='guild')params.set('chest',{id:'guild:5'});
function chestSource(p,values,change){
 const group=elem('div',null,'box-pool'),guild=values.id.startsWith('guild:');
 group.setAttribute('role','group');
 group.setAttribute('aria-label','宝箱来源');
 const sites=p.fields.find(f=>f.key==='id');
 const url=new URL(location.href);
 if(guild)url.searchParams.set('pool','guild');else url.searchParams.delete('pool');
 history.replaceState(null,'',url);
 $('related').hidden=guild;
 $('result').dataset.source=(guild?'treasure/common/GuildVault':p.source)+' · __REVISION__';
 for(const [isGuild,name] of [[false,'地图宝箱'],[true,'行会宝箱']]){
  const tab=button(name,()=>{if(guild!==isGuild)change(isGuild?'guild:5':sites.value);});
  tab.setAttribute('aria-pressed',String(guild===isGuild));
  group.append(tab);
 }
 $('inputs').append(group);
}
function chestField(f,id){
 const guild=id.startsWith('guild:');
 if(f.key==='id')return {...f,label:guild?'行会箱等级':'宝箱位置',options:f.options.filter(([key])=>key.startsWith('guild:')===guild)};
 if(f.key==='level'&&guild)return {...f,label:'入箱等级'};
 if(f.key==='ring'&&f.single.includes(id))return null;
 return f;
}
const palette=paletteButton(icon);
const trials=['gems','forge','bounty','chest','proposal'];
function modeSwitch(id){
 const group=$('trial-mode'),batch=batchMode.has(id);
 group.hidden=!trials.includes(id);
 group.replaceChildren();
 if(group.hidden)return;
 for(const [many,text] of [[false,'单次试算'],[true,'批量模拟']]){
  const tab=button(text,()=>{
   if(many===batch)return;
   if(many)batchMode.add(id);else batchMode.delete(id);
   show(id);
   $('trial-mode').querySelector('[aria-pressed=true]').focus({preventScroll:true});
  });
  tab.prepend(icon(many?'trend':'dice'));
  tab.setAttribute('aria-pressed',String(many===batch));
  tab.dataset.mode=many?'batch':'single';
  group.append(tab);
 }
 group.append(elem('small',batch?'汇总整批结果，可逐条查看':'查看一次的消耗与奖励'),palette);
}
const catalogState={};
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
function field({key,label,value,options,min,max},onchange,parent=$('inputs')){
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
 root.append(input);parent.append(root);return input;
}
function changeValues(changes){
 const values=params.get(selected);
 Object.assign(values,changes);
 delete values.faces;
 if(selected==='forge'||selected==='proposal')delete values.seed;
 for(const [key,value] of Object.entries(changes)){
  const control=$('inputs').querySelector('[name="'+key+'"]');
  if(control)control.value=String(value);
 }
 compute();
 const output=$('result').querySelector('.forecast');
 if(output){
  const bounds=output.getBoundingClientRect();
  if(bounds.bottom>innerHeight||bounds.top<$('inputs').closest('main').getBoundingClientRect().top){
   output.scrollIntoView({block:'nearest'});
  }
 }
}
function locationSearch(input,options){
 const search=elem('input'),label=elem('label','查找地点');
 search.type='search';search.placeholder='地点名称或编号';
 label.append(search);$('inputs').prepend(label);
 search.oninput=()=>{
  const term=search.value.trim().toLowerCase();
  const matches=options.filter(([,name])=>name.toLowerCase().includes(term));
  input.replaceChildren(...matches.map(([id,name])=>new Option(name,id)));
  input.disabled=!matches.length;
  if(!matches.length){
   $('result').replaceChildren();$('export').hidden=true;
   warn('没有匹配的地点，请换一个关键词或清空搜索。');return;
  }
  const values=params.get('maps');
  if(matches.some(([id])=>id===values.area))input.value=values.area;
  values.area=input.value;compute();
 };
 input.onchange=()=>{params.get('maps').area=input.value;compute();};
}
function jump(id,settings){
 const target=rules.planners.find(p=>p.id===id);
 if(!target||!target.fields.every(f=>!f.options||!(f.key in settings)||f.options.some(([v])=>v===settings[f.key])))return;
 const next={...params.get(id),...settings};
 delete next.faces;
 batchMode.delete(id);
 params.set(id,next);
 show(id);
}
function renderResult(info,original,values){
 const {stats}=info;
 const summary=elem('section',null,'stats'),images=statArt(selected,info);
 for(const [i,[name,v,unit]] of stats.entries()){
  const c=elem('div',null,'stat'),val=selected==='bounty'&&typeof v==='number'?v.toLocaleString('zh-CN',{maximumFractionDigits:2}):format(v);
  const amount=elem('div',null,'amount');
  c.append(picture(images[i]),elem('p',name),amount);
  amount.append(elem('strong',val,typeof v==='string'&&v.length>5?'text':String(val).length>8?'long':''),elem('small',unit));
  const prior=original?.stats[i]?.[1];
  if(prior!=null&&prior!==v)amount.append(elem('span','原值 '+format(prior),'prior'));
  summary.append(c);
 }
 if(gemView)return gemView.render(info,summary);
 return renderPlan(selected,values,info,summary,changeValues,jump,startRoll,icon);
}
function startRoll(){
 const seed=1+Math.floor(Math.random()*2147483646);
 compute(rules.trialInputs(selected,params.get(selected),seed));
}
function clearBoard(){
 board?.dispose();
 board=null;
 document.querySelector('main').classList.remove('rolling');
 $('export').disabled=false;
 for(const control of document.querySelectorAll('[data-roll-disabled]')){
  control.disabled=false;delete control.dataset.rollDisabled;
 }
}
function compute(trial){
 warn();
 clearBoard();
 const p=active(),current=params.get(selected),values=trial||current;
 $('export').hidden=true;
 const invalid=$('inputs').querySelector(':invalid');
 if(invalid&&!gemView){warn('「'+invalid.parentElement.firstChild.textContent+'」请填 '+invalid.min+' 到 '+format(+invalid.max)+' 之间的整数。');$('result').replaceChildren();return;}
 try{
  if(selected==='proposal')setChestOptions($('inputs'),values);
  const result=p.calculate(values);
  if(selected==='bounty')showBountyChapter($('inputs'),values,result);
  if(selected==='skills')$('inputs').querySelector('[name=power]').disabled=!result.dealsDamage;
  if(selected==='chest')for(const key of ['score','level'])$('inputs').querySelector('[name="'+key+'"]').disabled=result.site.blueprint;
  const modifiedTables=changes();
  const original=Object.keys(modifiedTables).length?installed.planners.find(entry=>entry.id===selected).calculate(values):null;
  const {host,trigger,pendingRoll}=renderResult(result,original,values);
  const model=rollModel(selected,result,values);
  if(model&&!invalid){
   const main=host.closest('main');
   const controls=[trigger,...$('inputs').querySelectorAll('[name=score],[name=seed],#gem-bands button')];
   board=mountRoll(host,model,!!trial,busy=>{
    pendingRoll?.(busy);
    main.classList.toggle('rolling',busy);
    $('export').disabled=busy;
    for(const control of controls){
     control.disabled=busy;
     control.toggleAttribute('data-roll-disabled',busy);
    }
    if(!busy&&trial){
     Object.assign(current,trial);
     for(const name of ['score','seed']){
      const input=$('inputs').querySelector('[name="'+name+'"]');
      if(input)input.value=current[name];
     }
     trial=null;
    }
   },['chest','proposal'].includes(selected)?score=>changeValues({score}):undefined);
  }else host.replaceChildren();
  exportValue={revision:'__REVISION__',source:result.site?.guild?'treasure/common/GuildVault':p.source,parameters:selected==='bounty'?{...current,chapter:result.chapter}:current,result,originalStats:original?.stats,modifiedTables};
  $('export').hidden=!!invalid;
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
 const list=Object.keys(tables).map(k=>[k,tableNames[k]||k]);
 let name=params.get('editor')||'chest';
 field({key:'table',label:'选择源表',value:name,options:list},key=>{params.set('editor',key);name=key;show();});
 const apply=elem('button','应用并重算','primary'),reset=elem('button','还原本表'),save=elem('button','导出源表');
 const caption=elem('p',null,'explain');
 const info=elem('div',null,'guide');
 const target=()=>({welcome:'welcome',spirit:'welcome',chest:'chest',quality:'chest',bounty:'bounty',guild:'bounty',contract:'bounty',gem:'gems',synthesis:'gems',shop:'gems',rank:'forge',forge:'forge',chapter:'economy'})[name];
 const back=button('查看试算',()=>{returnTo=null;show(target());});
 info.append(caption,back);
 const box=elem('div',null,'scroll grid');
 const status=elem('p','','note');status.setAttribute('role','status');
 const show=()=>{
  warn();status.textContent='';
  caption.textContent=help[name];
  back.hidden=returnTo===target();
  back.textContent='查看'+panels().find(p=>p.id===target()).name;
  const table=elem('table'),head=table.createTHead().insertRow(),body=table.createTBody();
  for(const key of Object.keys(tables[name][0])){
   const th=elem('th',columns[key]||key);th.title=key;head.append(decorate(th,labelArt(columns[key])));
  }
  tables[name].forEach((record,i)=>{
   const tr=body.insertRow();
   for(const [key,value] of Object.entries(record)){
    const td=tr.insertCell();
    if(key==='id'){td.textContent=value;if(name==='gem')decorate(td,'tier-'+value);continue;}
    const type=rules.schema[name][key];
    const input=elem(Array.isArray(type)?'select':'input');input.name=key;
    input.setAttribute('aria-label',(columns[key]||key)+' '+record.id);
    if(Array.isArray(type))for(const choice of type)input.add(new Option(choice,choice));
    else {input.type='number';input.min=0;input.step=type==='probability'?'any':1;}
    input.value=value;input.required=true;input.dataset.index=i;
    const old=baseline[name][i][key],hint=elem('small');
    function update(){
     const changed=String(old)!==input.value;
     input.classList.toggle('dirty',changed);
     const percent=type==='probability'&&input.value!==''?format(100*input.valueAsNumber)+'%':'';
     hint.textContent=[percent,changed?'原值 '+old:''].filter(Boolean).join(' · ');
    }
    input.oninput=()=>{update();status.textContent='有未应用的修改，切换页面前请点击「应用并重算」。';};
    td.append(input,hint);update();
   }
  });
  box.replaceChildren(table);
 };
 const draft=()=>{
  const rows=structuredClone(tables[name]);
  for(const input of box.querySelectorAll('input,select')){
   if(!input.checkValidity())throw Error('请检查 '+input.getAttribute('aria-label')+' 的值。');
   rows[input.dataset.index][input.name]=input.type==='number'?input.valueAsNumber:input.value;
  }
  return rows;
 };
 const commit=value=>{
  try{
   const data=value??draft();
   applyTables({...tables,[name]:data});
   show();status.textContent='已更新「'+tableNames[name]+'」。可返回试算页查看新结果。';
  }catch(e){status.textContent='';warn(e.message);}
 };
 apply.onclick=()=>commit();reset.onclick=()=>commit(baseline[name]);save.onclick=()=>download(tables[name],name);
 $('inputs').append(apply,reset,save);

 $('result').append(info,status,box,elem('p','导出的 JSON 仅包含已应用的修改。原值是本次加载页面时的配置。','note'));
 show();
}
function show(id){
 selected=panels().some(p=>p.id===id)?id:'bounty';
 const p=active();
 const url=new URL(location.href);
 url.hash=selected;
 if(selected!=='chest')url.searchParams.delete('pool');
 history.replaceState(null,'',url);
 for(const link of $('nav').querySelectorAll('button'))link.setAttribute('aria-current',link.dataset.id===selected?'true':'false');
 $('nav').querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
 $('title').textContent=p.name;
 $('result').dataset.source=p.source+' · __REVISION__';
 $('source').textContent=descriptions[selected]||$('result').dataset.source;
 $('inputs').replaceChildren();$('result').replaceChildren();warn();
 $('reset').hidden=!p.fields;$('export').hidden=true;
 $('related').hidden=!related[selected]&&!(selected==='editor'&&returnTo);
 $('related').textContent=selected==='editor'?(returnTo==='catalog'?'返回查询':'返回试算'):'调整配表';
 const main=document.querySelector('main');
 main.scrollTop=0;
 main.dataset.panel=selected;
 main.dataset.mode=batchMode.has(selected)?'batch':'single';
 modeSwitch(selected);
 clearBoard();gemView=null;
 if(selected==='editor')return editor();
 if(selected==='catalog')return catalog({rules,field,state:catalogState,
  onExport:value=>{exportValue=value;$('export').hidden=!value;},
  onEdit:table=>{params.set('editor',table);returnTo='catalog';show('editor');}
 });
 const values=params.get(selected)||{};
 params.set(selected,values);
 if(batchMode.has(selected)){
  if(selected==='gems')$('source').textContent='先核对整批材料和工费，再模拟实际收获。不会消耗游戏资源。';
  if(!batches.has(selected)){
   const initial={};
   for(const f of p.fields)if(!['seed','score','n','orders','days'].includes(f.key))initial[f.key]=values[f.key];
   batches.set(selected,initial);
  }
  board=mountBatch({p,rules,values:batches.get(selected),field,icon,warn,chestField,chestSource,refresh:()=>show(selected),onExport:(parameters,result)=>{
   $('export').hidden=!result;
   if(result)exportValue={revision:'__REVISION__',source:selected==='chest'&&parameters.id.startsWith('guild:')?'treasure/common/GuildVault':p.source,mode:'batch',parameters,result,modifiedTables:changes()};
  }});
  return;
 }
 if(selected==='gems')gemView=mountGems({$,elem,icon,format,values,startRoll});
 if(selected==='chest'){
  values.id??=p.fields[0].value;
  chestSource(p,values,id=>{values.id=id;delete values.faces;show(selected);});
 }
 for(let f of p.fields){
  if(selected==='chest'){
   f=chestField(f,values.id);
   if(!f)continue;
  }
  if((selected==='gems'&&f.key==='n')||(selected==='bounty'&&['days','orders'].includes(f.key))){
   values[f.key]=1;continue;
  }
  let v=values[f.key]??f.value;
  if(Number.isNaN(v)||v>f.max||v<f.min||f.options&&!f.options.some(o=>o[0]===v))v=f.value;
  values[f.key]=v;
  const input=field({...f,value:v},val=>{
   delete values.faces;
   if((gemView&&f.key!=='score')||['forge','proposal','bounty'].includes(selected))delete values.seed;
   if(selected==='chest'&&f.key==='id'){
    values.id=val;show(selected);return;
   }
   if(f.key==='id'&&selected==='skills'){
    for(const item of p.fields.filter(f=>!f.options)){
     const num=$('inputs').querySelector('[name="'+item.key+'"]');
     num.disabled=false;
     if(!num.validity.valid)num.value=values[item.key]=item.value;
    }
   }
   if(input.validity.valid||!gemView)values[f.key]=val;
   if(gemView&&f.key==='score')gemView.preview(val);
   else compute();
  },gemView?.fields[f.key]);
  if(selected==='maps')locationSearch(input,f.options);
 }
 compute();
}
for(const p of panels()){
 const section={bounty:'游戏数值',pets:'未开放内容',proposal:'宝箱测算',catalog:'配置管理'}[p.id];
 if(section)$('nav').append(elem('p',section));
 const link=elem('button',p.name);link.prepend(icon(p.icon));link.dataset.id=p.id;
 link.onclick=()=>{returnTo=null;show(p.id);};$('nav').append(link);
}
$('related').onclick=()=>{
 if(selected==='editor'){show(returnTo);returnTo=null;return;}
 returnTo=selected;params.set('editor',related[selected]);show('editor');
};
$('reset').onclick=()=>{
 if(batchMode.has(selected))batches.set(selected,{});
 else params.delete(selected);
 show(selected);
};
$('restore').onclick=()=>{applyTables(structuredClone(baseline));show(selected);};
$('export').onclick=()=>download(exportValue,'sword-fire-'+selected);
show(selected);
