import {Label,type Node} from 'cc';
import type {Hud} from '../../app/Hud';
import type {GameSession} from '../../core/GameSession';
import {SPIRIT_BESTIARY,SPIRIT_RULES,spiritBoost,spiritCosts,type SpiritEntry} from '../../data/pets/SpiritBestiary';
import {SPIRIT_ROWS} from '../../data/tables/Balance';
import {chestLabel} from '../../journey/locales/MercenaryText';
import {backpackChests} from '../../treasure/common/BackpackChests';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {renderTrade} from './SpiritTrade';
import {spiritById,spiritContract,changeSpirit,type SpiritAction} from '../common/SpiritContract';
import {spiritLabels as L,spiritNotes,spiritText as t} from '../locales/SpiritBestiaryText';
import {renderSpiritTeam} from './SpiritBestiaryPanel';
import {book,browsing,name,SpiritSheet,tierColor} from './SpiritSheet';


function request(menu:string){
 const [,kind,id,revision,from,n]=menu.split(':');
 const entry=spiritById(id);
 if(!entry||!['fuse','trade','train','standby'].includes(kind))return;
 const action:SpiritAction=kind==='trade'?{kind,id,from,amount:Number(n)}:{kind:kind as 'fuse'|'train'|'standby',id};
 return {entry,action,revision:Number(revision)};
}
export function commitSpirit(game:GameSession,menu:string,save:()=>boolean){
 const req=request(menu);
 if(!req||!game.spiritAction(req.action,req.revision,save))return 'spirit-confirm:failed';
 browsing(game).current=req.entry;
 const kind=spiritContract(req.entry,game.state.spirits).owned?'train':'fuse';
 return 'spirit-page:'+kind+':'+req.entry.id+':'+game.state.revision;
}
export function renderSpiritActions(hud:Hud,game:GameSession,menu:string){
 const req=request(menu),c=game.state.spirits;
 const options={placement:'center',management:true,dismissOnBackdrop:false} as const;
 const back={label:L.back,action:book,back:true};
 const fail=()=>hud.show(t('title'),t('failed'),[back],false,options);
 const [,kind,id,rev,from,n]=menu.split(':');
 const entry=spiritById(id);
 if(!entry||game.state.revision!==Number(rev))return fail();
 if(menu.startsWith('spirit-page:')){
  browsing(game).current=entry;
  if(kind==='team')return renderSpiritTeam(hud,game);
  if(kind==='trade'||kind==='give'||kind==='take')return renderTrade(hud,game,entry,from,Number(n),kind==='trade'?undefined:kind);
  if(kind==='info'||kind==='train'||kind==='fuse')return renderProfile(hud,game,entry,kind==='info');
  if(kind==='source'){
   const o=spiritContract(entry,c),target='spirit-page:'+(o.owned?'train':'fuse')+':'+id+':'+rev;
   const i=entry.stars-1,lo=i?SPIRIT_ROWS[i-1].ordinaryHigh+1:1,hi=SPIRIT_ROWS[i].ordinaryHigh;
   const body=L.fromDice(lo===hi?String(hi):lo+'～'+hi)+'\n'+L.fromTrade(SPIRIT_RULES.rate,L.shortTier(entry.stars));
   hud.show(chestLabel(entry.stars,'spiritBox'),body,[{label:t('cancel'),action:target,back:true},
    {label:L.trade,action:'spirit-page:trade:'+id+':'+rev},{label:L.goGift,action:'inventory-chests:wp'+entry.stars,primary:true}],false,options);
   return;
  }
 }
 if(!req)return fail();
 const {entry:e,action,revision}=req,pet=name(e);
 const {count,rank,active,needed,boost}=spiritContract(e,c);
 const tag=e.id+':'+revision,page='spirit-page:'+action.kind+':'+tag;
 const display=(v:number)=>L.bonus(e.role==='attack',v);
 if(menu.startsWith('spirit-confirm:')){
  if(!changeSpirit(c,action))return fail();
  let title:string,body:string,label:string,cancel=page;
  switch(action.kind){
   case 'fuse':
    title=t('fuse',{name:pet});body=t('cost',{name:pet,required:needed,stars:1,left:count-needed});label=t('confirm');break;
   case 'trade':{
    const src=spiritById(action.from)!,cost=action.amount*SPIRIT_RULES.rate;
    title=L.trade;body=L.tradeCost(name(src),pet,cost,action.amount,(c?.fragments[src.id]??0)-cost,count+action.amount);
    const other=spiritContract(src,c);
    if(other.needed&&!other.missing&&other.count-cost<other.needed)body+='\n'+L.spendWarning(name(src),other.owned);
    label=L.confirm;cancel=menu.replace('spirit-confirm:','spirit-page:');break;
   }
   case 'train':
    title=L.contract+' · '+pet;label=L.confirmTrain;cancel=page;
    body=L.contractCost(pet,rank+1,needed,count-needed)+'\n'+L.teamTitle+'    '+display(spiritBoost(e.stars,rank+1));break;
   case 'standby':
    title=pet;label=active?L.rest:L.enlist;body=label+' · '+display(boost)+'\n'+L.applied;cancel='spirit-page:train:'+tag;break;
  }
  hud.show(title,body,[{label:cancel===book?L.back:t('cancel'),action:cancel,back:true},
    {label,action:menu.replace('spirit-confirm:','spirit-commit:'),primary:true}],false,options);
  return;
 }
 fail();
}

function renderProfile(hud:Hud,game:GameSession,e:SpiritEntry,info:boolean){
 const ui=new SpiritSheet(hud,game,book);
 const {panel,collection,top,bottom,H,left,W,u,gap,hit,rev}=ui;
 const {owned,rank,count,needed,missing,active,boost}=spiritContract(e,collection);
 const target=ui.target(e),trade=ui.page('trade',e),source=ui.page('source',e);
 const confirm=(kind:string)=>'spirit-confirm:'+kind+':'+e.id+':'+rev;
 ui.tabs([[L.info,ui.page('info',e)],[owned?L.contract:L.synthesis,target],[L.trade,trade]],info?0:1);
 const inset=Math.min(20*u,W*.025);
 const rw=Math.max(5*hit+4*gap,W*(info?.43:.45)),rx=-left-rw-gap,split=rx-inset,cx=rx+rw/2;
 const teamFull=!active&&(collection?.standby?.length??0)>=SPIRIT_RULES.slots;
 const label=active?L.rest:teamFull?L.edit:L.enlist;
 const standby=teamFull?ui.page('team',e):confirm('standby');
 ui.hero(e,split,info?'scene':'ready',owned?[label,standby]:undefined);
 const pet=name(e),bw=(rw-gap)/2,fy=bottom+hit/2,notes=spiritNotes[e.id];
 const effect=(v:number)=>L.bonus(e.role==='attack',v);
 function row(key:string,value:string,y:number){
  ui.line(panel,key,rx+42*u,y,84*u,14,C.gold,'left');
  ui.line(panel,value,rx+42*u+rw/2,y,rw-84*u,16,C.ink,'left');
 }
 function rule(y:number){
  const line=hud.node('SpiritRule',panel,cx,y,rw,2*u);ui.rule(line,0,rw);
 }
 const small=H<274*u;
 if(info){
  ui.line(panel,pet,rx+rw*.25,top-19*u,rw*.5,26,tierColor(e),'left');
  ui.line(panel,owned?L.rank(rank):missing?L.remain(missing):L.collected,rx+rw*.74,top-19*u,rw*.52,15,C.gold,'right');
  row(L.quality,L.tiers[e.stars-1]+'   ·   '+t(e.role),top-54*u);row(L.teamTitle,effect(boost),top-83*u);
  rule(top-104*u);
  ui.line(panel,t('story'),cx,top-124*u,rw,14,C.gold,'left');
  const h=H-143*u-hit-gap;
  const story=ui.text(panel,notes.story,cx,top-139*u-h/2,rw,h,C.ink,15*u);
  story.horizontalAlign=Label.HorizontalAlign.LEFT;story.verticalAlign=Label.VerticalAlign.TOP;
  story.overflow=Label.Overflow.SHRINK;
  ui.action(L.sources,rx+bw/2,fy,bw,source);
  ui.action(owned?L.toContract:L.toFuse,rx+rw-bw/2,fy,bw,target,true);
  return;
 }
 const bar=bottom+hit+17*u,balanceY=bar+22*u,ruleY=balanceY+23*u;
 const height=top-ruleY;
 const stat=(n:number)=>(e.role==='attack'?'+':'−')+Number(n.toFixed(2))+'%';
 const title=e.role==='attack'?L.attack:L.guard;
 const bandY=ruleY+height*.2,bandH=height*.39;
 rule(ruleY+bandH);
 const emblem=Math.min(41*u,bandH*.65);
 ui.skin(e.role,panel,rx+emblem/2,bandY,emblem,emblem);
 const tx=rx+emblem+8*u;
 ui.line(panel,title,tx+rw*.12,bandY+10*u,rw*.24,15,C.goldLight,'left');
 const note=ui.line(panel,'',tx+rw*.14,bandY-10*u,rw*.28,13,C.muted,'left');
 const before=ui.line(panel,stat(boost),rx+rw*.53,bandY,rw*.22,small?16:19,C.ink);
 const arrow=ui.line(panel,'→',rx+rw*.685,bandY,rw*.08,small?16:19,C.gold);
 const result=ui.line(panel,'',rx+rw*.867,bandY,rw*.265,small?20:23,C.green);
 result.isBold=true;
 if(!owned){
  const iconH=Math.min(66*u,height*.39);
  ui.skin('crystal',panel,rx+iconH*.45,top-height*.25,iconH*.65,iconH*.91);
  const msgW=rw-iconH-6*u;
  ui.line(panel,missing?L.gathering:L.collected,rx+rw-msgW/2,top-height*.16,msgW,23,C.goldLight,'left').isBold=true;
  const fullCost=spiritCosts(e.stars).reduce<number>((sum,n)=>sum+n,0);
  ui.line(panel,L.unlock(fullCost),rx+rw-msgW/2,top-height*.35,msgW,14,C.ink,'left');
  note.string=L.baseToPeak;result.string=stat(spiritBoost(e.stars,SPIRIT_ROWS.length));
 }else{
  ui.line(panel,(needed?L.progress:L.full)+'   '+rank+' / 5',rx+rw*.31,top-12*u,rw*.62,small?17:20,C.goldLight,'left');
  const cost=ui.line(panel,'',rx+rw*.80,top-12*u,rw*.4,13,C.muted,'right');
  const sw=(rw-4*gap)/5,sh=Math.max(hit,height*.59-27*u),y=top-26*u-sh/2;
  const sy=10*u,sz=Math.min(sw*.90,sh-14*u,54*u);
  ui.skin('line',panel,cx,y+sy,rw-sw*.65,1.2*u,C.muted);
  const markers:Node[]=[],prices=spiritCosts(e.stars);
  function inspect(i:number){
   cost.string=i<rank?L.done:i===rank?L.selectStar:L.total(prices.slice(rank,i+1).reduce<number>((sum,n)=>sum+n,0));
   note.string=L.preview(i+1);
   const known=i<rank;
   before.node.active=arrow.node.active=!known;
   result.string=stat(spiritBoost(e.stars,i+1));
   result.color=known?C.goldLight:C.green;
   markers.forEach((m,j)=>m.active=i===j);
  }
  prices.forEach((contractCost,i)=>{
   const x=rx+sw/2+(sw+gap)*i;
   const n=ui.touch(panel,'inspect-star:'+i,x,y,sw,sh,()=>inspect(i));
   const marker=hud.node('StarFocus',n,0,0,sw,sh);
   ui.skin('sun',marker,0,sy,sz*1.54,sz*1.54);
   ui.skin('line',marker,0,-sh/2+u,sw,2*u,C.goldLight);
   markers.push(marker);
   ui.skin(i<rank?'star':i===rank?'target':'hollow',n,0,sy,sz,sz);
   ui.line(n,i<rank?L.done:L.cost(contractCost),0,-sh/2+12*u,sw,13,i<=rank?C.goldLight:C.muted);
  });
  inspect(Math.min(rank,4));
 }
 rule(ruleY);
 ui.skin('crystal',panel,rx+9*u,balanceY,17*u,24*u);
 ui.line(panel,L.shards(pet,count,needed),rx+rw*.3+12*u,balanceY,rw*.6-24*u,16,C.ink,'left');
 ui.line(panel,!needed?L.full:missing?L.remain(missing):L.left(count-needed,owned),rx+rw*.80,balanceY,rw*.4,14,missing?C.gold:C.green,'right');
 ui.meter(panel,cx,bar,rw,8*u,needed?count:1,needed||1);
 ui.action(L.sources,rx+bw/2,fy,bw,source);
 const canTrade=SPIRIT_BESTIARY.some(s=>s.stars===e.stars&&s!==e&&(collection?.fragments[s.id]??0)>=SPIRIT_RULES.rate);
 const gift='wp'+e.stars;
 const canOpen=missing>0&&!canTrade&&backpackChests(game.state,-1).rows.some(r=>r.id===gift&&(r.pending||r.remaining));
 const btn=canOpen?L.open:!needed?L.trade:missing?L.quick:owned?L.train(rank+1):t('fuse',{name:pet});
 const go=canOpen?'inventory-chests:'+gift:!needed||missing?trade:confirm(owned?'train':'fuse');
 ui.action(btn,rx+rw-bw/2,fy,bw,go,true);
}
