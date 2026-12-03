import {ELEMENTS,playerDamageTakenMultiplier,defenseRating} from '../../combat/data/CombatBalance';
import {equippedDefense,equippedPenetration} from '../common/EquipmentDice';
import {viewportMetrics} from '../../platform/ViewportMetrics';
import {resourceProfile} from '../../combat/common/ClassResource';
import {CompactMask as Mask} from '../../shared/ui/CompactMask';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {BlockInputEvents,ButtonComponent as Button,Color,Graphics,Label,Node,ScrollView,ScrollBar,sys,UITransform} from 'cc';
import type {GameSession} from '../../core/GameSession';
import {SKILLS,ACTION_NAMES,type SkillId} from '../../progression/common/SkillChecks';
import {EQUIPMENT} from '../data/Equipment';
import {getArea} from '../../world/data/WorldData';
import {Hud} from '../../app/Hud';
import {UiSkin} from '../../shared/ui/UiSkin';
import {GoldPanelHeader} from '../../shared/ui/GoldPanelHeader';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {CharacterPreview} from '../../actors/runtime/CharacterPreview';
import {headgearHidden,headgearVisible} from '../../actors/runtime/Hairstyles';
import {preparationText as pt} from '../../progression/locales';
import {FlatCharacterPreview} from '../../actors/runtime/FlatCharacterPreview';
import {COMBAT_RULES} from '../../combat/data/PureSkills';
import {applyRpgFont} from '../../shared/ui/RpgFont';
import {renderEquipmentGallery} from './EquipmentGallery';
import {PREPARATION_DESIGN as D} from '../../shared/ui/PreparationTheme';

export type CharacterTab='appearance'|'attributes'|'skills'|'catalog';
type ViewState={skill:SkillId};
const states=new WeakMap<GameSession,ViewState>();
const SKILL_TEXT:Record<SkillId,string>={insight:'读懂人物的言外之意，判断其动机与隐瞒。',persuasion:'比对抄件、证词与记录，找出可以被现场验证的矛盾。',investigation:'仔细寻找文字、机关与遗物留下的线索。',sleight:'用灵巧的双手处理锁具、诱片和精密装置。',athletics:'凭借力量与身体控制，应对攀爬、推移和障碍。'};

/** Character appearance, exploration checks and the equipment catalogue. */
export function renderCharacterPanel(hud:Hud,game:GameSession,tab:CharacterTab){
 const state=states.get(game)??{skill:'insight' as SkillId};states.set(game,state);
 new CharacterPanel(hud,game,tab,state).show();
}

class CharacterPanel {
 private readonly mobile=sys.isMobile;private readonly font:number;private readonly hit:number;
 private panel:Node;private right:Node;private summaryHost:Node;private skillButtons=new Map<SkillId,Node>();private preview:CharacterPreview|FlatCharacterPreview|null=null;
 private width=0;private height=0;private bodyH=0;private leftW=0;private middleW=0;private rightW=0;
 constructor(private readonly hud:Hud,private readonly game:GameSession,private readonly tab:CharacterTab,private readonly state:ViewState){const cssHeight=viewportMetrics.windowSize.height/Math.max(1,viewportMetrics.devicePixelRatio);this.font=this.mobile?Math.max(28,Math.ceil(14*hud.height/cssHeight)):17;this.hit=this.mobile?Math.max(88,Math.ceil(48*hud.height/cssHeight)):48;}
 private label(parent:Node,value:string,x:number,y:number,w:number,size=this.font,color=C.ink,h=40){const actual=Math.max(size,12*this.hud.height/390),l=this.hud.text(parent,value,x,y,w,actual,color,Math.max(h,actual*1.34));applyRpgFont(l);l.lineHeight=actual*1.34;l.overflow=Label.Overflow.CLAMP;l.enableWrapText=true;return l;}
 private button(parent:Node,title:string,x:number,y:number,w:number,h:number,name:string,click:()=>void,selected=false){
  const n=this.hud.node(name,parent,x,y,w,h);UiSkin.button(n,w,h);const label=this.label(n,title,0,0,w-16,this.font,C.ink,h-4);label.horizontalAlign=Label.HorizontalAlign.CENTER;
  if(selected){const line=n.addComponent(CompactGraphics);line.strokeColor=C.route;line.lineWidth=2;line.roundRect(-w/2+2,-h/2+2,w-4,h-4,4);line.stroke();}
  n.on(Button.EventType.CLICK,click);return n;
 }
 private rule(parent:Node,y:number,w:number){const n=this.hud.node('CharacterRule',parent,0,y,w,2),g=n.addComponent(CompactGraphics);g.strokeColor=new Color(C.line.r,C.line.g,C.line.b,145);g.lineWidth=1;g.moveTo(-w/2,0);g.lineTo(w/2,0);g.stroke();g.moveTo(-7,-3);g.lineTo(0,1);g.lineTo(7,-3);g.stroke();}
 private scroll(parent:Node,x:number,y:number,w:number,h:number,contentH:number){const host=this.hud.node('CharacterScroll',parent,x,y,w,h),viewport=this.hud.node('Viewport',host,0,0,w,h);viewport.addComponent(Mask).type=Mask.Type.GRAPHICS_RECT;const content=this.hud.node('Content',viewport,0,h/2,w,Math.max(h,contentH));content.getComponent(UITransform)!.setAnchorPoint(.5,1);const scroll=host.addComponent(ScrollView);scroll.content=content;scroll.horizontal=false;scroll.vertical=true;scroll.cancelInnerEvents=true;if(contentH>h+1){const track=this.hud.node('CharacterScrollbar',host,w/2-2,0,3,h),bar=track.addComponent(ScrollBar),handle=UiSkin.asset(track,'bar-focus-fill',3,24,false);handle.node.setScale(1,1,1);handle.node.getComponent(UITransform)!.setContentSize(3,24);handle.color=C.route;bar.handle=handle;bar.direction=1;bar.enableAutoHide=false;scroll.verticalScrollBar=bar;}return content;}
 show(){
  this.hud.clearModal();const shade=this.hud.node('CharacterBackdrop',this.hud.modal,0,0,this.hud.width,this.hud.height);shade.addComponent(BlockInputEvents);const g=shade.addComponent(CompactGraphics);g.fillColor=new Color(0,0,0,176);g.rect(-this.hud.width/2,-this.hud.height/2,this.hud.width,this.hud.height);g.fill();
  const safe=sys.getSafeAreaRect(false),left=-this.hud.width/2+Math.max(20,safe.x),right=-this.hud.width/2+Math.min(this.hud.width-20,safe.x+safe.width),bottom=-this.hud.height/2+Math.max(18,safe.y),top=-this.hud.height/2+Math.min(this.hud.height-18,safe.y+safe.height);
  this.width=Math.min(right-left,1460);this.height=Math.min(top-bottom,676);this.panel=this.hud.panel(this.hud.modal,(left+right)/2,(top+bottom)/2,this.width,this.height,C.background);this.panel.name='CharacterPanel';
  this.leftW=this.mobile?250:224;this.middleW=440;this.rightW=this.width-this.leftW-this.middleW-64;this.bodyH=this.height-this.hit-112;
  const headerY=this.height/2-this.hit/2-10;this.label(this.panel,'拉斐尔',-this.width/2+this.hit+115,headerY,190,this.mobile?32:25,C.gold,this.hit);
 const tabs:[CharacterTab,string,string][]=[['appearance','外观','appearance'],['attributes','属性成长','attributes'],['skills','战斗技能','checks'],['catalog','装备图谱','equipment-catalog']];const tabW=this.mobile?156:126;
 tabs.forEach(([id,title,action],i)=>this.button(this.panel,title,-100+i*(tabW+Math.max(8,8*this.hud.height/390)),headerY,tabW,this.hit,'character:tab:'+id,()=>this.hud.actions.click(action),this.tab===id&&id!=='skills'));
  GoldPanelHeader.attach(this.panel,{width:this.width,unit:this.hud.uiUnit,hit:this.hit,centerY:headerY,viewport:this.hud,action:'character:return'},()=>this.hud.actions.click(this.tab==='appearance'?'attributes':'close'));
  this.rule(this.panel,this.height/2-this.hit-15,this.width-36);
  const bodyY=-8;const leftX=-this.width/2+16+this.leftW/2,middleX=-this.width/2+this.leftW+32+this.middleW/2,rightX=this.width/2-16-this.rightW/2;
  if(this.tab==='catalog'){
   const host=this.hud.node('EquipmentGalleryHost',this.panel,0,bodyY,this.width-32,this.bodyH);renderEquipmentGallery(this.hud,this.game,host,this.width-32,this.bodyH);
  }else{
   const left=this.hud.panel(this.panel,leftX,bodyY,this.leftW,this.bodyH,C.panel);left.name='CharacterSummary';this.summaryHost=left;this.summary(left);
   const middle=this.hud.node('CharacterPaperDoll',this.panel,middleX,bodyY,this.middleW,this.bodyH);this.paperDoll(middle);
   this.right=this.hud.panel(this.panel,rightX,bodyY,this.rightW,this.bodyH,C.dark);this.right.name='CharacterContent';this.paintRight();
  }
 this.label(this.panel,'旅程 · '+getArea(this.game.state.area).name,-this.width/2+235,-this.height/2+27,440,this.mobile?24:15,C.muted,34);
 }
 private summary(host:Node){
  if(this.tab==='skills'){this.skillSummary(host);return;}
 const s=this.game.state,p=s.player,progress=this.game.progressionView(),defense=equippedDefense(s),contentW=this.leftW-24,textW=contentW-2*D.contentInsets.text,ruleW=contentW-2*D.contentInsets.rule,content=this.scroll(host,0,0,contentW,this.bodyH-24,this.mobile?1276:908);
  let y=-24;this.label(content,'自由探险者',0,y,textW,this.font+2,C.gold,40).horizontalAlign=Label.HorizontalAlign.CENTER;y-=46;
  const emblem=this.hud.node('CharacterEmblem',content,0,y-22,58,58);const g=emblem.addComponent(CompactGraphics);g.strokeColor=C.gold;g.lineWidth=2;g.circle(0,0,24);g.stroke();for(let i=0;i<8;i++){const a=i*Math.PI/4;g.moveTo(Math.cos(a)*27,Math.sin(a)*27);g.lineTo(Math.cos(a)*33,Math.sin(a)*33);}g.stroke();UiSkin.sprite(emblem,'ui/icons/attack',30,30,C.gold);y-=78;
 const reduction=(rating:number)=>`${((1-playerDamageTakenMultiplier(rating))*100).toFixed(1)}%`;
 const rows:[string,string][]=[['角色等级',`Lv${progress.level} / ${progress.maxLevel}`],['生命',`${Math.ceil(p.hp)} / ${p.maxHp}`],['技能威力',progress.baseSkillPower.toFixed(1)],['命中值',progress.accuracy.toFixed(1)],['闪避值',progress.evasion.toFixed(1)],[resourceProfile(s).name,`${Math.floor(p.focus)} / ${p.maxFocus}`],['护甲／物理减伤',`${Number(defense.armor.toFixed(1))} / ${reduction(defense.armor)}`],['火／雷／奥减伤',ELEMENTS.map(element=>reduction(defenseRating(defense,element))).join(' / ')],['防御穿透',`${(equippedPenetration(s)*100).toFixed(1)}%`],['余烬',`${s.dice.inspiration} / 4`]];
  for(const [name,value]of rows){if(this.mobile){this.label(content,name,0,y,textW,this.font-2,C.muted,36).horizontalAlign=Label.HorizontalAlign.CENTER;this.label(content,value,0,y-34,textW,this.font+2,C.ink,42).horizontalAlign=Label.HorizontalAlign.CENTER;y-=78;}else{this.label(content,name,-textW/4,y,textW/2,this.font,C.muted,40);this.label(content,value,textW/4,y,textW/2,this.font,C.ink,40).horizontalAlign=Label.HorizontalAlign.RIGHT;y-=44;}}
  this.rule(content,y+8,ruleW);y-=26;this.label(content,'装备效果',0,y,textW,this.font,C.gold,40).horizontalAlign=Label.HorizontalAlign.CENTER;y-=48;
 const sets=this.game.setCounts(),names:Record<string,string>={oath:'誓卫',wind:'逐风',seeker:'寻宝客',ember:'灰烬',bell:'沉钟',seal:'缄印'};const active=Object.entries(sets).map(([id,count])=>`${names[id]??id}  ${count}件`),setHeight=Math.max(60,active.length*this.font*1.34+12);
 this.label(content,active.join('\n')||'尚未激活套装',0,y-setHeight/2,textW,this.font,C.muted,setHeight);y-=setHeight+24;
 this.label(content,`金币  ${p.gold}\n废铁  ${p.iron}\n符纹  ${p.runes}\n锻造芯  ${p.cores}`,0,y-65,textW,this.font,C.ink,160);
 }
 private paperDoll(host:Node){
  const well=this.hud.node('PortraitWell',host,0,0,this.middleW,this.bodyH),back=well.addComponent(CompactGraphics);back.fillColor=C.dark;back.roundRect(-this.middleW/2,-this.bodyH/2,this.middleW,this.bodyH,3);back.fill();
  const canStyle=this.tab==='appearance'&&this.hud.hairstyles.length>0;
  const gap=Math.max(8,8*this.hud.height/390),portraitW=this.middleW-48,portraitH=this.bodyH-this.hit-2*gap-(canStyle?this.hit+gap:0),portraitY=canStyle?0:this.hit/2;
  const portrait=this.hud.node('CharacterPortrait',host,0,portraitY,portraitW,portraitH);
  const source=(this.hud as Hud&{previewSource?:Node}).previewSource;
  const flatViews=this.hud.flatPortraitViewsForWeapon?.(this.game.state.equipment.weapon)??[];
  if(this.hud.flatPortrait?.isValid)this.preview=new FlatCharacterPreview(portrait,flatViews[0]??this.hud.flatPortrait,portraitW,portraitH,flatViews);
  else if(!this.hud.flatMode&&source?.isValid)this.preview=new CharacterPreview(portrait,source,portraitW,portraitH,this.game.state.equipment);
  else this.label(portrait,'人物正在准备',0,0,portraitW,this.font,C.muted,60).horizontalAlign=Label.HorizontalAlign.CENTER;
  if(this.preview){const preview=this.preview;this.hud.modalDisposers.add(()=>preview.destroy());}
  if(canStyle){const current=this.hud.hairstyles.find(s=>s.selected);this.label(host,current?'发型 · '+current.label:'发型',0,this.bodyH/2-this.hit/2-8,portraitW,this.font,C.gold,this.hit).horizontalAlign=Label.HorizontalAlign.CENTER;}
  // Worn sockets already belong to the equipment page; keep this preview clear for styling.
  const arrowY=-this.bodyH/2+this.hit/2+8;this.button(host,'左转',-(this.hit+gap)/2,arrowY,this.hit,this.hit,'character:rotate:left',()=>this.preview?.rotate(this.hud.flatMode?-90:-30));this.button(host,'右转',(this.hit+gap)/2,arrowY,this.hit,this.hit,'character:rotate:right',()=>this.preview?.rotate(this.hud.flatMode?90:30));
 }
 private paintRight(){
  const hair=this.tab==='appearance'&&this.hud.hairstyles.length>0;
  if(this.preview instanceof CharacterPreview)this.preview.focusHead(hair);
  if(this.tab==='appearance')this.hairstyles();else if(this.tab==='skills')this.skills();else this.attributes();
 }
 private hairstyles(){
  const w=this.rightW,h=this.bodyH,rowH=this.hit+this.font+20,footer=this.hit+14,viewH=h-96-footer;
  this.label(this.right,'发型款式',0,h/2-24,w-28,this.font+3,C.gold,42).horizontalAlign=Label.HorizontalAlign.CENTER;
  this.label(this.right,headgearVisible(this.game.state.equipment.head)?pt('appearance.hoodHint'):'选择即生效 · 拖动人物可查看侧面',0,h/2-60,w-28,this.font-2,C.muted,32).horizontalAlign=Label.HorizontalAlign.CENTER;
  const content=this.scroll(this.right,0,-(96-footer)/2,w-20,viewH,(this.hud.hairstyles.length+1)*rowH+8),toggleY=-this.hit/2-4;
  this.button(content,pt(headgearHidden()?'appearance.hidden':'appearance.visible'),0,toggleY,w-44,this.hit,'character:headgear',()=>this.hud.actions.click('appearance:headgear-toggle'),headgearHidden());
  this.label(content,pt('appearance.headHint'),0,toggleY-this.hit/2-this.font*.65-7,w-48,this.font-2,C.muted,this.font+12).horizontalAlign=Label.HorizontalAlign.CENTER;
  this.hud.hairstyles.forEach((style,i)=>{const y=-(i+1)*rowH-this.hit/2-4;this.button(content,style.label+(style.selected?' · 已使用':''),0,y,w-44,this.hit,'character:hairstyle:'+style.id,()=>this.hud.actions.click('hairstyle:'+style.id),style.selected);this.label(content,style.description,0,y-this.hit/2-this.font*.65-7,w-48,this.font-2,C.muted,this.font+12).horizontalAlign=Label.HorizontalAlign.CENTER;});
 }
 private attributes(){
 const w=this.rightW,h=this.bodyH,s=this.game.state,progress=this.game.progressionView(),weapon=this.game.itemView(s.equipment.weapon);const rows:[string,string][]=[['角色等级',`Lv${progress.level} / ${progress.maxLevel}`],['当前武器',weapon?.name??'未装备'],['装备效果',weapon?.description??'脱战后可随时选择装备。'],['技能威力',progress.baseSkillPower.toFixed(1)],['命中值',progress.accuracy.toFixed(1)],['闪避值',progress.evasion.toFixed(1)],[resourceProfile(s).name,`${Math.floor(s.player.focus)} / ${s.player.maxFocus}`],['主线目标',this.game.objective()],['地点',getArea(s.area).name],['本次行程',Math.floor(s.movedDistance)+' 米']];
  const content=this.scroll(this.right,0,0,w-20,h-24,rows.length*(this.mobile?104:78)+60);let y=-28;this.label(content,'人物概览',0,y,w-40,this.font+4,C.gold,45).horizontalAlign=Label.HorizontalAlign.CENTER;y-=58;
  for(const [label,value]of rows){this.label(content,label,-w*.30,y,w*.30,this.font,C.muted,45);this.label(content,value,w*.13,y-8,w*.59,this.font,C.ink,this.mobile?82:58);y-=this.mobile?104:78;this.rule(content,y+40,w-46);}
 }
 private skillSummary(host:Node){
  const skill=SKILLS[this.state.skill],w=this.leftW-36,content=this.scroll(host,0,0,this.leftW-20,this.bodyH-20,this.mobile?660:520);content.name='SkillTooltip';
  this.label(content,ACTION_NAMES[this.state.skill]+'  +'+(skill.modifier+skill.proficiency),0,-30,w,this.font+4,C.gold,46).horizontalAlign=Label.HorizontalAlign.CENTER;
  this.rule(content,-66,w);this.label(content,'探索行动 · 准备加成',0,-100,w,this.font,C.muted,40).horizontalAlign=Label.HorizontalAlign.CENTER;
  this.label(content,`行动准备  +${skill.modifier}\n经验准备  +${skill.proficiency}`,0,-161,w,this.font,C.ink,96).horizontalAlign=Label.HorizontalAlign.CENTER;
  const detail=this.hud.panel(content,0,-316,w,this.mobile?214:180,C.button);this.label(detail,SKILL_TEXT[this.state.skill],0,0,w-20,this.font,C.ink,this.mobile?194:160);
  this.label(content,'行动：掷骰 + 准备达到目标\n装备：获得时查看说明与基础属性\n随机属性在装备强化中追加',0,-486,w,this.font-2,C.muted,100).horizontalAlign=Label.HorizontalAlign.CENTER;
 }
 private selectSkill(id:SkillId){
  this.state.skill=id;for(const child of this.summaryHost.children)child.destroy();this.summaryHost.removeAllChildren();this.skillSummary(this.summaryHost);
  for(const [key,node]of this.skillButtons){const g=node.getComponent(Graphics)??node.addComponent(CompactGraphics);g.clear();if(key===id){const t=node.getComponent(UITransform)!;g.strokeColor=C.route;g.lineWidth=2;g.roundRect(-t.width/2+2,-t.height/2+2,t.width-4,t.height-4,4);g.stroke();}node.getComponentInChildren(Label)!.color=C.ink;}
 }
 private skills(){
  const w=this.rightW,h=this.bodyH,rows=Object.entries(SKILLS),rowH=this.mobile?this.hit+8:64,top=h/2-38;
 this.label(this.right,'探索手段与机遇',0,top,w-32,this.font+3,C.gold,48).horizontalAlign=Label.HorizontalAlign.CENTER;
  const listH=h-80-this.hit-16,content=this.scroll(this.right,0,h/2-80-listH/2,w-20,listH,rows.length*rowH);this.skillButtons.clear();
  for(let i=0;i<rows.length;i++){const [id,skill]=rows[i],bonus=skill.modifier+skill.proficiency,n=this.button(content,`${ACTION_NAMES[id as SkillId]}    准备 +${bonus}`,0,-rowH/2-i*rowH,w-34,rowH-8,'character:skill:'+id,()=>this.selectSkill(id as SkillId),this.state.skill===id);this.skillButtons.set(id as SkillId,n);}
  this.button(this.right,'查看机遇记录',0,-h/2+this.hit/2+8,w-28,this.hit,'character:history',()=>this.hud.actions.click('check-history'));
 }
}
