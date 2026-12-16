import {decorate,labelArt} from './resources.mjs?v=__REVISION__';
export const $=id=>document.getElementById(id);
export const elem=(tag,text,cls)=>{
 const node=document.createElement(tag);
 if(text!=null)node.textContent=text;
 if(cls)node.className=cls;
 return node;
};
export const format=v=>typeof v==='number'?v.toLocaleString('zh-CN',{maximumFractionDigits:3}):v??'—';
export function button(text,onClick,cls){
 const b=elem('button',text,cls);
 b.onclick=onClick;
 return b;
}
export function details(title,...content){
 const box=elem('details',null,'more');
 box.append(elem('summary',title),...content);
 return box;
}
export function tableView(columns,rows,picked){
 const wrap=elem('div',null,'scroll'),table=elem('table'),head=table.createTHead().insertRow(),body=table.createTBody();
 columns.forEach(c=>head.append(decorate(elem('th',c),labelArt(c))));
 rows.forEach((row,i)=>{
  const tr=body.insertRow();
  if(picked===i)tr.className='picked';
  for(const v of row){
   const td=tr.insertCell();
   td.append(v instanceof Node?v:format(v));
  }
 });
 wrap.append(table);
 return wrap;
}
export function art(name){
 const img=elem('img');
 img.alt='';img.src='./'+name+'.png?v=__REVISION__';
 return img;
}
export function tabs(choices,key,select){
 const group=elem('div',null,'choices');
 for(const [value,label] of choices){
  const b=button(label,()=>select(value));
  b.setAttribute('aria-pressed',String(value===key));
  group.append(b);
 }
 return group;
}

// The guild never issues bronze boxes. Divine boxes ignore the ring.
export function setChestOptions(inputs,values){
 const tier=inputs.querySelector('[name=tier]'),guild=values.source==='repeat';
 tier.querySelector('[value="1"]').disabled=guild;
 if(guild&&values.tier===1)tier.value=values.tier=2;
 inputs.querySelector('[name=ring]').disabled=values.tier===5;
}

// Named boards lock the chapter. Keep the user's own chapter for switching back.
export function showBountyChapter(inputs,values,result){
 const chapter=inputs.querySelector('[name=chapter]');
 chapter.disabled=values.board!=='any';
 chapter.value=result.chapter;
}
