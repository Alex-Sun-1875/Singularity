/* Visual storyboard only. Each scene uses fixed sample rolls, with no game session or storage. */
const params=new URLSearchParams(location.search);
const $=q=>document.querySelector(q);
const panel=$('#panel');
const framed=params.has('frame');
document.body.classList.toggle('frame',framed);
const artRoot='../../../src/cocos/assets/resources/';
const skin=artRoot+'ui/quiet-bronze/';
const icons={
 back:'M14 5 7 12l7 7M7 12h13', next:'m9 5 7 7-7 7', check:'m5 12 5 5 9-10',
 pin:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0 M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 6v6l4 2',
};
function icon(id){return '<svg aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="'+(id==='back'?2.16:1.85)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[id]+'"/></svg>'}
const gemRoot='../../equipment/field-kit-icons/gem-jewels-v1/';
const gem=n=>'<img alt="" draggable="false" src="'+gemRoot+'tier-'+n+'.png">';
const coin=v=>'<span class="coins"><img alt="" draggable="false" src="'+skin+'rpg-coin-v2.png">'+v+'</span>';
const tiers=['','一级','二级','三级','四级','五级'];
const rows={
 18:[[15,1],[19,2],[20,3]],
 70:[[8,2],[16,3],[19,4],[20,5]],
 80:[[6,2],[15,3],[19,4],[20,5]]
};
const names=['赤巾逃犯','灰背凶狼'], areas=['双裂采坑','鹰背岩林'], categories=['通缉','狩猎'];
const actions=['沿车辙追查，活捉逃犯。','循足迹找到狼巢，击败凶狼。'];
const tactics=[['稳妥收钱','掷骰后直接交差，保留全部赏金。'],['低点追赏','只在掷出本档最低级宝石时追赏。'],['追求极品','只要宝石还能升阶，就押上赏金追赏。']];
const attributes=['攻击力','生命上限','护甲','暴击率','暴击伤害'];
const views={
 board:['悬赏榜','切换通缉或狩猎，查看宝石点数表。点接取可跳过跑图和战斗，直接预览交差。'],
 auto:['连续接单','选择任务类型和追赏策略。开始后直接预览当日收工战报。'],
 roll:['双投交差','选择收下奖励或追赏。追赏会跳过战斗，演示获胜后的第二轮掷骰。'],
 success:['追赏成功','第二轮保留高点。每单只给一颗宝石，20 点赏金翻倍。'],
 report:['今日战报','十单收工。右侧可滚动查看每单骰点，左侧统计宝石等级与属性。'],
 quest:['神器奇案','独立展示奇案首次揭榜时的状态。先揭哪张榜，会改变第二处的解法。']
};
const levels=Object.keys(rows).map(Number);
let level=levels.includes(+params.get('level'))?+params.get('level'):70;
let ring=params.get('ring')!=='0',kind=+params.get('kind')===1?1:0,policy=1,view='board',done=3;
let lose=params.has('loss'),stage,caseRoute=-1,extraLog=[],autoRun=false;
const max=()=>rows[level].at(-1)[1];
const rank=n=>rows[level].find(([hi])=>n<=hi)[1];
const coins=n=>(n+3*({18:1,70:6,80:7}[level]))*(n===20?2:1);
const first=()=>ring?[4,level===80?6:8]:[level===80?6:8];
const win=()=>ring?[20,13]:[20];
const button=(key,label,main=false,disabled=false)=>'<button type="button" class="control'+(main?' primary':'')+'" data-do="'+key+'"'+(disabled?' disabled':'')+'>'+label+'</button>';
const flex='<span class="spacer"></span>', line='<div class="line"></div>';
const logo='<img alt="剑与火" draggable="false" src="'+skin+'prep-logo-v5.png">';
function header({title='',section='行会悬赏',count=done,back=true}={}){
 const tabs=['board','auto','report'].map(k=>'<button data-do="'+k+'" class="'+(view===k?'on':'')+'" aria-pressed="'+(view===k)+'">'+views[k][0]+'</button>').join('');
 const progress='<div class="progress"><p>今日已结<b>'+count+' <em>/ 10</em></b></p><div class="steps">'+Array.from({length:10},(_,i)=>'<i class="'+(i<count?'done':'')+'"></i>').join('')+'</div></div>';
 return '<header class="bar">'+(back?'<button class="back" aria-label="返回" data-do="back">'+icon('back')+'</button>':'')+'<div class="brand">'+logo+'<i></i>'+section+'</div>'+(title?'<h2>'+title+'</h2>':'<div class="tabs">'+tabs+'</div>')+(view==='quest'?'<div class="quest-id">第二章 · 断岳山驿</div>':progress)+'</header>';
}
const footer=content=>'<footer class="foot">'+content+'</footer>';
function portrait(i){
 return '<button aria-pressed="'+(i===kind)+'" data-do="kind'+i+'" class="cover '+(i?'beast':'outlaw')+(kind===i?' picked':'')+'"><span class="paint"></span><span class="seal">'+categories[i]+'</span>'+(kind===i?'<span class="check">'+icon('check')+'</span>':'')+'<span class="caption"><strong>'+names[i]+'</strong><small>'+icon('pin')+areas[i]+'</small></span></button>';
}
function ringLink(){
 return '<button data-do="quest" class="ring-link"><i class="relic'+(ring?'':' inactive')+'"></i>幸运之戒'+icon('next')+'</button>';
}
function board(){
 let lo=1;
 const drops=rows[level].map(([hi,t])=>{
  const face=(lo===hi?hi:lo+'～'+hi)+' 点';lo=hi+1;
  return '<div class="loot">'+gem(t)+'<span class="grade'+t+'">'+tiers[t]+'宝石</span><span class="face">'+face+'</span></div>';
 }).join('');
 return header()+'<div class="contents board">'+portrait(0)+portrait(1)+
 '<article class="table divided"><h2 class="row-title">本单报酬<small>'+level+' 级 · 宝石必得 1 颗</small></h2>'+line+
 '<div class="loot-list">'+drops+'</div>'+line+'<div class="extra">开孔材料 ×1'+coin(coins(1)+'～'+coins(20)+' 金 · 20 点翻倍')+'</div></article></div>'+
 footer(ringLink()+flex+'<span class="hint">'+(done===10?'今日已收工，明日再来。':actions[kind])+'</span>'+button('accept',done===10?'今日已满':'接取'+categories[kind],true,done===10));
}
function auto(){
 const list=tactics.map(([name,desc],i)=>'<button class="choice'+(i===policy?' picked':'')+'" data-do="policy'+i+'" aria-pressed="'+(i===policy)+'"><i class="radio"></i><span><strong>'+name+'</strong><small>'+desc+'</small></span></button>').join('');
 return header()+'<div class="contents auto"><article class="kind"><h2 class="row-title">接单类型<small>每单约 2～3 分钟</small></h2>'+portrait(0)+portrait(1)+'</article><article class="list divided"><h2 class="row-title">追赏策略<small>失败只损失本单金币</small></h2>'+list+'</article></div>'+
 footer(ringLink()+flex+'<span class="hint">今日剩余 <b>'+(10-done)+'</b> 单，做满自动停止</span>'+button('run','开始连续'+categories[kind],true,done===10));
}
function diceTray(rolls,original=false){
 const n=Math.max(...rolls);
 return '<div class="slab tally"><p>'+(original?'保留首轮':'本轮骰点')+'</p><div class="tally-points">'+rolls.map((x,i)=>'<span class="'+(i===rolls.indexOf(n)?'chosen':'')+'"><b>'+x+'</b></span>').join('')+'</div>'+line+'<h3>采用 '+n+' 点</h3></div>';
}
function loss(){
 const score=Math.max(...first()),t=rank(score);
 return header({back:false,count:done+1,title:'追赏失败',section:categories[kind]+' · '+names[kind]})+
 '<div class="contents roll failure">'+diceTray(first(),true)+
 '<article class="receipt"><h2 class="row-title">保留首轮奖励<small>'+level+' 级 · 第 '+(done+1)+' 单</small></h2>'+line+
 '<div class="loot-main">'+gem(t)+'<div><h3 class="grade'+t+'">'+tiers[t]+'宝石 ×1</h3><p>暴击率</p></div></div>'+
 '<div class="bounty-mats">'+coin('0 金')+'<i class="split"></i>开孔材料 ×1</div>'+line+
 '<p class="explain">追赏超时，未能在 60 秒内截住'+(kind?'兽王':'幕后人')+'。<br>本单放弃 <strong>'+coins(score)+' 金</strong>，背包余额不变。</p></article></div>'+
 footer('<span class="hint">宝石与开孔材料已入袋</span>'+flex+button('next',done===9?'查看战报':'继续接单',true));
}
function roll(success){
 if(success&&lose)return loss();
 const kept=Math.max(...first()),final=success?20:kept, t=rank(final),attr=attributes[3];
 const info=success?'首轮 '+kept+' 点，追赏后采用 <strong>20 点</strong>。<br>本单宝石升至<strong>'+tiers[t]+'</strong>，赏金翻倍。':
 '追上'+(kind?'兽王':'幕后人')+'可再掷一轮，<strong>'+(rows[level][0][0]+1)+' 点</strong>起升阶。<br>两轮取高，宝石属性不变。';
 return header({back:false,count:done+(success?1:0),title:success?'追赏成功':'悬赏交差',section:categories[kind]+' · '+names[kind]})+
 '<div class="contents roll">'+diceTray(success?win():first())+
 '<article class="receipt"><h2 class="row-title">'+(success?'最终奖励':'当前奖励')+'<small>'+level+' 级 · 第 '+(done+1)+' 单</small></h2>'+line+
 '<div class="loot-main">'+gem(t)+'<div><h3 class="grade'+t+'">'+tiers[t]+'宝石 ×1</h3><p>'+attr+'</p></div></div>'+
 '<div class="bounty-mats">'+coin(coins(final)+' 金')+'<i class="split"></i>开孔材料 ×1</div>'+line+'<p class="explain">'+info+'</p></article></div>'+
 footer(success?'<span class="hint">已计入今日战报</span>'+flex+button('next',done===9?'查看战报':'继续接单',true):
 '<span class="roll-hint">追赏失败只损失 <b class="accent">'+coins(kept)+' 金</b>，宝石和材料保留。</span>'+flex+button('take','直接收下')+button('chase','押 '+coins(kept)+' 金追赏',true));
}
function animate(play){
 if(!play)return;
 const faces=view==='success'?win():first(),tier=rank(Math.max(...faces));
 stage=DiceStage.bind({ring,label:view==='success'?'追赏':'悬赏交差',faces,prize:{award:tiers[tier]+'暴击率宝石 ×1',color:'grade'+tier,icon:tier},action:'查看报酬',done:()=>{stage=null}});
 const current=stage;
 DiceStage.loaded.then(()=>{if(current===stage)stage.play()});
}
function records(){
 // The sample ledger has three completed orders. A manual claim appends its
 // chosen result. Continuous mode fills the remaining rows with example rolls.
 const sample=[[4,13],[18,10],[9,11],[3,8],[11,16],[17,14],[5,6],[10,13],[12,7],[3,12]];
 const second=[[14,17],[11,7],[10,14],[20,13],[5,9],[6,8],[16,19],[5,11],[6,13],[11,17]];
 return sample.slice(0,done).map(([a,b],i)=>{
  if(extraLog[i])return extraLog[i];
  const faces=ring?[a,b]:[b],f=Math.max(...faces),[c,d]=second[i],secondRoll=ring?[c,d]:[c];
  const pursue=autoRun&&i>=3&&rank(f)<max()&&(policy===2||(policy===1&&rank(f)===rows[level][0][1]));
  const higher=pursue?Math.max(...secondRoll):0;
  return {type:i<3?i%2:kind,attr:[1,0,2,3,4,0,2,1,4,0][i],rolls:faces,retry:pursue?secondRoll:null,face:Math.max(f,higher)};
 });
}
function report(){
 const items=records(),grades=rows[level].map(r=>r[1]),all=items.map(r=>rank(r.face));
 const total=items.reduce((s,item)=>s+(item.lost?0:coins(item.face)),0);
 const bag=grades.map(t=>'<figure>'+gem(t)+'<figcaption class="grade'+t+'">'+tiers[t]+' ×'+all.filter(r=>r===t).length+'</figcaption></figure>').join('');
 const attrs=attributes.map((a,i)=>'<span>'+a+'<b>×'+items.filter(s=>s.attr===i).length+'</b></span>').join('');
 const lines=items.map(({type,attr,face,rolls,retry,lost},i)=>{
  const points=lost?rolls.join('/')+' → 失败':retry?rolls.join('/')+' → '+retry.join('/'):rolls.join(' / ');
  return '<div class="logline"><span>'+categories[type]+'</span><span class="keep">'+points+'</span>'+gem(all[i])+'<span class="grade'+all[i]+'">'+attributes[attr]+'</span>'+coin(lost?0:coins(face))+'</div>';
 }).reverse().join('');
 return header()+'<div class="contents history"><article class="summary"><h2 class="row-title">宝石收获<small>共 '+done+' 颗</small></h2>'+line+'<div class="bag">'+bag+'</div><div class="attrs">'+attrs+'</div>'+line+'<div class="extra">开孔材料 ×'+done+coin(total+' 金')+'</div></article>'+
 '<article class="divided"><h2 class="row-title">交差记录<small>双骰用 / 分隔，追赏用 → 标记</small></h2>'+line+'<div class="scroll" tabindex="0">'+lines+'</div>'+(items.length>4?'<div class="log-track"><i></i></div>':'')+'</article></div>'+
 footer('<span class="hint">'+icon('clock')+(done===10?'今日已收工，明日 00:00 可再接单。':'今天还可接 '+(10-done)+' 单。')+'</span>'+flex+button(done===10?'exit':'board',done===10?'返回旅途':'返回悬赏榜',true));
}
function quest(){
 const choice=caseRoute<0;
 const detail=choice?'<p>两张悬赏编号相同，落款也出自同一人。</p><div class="clue"><span class="mini"></span><i>通缉</i>活捉卷走抚恤金的信使。</div><div class="clue wolf"><span class="mini"></span><i>狩猎</i>猎杀昨夜咬死这名信使的狼。</div>':
 '<p>'+(caseRoute?'从狼颈的项圈取出银印骰，循着狼的足迹找到藏身的信使。':'在采坑截住信使，拿到金印骰。吹响他教的口哨，狼从林中走了出来。')+'</p><p>把金银两枚印骰带到铁契公署，核对账页上的印记。<br>结案后去石桥镇找琳娜合铸戒指。</p>';
 return header({title:'活捉一个死人',section:'行会奇案'})+'<div class="contents quest"><figure class="ringart"><figcaption>神器 · 幸运之戒</figcaption></figure><article class="quest-story"><h2>'+(choice?'先揭哪一张？':caseRoute?'从狼的项圈查起':'从信使的钱袋查起')+'</h2>'+detail+line+'<p><b>好事成双</b>　掷骰领奖时，多掷一枚，取较高点数。</p></article></div>'+
 footer('<span class="hint">累计交差 <b>50 / 50</b>　奇案不占今日次数</span>'+flex+(choice?button('beast','先寻兽')+button('man','先抓人',true):button('quest','另一路线')+button('board','返回悬赏榜',true)));
}
function draw(key,animateRoll=false){
 view=key;stage?.stop();stage=null;
 panel.innerHTML=({board,auto,quest,report,roll:()=>roll(false),success:()=>roll(true)})[view]();
 if(view==='report'&&$('.log-track')){
  const list=$('.scroll'),thumb=$('.log-track i');
  const percent=100*list.clientHeight/list.scrollHeight;
  thumb.style.height=percent+'%';
  list.onscroll=()=>{thumb.style.top=100*list.scrollTop/list.scrollHeight+'%'};
 }
 $('#pages').innerHTML=Object.entries(views).map(([k,[label]],i)=>'<button data-stage="'+k+'" class="'+(view===k?'active':'')+'">0'+(i+1)+'　'+(k==='success'&&lose?'追赏失败':k==='roll'&&!ring?'单骰交差':label)+'</button>').join('');
 $('#note').textContent=lose&&view==='success'?'超时后保留第一轮的宝石和材料，战报将本单赏金记为零。':lose&&view==='roll'?'选择追赏可预览超时后的结算。':views[view][1];
 animate(animateRoll&&!(lose&&key==='success'));
}
function reset(key='board'){
 done=key==='report'?10:3;kind=+params.get('kind')===1?1:+(key==='auto'||key==='report');policy=1;caseRoute=-1;extraLog=[];autoRun=key==='report';
 draw(key,!framed&&(key==='roll'||key==='success'));
}
function exit(){
 stage?.stop();stage=null;
 panel.innerHTML='<div class="end"><span>交互稿演示结束</span>'+button('restart','重新看悬赏榜',true)+'</div>';
}
document.addEventListener('click',event=>{
 const el=event.target.closest('button');
 if(!el||el.disabled)return;
 if(el.dataset.stage){reset(el.dataset.stage);return}
 const action=el.dataset.do;
 if(!action||stage)return;
 if(action.startsWith('kind')){kind=Number(action.at(-1));draw(view);return}
 if(action.startsWith('policy')){policy=Number(action.at(-1));draw('auto');return}
 switch(action){
  case 'back':if(view==='board')exit();else draw('board');break;
  case 'restart':reset();break;
  case 'exit':exit();break;
  case 'accept':draw('roll',true);break;
  case 'chase':draw('success',true);break;
  case 'beast':case 'man':caseRoute=+(action==='beast');draw('quest');break;
  case 'quest':caseRoute=-1;draw('quest');break;
  case 'take':case 'next':{
   const success=action==='next'&&!lose;
   extraLog[done]={type:kind,lost:action==='next'&&lose,rolls:first(),retry:success?win():null,face:success?20:Math.max(...first()),attr:3};
   done++;draw(done===10?'report':'board');break;
  }
  case 'run':autoRun=true;done=10;draw('report');break;
  default:draw(action);
 }
});
$('#level').innerHTML=levels.map(l=>'<option value="'+l+'">'+l+' 级</option>').join('');
$('#level').value=level;$('#ring').checked=ring;
$('#level').onchange=e=>{level=+e.target.value;reset(view)};
$('#ring').onchange=e=>{ring=e.target.checked;reset(view)};
$('#lose').checked=lose;
$('#lose').onchange=e=>{lose=e.target.checked;draw(view)};
$('#reset').onclick=()=>{level=70;ring=true;lose=false;$('#lose').checked=false;$('#level').value=level;$('#ring').checked=true;reset()};
function fit(){
 const mount=$('#mount'),screen=$('#screen');
 const scale=Math.min(mount.clientWidth/844,mount.clientHeight/390);
 screen.style.transform='translate('+((mount.clientWidth-844*scale)/2)+'px,'+((mount.clientHeight-390*scale)/2)+'px) scale('+scale+')';
}
addEventListener('resize',fit);fit();reset(Object.hasOwn(views,params.get('screen'))?params.get('screen'):'board');
