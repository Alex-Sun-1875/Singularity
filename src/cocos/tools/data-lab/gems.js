import {decorate,gemSource} from './resources.mjs?v=__REVISION__';

// Keep the controls mounted while the user types, changes a roll.
export function mountGems({$,elem,icon,format,values,startRoll}){
 $('inputs').append($('gem-template').content.cloneNode(true));
 $('gem-source').textContent='数据来源  '+$('source').textContent;
 $('source').textContent='模拟不消耗宝石或金币，不修改存档。';
 const fields={tier:$('gem-target'),cap:$('gem-target'),stat:$('gem-target'),score:$('gem-score')};
 const simulate=$('gem-simulate'),bandList=$('gem-bands');
 let info;
 const interval=({low,high})=>(low===high?low:low+'–'+high)+' 点';
 const quantity=o=>o.count?o.tier+' 级 × '+format(o.count)+' 颗':'失败';
 function setField(key,value){
  const control=fields[key].querySelector('[name="'+key+'"]');
  control.value=value;
  control.dispatchEvent(new Event(control.tagName==='SELECT'?'change':'input'));
 }
 simulate.onclick=startRoll;
 function art(id,tier,stat,count){
  const box=$(id);
  if(box.dataset.tier===String(tier)&&box.dataset.stat===stat&&box.childElementCount===count)return;
  box.dataset.tier=tier;
  box.dataset.stat=stat;
  box.replaceChildren();
  for(let i=0;i<count;i++){
   const img=elem('img');
   img.src=gemSource(tier,stat);img.alt='';
   box.append(img);
  }
 }
 function recipe({tier,stat,attribute,level,chapter,releasedCap,cap,inputGems,fee,effect}){
  const target=fields.tier.querySelector('[name=tier]');
  for(const option of target.options)option.disabled=+option.value>cap;
  if(values.tier!==tier)target.value=values.tier=tier;
  art('gem-material',tier-1,stat,inputGems<=3?inputGems:1);
  art('gem-product',tier,stat,1);
  $('gem-cost').textContent=(tier-1)+' 级宝石 × '+format(inputGems);
  $('gem-type').textContent='同属性 · '+attribute;
  $('gem-fee').textContent=format(fee)+' 金币';
  $('gem-yield').replaceChildren(elem('span','普通成功 '+info.bands[1].percent+'%'),' ',elem('span',tier+' 级 × 1 颗'));
  $('gem-effect').textContent=effect+(stat==='power'?'（武器）':'');
  const planning=cap>releasedCap;
  $('gem-unlock').classList.toggle('locked',planning);
  $('gem-unlock').textContent=(planning?'当前版本最高 '+releasedCap+' 级，按 '+cap+' 级上限试算 · ':'')+tier+' 级宝石解锁条件　角色 '+level+' 级，进入第 '+chapter+' 章';
  const full=info.outcomes.at(-1);
  const special=full.kind==='jump'?'跳级，直接获得 1 颗 '+full.tier+' 级宝石':'触顶，改得 '+full.count+' 颗 '+full.tier+' 级宝石';
  $('gem-special').replaceChildren(elem('span',info.bands[0].percent+'% 失败，材料和工费照扣'),elem('span','20 点（'+info.bands[2].percent+'%）'+special));
 }
 function renderOdds(){
  const {bands,outcomes,picked,successRate}=info;
  $('gem-rule').textContent='每次掷一枚 20 面骰。成功率 '+successRate+'% 包含普通成功 '+bands[1].percent+'% 和满点 '+bands[2].percent+'%。';
  bands.forEach((band,i)=>{
   const {low,high,percent,kind}=band;
   let row=bandList.children[i];
   if(!row){
    row=elem('button');
    row.append(elem('b'),elem('span',null,'gem-chance'),elem('span'));
    bandList.append(row);
   }
   const [faces,chance,output]=row.children;
   faces.textContent=interval(band);
   chance.textContent=percent+'%';
   chance.style.setProperty('--chance',percent+'%');
   output.textContent=(kind==='jump'?'跳级 ':kind==='capped'?'触顶 ':'')+quantity(band);
   if(band.count)decorate(output,'tier-'+band.tier);
   row.onclick=()=>setField('score',low);
   row.setAttribute('aria-pressed',String(values.score>=low&&values.score<=high));
  });
  const reward=outcomes[picked];
  $('gem-preview-yield').textContent=reward.count?'获得 '+quantity(reward):'合成失败 · 0 颗';
  if(reward.count)decorate($('gem-preview-yield'),'tier-'+reward.tier);
 }
 function render(result,summary){
  info=result;
  recipe(info.recipe);
  simulate.replaceChildren(icon('dice'),result.simulation?'再合成一次':'掷骰合成');
  $('gem-totals').replaceChildren(summary);
  renderOdds();
  return {host:$('gem-board'),trigger:simulate};
 }
 function preview(score){
  info.picked=score-1;
  renderOdds();
 }
 return {fields,render,preview};
}
