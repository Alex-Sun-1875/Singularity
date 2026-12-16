import {BlockInputEvents,Button,Color,Label,Node,sys} from 'cc';
import type {Hud} from './Hud';
import type {GameSession} from '../core/GameSession';
import {CompactGraphics} from '../shared/ui/CompactGraphics';
import {UiSkin} from '../shared/ui/UiSkin';
import {GoldPanelToggle} from '../shared/ui/GoldPanelToggle';
import {GoldMenuButton} from '../shared/ui/GoldMenuButton';
import {FeedbackView} from '../shared/ui/FeedbackView';
import {UI_COLORS as C} from '../shared/ui/UiTheme';
import {applyRpgFont} from '../shared/ui/RpgFont';
import type {MenuRow} from '../shared/ui/MenuPanel';
import {COMBAT_LOADOUTS,type CombatFamily} from '../progression/common/CombatLoadouts';
import {attributePointBudget,skillPointBudget,PLAYER_MAX_LEVEL} from '../data/progression/CampaignProgression';
import {AREAS} from '../data/world/WorldData';
import {playableArea,chapterForArea} from '../data/journey/ChapterJourney';
import {MAIN_STORY_BOSSES} from '../data/chapters/MainStoryBosses';
import {CAMPAIGN_ENEMY_TEMPLATES} from '../data/campaign/Campaign';
import {CHECKPOINTS} from '../shared/QuickData';
import {verification,recoverNode,ORIGIN,type Locator} from '../debug/common/QuickState';
import type {SaveCatalog,SaveEntry} from '../persistence/common/SaveStore';
import {BOSS_RESPAWN_SECONDS} from '../data/equipment/EquipmentLifecycle';

const chapters=['','第一章 · 兽潮之夜','第二章 · 群山战火','第三章 · 沉钟回响'];
const art='ui/boss-awareness/verify-';
const duration=(seconds:number)=>!seconds?'立即':seconds%60===0?seconds/60+' 分钟':seconds+' 秒';
const place=(id:string)=>AREAS[id]?.name??id;
const families:CombatFamily[]=['WAR','BOW','FIR','THU'];
const targets=()=>{
 const result=[{id:'*',name:'全部首领',image:'',chapter:2}];
 for(const [image,b] of Object.entries(MAIN_STORY_BOSSES)){
  if(playableArea(b.area))result.push({id:b.id,name:CAMPAIGN_ENEMY_TEMPLATES[b.id]?.name??b.id,image,chapter:b.chapter});
 }
 for(const area of Object.values(AREAS))if(playableArea(area.id))for(const e of area.enemies){
  if(!e.bossId||e.respawnSeconds||result.some(r=>r.id===e.bossId))continue;
  result.push({id:e.bossId,name:CAMPAIGN_ENEMY_TEMPLATES[e.bossId]?.name??area.name,image:'',chapter:chapterForArea(area.id)});
 }
 return result;
};
function summary(entry?:SaveEntry){
 const d=entry?.detail;
 return d?d.level+' 级 · '+place(d.area)+(d.family?' · '+COMBAT_LOADOUTS[d.family].name:''):'暂无可继续的验证档';
}
function date(entry?:SaveEntry){
 if(!entry?.time)return '';
 const d=new Date(entry.time);
 return d.getFullYear()+'/'+(d.getMonth()+1)+'/'+d.getDate()+'  '+d.getHours()+':'+String(d.getMinutes()).padStart(2,'0');
}

export class QuickPanel {
 returnTitle=false;tab=0;picker='';notice='';digits='';confirm='';
 family:CombatFamily;node=CHECKPOINTS.find(n=>n.id==='boss_defeated:BEAST_HRAG@20')??CHECKPOINTS[0];
 readonly bosses=targets();boss=this.bosses.find(b=>b.id==='BEAST_HRAG')??this.bosses[0];
 apply=false;seconds:number|'default'|'clear'='default';selected=0;
 readonly active:boolean;readonly options:{kind:string;entry?:SaveEntry;label:string}[]=[];
 private tick?:()=>void;
 constructor(readonly game:GameSession,readonly from:string,readonly canCopy:boolean,public catalog:SaveCatalog,readonly legacy:SaveCatalog|undefined,public info?:Locator){
  this.active=verification(game.state);
  this.family=game.state.combat.family??'WAR';
  const origin=this.active?game.state.receipts[ORIGIN]:info?.origin;
  this.node=CHECKPOINTS.find(n=>n.id===origin)??this.node;
  if(!this.active&&info)this.family=info.family;
  const arena=this.bosses.find(b=>Object.values(MAIN_STORY_BOSSES).some(m=>m.id===b.id&&m.area===game.state.area));
  if(arena)this.boss=arena;
  this.seconds=this.game.bossLoot.timing(this.boss.id).next;
  for(const entry of catalog.entries)if(entry.detail)this.options.push({kind:entry.current?'continue':'backup',entry,label:entry.current?'最近验证进度':'上次验证备份'});
  if(catalog.recovery&&info)this.options.push({kind:'recover',label:'按最近安全节点重建'});
  for(const entry of legacy?.entries??[])if(entry.detail)this.options.push({kind:'legacy',entry,label:entry.current?'复制旧旅程':'复制旧备份'});
  if(!this.options.length)this.options.push({kind:'none',label:catalog.recovery?'存档无法校验':'暂无旧档'});
 }
 get choice(){return this.options[this.selected];}
 get current(){return this.catalog.entries.find(e=>e.current&&e.detail);}
 get retry(){return CHECKPOINTS.find(n=>n.id===this.game.state.receipts[ORIGIN]);}
 get recovery(){return this.info&&recoverNode(this.info);}
 update(){this.tick?.();}
 handle(key:string):string{
  this.notice='';
  const [cmd,value]=key.split('/');
  if(cmd==='back'){
   if(this.confirm){this.confirm='';return '';}
   if(this.picker){this.picker='';return '';}
   return 'close';
  }
  if(cmd==='accept'){const next=this.confirm;this.confirm='';return next;}
  if(cmd==='tab'){this.tab=Number(value);this.picker='';return '';}
  if(cmd==='pick'){this.picker=value;this.digits='';return '';}
  if(cmd==='digit'){
   if(value==='del')this.digits=this.digits.slice(0,-1);
   else if(this.digits.length<5)this.digits+=value;
   return '';
  }
  if(cmd==='toggle'){this.apply=!this.apply;return '';}
  if(cmd==='level'){
   const level=Number(value);
   this.node=CHECKPOINTS.find(n=>n.level===level&&n.id.startsWith('boss_defeated:'))??CHECKPOINTS.find(n=>n.level===level)??this.node;
  }else if(cmd==='node')this.node=CHECKPOINTS[Number(value)]??this.node;
  else if(cmd==='family')this.family=families[Number(value)]??this.family;
  else if(cmd==='boss'){
   this.boss=this.bosses[Number(value)]??this.boss;
   this.seconds=this.game.bossLoot.timing(this.boss.id).next;
  }else if(cmd==='source')this.selected=Number(value);
  else if(cmd==='delay'){
   const seconds=value==='custom'?Number(this.digits):Number(value);
   if(value==='custom'&&(!this.digits||seconds>86400)){this.notice='请输入 0 到 86400 秒';return '';}
   this.seconds=value==='default'?'default':seconds;
  }else{
   const action=cmd==='restore'?this.choice.kind:cmd;
   if(action==='continue'&&this.catalog.recovery){this.confirm='continue';return '';}
   if(['start','retry','copy','legacy','backup','recover'].includes(action)&&(this.catalog.entries.length||action==='legacy'||action==='recover')){
    this.confirm=action;return '';
   }
   return action;
  }
  this.picker='';return '';
 }
 private list(hud:Hud){
  const row=(label:string,detail:string,action:string,selected=false,disabled=false):MenuRow=>({label,detail,action:'quick:'+action,selected,value:selected?'已选':undefined,disabled});
  const {level}=this.node;
  let title='',rows:MenuRow[]=[];
  switch(this.picker){
   case 'level':title='角色等级';rows=Array.from({length:PLAYER_MAX_LEVEL},(_,i)=>{
    const nodes=CHECKPOINTS.filter(n=>n.level===i+1);
    return row((i+1)+' 级',(nodes.find(n=>n.id.startsWith('boss_defeated:'))??nodes[0])?.name??'暂无可用节点','level/'+(i+1),i+1===level,!nodes.length);
   });break;
   case 'chapter':title='选择章节';rows=chapters.slice(1).map((name,i)=>row(name,'选择主线节点并同步等级','pick/chapter'+(i+1),this.node.chapter===i+1));break;
   case 'family':title='选择职业';rows=families.map((id,i)=>row(COMBAT_LOADOUTS[id].name,'随进度分配技能与属性','family/'+i,id===this.family));break;
   case 'boss':title='选择首领';rows=this.bosses.map((b,i)=>row(b.name,i?chapters[b.chapter]:'单独设置优先','boss/'+i,b===this.boss));break;
   case 'delay':title='再战间隔';rows=[row('恢复默认','取消此范围的单独设置','delay/default'),...[0,30,60,300].map(s=>row(duration(s),'击败后主动挑战','delay/'+s,this.seconds===s)),row('自定义秒数','0 至 86400 秒','pick/number')];break;
   case 'source':title='选择存档';rows=this.options.map((o,i)=>row(o.label,o.entry?summary(o.entry)+' · '+date(o.entry):'保留原档','source/'+i,i===this.selected));break;
   case 'tools':title='旅程操作';rows=[
    ...(this.active?[row(this.returnTitle?'返回主菜单':'返回原旅程','保留本次验证进度','return'),row('重试本节点',this.retry?.name??'复制的旅程没有固定起点','retry',false,!this.retry),
     row('领取幸运之戒',this.game.developmentTools.luckyRingBlock||'放入验证档背包，佩戴后暴击伤害翻倍','lucky-ring',false,!!this.game.developmentTools.luckyRingBlock),
     row('补满生命与职业资源','保留战斗消耗规则','refill'),row('补齐药水','补至正常携带上限','supplies'),row('补充金币与培养材料','金币、铁、符文、核心各补至 9999','materials')]:
     [row('复制当前旅程','保留配装，在独立验证档中操作','copy',false,!this.canCopy)]),
    row('装备美术对照','按装备类别查看各品质造型','gallery'),
   ];break;
   default:{
    const chapter=Number(this.picker.slice(7));title=chapters[chapter];
    rows=CHECKPOINTS.flatMap((n,i)=>n.chapter===chapter?[row(n.level+' 级 · '+n.name,place(n.area)+' · '+n.goal,'node/'+i,n===this.node)]:[]);
   }
  }
  hud.showList(title,this.notice,rows,[{label:'返回',action:'quick:back',back:true}],hud.touchTargetSize,{width:610,placement:'right'});
 }
 render(hud:Hud){
  this.tick=undefined;
  if(this.confirm){
   const importing=this.confirm==='legacy',rebuild=this.confirm==='recover';
   const label=importing?'复制旧旅程':rebuild?'重建验证进度':this.confirm==='continue'?'使用有效槽恢复':this.confirm==='copy'?'复制当前旅程':this.confirm==='backup'?'恢复验证备份':'切换验证进度';
   const target=this.confirm==='start'?this.node.name:this.confirm==='retry'?this.retry?.name:rebuild?this.recovery?.name:importing||this.confirm==='backup'||this.confirm==='continue'?summary(this.choice.entry):place(this.game.state.area);
   hud.show(label,(target??'')+'\n'+(importing?'复制到 TEST 普通旅程，原存档保持不变。':rebuild?'将备份原始数据。手动配装、支线和后续操作可能丢失。':this.confirm==='continue'?'保留异常原文，再从最近的完整存档恢复。最新操作可能丢失。':'先备份当前验证进度，再替换验证档。仅保留最近一次备份，普通旅程不变。'),[{label:'取消',action:'quick:back'},{label:'确认',action:'quick:accept',primary:true}]);return;
  }
  if(this.picker&&this.picker!=='number'){this.list(hud);return;}
  hud.clearModal();hud.modal.setSiblingIndex(hud.root.children.length-1);
  const safe=sys.getSafeAreaRect(false),u=Math.min(safe.width/778,safe.height/374,Math.max(hud.uiUnit,hud.height/390));
  const overlay=hud.node('QuickOverlay',hud.modal,0,0,hud.width,hud.height);
  overlay.addComponent(BlockInputEvents);
  const shade=overlay.addComponent(CompactGraphics);
  shade.fillColor=new Color(12,9,7,150);shade.rect(-hud.width/2,-hud.height/2,hud.width,hud.height);shade.fill();
  const panel=hud.node('QuickVerification',overlay,safe.x+(safe.width-hud.width)/2,safe.y+(safe.height-hud.height)/2,760*u,354*u);
  UiSkin.goldFrame(panel,760*u,354*u,{fill:C.panel,pixelScale:u*.52,surface:{skin:'prep-surface-v2',inset:6*u,tint:Color.WHITE}});
  const node=(name:string,x:number,y:number,w:number,h:number)=>hud.node(name,panel,x*u,y*u,w*u,h*u);
  const text=(label:string,x:number,y:number,w:number,size=15,color=C.ink,center=false)=>{
   const l=hud.text(panel,label,(center?x:x+w/2)*u,y*u,w*u,size*u,color,(size+9)*u);
   l.horizontalAlign=center?Label.HorizontalAlign.CENTER:Label.HorizontalAlign.LEFT;l.enableWrapText=false;
   l.overflow=Label.Overflow.SHRINK;applyRpgFont(l);return l;
  };
  const skin=(asset:string,x:number,y:number,w:number,h:number,sliced=false)=>UiSkin.asset(panel,asset,w*u,h*u,sliced,u*.5).node.setPosition(x*u,y*u);
  const click=(action:string,x:number,y:number,w:number,disabled=false)=>{
   const root=node(action,x,y,w,48),b=root.addComponent(Button);b.transition=Button.Transition.NONE;b.interactable=!disabled;
   root.on(Button.EventType.CLICK,()=>{if(b.interactable)hud.actions.click('quick:'+action);});return root;
  };
  const button=(label:string,action:string,x:number,y:number,w:number,primary=false,disabled=false)=>{
   node(action,x,y,w,48).addComponent(GoldMenuButton).configure({label,width:w*u,height:48*u,unit:u,fontSize:15*u,visualHeight:37*u,primary,disabled},()=>hud.actions.click('quick:'+action));
  };
  const select=(label:string,action:string,x:number,y:number,w:number)=>{
   skin('prep-button-dark-v2',x,y,w,40,true);text(label,x-w/2+13,y,w-40,16);text('▼',x+w/2-20,y,16,11,C.gold,true);click('pick/'+action,x,y,w);
  };
  text('快速验证',-358,148,105,22,C.gold);
  text(this.active?'TEST   ·   验证中':'TEST',-236,148,136,14,C.muted);
  text('旅程操作',126,148,92,15,C.gold,true);click('pick/tools',126,148,104);
  skin('prep-logo-v5',245,148,62,22);
  text('返回',331,148,56,16,C.ink,true);click('back',331,148,68);
  if(this.picker==='number'){
   text('自定义再战间隔',-320,45,270,19,C.gold);text((this.digits||'0')+' 秒',-320,-8,270,28);
   text(this.notice||'可输入 0 到 86400 秒',-320,-64,270,15,C.muted);
   ['1','2','3','4','5','6','7','8','9','del','0','ok'].forEach((v,i)=>button(v==='ok'?'确定':v==='del'?'退格':v,v==='ok'?'delay/custom':'digit/'+v,32+i%3*116,83-Math.floor(i/3)*62,102,v==='ok'));return;
  }
  ['进度定位','Boss 再战','旧档恢复'].forEach((label,i)=>{
   const x=(i-1)*242;
   text(label,x,94,216,18,this.tab===i?FeedbackView.color('state.selected'):C.ink,true);click('tab/'+i,x,92,228);
   if(this.tab===i)skin('prep-active-v5',x,76,100,6);
  });
  skin('prep-shell-rule-v5',0,66,734,8);
  skin('prep-skill-row-v5',155,-29,402,178,true);
  const left=-357,x=-212,w=290;
  const map=(chapter:number)=>UiSkin.sprite(panel,art+'map'+chapter,276*u,118*u).node.setPosition(210*u,-4*u);
  let hint='';
  if(this.tab===0){
   const n=this.node,level=n.level;
   text('角色等级',left,40,130,15,C.gold);
   select(level+' 级','level',x,3,166);
   for(const delta of [-1,1]){
    const pos=x+delta*120;
    skin('prep-step-v2',pos,3,38,36,true);text(delta<0?'−':'＋',pos,3,35,23,C.gold,true);
    click('level/'+(level+delta),pos,3,48,level+delta<1||level+delta>PLAYER_MAX_LEVEL);
   }
   text('主线节点 · 可跨级选择',left,-46,w,15,C.gold);
   select(level+' 级 · '+n.name,'chapter',x,-86,w);
   map(n.chapter);
   text(chapters[n.chapter],-27,33,193,14,C.muted);
   text(place(n.area),-27,6,218,21,C.gold);
   if(n.level>1)select(COMBAT_LOADOUTS[this.family].name,'family',271,20,140);
   skin('prep-rule-v5',155,-16,366,5);
   text('进度',-27,-37,46,14,C.muted);text(n.before,28,-37,312,14);
   text('下一步',-27,-64,49,14,C.muted);text(n.goal,28,-64,312,14);
   text('已分配   属性点 '+attributePointBudget(level)+'    技能点 '+(skillPointBudget(level,level>=11)-n.skills),-27,-92,365,14,C.muted);
   hint=this.active?'验证中 · 普通旅程不变':this.catalog.recovery?'发现异常验证档 · 可前往旧档恢复':this.current?summary(this.current):'独立验证档 · 普通旅程不变';
   if(this.active)button(this.returnTitle?'返回主菜单':'返回原旅程','return',40,-146,138);
   else if(this.catalog.recovery)button('检查存档','tab/2',40,-146,138);
   else if(this.current)button('继续上次','continue',40,-146,138);
   else if(this.canCopy)button('复制当前旅程','copy',40,-146,138);
   button('进入验证','start',248,-146,202,true);
  }else if(this.tab===1){
   const b=this.boss,all=b.id==='*',timing=this.game.bossLoot.timing(b.id);
   const preview=this.seconds==='default'?(all?BOSS_RESPAWN_SECONDS:this.game.bossLoot.timing('*').next):this.seconds==='clear'?timing.next:this.seconds;
   text('目标首领',left,44,132,15,C.gold);text('再战间隔',-196,44,127,15,C.gold);
   select(b.name.split('·').pop()!.trim(),'boss',-281,12,152);
   select(this.seconds==='default'?'恢复默认':duration(preview),'delay',-131,12,128);
   text('应用到本轮等待',left,-44,194,16);
   const toggle=click('toggle',x,-44,w);
   hud.node('ApplyCurrent',toggle,114*u,0,60*u,28*u).addComponent(GoldPanelToggle).configure({width:60*u,height:28*u,on:this.apply,unit:u,variant:'settings'});
   const canClear=all?Object.keys(this.game.state.receipts).some(k=>k.startsWith('boss:v3:ready:')&&this.game.bossLoot.timing(k.slice(14)).remaining>0):timing.remaining>0;
   button('只清除本轮等待','clear',x,-100,w,false,!this.active||!canClear);
   map(b.chapter);
   if(b.image)UiSkin.sprite(panel,art+b.image,134*u,105*u).node.setPosition(255*u,0);
   text(b.name,-27,32,208,18,C.gold);
   const sub=text('',-27,8,222,14,C.muted),clock=text('',-27,-32,220,20,C.gold);
   const fill=node('Wait',155,-62,362,7).addComponent(CompactGraphics);
   let last=-1;
   this.tick=()=>{
    const {remaining,current,defeated}=this.game.bossLoot.timing(b.id);
    if(last===remaining)return;last=remaining;
    const elapsed=Math.max(0,current-remaining);
    const left=remaining&&this.apply?Math.max(0,preview-elapsed):remaining;
    sub.string=all?'单独设置优先':!defeated?'首胜后生效':remaining?'击败后已过 '+elapsed+' 秒':'本轮等待已结束';
    clock.string=all?'统一设置再战间隔':!defeated?'尚未首胜':left?'还需等待 '+duration(left):'等待已结束';
    const ratio=left?Math.min(1,elapsed/Math.max(1,this.apply?preview:current)):defeated?1:0;
    fill.clear();fill.fillColor=new Color(74,55,33);fill.roundRect(-181*u,-3*u,362*u,6*u,3*u);fill.fill();
    if(ratio>0){fill.fillColor=C.gold;fill.roundRect(-181*u,-3*u,Math.max(5,362*ratio)*u,6*u,2*u);fill.fill();}
   };this.tick();
   text('本轮间隔  '+(all||!timing.defeated?'—':duration(this.apply&&timing.remaining?preview:timing.current)),-27,-94,173,14,C.muted);
   text('下次击败  '+duration(preview),171,-94,171,14,C.ink);
   hint=this.active?'到时可主动挑战 · 首胜奖励只结算一次':'请先进入验证旅程，普通档不受影响';
   button(this.active?'应用间隔':'选择验证进度',this.active?'apply':'tab/0',248,-146,202,true);
  }else{
   const {entry,kind,label}=this.choice,legacy=kind==='legacy',recover=kind==='recover',empty=kind==='none';
   text('可用存档',left,34,w,15,C.gold);select(label,'source',x,-3,w);
   text('上次保存',left,-54,w,15,C.gold);
   text(recover&&this.info?this.info.level+' 级 · '+place(this.info.area):summary(entry),left,-79,w,14);
   text(date(entry),left,-101,w,12,C.muted);
   text('建议恢复方式',-27,25,353,14,C.muted);
   text(empty?'重新选择进度':legacy?'复制到普通旅程':recover?'确认后重建':kind==='backup'?'恢复验证备份':'直接续接',-27,-1,354,21,C.gold);
   skin('prep-rule-v5',155,-23,366,5);
   text('恢复到',-27,-48,49,14,C.muted);
   text(empty?'选择等级与主线节点':recover?this.recovery?.name??'无匹配的安全节点':summary(entry),28,-48,314,14);
   text('影响',-27,-79,49,14,C.muted);
   text(empty?'原有数据保留':legacy?'保留原档和探索数据':recover?'手动配装和后续操作可能丢失':'保留已验证的进度和配装',28,-79,314,14);
   hint=this.catalog.recovery?'存档异常 · 保留原文，暂停覆盖':legacy?'原键仅供读取 · 不覆盖旧档':'仅影响验证旅程 · 保留普通档';
   button(empty?'选择验证进度':label,empty?'tab/0':'restore',248,-146,202,true,recover&&!this.recovery);
  }
  skin('prep-shell-rule-v5',0,-121,734,7);
  text(this.notice||hint,left,-146,this.tab===0?315:486,13,this.notice?C.goldLight:C.gold);
 }
}
