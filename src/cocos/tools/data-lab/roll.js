import {$,elem,art} from './ui.mjs?v=__REVISION__';
import {diceRoles,roleNames} from './palette.mjs?v=__REVISION__';
import {dice} from './dice.mjs?v=__REVISION__';

// Possible outcomes are visible from the start. Only reveal() marks an actual hit.
export function mountRoll(host,model,animate,setBusy,preview){
 host.replaceChildren($('roll-template').content.cloneNode(true));
 const find=name=>host.querySelector('.roll-'+name);
 const panel=find('panel'),report=find('report'),die=find('die'),skip=find('skip');
 const grid=find('faces'),caption=find('heading').querySelector('span');
 const scoreline=find('scoreline'),reward=find('reward'),received=find('received'),common=find('common');
 const {count,dice:quantity=1,legend,ring}=model;
 const player=dice(die,skip,reveal,legend);
 die.dataset.label=model.label;
 if(quantity>1){
  const badge=elem('div',null,'roll-ring');
  if(ring)badge.append(art('lucky-ring'));
  badge.append(elem('span',[legend?'传奇悬赏':'',ring?'幸运之戒':'',quantity+' 骰取高'].filter(Boolean).join(' · ')));
  report.prepend(badge);
 }
 let choice;
 if(model.preview){
  choice=elem('select');
  choice.setAttribute('aria-label','预览词条');
  model.preview.forEach(({stat},i)=>choice.add(new Option(stat,i)));
  choice.onchange=board;
  find('heading').prepend(choice);
 }
 function board(){
  grid.replaceChildren();
  for(let i=0;i<20;i++){
   const cell=elem(preview?'button':'div',null,'roll-face'),number=elem('b',String(i+1));
   if(preview){
    cell.disabled=panel.dataset.state==='rolling';
    cell.onclick=()=>preview(i+1);
   }else cell.setAttribute('role','listitem');
   number.append(elem('small','点'));
   const {lines,kind,quality}=model.cell(i,choice?model.preview[choice.selectedIndex]:null);
   if(kind)cell.dataset.kind=kind;
   if(quality)cell.dataset.quality=quality;
   cell.append(number,...lines);
   grid.append(cell);
  }
  if(preview)grid.setAttribute('role','group');
  common.replaceChildren(...(model.common||[]));
  caption.textContent=(preview?'点选一格预览奖励 · ':'')+(quantity>1?quantity+' 骰取高':'每个点数 5%');
 }
 function bringIntoView(){
  const main=panel.closest('main'),rect=panel.getBoundingClientRect(),bounds=main.getBoundingClientRect();
  if(rect.bottom>bounds.bottom||rect.top<bounds.top)
   panel.scrollIntoView({block:rect.height>main.clientHeight?'start':'nearest'});
 }
 function reveal(){
  const hit=Math.max(...faces),result=model.result(hit-1);
  panel.dataset.state='settled';
  if(choice){choice.remove();choice=null;board();}
  if(result.kind)panel.dataset.kind=result.kind;
  const value=elem('strong',String(hit));
  value.append(elem('small','点'));
  scoreline.replaceChildren(value,elem('span',result.name));
  reward.replaceChildren(result.prize);
  if(result.extra)reward.append(result.extra);
  received.replaceChildren(model.summary());
  if(faces.length>1){
   const labels=diceRoles(legend).map(role=>roleNames[role]);
   const draws=faces.map((face,i)=>labels[i]+' '+face+' 点');
   received.append(elem('small',draws.join('　')+'　取'+labels[faces.indexOf(hit)],'roll-pair'));
  }
  if(preview)for(const cell of grid.children)cell.disabled=false;
  grid.children[hit-1].setAttribute('aria-current','true');
  caption.textContent='命中 '+hit+' 点';
  const top=report.getBoundingClientRect().top,visible=top>=panel.closest('main').getBoundingClientRect().top-1&&top<innerHeight;
  setBusy(false);
  if(animate&&visible)bringIntoView();
 }
 const faces=count?model.faces():[];
 if(count){
  panel.dataset.state='rolling';
  setBusy(true);report.hidden=false;
  find('index').textContent=model.label;
  scoreline.textContent='投掷中…';
  received.replaceChildren(elem('p','等待骰子停稳','roll-wait'));
 }
 board();
 if(count){
  player.play(faces,animate);
  if(animate)bringIntoView();
 }
 return player;
}
