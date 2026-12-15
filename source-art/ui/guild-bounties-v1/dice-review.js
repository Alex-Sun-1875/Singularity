// Reward previews only. Play with the same gold die to see what the ring changes.
const $=q=>document.querySelector(q),panel=$('#panel');
const params=new URLSearchParams(location.search);
const artRoot='../../../src/cocos/assets/resources/';
const skin=artRoot+'ui/quiet-bronze/';
const logo='<img alt="剑与火" src="'+skin+'prep-logo-v5.png">';
const line='<div class="line"></div>';
const scenes={
 boss:['首领战利品','首领图鉴','首领战利品','第二章 · 主线首领',[12,19],'掷取战利品'],
 bounty:['悬赏交差','行会悬赏','悬赏交差','第七章 · 70 级',[4,20],'掷取宝石'],
 pursuit:['追赏','行会悬赏','追赏报酬','第七章 · 70 级',[18,13],'掷取宝石'],
 chest:['寻宝','寻宝','黄金宝箱','三阶宝箱',[7,16],'掷骰开箱'],
 gems:['宝石合成','宝石工坊','合成二级宝石','同属性合成',[9,20],'掷取产量'],
 forge:['装备强化','洛恩铁匠铺','强化归途之戒','神器 · 强化 +1',[17,8],'掷取词条数值'],
 opening:['启程武器','启程','领取初始武器','战士 · 启程',[15,19],'掷取武器']
};
const presets={gold:[19,4],silver:[4,19],tie:[12,12],twenty:[20,20],one:[1,1]};
let name=Object.hasOwn(scenes,params.get('scene'))?params.get('scene'):'boss',stage,faces;
document.body.classList.toggle('frame',params.has('frame'));
$('#ring').checked=params.get('ring')!=='0';
function outcome(key,n){
 if(key==='opening')return [n<=5?'佣兵长剑':n<=18?'白枝精锻长剑':'桥卫长剑',n<=5?'普通 · 单手剑':n<=18?'精良 · 单手剑':'稀有 · 单手剑',n<=5?'muted':n<=18?'grade1':'grade2','sword'];
 if(key==='chest')return [n>=11?'稀有装备':'精良装备','箱内的其他物品一并领取。',n>=11?'grade2':'grade1'];
 if(key==='boss'){
  // Fixed examples of eligible chapter-two rewards. A top-tier roll selects one item.
  if(n>=18)return n===20?['山桥破阵剑','传奇 · 单手剑','orange','legend']:['矿火征途剑','史诗 · 单手剑','grade3','sword'];
  return [n>=13?'开孔材料 ×2':n>=7?'废铁 ×3':'金币 ×12','本次战利品','accent'];
 }
 if(key==='forge')return ['生命上限 +'+(9+Math.round((n-1)*6/19)),'归途之戒　强化 +1','teal'];
 if(key==='gems')return ['二级暴击率宝石 ×'+(n===20?2:1),n===20?'两颗均保留暴击率属性。':n>=16?'额外获得一份二级暴击率晶质。':'同属性合成保留原属性。','grade2',2];
 const f=key==='pursuit'?Math.max(n,8):n,t=f===20?5:f>=17?4:f>=9?3:2;
 return [['','','二','三','四','五'][t]+'级暴击率宝石 ×1',(f>n?'沿用首轮 8 点　':'')+(f+18)*(f===20?2:1)+' 金　开孔材料 ×1','grade'+t,t];
}
function sample(){
 const mode=$('#sample').value;
 const die=()=>1+Math.floor(Math.random()*20);
 faces=mode==='random'?[die(),die()]:presets[mode]||scenes[name][4];
}
function show(animate=true){
 stage?.stop();
 const entry=scenes[name],[,,title,detail,,start]=entry;
 const canWear=name!=='opening',ring=canWear&&$('#ring').checked;
 $('#ring').disabled=!canWear;
 $('#ring').closest('label').hidden=!canWear;
 const shown=ring?faces:faces.slice(0,1),n=DiceStage.kept(shown);
 const [award,sub,color,icon]=outcome(name,n);
 const saved=name;
 const details=()=>{
  const points=ring?shown.join('  /  ')+'　·　采用 '+n+' 点':'掷出 '+n+' 点';
  panel.innerHTML='<header class="bar"><div class="brand">'+logo+'<i></i>'+entry[1]+'</div><h2>'+title+'</h2><div class="quest-id">'+detail+'</div></header>'+
   '<div class="cast-result"><p>'+points+'</p>'+line+'<h2 class="'+color+'">'+(icon?'<img alt="" src="'+DiceStage.icons[icon].src+'">':'')+award+'</h2><p>'+sub+'</p>'+line+'</div>'+
   '<footer class="foot"><span class="spacer"></span><button class="control primary" id="again">继续</button></footer>';
  $('#again').onclick=()=>{const order=Object.keys(scenes);name=order[(order.indexOf(saved)+1)%order.length];sample();show(false)};
 };
 const action=name==='chest'||name==='boss'?'查看战利品':name==='bounty'||name==='pursuit'?'查看报酬':'查看结果';
 stage=DiceStage.bind({faces:shown,ring,label:name==='chest'?title:entry[0],start,action,prize:{award,icon,color},done:details,speed:+$('#speed').value});
 $('#pages').innerHTML=Object.entries(scenes).map(([k,[label]])=>'<button data-name="'+k+'" aria-pressed="'+(name===k)+'" class="'+(name===k?'active':'')+'">'+label+'</button>').join('');
 $('#note').textContent='投掷中轻触跳过，重播保留原点数。';
 const current=stage;
 DiceStage.loaded.then(()=>{if(current!==stage)return;if(animate)current.play(+$('#speed').value);else current.seek(-1)});
}
$('#pages').onclick=e=>{const k=e.target.closest('[data-name]')?.dataset.name;if(!k)return;name=k;sample();show()};
$('#try').onclick=()=>{$('#sample').value='random';sample();show()};
$('#sample').onchange=()=>{sample();show()};
$('#speed').onchange=$('#ring').onchange=$('#replay').onclick=()=>show();
function fit(){
 const mount=$('#mount'),screen=$('#screen'),s=Math.min(mount.clientWidth/844,mount.clientHeight/390);
 screen.style.transform='translate('+((mount.clientWidth-844*s)/2)+'px,'+((mount.clientHeight-390*s)/2)+'px) scale('+s+')';
}
addEventListener('resize',fit);fit();sample();show(false);
