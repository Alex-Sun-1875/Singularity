import {UI_METRICS as M} from './UiMetrics';
import type {FeedbackRole} from './FeedbackPalette';

export const PANEL_CORNERS={logical:M.radius.card,skillSource:48,skillSlice:56,rowSource:32} as const;
// Both hairstyle pickers use painted busts with a collar, separate from the full figure's head overlay.
export const hairstyleCardArt=(id:string)=>'appearance-hair-card-'+id;
type Insets=readonly [number,number,number,number];
type SkinDefinition={readonly asset:string;readonly insets?:Insets};
const skin=(name:string,version:'v2'|'v5'|'v6'|'v7'|'v8'='v2',insets?:Insets):SkinDefinition=>({asset:`prep-${name}-${version}`,insets});

/** Approved management UI art. Asset versions and nine-slice source pixels live here. */
export const PREPARATION_SKINS={
 frame:skin('frame','v2',[32,32,32,32]),header:skin('header'),surface:skin('surface'),
 logo:skin('logo','v5'),rule:skin('rule','v5'),active:skin('active','v5'),'shell-rule':skin('shell-rule','v5'),
 identity:skin('identity','v5',[30,30,6,6]),plaque:skin('plaque','v2',[20,20,12,12]),
 socket:skin('socket','v8',[40,40,40,40]),'socket-selected':skin('socket-selected','v8',[40,40,40,40]),'locked-skill':skin('locked-skill','v8',[56,56,56,56]),
 'book-row':skin('book-row','v8',[36,36,36,36]),'book-row-selected':skin('book-row-selected','v8',[36,36,36,36]),
 'worn-socket':skin('worn-socket','v8',[64,64,64,64]),'worn-socket-selected':skin('worn-socket-selected','v8',[64,64,64,64]),
 'side-tab':skin('side-tab','v5',[24,24,16,16]),'side-tab-selected':skin('side-tab-selected','v5',[24,24,16,16]),
 'button-dark':skin('button-dark','v2',[20,20,12,12]),'button-gold':skin('button-gold','v2',[20,20,12,12]),
 card:skin('card','v5',[28,28,28,28]),'card-selected':skin('card-selected','v2',[28,28,28,28]),
 'attribute-row':skin('attribute-row','v5',[24,24,24,24]),'skill-row':skin('skill-row','v5',[24,24,20,20]),'skill-selected':skin('skill-selected','v5',[24,24,20,20]),
 'selection-row':skin('selection-row','v7',[24,24,20,20]),'selection-inlay':skin('selection-inlay','v7'),
 'point-counter':skin('point-counter','v5',[20,20,12,12]),'skill-cost':skin('skill-cost','v5',[20,20,12,12]),step:skin('step','v2',[20,20,12,12]),
 scope:skin('scope','v2',[20,20,12,12]),'scope-active':skin('scope-active','v5',[24,24,12,12]),categories:skin('categories','v2',[20,20,12,12]),chip:skin('chip','v2',[20,20,12,12]),
 'badge-gold':skin('badge-gold','v2',[20,20,12,12]),'badge-teal':skin('badge-teal','v2',[20,20,12,12]),
 'dressing-hero':skin('dressing-hero'),'dressing-room':skin('dressing-room'),smoke:skin('smoke'),'crest-sword':skin('crest-sword','v5'),
 'attribute-strength':skin('attribute-strength'),'attribute-dexterity':skin('attribute-dexterity'),'attribute-intellect':skin('attribute-intellect'),'attribute-vitality':skin('attribute-vitality'),
 'item-sword':skin('item-sword'),'item-head':skin('item-head'),'item-chest':skin('item-chest'),'item-hands':skin('item-hands'),'item-feet':skin('item-feet'),'item-necklace':skin('item-necklace'),'item-ring':skin('item-ring'),'item-bow':skin('item-bow'),'item-staff':skin('item-staff'),
 'item-common-sword':skin('item-common-sword','v7'),'inspect-common-sword':skin('inspect-common-sword','v7'),
 'item-steel-sword':skin('item-steel-sword','v5'),'item-blue-bow':skin('item-blue-bow','v5'),'item-lightning-staff':skin('item-lightning-staff','v5'),'empty-offhand':skin('empty-offhand','v6'),'weapon-bow':skin('weapon-bow','v5'),
 'inspect-sword':skin('inspect-sword'),'inspect-staff':skin('inspect-staff'),
 'stat-life':skin('stat-life','v5'),'stat-power':skin('stat-power','v5'),'stat-plan':skin('stat-plan','v5'),'stat-target':skin('stat-target','v5'),'stat-radius':skin('stat-radius','v5'),info:skin('info','v5'),
 'stat-level':skin('stat-level','v5'),'stat-weapon':skin('stat-weapon','v5'),'stat-upgrade':skin('stat-upgrade','v5'),'stat-source':skin('stat-source','v5'),
} as const;
export type PreparationSkinName=keyof typeof PREPARATION_SKINS;
/** Compatibility for existing dynamic skin names; new components use the catalog above. */
export function preparationSkinAsset(name:string):string{return PREPARATION_SKINS[name as PreparationSkinName]?.asset??`prep-${name}-v2`;}

const skinInsets:Record<string,Insets>={};
for(const definition of Object.values(PREPARATION_SKINS))if(definition.insets)skinInsets[definition.asset]=definition.insets;
export const PREPARATION_SKIN_INSETS:Readonly<Record<string,Insets>>=skinInsets;

// Visible source regions. The original icons have uneven transparent gutters and
// the sword sheet includes a stray horizontal line below the tip (rows 109–111).
export const PREPARATION_ICON_RECTS:Readonly<Record<string,readonly [number,number,number,number]>>={
 'prep-crest-sword-v5':[0,0,104,108],'prep-info-v5':[0,0,32,30],
 'prep-stat-life-v5':[0,5,41,35],'prep-stat-plan-v5':[0,4,39,42],'prep-stat-power-v5':[0,5,42,43],
 'prep-stat-radius-v5':[0,3,42,43],'prep-stat-target-v5':[0,0,42,43],'prep-stat-weapon-v5':[4,6,37,35],
 'rpg-stat-armor-v3':[4,3,37,34],'rpg-stat-criticalChance-v3':[3,2,39,38],
 'rpg-stat-power-v3':[6,0,32,31],'rpg-stat-speed-v3':[6,6,33,33],
};

/** Layout values use the 844×390 artwork grid, except explicitly logical-screen values. */
export const PREPARATION_DESIGN={
 canvas:{width:844,height:390,sourceWidth:1844},
 colorRoles:{ink:'text.preparation',accent:'text.preparationAccent',selected:'state.selected',disabled:'text.disabled'} satisfies Record<string,FeedbackRole>,
 typography:{minimumLogical:11,body:14,lineHeight:1.3,navigation:17,footer:15,identity:15.5,sideTab:18,rowTitle:17,attributeName:19.5,number:20,delta:16,small:12.5},
 interaction:{hitLogical:M.touch.minimum,tapSlopLogical:8,gapLogical:M.touch.gap,dialogDesktopScale:1.45},
 /** Per-side spacing inside local cards and columns; dividers extend beyond text. */
 contentInsets:{text:M.space.panel,rule:M.space.control},
 shell:{safeHeightFraction:354/390,safeWidthFraction:.96,minUsableHeightLogical:320,referenceMinWidthLogical:1000,backdropAlpha:112,margin:18,contentTop:32,contentBottom:342},
 frame:{pixelScaleLogical:.5,clipInsetSource:14,clipRadiusSource:12},
 header:{visibleHeightLogical:40,referenceCenterY:16,referenceHitHeight:28,visualOffsetLogical:10,tabWidth:72,tabMinimumGap:8,trailingGapLogical:18,decorationGapLogical:2,underlineOffset:13,underlineWidth:82,underlineHeight:7,logoX:82,logoWidth:70,logoHeight:19,compactLogoWidth:66,compactLogoHeight:22,leftSeparatorX:128,rightSeparatorX:782,separatorHeight:12,closeFont:21,coinX:712,coinSize:16,goldX:754,goldWidth:57,goldFont:16},
 footer:{buttonWidth:144,rightInset:12,buttonHeight:34,fire:{x:34,width:30,height:31},statusX:54,statusMinFont:12,statusMaxFont:14,returnArrowSize:16,returnArrowInset:20,returnTextOffset:11},
 artwork:{coin:'rpg-coin-v2',campfire:'rpg-campfire-v2',footerRule:'rpg-footer-rule-v4',offhand:'rpg-painted-offhand-v5',familyPaintings:{WAR:'rpg-profession-war-v1',BOW:'rpg-profession-bow-v1',FIR:'rpg-profession-fir-v1',THU:'rpg-profession-thu-v1'},mainWeaponIcons:{WAR:'rpg-family-war-v3',BOW:'prep-weapon-bow-v5',FIR:'rpg-family-fir-v3',THU:'rpg-family-thu-v3'}},
 decoration:{ruleHeight:7,smokeWidth:200,smokeHeight:56},
 identity:{height:22,labelHeight:22,textInset:12},
 tab:{height:39,labelHeight:30,textInset:12},
 row:{selectedExtraWidth:2,selectedExtraHeight:1},card:{selectedExtraWidth:1,selectedExtraHeight:1},
 badge:{width:52,height:18,textInset:5,compactHeight:16,compactFont:11.5,font:12.5},
 step:{width:48,height:43,labelHeight:40,labelInset:4,font:29,disabledAlpha:150},
 caption:{font:12.5,height:21,asciiWidth:.55,labelInset:2},
 professionCard:{artInset:16,artHeight:.41,artY:.18,titleY:-.12,titleHeight:24,titleFont:17,ruleY:-.25,descriptionY:-.365,descriptionHeight:19,descriptionFont:13,badgeWidth:48,badgeRight:30,badgeTop:17},
 sheetDetail:{title:21,body:15,inlineIcon:20,skillIcon:44,skillGap:5},
 statList:{font:14,icon:15,iconGap:4,columnGap:6,minPitch:19.5,maxPitch:24,arrowGap:3},
 compactAttribute:{sideInset:12,stepWidth:33,stepHeight:32,stepFont:22,iconWidth:43,nameWidth:54},
 allocationRail:{outerInset:12,innerInset:2,minCrestLogical:34,maxCrestLogical:64,crestWidthFraction:.35,crestAspect:104/108},
 attributeRow:{centerX:390,width:400,maxHeight:61,gap:8,iconX:-157,iconWidth:62,iconHeight:50,nameX:-96,nameWidth:68,nameHeight:30,primaryNameRise:8,primaryLabelOffset:12,primaryLabelHeight:16,separatorX:-60,separatorHeight:28,beforeX:-40,beforeWidth:36,arrowX:-7,arrowWidth:24,arrowFont:19,afterX:20,afterWidth:34,deltaX:56,deltaWidth:42,referenceButtonX:116,referenceButtonStep:53,referenceButtonWidth:43,compactButtonX:113},
 skillRow:{width:362,height:47,iconX:-146,iconSize:40,nameX:-15,nameWidth:188,labelHeight:27,levelX:126,levelWidth:96,levelFont:14},
 combatSkillRow:{width:310,iconSize:30,iconX:-128,nameX:-25,nameWidth:160,titleY:8,titleHeight:21,titleFont:16.5,roleY:-9,roleHeight:16,roleFont:11.5,levelX:115,levelWidth:60,levelHeight:24,levelFont:13,frameInset:.5},
 counter:{titleInset:6,costInset:4,labelHeight:22,titleFont:14.5,costFont:13},
 layouts:{equipment:{portrait:[0,264],inventory:[264,300],detail:[568,276]},profession:{portrait:[0,204],cards:{left:216,width:348,maxHeight:144},detail:[576,268]},allocation:{sidebar:[0,182],attributeRows:[190,404],skillRows:[190,374],attributeDetail:[598,246],skillDetail:[574,270]}},
 navigationHeader:{height:48,hitCenter:31},
 compactSheet:{edgeLogical:8,maxAspect:2.35,socketFaceLogical:56,equipmentIconScale:.81,equipmentCornerRadiusLogical:PANEL_CORNERS.logical,bootLiftLogical:3,additionalBootLiftLogical:4,skillRowIcon:46,fixedSkillIcon:52},
 skillPainting:{paths:{WAR:'ui/skill-paintings/war',BOW:'ui/skill-paintings/bow',FIR:'ui/skill-paintings/fir',THU:'ui/skill-paintings/thu'},width:768,height:640,artWidth:480,artHeight:360},
 characterSheet:{info:[12,214],portrait:[235,334],side:[578,254],railWidth:48,slotCaption:12.5,attributeIcon:36,attributeRowMin:28,attributeRowMax:37,
  nameplate:{inset:6,top:6,height:32,font:19}},
 dressingRoom:{roomAspect:1200/630,figureAspect:369/1024,platformFromBottom:.133,headroom:.035,weaponOffset:.195},
 equipmentGrid:{inset:14,columns:4,icon:73,captionHeight:44,minRow:78},
 inventory:{columns:4,gridWidth:284,gridLeft:272,categoryWidth:76,scopeHeight:32,scopeCurrentY:59,scopeAllY:55,categoryCurrentY:96,categoryAllY:87,categoryHeight:26,gridCurrentTop:124,gridAllTop:110,gridCurrentHeight:174,gridAllHeight:199,currentRowHeight:76,allRowHeight:61,referenceRowGap:7,maxTileWidth:66,countCurrentY:309,countAllY:322,
  identity:{reference:{x:139,y:49,width:160,height:24,textWidth:150,font:15},compact:{x:132,width:116,height:21,textWidth:108,font:13}},
  sockets:{left:47,right:225,top:118,step:52,handY:288,mainX:70,offX:207,sideSize:44,handSize:50,compactHandSize:38,handLabelGap:11,compactLabelY:-20},
 },
} as const;

/** Both tabs use the same rail. The point counter can share the otherwise empty left end of the footer. */
export function allocationRailLayout(ui:{scale:number;logicalPixel:number;bodyHeight:number;hit:number;gap:number;minFont:number}){
 const d=PREPARATION_DESIGN,s=d.allocationRail,u=ui.scale,px=ui.logicalPixel/u;
 const width=d.layouts.allocation.sidebar[1]-s.outerInset-s.innerInset;
 const hit=ui.hit/u,gap=ui.gap/u,body=ui.bodyHeight/u;
 const nameH=Math.max(d.identity.height,1.5*ui.minFont/u),jobH=Math.max(19,d.typography.lineHeight*ui.minFont/u);
 const minCrest=s.minCrestLogical*px;
 const preferred=Math.min(s.maxCrestLogical*px,Math.max(minCrest,width*s.crestWidthFraction/s.crestAspect));
 const fixed=3*(hit+gap),labels=nameH+jobH+4*px;
 const useFooter=body<fixed+Math.max(hit,labels+preferred);
 const viewH=body+(useFooter?hit+gap-4*px:0);
 const middleH=Math.max(hit,labels+minCrest,viewH-fixed);
 const crest=Math.min(preferred,middleH-labels);
 return {width,hit,gap,nameH,jobH,crest,middleH,viewH,contentH:fixed+middleH,useFooter};
}

/** Merchant counters and their workshops share a frame when switching services. */
export function servicePanelSize(safe:{width:number;height:number},screenUnit:number){
 const {canvas,shell}=PREPARATION_DESIGN,aspect=canvas.width/canvas.height;
 const heightBudget=safe.height*shell.safeHeightFraction;
 const width=Math.min(safe.width*shell.safeWidthFraction,heightBudget*aspect);
 const height=Math.min(heightBudget,Math.max(width/aspect,shell.minUsableHeightLogical*screenUnit));
 return {width,height};
}
