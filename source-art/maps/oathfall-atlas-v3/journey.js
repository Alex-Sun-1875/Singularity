const order=[3,4,50,51,6,70,71,80,81];
const layer={3:'地表 · 河湾与潮闸',4:'地表与地下 · 灰城与王陵',50:'地表 · 骑士领地',51:'山地 · 炉城与山腹',6:'地表 · 围城',70:'地表 · 亡灵战场',71:'浮空 · 断裂大陆',80:'地下 · 黑曜石神殿',81:'浮空 · 云上皇宫'};
const down={1:'禁域地底 → 灰原',2:'地下街巷',3:'地下聚落',5:'王陵入口',6:'地底深井',7:'地下王陵',10:'地下指挥井'};
const $=s=>document.querySelector(s);
let m=81,log=[],places={},last=[],seen={},feedback='',busy=false;
const current=()=>places[m]||regions[m].start;
function save(){
 last.push(JSON.stringify({m,log,places,seen,feedback}));
}
function objective(f){
 switch(m){
 case 3:return !f.ship?'3':!f.port?'10':'8';
 case 4:return !f.shaft&&!f.roof?'1':f.shaft&&!f.air?'3':f.roof&&!f.surface&&!f.web?'14':!f.web?'6':!f.verdict?'8':'10';
 case 50:return !f.flag&&!f.food?'2':f.food&&!f.mill?'4':!f.bird?'8':'9';
 case 51:return !f.forge?'6':'12';
 case 6:return !f.elephant?'a':!f.west?'9':!f.east?'10':'13';
 case 70:return !f.dark&&!f.lamp?'2':f.dark&&!f.path?'3':f.lamp&&!f.track&&!f.coach?'4':'5';
 case 71:return !f.lift&&!f.ice?'8':!f.brace&&!f.guide?'9':'11';
 case 80:return !f.name&&!f.cave&&!f.climb?'1':f.cave&&!f.pass?'14':f.name&&!f.coat&&!f.pass?'2':f.climb&&!f.late&&!f.pass?'12':'6';
 case 81:return f.dragonRoute&&!f.wing?'15':!f.word?'8':!f.emperor?'9':!f.dawn?'10':'20';
 }
}
function links(region,f){
 return region.roads.map(raw=>{
 const [road,lock]=raw.split('@'),p=road.split('-'),a=p[0],b=p.at(-1);
 return {a,b,lock,open:!lock||!!f[lock],points:p.map(s=>region.sites[s]?.xy||s.split(',').map(Number))};
 });
}
function route(edges,here,to){
 let queue=[[here,[]]],found=new Set([here]);
 for(const [k,path] of queue){
  if(k===to)return path;
  for(const e of edges){
   if(!e.open||e.a!==k&&e.b!==k)continue;
   const next=e.a===k?e.b:e.a;
   if(found.has(next))continue;
   found.add(next);queue.push([next,[...path,{edge:e,to:next,points:e.a===k?e.points:e.points.slice().reverse()}]]);
  }
 }
}
function trail(path){
 return path.flatMap((s,i)=>s.points.slice(i?1:0)).map(v=>v.join(',')).join(' ');
}
function go(to){
 if(busy)return;
 if(m===81&&to==='15'&&current()!=='15'&&!flags(log).wing){travel(81,'15');return}
 const paths=links(regions[m],flags(log)),path=route(paths,current(),to);
 if(!path){
  let barriers=paths.filter(e=>!e.open&&(route(paths,current(),e.a)&&route(paths,e.b,to)||route(paths,current(),e.b)&&route(paths,e.a,to)));
  const hint=barriers.map(e=>limits[e.lock]).filter(Boolean);
  feedback=regions[m].sites[to].name+'暂时到不了。'+(hint[0]||'先处理沿途的封锁')+'。';render();return;
 }
 if(!path.length)return;
 save();busy=true;feedback='';
 const svg=$('svg');
 svg.innerHTML='<polyline stroke="#ffe1a0" stroke-width="3" fill="none" stroke-linejoin="round" points="'+trail(path)+'"/><circle r="8" stroke="#392416" stroke-width="3" fill="#fffada"/>';
 const line=svg.firstChild,dot=svg.lastChild;
 const len=line.getTotalLength(),start=performance.now(),ms=matchMedia('(prefers-reduced-motion: reduce)').matches?0:Math.min(900,len*1.35);
 function frame(now){
  const t=ms?Math.min(1,Math.max(0,(now-start)/ms)):1,p=line.getPointAtLength(len*t);
  dot.setAttribute('cx',p.x);dot.setAttribute('cy',p.y);
  if(t<1)return requestAnimationFrame(frame);
  for(const step of path)seen[m][step.to]=true;
  places[m]=to;busy=false;render();
 }
 frame(start);
}
function travel(i,arrival){
 if(busy)return;
 save();m=i;feedback='';
 if(arrival){places[i]=arrival;if(i===81&&arrival==='15'&&!log.includes('dragonRoute'))log.push('dragonRoute')}
 $('figure').classList.remove('plain');$('#toggle').textContent='隐藏标记';
 render();$('nav .on').scrollIntoView({block:'nearest',inline:'nearest'});
}
function view(src,title){
 const modal=$('dialog');
 modal.querySelector('img').src=src;modal.querySelector('img').alt=title;
 modal.querySelector('h3').textContent=title;modal.showModal();
}
function epilogue(f){
 return [f.echo?'维克在新船边补唱了女儿的后半首歌。':f.people?'第一艘返航船上，塔莎正给获救的人点名。':'河湾又来了一艘没有旗的船。',f.witness?'学徒把自己从死者名册上划掉。':'',f.boat?'船夫兑现了他的第二张船票。':'',f.street?'悬街的灯全亮了。':f.duel?'幸存者在残桥上点了一排灯。':'古龙还在云下托着整条街。',f.release?'莱娅打开了屋门，隔壁的门没有动。':f.retain?'钟声一落，所有门一齐打开。':'王庭熄灭，第一缕日光落在炉边。'].join('');
}
function render(){
 const region=regions[m],{sites,ch}=region,k=current(),f=flags(log),node=sites[k],edges=links(region,f),goal=objective(f);
 const at=seen[m]??={};at[k]=true;
 const actions=story(ch,k,f);
 const comesNext=({3:f.tide,4:f.carry||f.archive,50:f.driver||f.parley,51:f.lord||f.union,6:f.marshal,70:f.beacon,71:f.anchor,80:f.pass||f.liftKey,81:f.dawn})[m];
 const focus=route(edges,k,goal);
 const img=$('#base');if(img.getAttribute('src')!==region.img)img.src=region.img;img.alt=region.title;
 $('nav').innerHTML=order.map(id=>'<button data-map="'+id+'" class="'+(id===m?'on':'')+'">'+regions[id].title+'</button>').join('');
 $('nav').querySelectorAll('button').forEach(b=>b.onclick=()=>travel(+b.dataset.map));
 $('#undo').disabled=!last.length;
 $('svg').innerHTML=focus?.length?'<polyline fill="none" stroke="#fce2a3" stroke-width="3" stroke-linecap="round" stroke-dasharray="3 8" points="'+trail(focus)+'"/>':'';
 $('#pins').replaceChildren();
 const active=$('nav .on');$('nav').scrollLeft=active.offsetLeft-$('nav').offsetLeft-($('nav').clientWidth-active.offsetWidth)/2;
 for(const [id,n] of Object.entries(sites)){
  const b=document.createElement('button');
  b.setAttribute('aria-label',n.name);b.title=n.name;
  b.className='pin '+(id===k?'here':!route(edges,k,id)&&!(m===81&&id==='15')?'lock':at[id]?'vis':'');
  if(n.icon)b.classList.add('branch');
  b.style.left=n.xy[0]/10+'%';b.style.top=n.xy[1]*.15+'%';
  b.innerHTML='<i></i><span>'+n.name+'</span>';
  b.onclick=()=>go(id);$('#pins').append(b);
 }
 const done=log.slice().reverse().find(id=>story(ch,k,flags(log.slice(0,log.indexOf(id))))?.options.some(opt=>opt[1]===id));
 const result=done&&story(ch,k,flags(log.slice(0,log.indexOf(done))))?.options.find(opt=>opt[1]===done)?.[2];
 const info=node.spots[0],loc=m===4&&down[k]?down[k]:layer[m],end=m===81&&k==='20'&&f.dawn;
 const panel=$('article');
 panel.innerHTML='<div class="tag">第'+('零一二三四五六七八'[ch])+'章　'+chapters[ch]+'　 /　'+Object.keys(at).length+' 处足迹</div><h2>'+region.title+'</h2><p class="hook">'+region.hook+'</p><hr><small>'+loc+'</small><h3>'+node.name+'</h3>'+
 (feedback?'<p class="tint">'+feedback+'</p>':'')+
 '<p>'+(end?epilogue(f):actions?.q||(result&&feedback!==result?result:feedback&&result?('此地已走访。'+(focus?.length?'下一站是'+sites[goal].name+'。':'')):info[2]))+'</p><div id="actions"></div><details><summary>此地见闻　·　'+node.spots.length+' 条</summary>'+node.spots.map(([id,name,s])=>'<p><b>'+name+'</b><br>'+s+'</p>').join('')+'</details>';
 panel.scrollTop=0;
 const add=(s,fn,kind='')=>{
 const b=document.createElement('button');b.textContent=s;b.className=kind;
 b.onclick=()=>{if(!busy)fn()};$('#actions').append(b);
 };
 const direct=(s,to)=>add(s,()=>go(to),'way');
 const jump=(s,i,dest)=>add(s,()=>travel(i,dest),'next');
 if(m===81&&k==='15')add('查看独立战场 · 葬日龙狱',()=>view(art.dragon,'葬日龙狱 · 裂天古龙厄兰图斯'),'arena');
 if(actions)for(const [name,key,out] of actions.options)
  add(name,()=>{save();log.push(key);feedback=out;render()},'choice');
 if(m===80&&k==='14'&&f.liftKey)jump('随吊笼登上龙狱 →',81,'15');
 if(m===80&&k==='6'&&f.pass)jump('乘升台直抵日蚀穹廊 →',81,'7');
 if(m===81&&k==='15'&&!f.wing){
  if(f.dragonRoute&&!f.pass)jump('返回地下，改走千盾关',80,'5');
  else add('撤出龙狱，改走皇宫正门',()=>{save();places[81]='7';log=log.filter(s=>s!=='dragonRoute');feedback='已回到正门。古龙仍在托住悬街。';render()});
 }
 if(!actions||k!==goal){
  if(k!==goal&&focus?.length) add('前往 '+sites[goal].name+'　›',()=>go(goal),'hot');
  if(k===goal&&comesNext&&m!==80&&m!==81){
   const next=order[order.indexOf(m)+1];
   jump(({3:'退潮后进入',4:'乘井笼前往',50:'随车队前往',51:'渡河前往',6:'下城坡进入',70:'乘升台登上',71:'沿锚井降入'})[m]+regions[next].title+' →',next,regions[next].start);
  }
 }
 if(m===80&&k!=='14'&&route(edges,k,'14')&&goal!=='14')direct('另走粮道 · 探查龙狱','14');
 if(m===80&&k!=='6'&&route(edges,k,'6')&&goal!=='6')direct('走正门 · 千盾关','6');
 if(m===81&&k==='7'&&!f.wing)jump('查看东南浮岛 · 葬日龙狱',81,'15');
 if(m===3&&k==='8')add('查看地下 · 沉钟禁域',()=>view(art.tide,'钟腹悬殿 → 逆潮法庭 → 双镜星仪宫'));
 if(m===3&&f.ship&&!f.ferry&&k!=='16')direct('支线 · 与船夫订约','16');
 if(m===4&&f.web&&!f.bones&&k!=='7')direct('支线 · 调查翼锁','7');
 if(m===51&&k!=='22'&&!f.hand)direct('支线 · 给医帐装手摇泵','22');
 if(end)add('回到河湾',()=>travel(3,'3'));
 add('查看无标记大图',()=>view(region.img,region.title+' · '+layer[m]));
}
$('#toggle').onclick=()=>{$('#toggle').textContent=$('figure').classList.toggle('plain')?'显示标记':'隐藏标记'};
$('#undo').onclick=()=>{if(!busy&&last.length){({m,log,places,seen,feedback}=JSON.parse(last.pop()));render();$('nav .on').scrollIntoView({block:'nearest',inline:'nearest'})}};
$('#restart').onclick=()=>{if(!busy){save();log=[];places={};seen={};feedback='已从本区入口重新开始，跨章选择已清空。可撤回。';render()}};
$('dialog button').onclick=()=>$('dialog').close();
render();$('nav .on').scrollIntoView({block:'nearest',inline:'nearest'});
