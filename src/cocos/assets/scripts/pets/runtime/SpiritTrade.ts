import {Color,Node} from 'cc';
import type {Hud} from '../../app/Hud';
import type {GameSession} from '../../core/GameSession';
import {SPIRIT_BESTIARY,SPIRIT_RULES,type SpiritEntry} from '../../data/pets/SpiritBestiary';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {spiritContract} from '../common/SpiritContract';
import {spiritLabels as L} from '../locales/SpiritBestiaryText';
import {book,name,SpiritSheet,tierColor} from './SpiritSheet';

export function renderTrade(hud:Hud,game:GameSession,e:SpiritEntry,from:string,n:number,pick?:'give'|'take'){
 const c=game.state.spirits,rate=SPIRIT_RULES.rate;
 const stock=(s:SpiritEntry)=>c?.fragments[s.id]??0;
 const sources=SPIRIT_BESTIARY.filter(s=>s.stars===e.stars&&s!==e);
 const src=sources.find(s=>s.id===from)??sources.reduce((a,b)=>stock(a)>=stock(b)?a:b);
 const max=Math.floor(stock(src)/rate);
 let amount=max?Math.min(max,Math.max(1,n||1)):0;
 const route=(kind:string,dest=e,source=src,qty=amount)=>['spirit-page',kind,dest.id,game.state.revision,source.id,qty].join(':');
 const ui=new SpiritSheet(hud,game,pick?route('trade'):book);
 const {panel,top,bottom,mid,W,H,hit,u,gap}=ui;
 const {owned,needed,missing}=spiritContract(e,c);
 const rateLabel=L.pickTier(L.shortTier(e.stars))+'  ·  '+L.rate(rate);
 if(pick){
  const give=pick==='give',fixed=give?e:src;
  ui.heading(give?L.switchGive:L.switchTake);
  const candidates=SPIRIT_BESTIARY.filter(s=>s.stars===e.stars&&s!==fixed);
  const w=Math.min((W-3*gap)/candidates.length,160*u),h=Math.min(H-58*u,w*1.36);
  ui.line(panel,rateLabel,0,top-18*u,W,16,C.gold);
  candidates.forEach((s,i)=>{
   const selected=s===(give?src:e);
   const action=selected?route('trade'):give?route('trade',e,s,1):route('trade',s,src,1);
   const node=ui.touch(panel,'spirit-pick:'+s.id,(i-(candidates.length-1)/2)*(w+gap),mid-14*u,w,h,()=>hud.actions.click(action));
   ui.photo(node,s,0,0,w,h);
   ui.cardFrame(node,s,w,h);
   if(selected)ui.skin('line',node,0,-h/2+8*u,w,4*u,C.green);
   ui.starLine(node,s,0,-h/2+44*u,16);
   ui.line(node,name(s),0,-h/2+66*u,w,18,tierColor(s));
   ui.line(node,L.stock(stock(s)),0,-h/2+19*u,w,14);
  });
  return;
 }
 ui.heading(L.trade);
 const width=Math.min(W*.265,H*.8),inset=Math.min(36*u,W*.036);
 const w=width,h=H-3*u,cw=W-2*w-2*inset-4*gap;
 const cy=mid;
 function card(s:SpiritEntry,give:boolean){
  const x=(give?-1:1)*(W/2-inset-w/2);
  const key=give?'give':'take';
  const node=ui.touch(panel,'trade-'+key,x,cy,w,h,()=>hud.actions.click(route(key)));
  ui.cover(node,s,w,h);
  const tw=Math.min(w*.39,68*u);
  ui.skin(give?'banner':'jade',node,-w/2+tw/2+2*u,h/2-22*u,tw,27*u);
  ui.line(node,give?L.give:L.gain,-w/2+tw/2-2*u,h/2-22*u,tw-8*u,14,C.ink);
  const edit=ui.box(node,'Change',w/2-32*u,h/2-22*u,52*u,25*u,new Color(18,12,7,215),4);
  ui.line(edit,L.change+' ›',0,0,50*u,13,C.goldLight);
  ui.starLine(node,s,0,-h/2+78*u,17);
  ui.line(node,name(s),0,-h/2+102*u,w-10*u,22,tierColor(s)).isBold=true;
  const change=ui.line(node,'',0,-h/2+49*u,w-8*u,21,give?C.goldLight:C.green);
  const balance=ui.line(node,'',0,-h/2+22*u,w-8*u,15,C.ink);
  return (v:number)=>{
   change.string=v?(give?'− ':'+ ')+L.cost(v):'—';
   balance.string=v?L.balance(stock(s),stock(s)+(give?-v:v)):L.stock(stock(s));
  };
 }
 const pay=card(src,true),receive=card(e,false);
 const fy=bottom+hit/2,quick=fy+hit+gap,step=quick+hit+gap;
 const base=step+hit/2;
 const space=top-base;
 const swapY=base+space*.38,disc=Math.max(hit,Math.min(68*u,space*.55));
 ui.line(panel,rateLabel,0,top-16*u,cw,17,tierColor(e));
 ui.rule(hud.node('TradeRule',panel,0,swapY,cw,2*u),0,cw);
 const swap=ui.touch(panel,'trade-swap',0,swapY,disc,disc,()=>hud.actions.click(route('trade',src,e,1)));
 ui.skin('medal',swap,0,0,disc,disc);
 const msg=ui.line(panel,'',0,quick,cw,14,C.green);
 const spread=Math.min(cw/2-hit/2,103*u);
 const qty=(spread*2-hit)-2*gap;
 const quantity=ui.line(panel,'',0,step,qty,23,C.goldLight);
 quantity.isBold=true;
 const small=Math.min(cw*.25,72*u),actionW=cw-2*(small+gap);
 let controls:Node[]=[];
 function update(value:number){
  amount=value;
  controls.forEach(b=>{b.active=false;b.destroy();});
  pay(value*rate);receive(value);
  quantity.string=L.cost(value);
  msg.string=!max?L.tradeShort(rate):needed&&value>=missing?(owned?L.readyToTrain(name(e)):L.readyToFuse(name(e))):
   needed?name(e)+'  ·  '+L.remain(missing-value):name(e)+'  ·  '+L.full;
  msg.color=max&&value>=missing?C.green:C.muted;
  controls=[
   ui.action('−',-spread,step,hit,'trade-minus',false,value>1,()=>update(value-1)),
   ui.action('+',spread,step,hit,'trade-plus',false,value<max,()=>update(value+1)),
   ui.action(L.fill,(-cw+small)/2,fy,small,'trade-fill',false,!!missing&&max>=missing,()=>update(missing)),
   ui.action(L.max,(cw-small)/2,fy,small,'trade-max',false,value<max,()=>update(max)),
   ui.action(value?L.exchange(value):L.sources,0,fy,actionW,
    value?route('trade').replace('spirit-page:','spirit-confirm:'):ui.page('source',e),true)
  ];
 }
 update(amount);
}
