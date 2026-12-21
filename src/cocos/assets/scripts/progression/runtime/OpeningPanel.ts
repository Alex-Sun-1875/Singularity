import {rewardBandChance} from '../../shared/ui/RewardLayout';
import {gearReward,showRewardPanel} from '../../shared/ui/RewardPanel';
import {rewardText as R} from '../../shared/i18n/RewardText';
import {BlockInputEvents,Button,Color,Director,director,EditBox,Graphics,isValid,Label,Node,sys,tween,Vec3} from 'cc';
import type {Hud} from '../../app/Hud';
import {DEFAULT_HERO_NAME,HERO_NAME_LIMIT,validHeroName,OPENING_BANDS,OPENING_FAMILIES,OPENING_HAIR,OPENING_SOURCE,openingWeapon,type OpeningJourney} from '../../data/chapters/chapter-01/OpeningJourney';
import {hasAttackEchoes} from '../../combat/common/CombatEchoes';
import {backdropArt,guideBounties,guideIcons,guideModes,lockboxArt,openLockboxArt,openingArtwork,openingArtPath,openingBackdrop,openingShade as shade,openingSkills as skillsFor,openingWeaponArt} from './OpeningArtwork';
import {BORDER_AREAS} from '../../data/chapters/chapter-01/Areas';
import {automationText} from '../../automation/locales';
import {mercenaryText} from '../../journey/locales/MercenaryText';
import {hairstyleCardArt} from '../../shared/ui/PreparationTheme';
import {COMBAT_SKILL_ICONS} from '../../combat/runtime/CombatSkillIcons';
import type {D20RollPanel} from '../../dice/runtime/D20RollPanel';
import {EQUIPMENT} from '../../data/equipment/Equipment';
import {qualityBands} from '../../data/treasure/ChestRewards';
import {viewportMetrics} from '../../platform/ViewportMetrics';
import {isMinigameRuntime} from '../../platform/RuntimePlatform';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {CompactMask as Mask} from '../../shared/ui/CompactMask';
import {qualityFeedbackRole} from '../../shared/ui/FeedbackPalette';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {GoldMenuButton} from '../../shared/ui/GoldMenuButton';
import {firstChapter} from '../../journey/locales/ChapterStoryText';
import {startMenuText} from '../../journey/locales/StartMenuText';
import {applyRpgFont} from '../../shared/ui/RpgFont';
import {UiSkin} from '../../shared/ui/UiSkin';
import {ButtonSurface} from '../../shared/ui/ButtonSurface';
import {UI_METRICS} from '../../shared/ui/UiMetrics';
import {UI_ANTIQUE_METAL,UI_MENU_BUTTON,UI_PANEL_HEADER} from '../../shared/ui/UiChrome';
import {PREPARATION_DESIGN as D,PREPARATION_SKINS as S,UI_COLORS as C} from '../../shared/ui/UiTheme';
import {COMBAT_LOADOUTS} from '../common/CombatLoadouts';
import {hairDescriptions,hairNames,openingSkillPreview,roles} from './OpeningCopy';
import {guideText,topics} from '../locales/GuideText';
import {goldTextField} from '../../shared/ui/GoldTextField';
import {preparationText as pt} from '../locales';

// The guide compares the same sample chest without drawing from a save or granting loot.
const trial={gold:7,silver:16,bands:qualityBands(3)};
const base=C.background,line=UI_ANTIQUE_METAL.metal,soft=F.color('text.secondary');
const active=F.color('selection.highlight'),selected=F.color('selection.surface');
const fonts=D.typography,actionWidth=150,actionHeight=38,cardRadius=UI_METRICS.radius.card,contentWidth=786;

/** The journey owns the choices. Only browsing and transient feedback live here. */
export class OpeningPanel {
 private nameInput?:EditBox;
 private draftName?:string;
 suspendName(){
  const edit=this.nameInput;
  if(edit?.isValid){this.draftName=edit.string;edit.blur();}
 }
 /** Submit the field with the same save as the selected hair, guide or next step. */
 readName(){
  const edit=this.nameInput;
  if(!edit)return undefined;
  const name=edit.string.trim();
  edit.blur();
  this.draftName=name;
  if(!validHeroName(name)){
   this.error=pt(name?'name.invalid':'name.empty');
   return null;
  }
  return name;
 }
 private skill=0;
 private topic=-1;
 private inspect=false;
 private example?:'single'|'pair';
 rolling=false;
 busy=false;
 error='';
 restore?:'saves';
 private prepared?:{key:string;owner:Node;pending?:Promise<void>};
 constructor(private readonly hud:Hud,private readonly dice:D20RollPanel,private readonly parent:Node){}
 destroy(){this.prepared?.owner.destroy();this.prepared=undefined;}

 /** Hold only the current step and its likely successor. Visible sprites own their own leases. */
 prepare(o:OpeningJourney):Promise<void>|undefined{
  const key=[o.step,o.family,o.topic,o.score,this.restore].join('/');
  if(this.prepared?.key===key)return this.prepared.pending;
  const owner=new Node('OpeningArtwork');this.parent.addChild(owner);
  const paths=openingArtwork(o);
  paths.push(openingArtPath(UI_MENU_BUTTON.primary));
  if(this.restore||o.step==='guide'||o.step==='appearance')paths.push(openingArtPath(UI_MENU_BUTTON.secondary));
  const pending=paths.filter(path=>!UiSkin.readyFrame(path,0,owner)).map(path=>UiSkin.frame(path,0,owner));
  // Acquire shared frames before retiring the previous lease. The displayed page
  // stays interactive only after the caller has removed its transition cover.
  this.destroy();
  const page:{key:string;owner:Node;pending?:Promise<void>}={key,owner};this.prepared=page;
  if(pending.length||o.step==='weapon'||o.topic==='dice'){
   const die=o.step==='weapon'||o.topic==='dice'?this.dice.preload():undefined;
   page.pending=Promise.allSettled([...pending,die]).then(results=>{
    if(this.prepared!==page)return;
    page.pending=undefined;
    const failure=results.find(r=>r.status==='rejected');
    if(failure?.status==='rejected')console.warn('[Opening] Artwork unavailable',failure.reason);
   });
  }
  return page.pending;
 }
 private prepareNext(o:OpeningJourney){
  const owner=this.prepared?.owner;
  const next:OpeningJourney|undefined=o.step==='appearance'?{...o,step:'profession'}:
   o.step==='profession'?{...o,step:'weapon',family:o.family??'WAR'}:
   o.step==='result'?{...o,step:'guide'}:undefined;
  if(!next||!owner)return;
  director.once(Director.EVENT_AFTER_DRAW,()=>{
   if(!isValid(owner,true)||this.prepared?.owner!==owner)return;
   for(const path of openingArtwork(next))void UiSkin.frame(path,0,owner).catch(()=>{ /* Retry at page entry. */ });
  });
 }
 browse(o:OpeningJourney,command:string){
  if(this.inspect){if(command==='dismiss')this.inspect=false;return true;}
  if(o.step==='guide'){
   if(this.example){
    if(command==='trial-close'){this.dice.clear();this.example=undefined;}
    return true;
   }
   if(topics[this.topic]?.id==='dice'&&(command==='trial-single'||command==='trial-pair')){
    this.example=command==='trial-pair'?'pair':'single';return true;
   }
   if(command==='inspect'&&topics[this.topic]?.id==='treasure'){this.inspect=true;return true;}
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
 private footerLine=342;
 private footerHeight=48;
 private get footerY(){return this.footerLine+this.footerHeight-actionHeight/2;}
 // Share the extra clearance between the content and the button faces.
 private get footerRule(){return this.footerY-actionHeight/2-6-(this.footerHeight-this.minHit)/2;}
 // Mirror the two rules about the screen centre, compensating for asymmetric safe insets.
 private get headerRule(){return Math.min(68,390+2*this.root.position.y/this.u-this.footerRule);}
 private get bodyBottom(){return this.footerLine-this.gap;}
 private box(x:number,y:number,w:number,h:number,fill?:Color,edge?:Color,r=0,stroke=1){
  const u=this.u,g=this.area('Surface',x,y,w,h).addComponent(CompactGraphics);
  g.roundRect(-w*u/2,-h*u/2,w*u,h*u,r*u);
  if(fill){g.fillColor=fill;g.fill();}
  if(edge){g.lineWidth=stroke*u;g.strokeColor=edge;g.stroke();}
 }
 // Layout coordinates follow the approved 844 × 390 landscape canvas.
 private area(name:string,x:number,y:number,w:number,h:number){
  const u=this.u;
  return this.hud.node(name,this.root,(x+w/2-422)*u,(195-y-h/2)*u,w*u,h*u);
 }
 private art(id:string,x:number,y:number,w:number,h:number,tint=Color.WHITE){
  const path=openingArtPath(id),u=this.u;
  const node=UiSkin.sprite(this.root,path,w*u,h*u,tint).node;
  node.setPosition((x+w/2-422)*u,(195-y-h/2)*u);
  return node;
 }
 // Backdrops use the whole screen. Anchor the painted focal point to the safe layout.
 private backdrop(cover:Node,id:string,guide:boolean){
  const {width,height}=this.hud,u=this.u;
  const gradient=(w:number,h:number,x:number,y:number,angle:number)=>{
   const node=UiSkin.sprite(cover,shade,w,h).node;
   node.setPosition(x,y);node.angle=angle;
  };
  const picture=openingArtPath(backdropArt(id)),fox=id===openingBackdrop('pets');
  if(fox){
   // Keep the fox's ears below the header rule and fade the 3:2 painting into the copy.
   const top=height/2-this.root.position.y+(this.headerRule-195)*u;
   const w=(height-top)*1.5;
   const left=Math.max(width/2-w,this.root.position.x+(661-422)*u-w*.54);
   UiSkin.sprite(cover,picture,w,height-top).node.setPosition(left+w/2,-top/2);
   // The subtitle gradient peaks at 84% opacity. Two passes hide the hard edge.
   for(let i=0;i<2;i++)gradient(height,w*.47,left+w*.235,0,-90);
  }else if(id==='ford'){
   // Keep the wolf in view and the unrelated ring on the far right offscreen.
   const aspect=1540/430,w=Math.max(height*aspect*1.04,width/.57);
   UiSkin.sprite(cover,picture,w,w/aspect).node.setPosition(width/2-(.59-.5)*w,0);
  }else{
   const aspect=id==='gate'?1536/432:1536/426;
   const h=Math.max(height,width/aspect),w=h*aspect;
   const focus=id==='gate'?.65:id==='growth'?.74:.79;
   const target=this.root.position.x+((id==='gate'?604:667)-422)*u;
   const x=Math.max((width-w)/2,Math.min((w-width)/2,target-(focus-.5)*w));
   UiSkin.sprite(cover,picture,w,h).node.setPosition(x,0);
  }
  // Fade the brightest scenery behind the copy, header and footer.
  gradient(height,width*.74,-width*.13,0,-90);
  gradient(width,height*.54,0,height*.23,180);
  gradient(width,height*.44,0,-height*.28,0);
  UiSkin.asset(cover,'skill-soft-shadow-v17',width*.84,height*1.32,false).node.setPosition(-width*(guide?.24:.32),0);
  if(guide&&!fox)UiSkin.asset(cover,'skill-soft-shadow-v17',width*1.45,height*.48,false).node.setPosition(width*.22,height*.345);
 }
 private shellRule(page:number,y:number){
  // Leave the left half of the painted hall unobstructed.
  const edge=(D.canvas.width+contentWidth)/2,x=page?edge-contentWidth:425;
  this.art(S['shell-rule'].asset,x,y-5.5,edge-x,11);
 }
 private rule(x:number,y:number,w:number){
  this.art(S.rule.asset,x,y-5.5,w,11);
 }
 private caption(value:string,center:number,y:number,width:number,size:number){
  const label=value.length*size+8,wing=(width-label)/2;
  this.art('rpg-skill-group-rule-v6',center-width/2,y-4,wing,8);
  this.art('rpg-skill-group-rule-v6',center+label/2,y-4,wing,8).angle=180;
  this.text(value,center-label/2,y,label,size,C.goldLight,'center');
 }
 private choiceFrame(x:number,y:number,w:number,h:number,on:boolean,fill=selected){
  // Replace the copper rim on selection. Keep the single stroke inside the card bounds.
  if(on){
   this.box(x+1,y+1,w-2,h-2,fill,active,cardRadius-1,2);
   return;
  }
  // The nine-sliced socket has a 32-pixel source radius. Scale its corners independently of the art.
  const u=this.u,pixel=cardRadius*u/32;
  const rim=this.area('ChoiceRim',x,y,w,h);
  UiSkin.asset(rim,S.socket.asset,w*u,h*u,true,pixel).color=UI_ANTIQUE_METAL.crest;
 }
 private text(value:string,x:number,y:number,w:number,size:number,color=C.ink,align:'left'|'center'|'right'='left',wrapHeight=0){
  const u=this.u;
  const font=Math.round(size*u);
  const label=this.hud.text(this.root,value,(x+w/2-422)*u,(195-y)*u,w*u,font,color,wrapHeight?wrapHeight*u:font*1.6);
  label.lineHeight=Math.round(font*fonts.lineHeight);
  label.overflow=Label.Overflow.CLAMP;
  label.enableWrapText=!!wrapHeight;
  label.horizontalAlign=align==='left'?Label.HorizontalAlign.LEFT:align==='center'?Label.HorizontalAlign.CENTER:Label.HorizontalAlign.RIGHT;
  applyRpgFont(label);
  return label;
 }
 private hit(action:string,x:number,y:number,w:number,h:number,inset=0){
  const height=Math.max(h,this.minHit),width=Math.max(w,this.minHit);
  const node=this.area('opening:'+action,x+(w-width)/2,y+(h-height)/2,width,height);
  node.addComponent(Button).transition=Button.Transition.NONE;
  if(inset)ButtonSurface.attach(node,{width:(w-2*inset)*this.u,height:(h-2*inset)*this.u,radius:(cardRadius-inset)*this.u,overlay:true});
  node.on(Button.EventType.CLICK,()=>this.hud.actions.click('opening:'+action));
 }
 private tick(x:number,y:number){
  this.box(x,y,19,19,selected,active,5);
  const u=this.u,g=this.area('Selected',x,y,19,19).addComponent(CompactGraphics);
  g.strokeColor=C.ink;g.lineWidth=2*u;
  g.moveTo(-5*u,0);g.lineTo(-u,-4*u);g.lineTo(5*u,5*u);g.stroke();
 }
 render(o:OpeningJourney){
  if(o.step==='result'&&o.score&&o.family&&!this.rolling){
   showRewardPanel(this.hud,{title:R.initial,source:R.issuer,heading:R.pending,
    items:[gearReward(openingWeapon(o.family,o.score))],note:this.error||R.equipHint,
    actions:[{label:this.busy?R.equipping:R.equip,action:'opening:claim',disabled:this.busy}]});
   return;
  }
  const {hud}=this,{width,height}=hud,safe=sys.getSafeAreaRect(false);
  hud.clearModal();
  hud.modal.setSiblingIndex(hud.root.children.length-1);
  const cover=hud.node('OpeningJourney',hud.modal,0,0,width,height);
  cover.addComponent(BlockInputEvents);
  const g=cover.addComponent(CompactGraphics);
  g.fillColor=base;g.rect(-width/2,-height/2,width,height);g.fill();
  const u=this.u=Math.min(safe.height/390,safe.width/contentWidth,width/844,height/390);
  const page=o.step==='appearance'?0:o.step==='profession'?1:o.step==='weapon'||o.step==='result'?2:3;
  // The background fills the viewport independently of the safe area and the host capsule.
  if(page===3)this.topic=topics.findIndex(t=>t.id===o.topic);
  const topic=page===3?topics[this.topic]?.id:undefined;
  if(page===1){
   // Crop the material's baked edge marks offscreen.
   UiSkin.asset(cover,'rpg-material-v3',width*1.02,height,false);
  }
  const pixel=Math.max(hud.uiUnit,hud.touchTargetSize/48,viewportMetrics.logicalPixel(height));
  this.minHit=Math.max(48,48*pixel/u);
  this.gap=Math.max(8,8*pixel/u);
  const safeBottom=195+safe.height/(2*u);
  // Extend only the side actions below the safe edge. Keep a full hit target above
  // it and leave the centre free for the home indicator.
  const drop=Math.min(UI_METRICS.space.section*pixel,safe.y-UI_METRICS.space.control*pixel)/u;
  this.footerHeight=this.minHit+Math.max(0,drop);
  this.footerLine=Math.min(360,safeBottom+drop-this.footerHeight);
  // Centre the content whenever it clears both sides of a landscape notch.
  const margin=(width-contentWidth*u)/2;
  const centerX=Math.max(safe.x-margin,Math.min(0,safe.x+safe.width-width+margin));
  this.root=hud.node('OpeningContent',cover,centerX,safe.y+(safe.height-height)/2,844*u,390*u);
  if(page===0)this.hall(o);
  if(page===2||page===3){
   const id=openingBackdrop(topic);
   this.backdrop(cover,id,page===3);
   // The content always draws over the scene, including the animated trial.
   this.root.setSiblingIndex(cover.children.length-1);
  }
  if(page===3&&this.example){this.trialRoll(this.example==='pair');return;}
  this.header(page);
  if(page===0)this.appearance(o);
  if(page===1)this.profession(o);
  if(page===2)this.weapon(o);
  if(page===3)this.guide(o);
  this.footer(o,page);
  if(this.inspect)this.lockbox();
  this.prepareNext(o);
 }
 private header(page:number){
  const edge=this.headerRule,y=edge/2+.5;
  this.art(S['crest-sword'].asset,37,y-15,30,30);
  this.text(['创建角色','选择职业','第一把武器','玩法介绍'][page],75,y,224,23);
  this.steps(page,y);
  this.shellRule(page,edge);
 }
 private steps(page:number,y:number){
  const names=['角色','职业','武器','玩法'],{width,height}=this.hud,menu=viewportMetrics.menuRect;
  const center=422-this.root.position.x/this.u;
  // Anchor the last word to the same right edge as the content and forward action.
  let right=807;
  if(menu||isMinigameRuntime){
   const pixel=viewportMetrics.logicalPixel(height);
   const row=height/2-this.root.position.y+(y-195)*this.u,pad=(7+this.gap)*this.u;
   const top=menu?height*menu.top/menu.windowHeight:0;
   const bottom=menu?height*menu.bottom/menu.windowHeight:UI_PANEL_HEADER.fallbackCapsuleHeight*pixel;
   if(row+pad>top&&row-pad<bottom){
    const left=menu?width*menu.left/menu.windowWidth:width-UI_PANEL_HEADER.fallbackCapsuleWidth*pixel;
    right=Math.min(right,center+(left-width/2)/this.u-this.gap);
   }
  }
  const mark=11,label=26,step=mark+UI_METRICS.space.related+label;
  const pitch=Math.min(70,(right-center-76-step)/(names.length-1));
  if(pitch<step+UI_METRICS.space.related){
   this.text('◆ '+names[page]+'  '+(page+1)+' / 4',right-98,y,98,fonts.small,C.goldLight,'right');
   return;
  }
  const gap=pitch-step,link=Math.min(16,gap*.625);
  names.forEach((name,i)=>{
   const end=right-(names.length-1-i)*pitch,tone=i===page?C.goldLight:soft;
   this.text(i<=page?'◆':'◇',end-step,y,mark,11,tone,'center');
   this.text(name,end-label,y,label,fonts.small,tone,'right');
   if(i<names.length-1)this.box(end+(gap-link)/2,y-.4,link,.8,line);
  });
 }
 private hall(o:OpeningJourney){
  // Cover the viewport, cropping around the painted plinth. Feet and hair share one scale.
  const {width,height}=this.hud,u=this.u,scale=Math.max(width/844,height/390)/u;
  const x=422+((229/844-.5)*width-this.root.position.x)/u;
  const bottom=195+(height/2+this.root.position.y)/u,feet=bottom-52*scale;
  this.art('opening-hall',x-229*scale,bottom-390*scale,844*scale,390*scale);
  const right=UiSkin.sprite(this.root,shade,height,width/2,F.color('icon.normal',155)).node;
  right.setPosition(width/4-this.root.position.x,-this.root.position.y);right.angle=90;
  const body=Math.min(scale,(feet-46)/300);
  this.art('loot-drop-aura-v1',x-174*body,feet-322*body,348*body,326*body,F.color('state.paused',118));
  // A few dust motes in the hall's sunbeam. One draw, one short drift, no idle loop.
  const motes=this.area('Sunbeam',x-165*body,feet-300*body,330*body,300*body),dust=motes.addComponent(CompactGraphics);
  const pixel=body*u;
  dust.fillColor=F.color('state.ready',130);
  for(let i=0;i<36;i++){
   dust.circle(Math.sin(i*73)*pixel*(88+65*Math.cos(i*11)),Math.cos(i*37)*134*pixel,(.45+i%4*.18)*pixel);
  }
  dust.fill();
  if(!this.hud.reducedMotion){
   const drift=tween(motes).by(1.4,{position:new Vec3(4*pixel,14*pixel,0)},{easing:'sineOut'}).start();
   this.hud.modalDisposers.add(()=>drift.stop());
  }
  this.art('skill-soft-shadow-v17',x-84*body,feet-10*body,168*body,20*body);
  // Keep the 369 x 1024 painted body aligned with its separate head.
  this.art('opening-attire',x-53.7*body,feet-298.2*body,107.5*body,298.4*body);
  this.art('appearance-hair-'+o.hair,x-22.5*body,feet-299.7*body,44.8*body,44.8*body);
 }
 private characterName(o:OpeningJourney){
  const u=this.u,h=this.minHit,w=202,x=131,y=this.footerY;
  this.text(pt('name.title'),37,y,84,16,C.goldLight,'right');
  const host=this.area('OpeningName',x,y-h/2,w,h);
  const edit=this.nameInput=goldTextField(this.hud,host,'OpeningName',0,w*u,36*u,u,17*u,this.draftName??o.name??DEFAULT_HERO_NAME,pt('name.title'));
  host.on(Node.EventType.TOUCH_END,()=>edit.focus());
  edit.node.on('text-changed',()=>{this.draftName=edit.string;});
  edit.node.on('editing-return',()=>edit.blur());
  this.hud.modalDisposers.add(()=>{
   if(this.nameInput===edit){this.suspendName();this.nameInput=undefined;}
  });
  this.text(pt('name.length',{limit:HERO_NAME_LIMIT}),x+w+10,y,65,fonts.small,soft);
 }
 private appearance(o:OpeningJourney){
  const top=this.headerRule+55,gap=12,w=176,h=(this.bodyBottom-top-41-gap)/2;
  this.caption('发型',625,top-27,364,23);
  OPENING_HAIR.forEach((id,i)=>{
   const x=443+(i%2)*(w+gap),y=top+Math.floor(i/2)*(h+gap),on=o.hair===id;
   if(!on)UiSkin.asset(this.area('Portrait',x,y,w,h),S['book-row'].asset,w*this.u,h*this.u,true,this.u/4);
   this.choiceFrame(x,y,w,h,on);
   this.art('loot-drop-aura-v1',x+1,y+1,86,h-2,on?F.color('selection.highlight',190):F.color('state.paused',137));
   const portrait=Math.min(1.16,(h-5)/68),py=y+h-3-68*portrait;
   this.art(hairstyleCardArt(id),x+4,py,70*portrait,68*portrait);
   this.text(hairNames[id].slice(2),x+85,y+h/2,67,fonts.rowTitle,on?C.goldLight:C.ink);
   if(on)this.tick(x+w-26,y+7);
   this.hit('hair:'+id,x,y,w,h,3);
  });
  this.text(hairDescriptions[o.hair],443,this.bodyBottom-15,364,fonts.body,C.ink,'center');
 }
 private profession(o:OpeningJourney){
  const start=this.headerRule+11,gap=Math.max(12,this.gap),cardWidth=(324-gap)/2,cardHeight=(this.bodyBottom-start-gap)/2;
  OPENING_FAMILIES.forEach((id,i)=>{
   const x=37+(i%2)*(cardWidth+gap),y=start+Math.floor(i/2)*(cardHeight+gap),on=id===o.family;
   // Clip the baked edge and square corners of the painting beneath the live rim.
   const u=this.u,clip=this.area('ProfessionArt',x+1,y+1,cardWidth-2,cardHeight-2);
   const mask=clip.addComponent(Mask);mask.type=Mask.Type.GRAPHICS_STENCIL;
   const g=mask.subComp as Graphics,w=(cardWidth-2)*u,h=(cardHeight-2)*u;
   g.clear();g.roundRect(-w/2,-h/2,w,h,(cardRadius-1)*u);g.fill();
   UiSkin.asset(clip,'opening-card-'+id.toLowerCase(),cardWidth*u,cardHeight*u,false);
   UiSkin.sprite(clip,shade,w,h*.56).node.setPosition(0,-h*.22);
   this.choiceFrame(x,y,cardWidth,cardHeight,on,F.color('selection.edge',22));
   if(on)this.tick(x+cardWidth-27,y+8);
   this.text(COMBAT_LOADOUTS[id].name,x+11,y+cardHeight-42,135,19,on?C.goldLight:C.ink);
   this.text('◆',x+11,y+cardHeight-19,11,10,F.color(`skill.${id}`),'center');
   this.text(roles[id].tag,x+27,y+cardHeight-19,114,13,soft);
   this.hit('family:'+id,x,y,cardWidth,cardHeight,3);
  });
  const family=o.family??'WAR',skills=skillsFor(o),focus=skills[this.skill]??skills[0];
  const left=393,width=807-left;
  const h=this.bodyBottom-start;
  const split=this.art(S.rule.asset,377-h/2,start+h/2-5,h,10);
  split.angle=90;
  this.text(COMBAT_LOADOUTS[family].name,left,start+12,96,22,C.goldLight);
  this.text(roles[family].style,left+104,start+14,width-104,fonts.body,soft);
  const cols=5,cell=(width-(cols-1)*this.gap)/cols,row=Math.max(56,this.minHit),top=start+32;
  skills.forEach((s,i)=>{
   const x=left+(i%cols)*(cell+this.gap),y=top+Math.floor(i/cols)*(row+this.gap),on=s===focus;
   const center=y+row/2;
   // The skill artwork already includes a metal edge.
   if(on){
    this.box(x,y,cell,row,selected,undefined,cardRadius);
    this.art('loot-drop-aura-v1',x,y,cell,row,F.color(`skill.${family}`,72));
   }
   this.art('ui/combat-relief/'+COMBAT_SKILL_ICONS[s.id],x+(cell-36)/2,center-27,36,36);
   this.text(s.name,x,center+18,cell,13,on?C.goldLight:C.ink,'center');
   this.hit('skill:'+s.id,x,y,cell,row,1);
  });
  const divider=top+row*2+this.gap+7;
  this.rule(left-4,divider,width+8);
  const kind=focus.activation==='automatic'?'自动强化':['WAR_03','BOW_07','FIR_03','THU_06'].includes(focus.id)?'自保':focus.type==='passive'?'被动':focus.type==='ultimate'?'终极':'主动';
  const offset=focus.name.length*18+12,preview=openingSkillPreview(focus);
  const step=(this.footerRule-divider-10)/5,title=divider+step*.72;
  this.text(focus.name,left,title,offset-5,18,C.goldLight);
  this.text((focus.unlockLevel===1?'开局可用':focus.unlockLevel+'级解锁')+' · '+kind,left+offset,title+1,132,13,soft);
  if(family==='WAR'&&hasAttackEchoes(focus.id))this.text('按已解锁分身技能的最低等级计算',609,title+1,198,fonts.small,soft,'right');
  this.text(preview.description,left,title+step,width,fonts.body);

  const header=title+2*step,values=left+98,column=(807-values)/focus.ranks.length,pad=6;
  this.box(left-pad,header-step*.46,width+pad,step*.92,C.button,undefined,3);
  this.box(left-pad,header+step*.5,width+pad,step,F.color('control.hover',14));
  this.box(807-column,header-step*.46,column,step*2.92,F.color('control.hover',24),undefined,3);
  this.text('技能等级',left,header,90,13,C.goldLight);
  focus.ranks.forEach((r,i)=>this.text(r.rank+'级',values+column*i,header,column,13,C.goldLight,'center'));
  preview.rows.forEach(([label,value],index)=>{
   const y=header+(index+1)*step;
   this.text(label,left,y,90,13,C.ink);
   focus.ranks.forEach((r,i)=>this.text(value(r),values+column*i,y,column,fonts.body,i===focus.ranks.length-1?C.goldLight:C.ink,'center'));
  });
 }
 private guide(o:OpeningJourney){
  const top=this.headerRule,left=57,t=topics[this.topic];
  if(!t){
   const gap=Math.max(this.gap,12),w=(770-2*gap)/3,h=(this.bodyBottom-top-2*gap-12)/3;
   topics.forEach((item,i)=>{
    const x=37+i%3*(w+gap),y=top+12+Math.floor(i/3)*(h+gap),cy=y+h/2;
    UiSkin.asset(this.area('GuideTile',x,y,w,h),S['book-row'].asset,w*this.u,h*this.u,true,this.u/4);
    this.choiceFrame(x,y,w,h,false);
    const icon=Math.min(44,h-12);
    UiSkin.sprite(this.area('GuideIcon',x+11,cy-icon/2,icon,icon),openingArtPath(guideIcons[item.id]),icon*this.u,icon*this.u,Color.WHITE,'contain');
    this.text(item.name,x+65,cy-10,w-83,18,C.goldLight);
    this.text(item.summary,x+65,cy+13,w-75,13,C.ink);
    this.text('›',x+w-21,cy,15,20,C.gold,'center');
    this.hit('topic:'+item.id,x,y,w,h,3);
   });
   return;
  }
  this.text(t.name,left,top+29,288,16,C.goldLight);
  this.art('start-menu-rule-v8',left,top+42,135,8);
  const y=top+78;
  if(t.id==='dice'){this.diceGuide(y,t.title,t.intro);return;}
  this.text(t.title,left-1,y,440,27);
  this.text(t.intro,left,y+48,426,15,C.ink,'left',62);
  this.rule(left-4,y+87,424);
  t.facts.forEach(([title,body],i)=>{
   const row=y+114+43*i;
   this.text('◆',left,row,12,10,C.gold);
   this.text(title,left+17,row,74,14,C.goldLight);
   this.text(body,left+99,row,367,14,C.ink,'left',42);
  });
  const mid=(top+this.footerRule)/2-18;
  let caption=t.caption;
  if(t.id==='story')this.escortRoute(mid);
  if(t.id==='bounty'){
   guideBounties.forEach((kind,i)=>{
    const x=590+142*i;
    this.choiceFrame(x-66,mid-80,132,136,false);
    this.art('guild-'+kind+'-v1',x-63,mid-77,126,130);
    this.text(mercenaryText(kind,{},'zh-CN'),x-65,mid+73,130,16,C.ink,'center');
   });
  }
  if(t.id==='navigation'){
   guideModes.forEach(({key,icon},i)=>{
    const x=661+(i-1)*92;
    this.art('skill-soft-shadow-v17',x-87,mid-63,174,167);
    this.art(icon,x-26,mid-28,52,52);
    this.mapLabel(automationText(key),x,mid+41);
   });
  }
  if(t.id==='growth'){
   this.displayWeapon(o,661,mid,240);
   caption+=' · '+EQUIPMENT[openingWeapon(o.family!,o.score!)].name;
  }
  this.art('skill-soft-shadow-v17',502,this.footerRule-77,318,74);
  if(t.id==='treasure'){
   const buttonY=Math.min(this.footerRule-40,this.bodyBottom-this.minHit/2);
   const w=230,hitH=buttonY-this.minHit/2-this.gap-top-18,h=Math.min(168,hitH);
   UiSkin.sprite(this.area('GuideIllustration',546,top+18+(hitH-h)/2,w,h),lockboxArt,w*this.u,h*this.u,Color.WHITE,'contain');
   this.smallButton('inspect',guideText.inspect,571,buttonY,180);
   this.hit('inspect',546,top+18,w,hitH);
  }else this.caption(caption,661,this.footerRule-40,274,17);
 }
 private mapLabel(value:string,x:number,y:number){
  this.art('skill-soft-shadow-v17',x-83,y-26,166,52);
  const label=this.text(value,x-51,y,102,16,C.ink,'center');
  label.enableOutline=true;label.outlineColor=C.dark;label.outlineWidth=this.u;
 }
 private escortRoute(mid:number){
  // A schematic of the main stops, independent of map discovery and navigation.
  const u=this.u,g=this.area('EscortRoute',0,mid,0,0).addComponent(CompactGraphics);
  const stops=[
   {area:'S01-T1',x:745,y:44,icon:guideIcons.story},
   {area:'S07',x:564,y:0,icon:''},
   {area:'S09',x:686,y:-63,icon:'rpg-campfire-v2'},
  ];
  const [inn,mill,camp]=stops;
  for(const [color,thickness] of [[C.dark,4],[C.goldLight,2]] as const){
   g.strokeColor=color;g.lineWidth=thickness*u;
   g.moveTo(inn.x*u,-inn.y*u);
   g.bezierCurveTo(706*u,-u,617*u,-18*u,mill.x*u,-mill.y*u);
   g.bezierCurveTo(488*u,40*u,640*u,36*u,camp.x*u,-camp.y*u);
   g.stroke();
  }
  stops.forEach(({x,y,icon,area})=>{
   const r=icon?19:7;
   g.fillColor=C.dark;g.circle(x*u,-y*u,r*u);g.fill();
   g.strokeColor=C.gold;g.lineWidth=1.6*u;g.circle(x*u,-y*u,r*u);g.stroke();
   if(icon)this.art(icon,x-14,mid+y-14,28,28);
   else{g.fillColor=C.goldLight;g.circle(x*u,-y*u,3*u);g.fill();}
   this.mapLabel(BORDER_AREAS[area].name,x,mid+y+(icon?34:27));
  });
 }
 private smallButton(action:string,label:string,x:number,y:number,w:number){
  const u=this.u,node=this.area('opening:'+action,x,y-this.minHit/2,w,this.minHit);
  node.addComponent(GoldMenuButton).configure({label,width:w*u,height:this.minHit*u,unit:u,visualHeight:actionHeight*u,
   fontSize:15*u,primary:true},()=>this.hud.actions.click('opening:'+action));
 }
 private diceGuide(y:number,title:string,intro:string){
  const u=this.u;
  this.text(title,56,y,124,27);
  this.text(guideText.trialHint,185,y+2,190,14,C.goldLight);
  intro.split('\n').forEach((line,i)=>this.text(line,57,y+41+25*i,330,15));
  this.rule(53,y+88,324);
  trial.bands.forEach((band,i)=>{
   const start=i?trial.bands[i-1].high+1:1;
   this.text(band.quality+' '+rewardBandChance(start,band.high),57+109*i,y+112,106,14,F.color(qualityFeedbackRole(band.quality)));
  });
  this.art('skill-soft-shadow-v17',532,y+102,263,43);
  this.art('ui/treasure-v2/chest-closed',559,y-23,219,152);
  this.art('skill-soft-shadow-v17',436,y+118,153,29);
  this.dice.preview(this.area('GuideDie',360,y-4,305,174),305*u,174*u,u);
  this.smallButton('trial-single','普通开箱',57,y+162,138);
  this.smallButton('trial-pair','试用幸运之戒',207,y+162,163);
 }

 private trialRoll(pair:boolean){
  const u=this.u,score=pair?Math.max(trial.gold,trial.silver):trial.gold;
  const band=trial.bands.find(b=>score<=b.high)!;
  this.art('ui/treasure-v2/veil',-422,-195,1688,780);
  this.box(-422,-195,1688,780,F.color('hitText.outline',140));
  if(pair)this.art('ui/treasure-v2/lucky-crest',236,0,372,72);
  this.text(pair?'幸运之戒 · 好事成双':'黄金宝箱',222,pair?79:54,400,19,C.goldLight,'center');
  const host=this.area('GuideRoll',184,pair?29:11,476,304);
  const skip=this.area('SkipGuideRoll',-422,-195,1688,780);
  skip.addComponent(BlockInputEvents);skip.on(Node.EventType.TOUCH_END,()=>this.dice.skip());
  const reveal=this.root=this.area('GuideResult',0,0,844,390);
  this.text(guideText.trialResult(score,band.quality,pair),135,293,574,16,F.color(qualityFeedbackRole(band.quality)),'center');
  this.smallButton('trial-close','返回介绍',332,338,180);
  this.dice.rollIn(host,476*u,304*u,u,pair?'guide:pair':'guide:single',trial.gold,{silver:pair?trial.silver:undefined,reveal});
 }

 private lockbox(){
  const veil=this.area('InspectLockbox',-422,-195,1688,780);
  veil.addComponent(BlockInputEvents);
  this.box(-422,-195,1688,780,new Color(7,9,10,230));
  this.box(206,35,432,320,new Color(16,19,21),line,6);
  UiSkin.sprite(this.area('Lockbox',256,49,332,218),openLockboxArt,332*this.u,218*this.u,Color.WHITE,'contain');
  this.text(guideText.lockbox,226,292,279,15,C.goldLight);
  this.text(guideText.lockboxReward,226,322,279,21);
  this.smallButton('dismiss',guideText.dismiss,510,307,110);
 }
 private displayWeapon(o:OpeningJourney,x:number,y:number,length:number){
  const family=o.family!,score=o.score!;
  const item=EQUIPMENT[openingWeapon(family,score)],tone=qualityFeedbackRole(item.quality);
  const w=(item.kind==='sword'?76:item.kind==='bow'||family==='FIR'?66:41)*length/264;
  this.art('ui/treasure-v2/choice-light',x-length*.65,y-length*.43,length*1.3,length*.86,F.color(tone,126));
  this.art('skill-soft-shadow-v17',x-length*.47,y+length*.19,length*.94,length*.12);
  this.art(openingWeaponArt(o),x-w/2,y-length/2,w,length).angle=-58;
  const glint=this.art('ui/treasure-v2/choice-star',x+length*.32-13,y-length*.2-13,26,26,C.goldLight);
  if(o.step==='result'&&!this.hud.reducedMotion){
   const shine=tween(glint).to(.18,{scale:new Vec3(1.65,1.65,1)}).to(.32,{scale:Vec3.ONE}).start();
   this.hud.modalDisposers.add(()=>shine.stop());
  }
  this.art('ui/treasure-v2/choice-star',x-length*.26-8,y+length*.16-8,16,16);
 }
 private weapon(o:OpeningJourney){
  const family=o.family!,score=o.score;
  const item=EQUIPMENT[openingWeapon(family,score??1)];
  const left=57,top=this.headerRule+43,center=616,dieY=200;
  this.text(firstChapter.zh.title,left,top,145,15,C.goldLight);
  {
   this.art('rpg-skill-group-rule-v6',left+135,top-4,112,8).angle=180;
   this.text('领取'+roles[family].weapon,left-1,top+44,310,36,C.ink);
   this.text('白鹿桥镇的军需官打开了武器库。',left,top+84,325,15);
   this.text('“每人一把。收好武器，路上小心。”',left,top+108,325,15);
   this.art('skill-soft-shadow-v17',center-86,dieY+50,172,33);
   const w=390,h=218,host=this.area('OpeningDie',center-w/2,dieY-h/2,w,h);
   if(this.rolling&&score)this.dice.rollIn(host,w*this.u,h*this.u,this.u,OPENING_SOURCE,score);
   else this.dice.preview(host,w*this.u,h*this.u,this.u);
  }
  this.art('ui/combat-relief/'+COMBAT_SKILL_ICONS[family+'_01'],left,top+135,32,32);
  this.text(COMBAT_LOADOUTS[family].name+'   ·   '+item.weaponFamily,left+42,top+151,255,15,C.goldLight);
  const y=this.footerRule-35;
  this.text('武器品质',left,y,97,14,soft);
  OPENING_BANDS.forEach((band,i)=>{
   const start=i?OPENING_BANDS[i-1].max+1:1,x=157+119*i;
   const color=F.color(qualityFeedbackRole(band.quality));
   this.text('◆',x,y,14,11,color);
   this.text(band.quality+'  '+rewardBandChance(start,band.max),x+18,y,104,15,C.ink);
  });
 }
 private footer(o:OpeningJourney,page:number){
  const claim=o.step==='result',back=page===1||o.step==='weapon';
  const disabled=page===1&&!o.family||this.rolling||this.busy;
  const action=['profession','weapon',claim?'claim':'roll','start'][page];
  const label=['选择职业','第一把武器',this.rolling?'领取中…':this.busy?'装备中…':claim?'领取并装备':'查看武器','开始冒险'][page];
  const note=['点名字取名，发型可随时换',o.family?'下一步领取职业武器':'请选择一个职业',this.rolling?'正在准备武器':claim?'领取并装备后查看玩法介绍':'每人一件，最高可获稀有武器',''][page];
  const y=this.footerY,u=this.u,h=this.footerHeight;
  this.shellRule(page,this.footerRule);
  if(page===0||page===3&&!o.topic)this.characterName(o);
  const button=(id:string,caption:string,x:number,w=actionWidth)=>{
   const node=this.area('opening:'+id,x,this.footerLine,w,h);
   node.addComponent(GoldMenuButton).configure({label:caption,width:w*u,height:h*u,unit:u,
    visualHeight:actionHeight*u,visualOffsetY:(actionHeight-h)*u/2,
    primary:id===action,fontSize:17*u,disabled:id===action&&disabled},()=>this.hud.actions.click('opening:'+id));
  };
  if(back)button('back','‹  上一步',37);
  const x=807-actionWidth;
  if(page===0&&this.restore&&!this.error){
   const w=128;
   button('restore',startMenuText('saves'),x-w-this.gap,w);
  }else if(page===3&&!this.error){
   if(o.topic){
    button('index',guideText.index,37,128);
    const prev=topics[this.topic-1],next=topics[this.topic+1];
    if(prev)button('topic:'+prev.id,'‹  '+guideText.previous,215,112);
    this.text((this.topic+1)+' / '+topics.length,334,y,80,15,C.goldLight,'center');
    if(next)button('topic:'+next.id,guideText.next+'  ›',422,112);
   }else this.text(guideText.hint,414,y,x-430,fonts.body,C.ink,'center');
  }else{
   const left=page===0||page===3&&!o.topic?414:back?37+actionWidth+this.gap:37;
   this.text(this.error||note,left,y,x-left-16,fonts.body,this.error?C.red:soft,left===37?'left':'right');
  }
  button(action,page<2?label+'  ›':label,x);
 }
}
