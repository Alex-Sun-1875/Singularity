import {BlockInputEvents,Color,Label,Material,MeshRenderer,Node,Vec3,primitives,utils} from 'cc';
import type {SceneBuilder} from '../../world/runtime/SceneBuilder';
import type {Hud} from '../../app/Hud';
import {DoubleGoldFrame} from '../../shared/ui/DoubleGoldFrame';
import {applyRpgFont} from '../../shared/ui/RpgFont';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {TRAINING_AREA,TRAINING_MAPS,trainingMapArea,type TrainingRange,type TargetFormation} from '../common/TrainingRange';
import {trainingText as tr} from '../locales';

export function trainingStatsLines(range:TrainingRange){
 const lines=[
  tr('damageStats',{damage:range.damage,hits:range.hits}),
  tr('accuracyStats',{misses:range.misses,criticals:range.criticalHits}),
  tr('rateStats',{dps:Math.round(range.dps),seconds:range.elapsed.toFixed(1)}),
  tr('echoStats',{damage:range.echoDamage,hits:range.echoHits}),
 ];
 if(range.groupMode)lines.push(tr('groupStats',{remaining:range.remainingMonsters,total:range.targetCount,defeated:range.defeatedMonsters}));
 return lines;
}

export class TrainingStatsHud {
 readonly root:Node;
 private readonly labels:Label[];
 private readonly rowHeight:number;
 private rowCount=0;

 constructor(hud:Hud,private readonly layout:{left:number;top:number;width:number;scale:number;hit:number}){
  const {left,top,width,scale,hit}=layout;
  const padding=8*scale,buttonWidth=Math.max(hit,58*scale),textWidth=width-3*padding-buttonWidth;
  this.rowHeight=16*scale;
  this.root=hud.node('TrainingStats',hud.root,left+width/2,top,width,hit);
  UiSkin.hudCard(this.root,width,hit,hud.uiUnit,'quest');
  this.root.addComponent(BlockInputEvents);
  this.labels=Array.from({length:5},(_,index)=>{
   const label=hud.text(this.root,'',(textWidth-width)/2+padding,0,textWidth,12*scale,index===0?C.ink:C.muted,this.rowHeight);
   applyRpgFont(label);label.enableWrapText=false;label.lineHeight=this.rowHeight;
   return label;
  });
  hud.button(this.root,tr('clearStats'),width/2-padding-buttonWidth/2,0,buttonWidth,hit,'training:clear-stats');
  this.root.active=false;
 }

 update(range:TrainingRange){
  const lines=trainingStatsLines(range);
  if(this.rowCount!==lines.length){
   this.rowCount=lines.length;
   const {left,top,width,scale,hit}=this.layout,height=Math.max(hit,this.rowCount*this.rowHeight)+16*scale;
   this.root.setPosition(left+width/2,top-height/2);
   this.root.getComponent(DoubleGoldFrame)!.resize(width,height);
   this.labels.forEach((label,index)=>{
    label.node.active=index<this.rowCount;
    label.node.setPosition(label.node.position.x,((this.rowCount-1)/2-index)*this.rowHeight);
   });
  }
  lines.forEach((line,index)=>{if(this.labels[index].string!==line)this.labels[index].string=line;});
 }
}

/** Batched floor markings; ownership follows SceneBuilder's existing disposal. */
export function buildTrainingFloor(world:SceneBuilder){
 const positions:number[]=[],indices:number[]=[],normals:number[]=[];
 const rectangle=(x:number,z:number,w:number,d:number)=>{const i=positions.length/3;positions.push(x-w/2,.018,z-d/2,x+w/2,.018,z-d/2,x-w/2,.018,z+d/2,x+w/2,.018,z+d/2);normals.push(0,1,0,0,1,0,0,1,0,0,1,0);indices.push(i,i+2,i+1,i+1,i+2,i+3);};
 for(let n=-24;n<=24;n+=2){rectangle(n,0,.024,48);rectangle(0,n,48,.024);}
 const grid=utils.createMesh({positions,indices,normals},undefined,{calculateBounds:true}),material=new Material();material.initialize({effectName:'builtin-unlit'});material.setProperty('mainColor',new Color(102,111,108));
 const root=new Node('TrainingMetreGrid');world.root.addChild(root);const renderer=root.addComponent(MeshRenderer);renderer.mesh=grid;renderer.setMaterial(material,0);world.generatedMeshes.add(grid);world.materials.set('TrainingGrid',material);
 const disc=utils.createMesh(primitives.cylinder(.32,.32,.025,{radialSegments:24})),start=new Node('TrainingStart');world.root.addChild(start);start.setPosition(new Vec3(0,.025,-8));const marker=start.addComponent(MeshRenderer);marker.mesh=disc;marker.setMaterial(material,0);world.generatedMeshes.add(disc);
 // The arena uses a neutral solid floor so fire/lightning silhouettes stay readable.
 const floor=new Material();floor.initialize({effectName:'builtin-unlit'});floor.setProperty('mainColor',new Color(47,53,52));world.materials.set('TrainingFloor',floor);
 for(const surface of world.flatMapSurfaces)surface.setMaterial(floor,0);
}

export function renderTrainingRange(hud:Hud,range:TrainingRange){
 const formations:TargetFormation[]=['horde','single','cluster','line'];
 hud.showList(tr('title'),[range.returnNotice,range.mapNotice].filter(Boolean).join('\n'),[
  {label:tr('maps'),detail:tr('mapDetail',{map:range.gridMap?tr('gridMap'):range.map.name}),action:'training:maps'},
  {label:tr('skills'),detail:tr('skillsSummary'),action:'skill-effect-debug'},
  {label:tr('noCooldown'),detail:tr('noCooldownDetail'),toggle:true,value:tr(range.session.trainingNoCooldown?'on':'off'),selected:range.session.trainingNoCooldown,action:'training:cooldown'},
  {label:tr('echoDisplay'),detail:tr('echoDisplayDetail'),value:tr(range.individualEchoDamage?'echoIndividual':'echoCombined'),action:'training:echo-display'},
  {label:tr(range.groupMode?'newWave':'reset'),detail:tr(range.groupMode?'newWaveDetail':'resetDetail'),action:'training:reset'},
  ...formations.map(id=>({label:tr('formation.'+id),detail:id==='horde'?tr('groupDetail'):'',value:range.formation===id?tr('selected'):undefined,action:'training:formation:'+id,selected:range.formation===id})),
  ...(range.groupMode?[{label:tr('monsterCount'),detail:tr('monsterCountValue',{count:range.monsterCount}),action:'training:monster-count'}]:[]),
  {label:tr('distance'),detail:tr('distanceValue',{metres:range.distance}),action:'training:distance'},
  ...(!range.groupMode?[{label:tr('retaliate'),detail:tr(range.retaliate?'retaliateOn':'retaliateOff'),action:'training:retaliate'}]:[]),
  {label:tr('injure'),detail:tr('injureDetail'),action:'training:injure'},
  {label:tr('resource'),detail:tr(range.unlimitedResource?'unlimited':'normal'),action:'training:resource'},
  {label:tr('report'),detail:trainingStatsLines(range).join('\n'),action:'training:report'},
 ],[{label:tr('exit'),action:'training:exit'},{label:tr('resume'),action:'close'}],hud.touchTargetSize,{placement:'right',width:Math.min(hud.width-48,620)});
}

export function renderTrainingMaps(hud:Hud,range:TrainingRange){
 const rows=TRAINING_MAPS.map(({id})=>({
  label:id===TRAINING_AREA.id?tr('gridMap'):trainingMapArea(id).name,
  detail:'',action:'training:map:'+id,selected:id===range.map.id,value:id===range.map.id?tr('currentMap'):undefined,
 }));
 hud.showList(tr('maps'),'',rows,[],hud.touchTargetSize,{placement:'right',width:Math.min(hud.width-48,620),dismissAction:'training:settings'});
}
