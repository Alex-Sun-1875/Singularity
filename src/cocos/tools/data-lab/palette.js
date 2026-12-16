import {elem,button} from './ui.mjs?v=__REVISION__';

const key='sf.data-lab.dice-colors.v1';
const finishes={
 gold:['琥珀金','#ebb04b','brightness(1)'],
 silver:['亮银','#dedee6','brightness(1)'],
 blue:['深海蓝','#68adff','hue-rotate(180deg)'],
 green:['翡翠绿','#62d8a3','hue-rotate(115deg)'],
 red:['赤焰红','#ff7b68','hue-rotate(-39deg) saturate(1.35)'],
 purple:['水晶紫','#c18bff','brightness(1)']
};
export const roleNames={base:'基础骰',legend:'传奇骰',lucky:'幸运骰'};
const roles=Object.keys(roleNames);
const defaults={base:'gold',legend:'purple',lucky:'silver'};
const colors=readColors();
export const dieFinish=role=>colors[role];
export const diceRoles=legend=>legend?roles:['base','lucky'];

function readColors(){
 let saved;
 try{saved=JSON.parse(localStorage.getItem(key));}catch{}
 // Older resets stored a full preset. Follow the new defaults for those two
 // legacy combinations, keeping custom choices (including new all-gold) intact.
 if(!saved?.custom&&saved?.base==='gold'&&saved.legend===saved.lucky&&['gold','silver'].includes(saved.lucky))saved=null;
 return Object.fromEntries(roles.map(role=>{
  const color=saved?.[role];
  return [role,typeof color==='string'&&Object.hasOwn(finishes,color)?color:defaults[role]];
 }));
}

// One preference for every trial. Repaint settled dice without touching trial inputs or rolls.
export function paletteButton(icon){
 const dialog=elem('dialog'),heading=elem('h2','骰子颜色');
 const trigger=button('骰子颜色',open,'palette-open'),indicators=elem('span',null,'palette-indicators');
 const targets=elem('div',null,'palette-targets'),tiles=elem('div',null,'palette-tiles');
 const note=elem('p'),footer=elem('div',null,'palette-footer');
 let target='all',stored=true,drawn=false;
 dialog.id='dice-palette';
 heading.id='palette-heading';
 dialog.setAttribute('aria-labelledby',heading.id);
 trigger.setAttribute('aria-haspopup','dialog');
 trigger.setAttribute('aria-controls',dialog.id);
 trigger.prepend(indicators);
 targets.setAttribute('role','group');
 targets.setAttribute('aria-label','选择要换色的骰子');
 note.setAttribute('role','status');
 for(const [id,label] of Object.entries({all:'全部骰子',...roleNames})){
  const tab=button(label,()=>{target=id;update();});
  tab.dataset.target=id;
  targets.append(tab);
 }
 for(const [id,[label,tint]] of Object.entries(finishes)){
  const tile=button(null,()=>apply(id));
  tile.dataset.color=id;
  tile.style.setProperty('--tint',tint);
  const canvas=elem('canvas');
  canvas.setAttribute('aria-hidden','true');
  canvas.style.filter=finishes[id][2];
  tile.append(canvas,elem('span',label));
  tiles.append(tile);
 }
 footer.append(button('恢复默认',()=>{target='all';apply();}),button('完成',()=>dialog.close(),'primary'));
 dialog.append(heading,targets,tiles,note,footer);
 document.body.append(dialog);
 function apply(color){
  for(const role of roles)if(target==='all'||target===role)colors[role]=color??defaults[role];
  try{
   if(color)localStorage.setItem(key,JSON.stringify({...colors,custom:true}));
   else localStorage.removeItem(key);
   stored=true;
  }catch{stored=false;}
  update();
  document.dispatchEvent(new Event('dicepalettechange'));
 }
 function update(){
  for(const role of roles){
   const [,tint,filter]=finishes[colors[role]];
   document.documentElement.style.setProperty('--die-'+role,filter);
   targets.querySelector('[data-target='+role+']').style.setProperty('--tint',tint);
  }
  const palette=[...new Set(Object.values(colors))];
  indicators.replaceChildren(...palette.map(color=>{
   const glyph=icon('dice');
   glyph.style.color=finishes[color][1];
   return glyph;
  }));
  for(const tab of targets.children)tab.setAttribute('aria-pressed',String(tab.dataset.target===target));
  const selected=target==='all'?(palette.length===1?palette[0]:null):colors[target];
  for(const tile of tiles.children)tile.setAttribute('aria-pressed',String(tile.dataset.color===selected));
  note.textContent=!stored?'浏览器无法保存，配色仅本次有效。':!selected?'已分别配色，选择一种颜色即可统一。':({
   all:'所有试算共用此配色，不影响点数和奖励。',
   base:'每次投掷使用的第一枚骰子。',
   legend:'传奇悬赏额外投掷的骰子。',
   lucky:'佩戴幸运之戒时额外投掷的骰子。'
  })[target];
 }
 async function open(){
  target='all';update();dialog.showModal();
  if(drawn)return;
  try{
   const {TreasureD20}=await import('./d20.mjs?v=__REVISION__');
   if(!dialog.open)return;
   const pose=TreasureD20.still(20);
   for(const tile of tiles.children)TreasureD20.draw(tile.querySelector('canvas'),pose,tile.dataset.color);
   drawn=true;
  }catch{
   // Color choices still work if the D20 renderer is unavailable.
   for(const tile of tiles.children)tile.querySelector('canvas')?.replaceWith(icon('dice'));
  }
 }
 update();
 return trigger;
}
