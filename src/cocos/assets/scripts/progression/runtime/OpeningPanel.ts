import {BlockInputEvents,Button,Color,Label,Node,sys} from 'cc';
import type {Hud} from '../../app/Hud';
import {OPENING_BANDS,OPENING_FAMILIES,OPENING_HAIR,OPENING_SOURCE,openingGrade,openingWeapon,type OpeningJourney} from '../../chapters/chapter-01/data/OpeningJourney';
import {hasAttackEchoes} from '../../combat/common/CombatEchoes';
import {COMBAT_SKILL_LIST} from '../../combat/data/PureSkills';
import {COMBAT_SKILL_ICONS} from '../../combat/runtime/CombatSkillIcons';
import type {D20RollPanel} from '../../dice/runtime/D20RollPanel';
import {EQUIPMENT} from '../../equipment/data/Equipment';
import {CHEST_QUALITY_BANDS} from '../../treasure/common/TreasureRules';
import {viewportMetrics} from '../../platform/ViewportMetrics';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {qualityFeedbackRole} from '../../shared/ui/FeedbackPalette';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {GoldMenuButton} from '../../shared/ui/GoldMenuButton';
import {startMenuText} from '../../journey/locales/StartMenuText';
import {applyRpgFont} from '../../shared/ui/RpgFont';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {COMBAT_LOADOUTS} from '../common/CombatLoadouts';
import {hairDescriptions,hairNames,openingSkillPreview,roles,topics} from './OpeningCopy';

// The guide compares the same sample chest without drawing from a save or granting loot.
const trial={gold:7,silver:16,bands:CHEST_QUALITY_BANDS[3]};
const bronze='ui/quiet-bronze/';
const base=new Color(34,33,30),line=new Color(108,93,70),soft=new Color(219,210,193);
const active=F.color('selection.highlight'),selected=F.color('selection.surface');
const skillsFor=(o:OpeningJourney)=>COMBAT_SKILL_LIST.filter(s=>s.style===(o.family??'WAR')).sort((a,b)=>a.unlockLevel-b.unlockLevel);

/** The journey owns the choices. Only browsing and transient feedback live here. */
export class OpeningPanel {
 private skill=0;
 private topic=0;
 private inspect=false;
 private example?:'single'|'pair';
 rolling=false;
 busy=false;
 error='';
 restore?:'legacy'|'saves';
 constructor(private readonly hud:Hud,private readonly dice:D20RollPanel){}
 browse(o:OpeningJourney,command:string){
  if(this.inspect){if(command==='dismiss')this.inspect=false;return true;}
  if(o.step==='guide'){
   if(this.example){
    if(command==='trial-close'){this.dice.clear();this.example=undefined;}
    return true;
   }
   if(topics[this.topic].id==='dice'&&(command==='trial-single'||command==='trial-pair')){
    this.example=command==='trial-pair'?'pair':'single';return true;
   }
   if(command==='inspect'&&topics[this.topic].id==='treasure'){this.inspect=true;return true;}
  }
  if(o.step==='profession'){
   if(command.startsWith('family:'))this.skill=0;
   const skill=skillsFor(o).findIndex(s=>command==='skill:'+s.id);
   if(skill>=0){this.skill=skill;return true;}
  }
  return false;
 }

 private root!:Node;
 private u=1;
 private minHit=48;
 private gap=8;
 private box(x:number,y:number,w:number,h:number,fill?:Color,edge?:Color,r=0){
  const u=this.u,g=this.area('Surface',x,y,w,h).addComponent(CompactGraphics);
  g.roundRect(-w*u/2,-h*u/2,w*u,h*u,r*u);
  if(fill){g.fillColor=fill;g.fill();}
  if(edge){g.lineWidth=u;g.strokeColor=edge;g.stroke();}
 }
 // Layout coordinates follow the approved 844 × 390 landscape canvas.
 private area(name:string,x:number,y:number,w:number,h:number){
  const u=this.u;
  return this.hud.node(name,this.root,(x+w/2-422)*u,(195-y-h/2)*u,w*u,h*u);
 }
 private art(id:string,x:number,y:number,w:number,h:number){
  const path=id.includes('/')?id:bronze+id,u=this.u;
  const node=UiSkin.sprite(this.root,path,w*u,h*u).node;
  node.setPosition((x+w/2-422)*u,(195-y-h/2)*u);
  return node;
 }
 private text(value:string,x:number,y:number,w:number,size:number,color=C.ink,align:'left'|'center'|'right'='left',display=false,wrapHeight=0){
  const u=this.u;
  const label=this.hud.text(this.root,value,(x+w/2-422)*u,(195-y)*u,w*u,size*u,color,(wrapHeight||size*1.65)*u);
  label.enableWrapText=!!wrapHeight;
  label.horizontalAlign=align==='left'?Label.HorizontalAlign.LEFT:align==='center'?Label.HorizontalAlign.CENTER:Label.HorizontalAlign.RIGHT;
  if(display)applyRpgFont(label);
  return label;
 }
 private hit(action:string,x:number,y:number,w:number,h:number){
  const height=Math.max(h,this.minHit),width=Math.max(w,this.minHit);
  const node=this.area('opening:'+action,x+(w-width)/2,y+(h-height)/2,width,height);
  node.addComponent(Button).transition=Button.Transition.NONE;
  node.on(Button.EventType.CLICK,()=>this.hud.actions.click('opening:'+action));
 }
 private tick(x:number,y:number){
  this.box(x,y,16,16,selected,active,3);
  this.text('✓',x,y+8,16,13,C.ink,'center');
 }
 render(o:OpeningJourney){
  const {hud}=this,{width,height}=hud,safe=sys.getSafeAreaRect(false);
  hud.clearModal();
  hud.modal.setSiblingIndex(hud.root.children.length-1);
  const cover=hud.node('OpeningJourney',hud.modal,0,0,width,height);
  cover.addComponent(BlockInputEvents);
  const g=cover.addComponent(CompactGraphics);
  g.fillColor=base;g.rect(-width/2,-height/2,width,height);g.fill();
  const u=this.u=Math.min(safe.height/390,safe.width/786,width/844,height/390);
  const pixel=Math.max(hud.uiUnit,hud.touchTargetSize/48,hud.height/360);
  this.minHit=Math.max(48,48*pixel/u);
  this.gap=Math.max(8,8*pixel/u);
  this.root=hud.node('OpeningContent',cover,safe.x+(safe.width-width)/2,safe.y+(safe.height-height)/2,844*u,390*u);
  const page=o.step==='appearance'?0:o.step==='profession'?1:o.step==='weapon'||o.step==='result'?2:3;
  if(page===3&&this.example){this.trialRoll(this.example==='pair');return;}
  if(page===0)this.art('opening-hall',0,0,844,390);
  if(page===3){
   this.topic=Math.max(0,topics.findIndex(t=>t.id===o.topic));
   const topic=topics[this.topic];
   // The pass spans the header and footer, with extra scenery outside the safe frame.
   if(topic.id==='hunt')this.art('opening-hunt',-58,-45,960,480);
   else if(topic.id==='dice')this.art('opening-gate',37,111,770,215);
   else this.art('opening-'+(topic.id==='treasure'?'ford':topic.id),37,111,770,215);
  }
  this.header(page);
  if(page===0)this.appearance(o);
  if(page===1)this.profession(o);
  if(page===2)this.weapon(o);
  if(page===3)this.guide();
  this.footer(o,page);
  if(this.inspect)this.ring();
 }
 private header(page:number){
  const y=page>=2?26:30,menu=viewportMetrics.menuRect;
  const right=Math.min(807,menu?422+(this.hud.width*(menu.left/menu.windowWidth-.5)-this.root.position.x)/this.u-10:807);
  this.art('prep-crest-sword-v5',37,y-12,24,24);
  this.text(['角色外观','选择职业','第一把武器','玩法介绍'][page],70,y,224,21,C.ink,'left',true);
  const steps=['外观','职业','武器','玩法'];
  steps.forEach((name,i)=>{
   const x=right-43-(steps.length-1-i)*70;
   this.text((i<=page?'◆ ':'◇ ')+name,x,y,43,12,i===page?C.goldLight:soft,'center');
   if(i<steps.length-1)this.box(x+48,y,16,.6,line);
  });
  this.box(page?37:400,page>=2?46:53,page?770:407,.55,line);
 }
 private appearance(o:OpeningJourney){
  this.art('opening-attire',175.3,39.8,107.5,298.4);
  this.art('appearance-hair-'+o.hair,206.5,38.3,44.8,44.8);
  this.art('prep-identity-v5',170.5,350,117,24);
  this.text('拉斐尔',171,362,117,15,C.goldLight,'center',true);
  this.text('发型',446,91,130,23,C.ink,'left',true);
  this.box(446,113,361,.6,line);this.box(446,112,49,1.8,C.gold);
  OPENING_HAIR.forEach((id,i)=>{
   const x=446+(i%2)*185,y=126+Math.floor(i/2)*80,on=o.hair===id;
   this.box(x,y,175,70,on?selected:new Color(51,46,40),on?active:line,4);
   this.art('opening-collar',x+1,y+1,70,68);
   this.art('appearance-hair-'+id,x+6.5,y+2,57.3,57.3);
   this.text(hairNames[id].slice(2),x+74,y+35,80,16,C.ink,'left',true);
   if(on)this.tick(x+156,y+3);
   this.hit('hair:'+id,x,y,175,70);
  });
  this.text(hairDescriptions[o.hair],446,298,361,13,soft);
 }
 private profession(o:OpeningJourney){
  OPENING_FAMILIES.forEach((id,i)=>{
   const x=37+(i%2)*167,y=64+Math.floor(i/2)*134;
   this.art('opening-card-'+id.toLowerCase(),x,y,157,124);
   if(id===o.family){this.box(x,y,157,124,F.color('selection.edge',42),active,6);this.tick(x+136,y+5);}
   this.text(COMBAT_LOADOUTS[id].name,x+11,y+86,137,17,C.ink,'left',true);
   this.text(roles[id].tag,x+11,y+106,137,12,soft);
   this.hit('family:'+id,x,y,157,124);
  });
  const family=o.family??'WAR',skills=skillsFor(o),focus=skills[this.skill]??skills[0];
  this.box(386,64,.55,258,line);
  this.text(COMBAT_LOADOUTS[family].name,402,77,98,22,C.ink,'left',true);
  this.text(roles[family].style,508,79,299,13,soft);
  const pitch=Math.max(62,this.minHit+this.gap),top=100-Math.min(6,pitch-62);
  skills.forEach((s,i)=>{
   const x=402+(i%5)*82.5,y=top+Math.floor(i/5)*pitch;
   if(s===focus)this.box(x,y,74,54,selected,active,5);
   this.art('ui/combat-relief/'+COMBAT_SKILL_ICONS[s.id],x+20,y+1,34,34);
   this.text(s.name,x+1,y+44,72,12,s===focus?C.ink:soft,'center');
   this.hit('skill:'+s.id,x+this.gap/2-4,y+this.gap/2-4,82-this.gap,62-this.gap);
  });
  const divider=Math.max(224,top+pitch+60),step=(319-divider-15)/4;
  this.box(402,divider,405,.55,line);
  const type=focus.activation==='automatic'?'自动强化':['WAR_03','BOW_07','FIR_03','THU_06'].includes(focus.id)?'自保':focus.type==='passive'?'被动':focus.type==='ultimate'?'终极':'主动';
  const offset=focus.name.length*18+12;
  const title=divider+15,preview=openingSkillPreview(focus);
  this.text(focus.name,402,title,offset-5,18,C.goldLight,'left',true);
  this.text((focus.unlockLevel===1?'开局可用':'角色'+focus.unlockLevel+'级解锁')+' · '+type,402+offset,title+1,120,12,soft);
  if(family==='WAR'&&hasAttackEchoes(focus.id))this.text('分身按已解锁分身技能的最低等级计算',610,title+1,197,12,soft,'right');
  this.text(preview.description,402,title+step,405,13);

  const header=title+2*step,left=492,column=(807-left)/focus.ranks.length;
  this.box(402,header-step*.45,405,step*.9,C.inset,undefined,3);
  this.text('技能等级',406,header,83,12,C.goldLight);
  focus.ranks.forEach((r,i)=>this.text(r.rank+'级',left+column*i,header,column,12,C.goldLight,'center'));
  preview.rows.forEach(([label,value],index)=>{
   const y=header+(index+1)*step;
   this.text(label,406,y,83,12,soft);
   focus.ranks.forEach((r,i)=>this.text(value(r),left+column*i,y,column,13,C.ink,'center'));
  });
 }
 private guide(){
  const pitch=(770+this.gap)/topics.length,tab=pitch-this.gap;
  topics.forEach((t,i)=>{
   const x=37+i*pitch,on=i===this.topic;
   this.text(t.name,x,78,tab,15,on?C.goldLight:soft,'center',true);
   this.box(x,101,tab,on?1:.5,on?C.gold:line);
   if(on)this.text('◆',x,101,tab,9,C.goldLight,'center');
   this.hit('topic:'+t.id,x,54,tab,48);
  });
  const t=topics[this.topic],hunt=t.id==='hunt';
  if(t.id==='dice'){this.diceGuide();return;}
  if(t.id==='treasure'){
   this.text('第一章 · 兽潮之夜  —  南渡码头',59,135,301,12,C.goldLight);
   this.text('狼与鹿同渡',58,168,286,31,C.ink,'left',true);
   this.text('冠龙纹矛尖在河石上磕了三下。',59,203,291,14);
   this.text('对岸的狼跟着鹿下了水，一眼也没看它。',59,226,291,14);
   this.text('最终战利品 · 神器戒指',623,274,162,12,C.goldLight,'center');
   this.text('厄兰图斯之戒',619,300,183,23,C.goldLight,'center',true);
   const u=this.u,lens=this.area('Magnifier',775,267,14,14).addComponent(CompactGraphics);
   lens.lineWidth=u;lens.strokeColor=C.goldLight;lens.circle(-1.5*u,1.5*u,4.5*u);lens.stroke();
   lens.moveTo(2*u,-2*u);lens.lineTo(6*u,-6*u);lens.stroke();
   const top=Math.max(111,78+this.minHit/2+this.gap);
   this.hit('inspect',616,top,191,358-this.minHit/2-this.gap-top);
  }else{
   if(!hunt)this.box(37,111,770,215,undefined,line,4);
   this.text(t.title!,57,139,440,hunt?26:22,C.ink,'left',true);
   const textWidth=hunt?410:439;
   this.text(t.intro!,57,189,textWidth,14,soft,'left',false,64);
   this.box(57,228,textWidth-2,.6,line);
   t.facts!.forEach(([title,body],i)=>{
    const y=252+42*i;
    this.text(title,57,y,65,13,C.goldLight);
    this.text(body,128,y,365,13,soft,'left',false,40);
   });
   if(hunt){
    this.box(563,305,29,.6,C.gold);
    this.box(740,305,29,.6,C.gold);
    this.text(t.caption!,592,305,148,16,C.goldLight,'center',true);
   }else this.text(t.caption!,531,306,260,14,C.ink,'right');
  }
 }
 private diceGuide(){
  const u=this.u;
  this.box(37,111,770,215,undefined,line,4);
  this.text('黄金宝箱',57,139,124,23,C.ink,'left',true);
  this.text('试投不发放物品',182,141,165,13,C.goldLight);
  this.text('开宝箱或领取首领战利品时，掷一枚二十面骰。',57,176,330,14,soft);
  this.text('戴上幸运之戒，同时掷两枚，按高点结算一次。',57,200,330,14,soft);
  this.box(57,219,305,.6,line);
  trial.bands.forEach((band,i)=>{
   const start=i?trial.bands[i-1].high+1:1;
   this.text(start+'–'+band.high+' 点  ·  '+band.quality+'装备',57+155*i,242,151,14,F.color(qualityFeedbackRole(band.quality)));
  });
  this.dice.preview(this.area('GuideDie',381,133,338,189),338*u,189*u,u);
  for(const [action,label,x,w] of [['trial-single','普通开箱',57,119],['trial-pair','试用幸运之戒',189,156]] as const){
   const node=this.area('opening:'+action,x,288-this.minHit/2,w,this.minHit);
   node.addComponent(GoldMenuButton).configure({label,width:w*u,height:this.minHit*u,unit:u,visualHeight:38*u,
    fontSize:15*u,ink:C.goldLight},()=>this.hud.actions.click('opening:'+action));
  }
 }

 private trialRoll(pair:boolean){
  const u=this.u,score=pair?Math.max(trial.gold,trial.silver):trial.gold;
  const band=trial.bands.find(b=>score<=b.high)!;
  this.art('opening-gate',-274,0,1392,390);
  this.art('ui/treasure-v2/veil',-274,0,1392,390);
  this.box(-274,0,1392,390,new Color(8,7,14,150));
  if(pair)this.art('ui/treasure-v2/lucky-crest',236,0,372,72);
  this.text(pair?'幸运之戒 · 好事成双':'黄金宝箱',222,pair?79:54,400,19,C.goldLight,'center',true);
  const host=this.area('GuideRoll',184,pair?29:11,476,304);
  const skip=this.area('SkipGuideRoll',-422,-195,1688,780);
  skip.addComponent(BlockInputEvents);skip.on(Node.EventType.TOUCH_END,()=>this.dice.skip());
  const reveal=this.root=this.area('GuideResult',0,0,844,390);
  const detail=pair?'金骰 '+trial.gold+' 点　银骰 '+trial.silver+' 点　·　采用 '+score+' 点':score+' 点';
  this.text(detail+'　·　'+band.quality+'装备',135,293,574,16,F.color(qualityFeedbackRole(band.quality)),'center',true);
  const button=this.area('opening:trial-close',332,338-this.minHit/2,180,this.minHit);
  button.addComponent(GoldMenuButton).configure({label:'返回介绍',width:180*u,height:this.minHit*u,unit:u,visualHeight:38*u,
   fontSize:15*u,skin:'rpg-button-gold-v3',ink:C.dark},()=>this.hud.actions.click('opening:trial-close'));
  this.dice.rollIn(host,476*u,304*u,u,pair?'guide:pair':'guide:single',trial.gold,{silver:pair?trial.silver:undefined,reveal});
 }

 private ring(){
  const veil=this.area('InspectRelic',-422,-195,1688,780);
  veil.addComponent(BlockInputEvents);
  this.box(-422,-195,1688,780,new Color(7,9,10,230));
  this.art('opening-signet',206,21,432,288);
  this.box(206,309,432,60,new Color(16,19,21));
  this.box(206,21,432,348,undefined,line,6);
  this.text('神器戒指　／　裂天古龙·厄兰图斯',222,324,290,12,C.goldLight);
  this.text('厄兰图斯之戒',222,350,290,22,C.ink,'left',true);
  this.box(535,315,88,48,selected,active,5);
  this.text('收起',535,339,88,15,C.ink,'center');
  this.hit('dismiss',535,315,88,48);
 }
 private weapon(o:OpeningJourney){
  const family=o.family!,score=o.score,grade=score?openingGrade(score):-1;
  const item=EQUIPMENT[openingWeapon(family,score??1)],result=!!score&&!this.rolling;
  this.art('opening-gate',38,58,768,216);
  this.box(38,274,768,47,new Color(35,38,34));
  this.box(37,57,770,265,undefined,line,5);
  const y=result?106:96;
  this.text('第一章 · 兽潮之夜',61,y,150,13,C.goldLight);
  if(result){
   const color=F.color(qualityFeedbackRole(item.quality));
   this.box(202,95,108,23,C.inset,color,3);
   this.text(score+' 点  ·  '+item.quality,202,106,108,14,color,'center');
   this.text(item.name,60,147,300,35,C.ink,'left',true);
   this.text('这把'+roles[family].weapon+'归你了。领取后，将装备到主手。',61,185,300,14);
   const w=item.kind==='sword'?76:item.kind==='bow'||family==='FIR'?66:41;
   const art=family==='FIR'?'opening-fire-':'equipment/v3/runtime-icons/art_'+item.kind+'_';
   this.art(art+(grade+1),556-w/2,34,w,264).angle=-58;
  }else{
   this.text('掷骰领'+roles[family].weapon,60,133,300,35,C.ink,'left',true);
   this.text('石桥镇的军需官把骰盘推到你面前。',61,172,283,14);
   this.text('“一人一掷。看看哪把武器归你。”',61,194,303,14);
   const host=this.area('OpeningDie',376,78,338,189);
   if(this.rolling&&score)this.dice.rollIn(host,338*this.u,189*this.u,this.u,OPENING_SOURCE,score);
   else this.dice.preview(host,338*this.u,189*this.u,this.u);
  }
  this.art('ui/combat-relief/'+COMBAT_SKILL_ICONS[family+'_01'],61,result?211:219,26,26);
  this.text(COMBAT_LOADOUTS[family].name+'   ·   '+item.weaponFamily,95,result?224:232,237,13,C.goldLight);
  this.text('点数与品质',61,298,100,13,soft);
  OPENING_BANDS.forEach((band,i)=>{
   const start=i?OPENING_BANDS[i-1].max+1:1,x=[174,276,387][i],on=result&&grade===i;
   const color=F.color(qualityFeedbackRole(band.quality));
   this.text('◆',x,298,14,9,color);
   this.text(start+'–'+band.max+'  '+band.quality,x+15,298,95,14,on?color:soft);
   if(on)this.box(x,313,92,1,color);
  });
 }
 private footer(o:OpeningJourney,page:number){
  const claim=o.step==='result',back=page===1||o.step==='weapon';
  const disabled=page===1&&!o.family||this.rolling||this.busy;
  const action=['profession','weapon',claim?'claim':'roll','start'][page];
  const label=['选择职业','第一把武器',this.rolling?'掷骰中…':this.busy?'装备中…':claim?'领取并装备':'投掷','开始冒险'][page];
  const note=['发型可在人物页更换',o.family?'下一步掷骰领取职业武器':'请选择一个职业',this.rolling?'骰子已掷出':claim?'领取并装备后查看玩法介绍':'仅可掷一次，最高蓝色稀有',''][page];
  this.box(page?37:453,332,page?770:354,.55,line);
  if(back){
   this.text('〈  上一步',35,357,115,14,soft);
   this.hit('back',37,334,113,48);
  }
  const x=page===2?648:665,w=805-x;
  if(page===0&&this.restore&&!this.error){
   const u=this.u,w=151;
   this.area('opening:restore',446,358-this.minHit/2,w,this.minHit).addComponent(GoldMenuButton).configure({
    label:this.restore==='legacy'?'复制旧旅程':startMenuText('saves'),width:w*u,height:this.minHit*u,unit:u,
    skin:'start-menu-secondary-v8',visualHeight:38*u,fontSize:16*u,
   },()=>this.hud.actions.click('opening:restore'));
  }else if(page===3&&!this.error){
   const item=EQUIPMENT[openingWeapon(o.family!,o.score!)];
   this.text('已装备  ·  '+item.name,37,357,420,14,F.color(qualityFeedbackRole(item.quality)));
  }else{
   const left=page===0?414:back?158:37;
   this.text(this.error||note,left,357,x-left-16,13,this.error?C.red:soft,left===37?'left':'right');
  }
  const u=this.u,button=this.area('opening:'+action,x,358-this.minHit/2,w,this.minHit);
  button.addComponent(GoldMenuButton).configure({label:label+(page<2?'  〉':''),width:w*u,height:this.minHit*u,unit:u,
   skin:'start-menu-primary-v8',visualHeight:38*u,fontSize:17*u,disabled},()=>this.hud.actions.click('opening:'+action));
 }
}
