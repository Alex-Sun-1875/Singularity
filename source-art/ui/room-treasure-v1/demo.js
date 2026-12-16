// Local design sandbox. No access to game state, network, or platform services.
(() => {
  const get = id => document.getElementById(id);
  const resources = '../../../src/cocos/assets/resources/';
  const names = ['青铜','白银','黄金','龙纹','神铸'];
  const ranks = ['Ⅰ','Ⅱ','Ⅲ','Ⅳ','Ⅴ'];
  const chapters = ['','第一章','第二章','第三章'];
  const marks = [15,25,40,65,100];
  const maxKeys = [7,10,9,3,1]; // Total proposed free chests per tier across three chapters.
  const rooms = [
    {name:'侧口废税房',district:'血刃隘口',chapter:1,t:0,art:'derelict',map:'stonebridge',at:[70,57],
      story:'封条撕得整整齐齐。来这里的人，甚至带了裁纸刀。',after:'税簿里最后一笔写着「让赶夜路的人过去」。'},
    {name:'近岸绞盘房',district:'断岳前堡',chapter:2,t:2,art:'gears',map:'highlands',at:[45,62],
      story:'卷筒上最后两圈换成了细线，线头一直垂到锁孔。',after:'细线另一端缠着一枚小小的铜顶针。'},
    {name:'黑签封存仓',district:'黑签仓院',chapter:3,t:1,art:'store',map:'riverbend',at:[37,58],
      story:'黑签贴反了。掀开一角，底下的船名是「白雀」。',after:'半张船票上写着「白雀」。右边的水印被撕走了。',extra:'生命药 ×2',pin:[68,29]},
    {name:'伪签账房',district:'黑签仓院',chapter:3,t:1,art:'derelict',map:'riverbend',at:[69,58],
      story:'水洼映出一块浅色的天花板，有人把半张纸藏进了木缝。',after:'票根只剩「左舷第三块板」。船名也被撕走了。',extra:'废铁 ×3',pin:[68,65]},
    {name:'失名囚室',district:'沉钟下殿',chapter:3,t:3,art:'crypt',map:'necropolis',at:[44,58],
      story:'囚衣上只剩针眼。两道灯影之间，石壁上刻着一行船号。',after:'囚徒名簿背面写着同一个名字，写了整整一页。',pin:[70,25]},
    {name:'祭仪内库',district:'沉钟下殿',chapter:3,t:4,art:'gilded',map:'necropolis',at:[38,59],
      story:'铜丝扎紧的纸卷里，传出一声极轻的呼救。',after:'铜丝松开了。满柜的纸卷同时舒展，像一群人终于喘过气。',pin:[69,66]}
  ];
  const baseRates = [[2.4,1.4,.6,0,0],[5,9,7,3,0],[0,10,25,18,7]];
  const enemyNames = ['普通怪','精英','首领'];
  const grades = [
    [[12,'普通'],[20,'精良']],
    [[6,'普通'],[16,'精良'],[20,'稀有']],
    [[10,'精良'],[20,'稀有']],
    [[20,'稀有']],[[20,'稀有']]
  ];
  const ladders = [
    ['1–12　普通装备','13–20　精良装备'],
    ['1–6 普通　7–16 精良　17–20 稀有','14 点起另有一颗宝石'],
    ['1–10　精良装备','11–20　稀有装备'],
    ['11 点起加符纹　18 点起再加宝石','20 点再得一枚核心'],
    ['6 点起加符纹　15 点起再加宝石','20 点再得一枚核心']
  ];
  const floors = ['一件装备 · 一瓶生命药','一件装备 · 一瓶生命药','精良起 · 一颗宝石','稀有装备 · 一颗宝石','稀有装备 · 两颗宝石 · 一枚核心'];
  const paths = {
    new:'<path d="M4 21V10a8 8 0 1 1 16 0v11H4Zm5 0V9l7-2v14M12 14v1"/>',
    lock:'<rect x="4" y="10" width="16" height="12" rx="2"/><path d="M7 10V7a5 5 0 1 1 10 0v3m-5 5v2"/>',
    ready:'<circle cx="16.5" cy="7.5" r="5.2"/><path d="M13 11 3 21m3-3 3 3m0-6 2 2"/>',
    done:'<path d="M4 21V10a8 8 0 1 1 16 0v11H4Zm4-8 3 3 5-6"/>'
  };
  const icon = kind => `<svg class="${kind}" viewBox="0 0 24 24" aria-hidden="true"><g stroke-width="4.6" stroke="#1a130e" fill="#211c17" stroke-linejoin="round">${paths[kind]}</g><g stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.1">${paths[kind]}</g></svg>`;
  const legend = {new:'可进入',lock:'已见 · 缺钥匙',ready:'已见 · 可以开',done:'已开完'};
  // Keep the entrance visible. Only the badge describes the chest inside.
  const door = kind => kind==='lock'||kind==='ready'
    ? `<span class="door">${icon('new')}${icon(kind)}</span>`:icon(kind);
  const focusStage = () => {
    const screen=get('screen'),bounds=screen.getBoundingClientRect();
    if(bounds.top<0||bounds.bottom>window.innerHeight)screen.scrollIntoView({block:'start'});
  };
  get('legend').innerHTML = Object.entries(legend).map(([k,v])=>`<span>${door(k)}${v}</span>`).join('');
  const rule = '<div class="rule"></div>';
  const button = (act,text,main=false) => `<button data-act="${act}" class="${main?'main':''}">${text}</button>`;
  const actions = (a,b) => '<div class="actions">'+a+b+'</div>';
  const line = (a,b) => `<div class="line"><span>${a}</span><strong>${b}</strong></div>`;
  let which,keys,opened,seen,progress,mode,report,casting,storyStep,firstKey;
  function reset(empty=false){
    if(casting)return;
    firstKey=empty;
    which=empty?0:2;keys=empty?[0,0,0,0,0]:[1,1,1,0,1];opened={};seen=new Set([which]);
    progress=marks.map(()=>0);mode='room';report='';storyStep=0;
    render();
  }
  const current = () => rooms[which];
  const symbol = i => opened[i]?'done':!seen.has(i)?'new':keys[rooms[i].t]?'ready':'lock';
  const paired = () => opened[2] && opened[3];
  const summary = gift => '<div class="items">'+gift.items.map(item=>'<span>'+item+'</span>').join('')+'</div>';
  function rates(chapter){
    return baseRates.map(row=>{
      const hi=chapter+1;
      return row.map((p,i)=>i<hi?p:i===hi?row.slice(i).reduce((a,b)=>a+b,0):0);
    });
  }
  function compass(r,large){
    const pins=rooms.map((other,i)=>{
      if(other.district!==r.district)return '';
      const [x,y]=other.pin||[34,28];
      const title=other.name+' · '+legend[symbol(i)];
      return `<span class="pin" title="${title}" style="left:${x}%;top:${y}%">${door(symbol(i))}</span>`;
    }).join('');
    return `<button class="compass" data-act="${large?'enter':'map'}" aria-label="${large?'返回房间':'查看街区门标'}"><span class="disk" style="background-image:url(${resources}atlas/${r.map}.png)">${pins}<span class="arrow"></span></span></button>`;
  }
  function landscape(r){
    const big=mode==='map'||mode==='hunt', box=opened[which],scene=get('scene');
    const story=box&&r.extra&&paired()?'两半船票拼出了去处。白雀号，沉船墓场，左舷第三块板。':box?r.after:r.story;
    scene.className=big?'big':'';
    scene.style.backgroundImage=(big?'linear-gradient(#0c0a09aa,#0c0a09bb),':'')+`url(${resources}expedition/interiors/${r.art}.jpg)`;
    scene.innerHTML=`<div class="place"><p>${chapters[r.chapter]} · ${r.district}</p><h2>${r.name}</h2></div>
      ${compass(r,big)}
      ${big?'':`<button class="chest" data-act="inspect" aria-label="查看${names[r.t]}宝箱" style="left:${r.at[0]}%;top:${r.at[1]}%">
       <span>${icon(symbol(which))} ${box?'已开启':names[r.t]+'宝箱'}</span>
       <img alt="" src="${resources}ui/treasure-v2/chest-${box?'open':'closed'}.png"></button>`}
      <p class="story">${big?'街区门标示意 · '+legend[symbol(which)]:story}</p>`;
  }
  function details(r){
    const t=r.t,name=names[t],record=opened[which],has=keys[t]>0;
    const title=(left,right,heading)=>`<div class="eyebrow">${left}<span class="hold">${right}</span></div><h2>${heading}</h2>${rule}`;
    const status=`${icon('ready')}${name}钥匙 ×${keys[t]}`;
    const map=button('map','稍后再来'),back=button('enter','回到房间',true);
    if(mode==='map'){
      const next=rooms.findIndex((other,i)=>other.district===r.district&&i!==which);
      return title('门标示意',legend[symbol(which)],r.name)+
        `<div class="copy"><h3>${record?'已记入寻宝日志':has?'可以回来开箱':'已记下箱子位置'}</h3>
          <p>${record?'下次看见这扇门，勾记表示宝物已经取完。':has?'钥匙还在。可以进屋开箱，也可以留给别处。':'带回一把'+name+'钥匙，门上的锁就会变成钥匙标记。'}</p>
          ${next<0?'':line(rooms[next].name,legend[symbol(next)])}</div>`+
        actions(button('hunt',has||record?'模拟狩猎':'拓印锁孔'),back);
    }
    if(mode==='hunt'){
      const complete=has||record;
      return title('模拟狩猎',status,complete?'战后清点':name+'锁孔拓印')+
        `<div class="copy">${complete?`<h3>${record?'本箱已开启':'门标亮了 · 可以开箱'}</h3>`:
        line('拓印进度',progress[t]+' / '+marks[t])+`<progress value="${progress[t]}" max="${marks[t]}"></progress><p>普通怪 +1　精英 +5　首领 +20</p>`}
        <p>${report||(firstKey?'第一只怪必掉青铜钥匙。':'拓满必得一把对应钥匙，提前掉落即完成。')}</p></div>
        <div class="fights">${button('pack','普通怪 ×10')}${button('elite','精英 ×1')}${button('boss','首领 ×1')}</div>`+
        actions(button('map','查看门标'),back);
    }
    if(record){
      const {faces,gift}=record;
      const link=r.extra?(storyStep===3?'归票已缝好 · 诺娅的谢礼':paired()?'船票拼合 · 沉船墓场':'白雀号船票 · 半张'):r.name;
      const follow=r.extra?(paired()?button('follow',storyStep===3?'重读归票':'跟随船票',true):button('other','去另一间',true)):button('map','查看门标',true);
      return title('已开箱',faces.length===2?'金 '+faces[0]+'　银 '+faces[1]+'　取 '+Math.max(...faces):'金骰 '+faces[0]+' 点',gift.quality+'装备 ×1')+
        `<div class="copy"><h3>${link}</h3>${summary(gift)}<p>开箱时用去一把${name}钥匙　现有 ${keys[t]} 把</p></div>`+
        actions(button('replay','回看骰面'),follow);
    }
    if(mode==='inspect'){
      return title('箱内明细',status,name+'宝箱')+
        `<div class="copy"><h3>${floors[t]}</h3><p>${ladders[t].join('<br>')}</p>${summary(giftFor(r,1))}</div>`+
        actions(button('map','查看门标'),back);
    }
    return title(ranks[t]+' 阶 · 自由寻宝',status,name+'宝箱')+
      `<div class="copy"><h3>${floors[t]}</h3><p>${ladders[t].join('<br>')}</p>
      <p>${r.extra?'这间另有'+r.extra+' · 半张船票':has?'消耗一把'+name+'钥匙，必定打开。':'缺少'+name+'钥匙。拓印锁孔可定向收集。'}</p></div>`+
      actions(map,has?button('roll','掷骰开箱',true):button('hunt','拓印锁孔',true));
  }
  // A fixed vignette discovered through either order of the two silver chests.
  function letter(){
    const ship=storyStep===1,home=storyStep===2;
    const scene=get('scene');
    scene.className='';
    scene.style.backgroundImage=`url(${resources}expedition/interiors/${ship?'derelict':'house'}.jpg)`;
    const place=ship?'沉船墓场':'归帆镇';
    const title=ship?'沉船船腹':'寡妇的家';
    const clue=ship?'左舷第三块舱板下，卡着一把锈断的银匙。':'门边摆着一双靴子。一只浸透了水，另一只的针脚还很新。';
    scene.innerHTML=`<div class="place"><p>第三章 · ${place}</p><h2>${title}</h2></div><p class="story">${clue}</p>`;
    const text=ship?'匙柄上绕着两股蓝线，和票根上的线一模一样。票背渗出一行小字。':'诺娅把银匙搁在灯边，拿出针线。';
    const quote=ship?'「替我告诉诺娅，鞋底补得很好。一路都没进水。」':'「他的字我认得。给我吧，纸也能缝。」';
    const end='诺娅把两半票缝在一起，剪断线头，分给你一张回程联。海上的灯亮了一下。';
    get('detail').innerHTML=`<div class="eyebrow">白雀号 · 自选故事<span>${storyStep} / 3</span></div>
      <h2>${ship?'断齿的银匙':home?'裁缝 · 诺娅':'缝好的归票'}</h2>${rule}
      <div class="copy"><p>${ship||home?text:end}</p>
      <h3>${ship||home?quote:'纪念页 · 白雀号回程联'}</h3></div>`+
      actions(button('enter','返回宝箱'),ship||home?button('next',ship?'去见诺娅':'递出船票',true):button('map','查看门标',true));
  }
  function render(){
    const r=current();
    if(mode==='story')letter();
    else{landscape(r);get('detail').innerHTML=details(r)}
    const nav=get('routes'),offset=nav.scrollLeft;
    nav.innerHTML=rooms.map((room,i)=>`<button data-act="go${i}" aria-current="${i===which}" aria-label="${room.name}，${legend[symbol(i)]}">${door(symbol(i))}${room.name}</button>`).join('');
    nav.scrollLeft=offset;
    const selected=nav.querySelector('[aria-current=true]');
    if(nav.scrollWidth>nav.clientWidth)nav.scrollLeft=selected.offsetLeft-nav.offsetLeft-(nav.clientWidth-selected.offsetWidth)/2;
    get('keys').innerHTML=icon('ready')+names.map((n,t)=>`<span>${n} <b>${keys[t]}</b></span>`).join('');
    get('caption').textContent=chapters[r.chapter]+' · 钥匙掉落';
    get('odds').innerHTML='<tr><th>敌人</th>'+names.map(n=>'<th>'+n+'</th>').join('')+'<th>合计</th></tr>'+
      rates(r.chapter).map((rate,i)=>'<tr><td>'+enemyNames[i]+'</td>'+[...rate,rate.reduce((a,b)=>a+b,0)].map(v=>'<td>'+(v?+v.toFixed(1)+'%':'—')+'</td>').join('')+'</tr>').join('');
  }
  function fight(kind,n){
    const {chapter,t}=current(),ratesHere=rates(chapter)[kind],drops=[];
    const cap=maxKeys.map((limit,tier)=>limit-Object.keys(opened).filter(i=>rooms[i].t===tier).length);
    let forced=false;
    for(let k=0;k<n;k++){
      const tracing=!keys[t]&&!opened[which];
      if(tracing)progress[t]=Math.min(marks[t],progress[t]+[1,5,20][kind]);
      let roll=Math.random()*100;
      const guarantee=tracing&&progress[t]>=marks[t];
      const tier=firstKey?0:guarantee?t:ratesHere.findIndex(p=>(roll-=p)<0);
      firstKey=false;
      if(tier<0||keys[tier]>=cap[tier])continue;
      keys[tier]++;progress[tier]=0;
      forced ||= guarantee;
      drops.push(names[tier]);
    }
    const found=[...new Set(drops)].map(name=>name+'钥匙 ×'+drops.filter(item=>item===name).length);
    report=enemyNames[kind]+' ×'+n+'　'+(found.length?(forced?'拓印完成 · ':'')+found.join('、'):'未掉落钥匙');
  }
  function giftFor(r,score){
    const t=r.t,quality=grades[t].find(([hi])=>score<=hi)[1];
    const gems=[0,Number(score>=14),1,1+Number(score>=18),2+Number(score>=15)][t];
    const rune=Math.max(0,t-1)+Number(t===3&&score>=11||t===4&&score>=6);
    const core=Number(t===4)+Number(t>=3&&score===20);
    const gold=[8,16,30,60,100][t]*r.chapter;
    const items=[gems&&(t===1?'一级':'二级')+'宝石 ×'+gems,rune&&'符纹 ×'+rune,core&&'核心 ×'+core,
      '金币 ×'+gold,'废铁 ×'+([1,2,3,5,8][t]+(r.extra==='废铁 ×3'?3:0)),t<2&&'生命药 ×'+(r.extra==='生命药 ×2'?3:1)];
    return {quality,items:items.filter(Boolean)};
  }
  async function cast(replay){
    if(casting)return;
    const r=current(),t=r.t;
    if(replay?!opened[which]:opened[which]||!keys[t])return;
    casting=true;
    get('panel').inert=true;
    document.querySelector('.lab').inert=true;
    try{await DiceStage.loaded}catch{
      get('panel').inert=false;document.querySelector('.lab').inert=false;casting=false;
      get('detail').innerHTML='骰盘资源未载入。请保留原型和仓库素材的相对路径。';return;
    }
    if(!replay){
      const preset=get('faces').value,ring=get('ring').checked;
      const faces=Array.from({length:ring?2:1},(_,i)=>preset==='random'?1+Math.floor(Math.random()*20):preset==='pair'?[7,16][i]:Number(preset));
      opened[which]={faces,gift:giftFor(r,Math.max(...faces))};
      keys[t]--;
    }
    const {faces,gift}=opened[which];
    const stage=DiceStage.bind({faces,ring:faces.length===2,label:names[t]+'宝箱',action:'查看所得',
      prize:{award:gift.quality+'装备 ×1',color:gift.quality==='稀有'?'grade2':'gold'},
      done(){casting=false;document.querySelector('.lab').inert=false;mode='room';render()}});
    stage.play();
  }
  get('panel').addEventListener('click',event=>{
    const act=event.target.closest('button')?.dataset.act;
    if(!act||casting)return;
    focusStage();
    if(act==='roll'||act==='replay')return cast(act==='replay');
    if(act==='follow'&&paired()){
      mode='story';storyStep=Math.max(storyStep,1);
    }else if(act==='next'&&mode==='story'){
      storyStep=Math.min(3,storyStep+1);
    }else if(act.startsWith('go')||act==='other'){
      const id=act==='other'?rooms.findIndex((r,i)=>r.district===current().district&&i!==which):Number(act.slice(2));
      if(!rooms[id])return;
      which=id;seen.add(which);mode='room';
    }else if(act==='pack')fight(0,10);
    else if(act==='elite')fight(1,1);
    else if(act==='boss')fight(2,1);
    else if(act==='hunt'){mode='hunt';report=''}
    else mode=act==='enter'?'room':act;
    render();
  });
  get('faces').onchange=()=>{if(get('faces').value==='pair')get('ring').checked=true};
  get('ring').onchange=()=>{if(!get('ring').checked&&get('faces').value==='pair')get('faces').value='random'};
  get('reset').onclick=()=>{reset();focusStage()};
  get('empty').onclick=()=>{reset(true);focusStage()};
  reset();
})();
