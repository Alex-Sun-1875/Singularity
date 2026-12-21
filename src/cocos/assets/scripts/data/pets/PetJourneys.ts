import type {AreaDef,EnemySpawn,InteractionDef,Point} from '../../core/Contracts';
import type {PetSpeciesId,PetSkillId} from './Pets';
import {petReleaseReady} from '../../pets/common/PetAccess';
import {petJourneyText as t} from '../../pets/locales/PetJourneyText';
export type PetJourneyKind='observe'|'mechanism'|'escort'|'combat'|'invite';
export type PetTrialKind='guard'|'adapt'|'cooperate';
export interface PetJourneyStep {id:string;species:PetSpeciesId;index:number;phase:'acquisition'|'training';kind:PetJourneyKind;label:string;description:string;area:string;point:Point;switches:Point[];route:Point[];spawnPoints:Point[];manuals:PetSkillId[];trial?:PetTrialKind;habit?:boolean;final?:boolean}
export interface PetJourneyDefinition {species:PetSpeciesId;title:string;steps:PetJourneyStep[];acquisitionEnd:number}
type Species=PetSpeciesId;
const definitions:PetJourneyDefinition[]=[];
function build(species:Species,stages:{area:string;kind:PetJourneyKind;label?:string;trial?:PetTrialKind;manuals?:PetSkillId[]}[]){
 const title=t((species+'.title') as Parameters<typeof t>[0]),description=t((species+'.body') as Parameters<typeof t>[0]);
 const stagesAll=[...stages,{area:'S09',kind:'invite' as const,label:t('invitation')}];
 const acquisitionEnd=stagesAll.length-1;
 const training=[{area:stages[0].area,kind:'observe' as const,label:t('habit'),habit:true},{area:stages[0].area,kind:'combat' as const,label:t('guard'),trial:'guard' as const},{area:'S01',kind:'mechanism' as const,label:t('adapt'),trial:'adapt' as const},{area:'S02',kind:'escort' as const,label:t('cooperate'),trial:'cooperate' as const},{area:'S07',kind:'observe' as const,label:t('revisitLook'),revisit:true},{area:'S10',kind:'mechanism' as const,label:t('revisitRepair'),trial:'adapt' as const},{area:'S19',kind:'escort' as const,label:t('revisitEscort'),trial:'cooperate' as const},{area:'S02',kind:'combat' as const,label:t('revisitGuard'),trial:'guard' as const},{area:'S09',kind:'invite' as const,label:t('final'),final:true}];
 const steps:PetJourneyStep[]=[...stagesAll,...training].map((stage,index)=>({id:`petj:${species}:${index}`,species,index,phase:index<=acquisitionEnd?'acquisition':'training',kind:stage.kind,label:stage.label??t(stage.kind==='observe'?'observe':stage.kind==='mechanism'?'repair':stage.kind==='escort'?'escort':'threat'),description:index<=acquisitionEnd?description:'habit' in stage?t('habitBody'):'revisit' in stage?t('revisitLookBody'):'trial' in stage&&stage.trial?t((stage.trial+'Body') as Parameters<typeof t>[0]):t('finalBody'),area:stage.area,point:{x:0,z:0},switches:[],route:[],spawnPoints:[],manuals:'manuals' in stage?stage.manuals??[]:[],...('trial' in stage&&stage.trial?{trial:stage.trial}:{}),...('habit' in stage?{habit:true}:{}),...('final' in stage?{final:true}:{})}));
 definitions.push({species,title,steps,acquisitionEnd});
}
build('ember_fox',[{area:'S01',kind:'mechanism',manuals:['ferocity']},{area:'S19',kind:'escort'}]);
build('stone_turtle',[{area:'S10',kind:'mechanism',manuals:['thick_hide']},{area:'S10',kind:'escort'}]);
build('dew_sprite',[{area:'S02',kind:'observe'},{area:'S09',kind:'mechanism',manuals:['devotion']},{area:'S02',kind:'escort'}]);
build('tabby_cat',[{area:'S07',kind:'observe'},{area:'S07',kind:'mechanism',manuals:['moisture']},{area:'S07',kind:'escort'}]);
build('hunting_dog',[{area:'S09',kind:'observe'},{area:'S01',kind:'mechanism',manuals:['haste']},{area:'S02',kind:'escort'}]);
build('grey_wolf',[{area:'S19',kind:'observe',label:t('clue1')},{area:'S01',kind:'observe',label:t('clue2')},{area:'S02',kind:'mechanism',label:t('clue3')},{area:'S19',kind:'combat',manuals:['headwind']},{area:'S19',kind:'escort',label:t('ecology')}]);
build('mountain_tiger',[{area:'S19',kind:'observe',label:t('clue1')},{area:'S10',kind:'observe',label:t('clue2')},{area:'S10',kind:'mechanism',label:t('clue3')},{area:'S19',kind:'combat',manuals:['keen_edge']},{area:'S19',kind:'mechanism',label:t('ecology')}]);
build('hunting_hawk',[{area:'S02',kind:'observe',label:t('clue1'),manuals:['daybreak']},{area:'S10',kind:'observe',label:t('clue2')},{area:'S09',kind:'mechanism',label:t('clue3')},{area:'S10',kind:'combat'},{area:'S10',kind:'mechanism',label:t('ecology')}]);
build('spotted_deer',[{area:'S01',kind:'observe',label:t('clue1')},{area:'S02',kind:'observe',label:t('clue2')},{area:'S09',kind:'mechanism',label:t('clue3')},{area:'S01',kind:'combat'},{area:'S01',kind:'escort',label:t('ecology')}]);
build('griffin',[{area:'S19',kind:'observe',label:t('record1')},{area:'S09',kind:'observe',label:t('record2')},{area:'S09',kind:'observe',label:t('record3')},{area:'S07',kind:'combat',label:t('guard'),trial:'guard'},{area:'S09',kind:'mechanism',label:t('adapt'),trial:'adapt'},{area:'S02',kind:'escort',label:t('cooperate'),trial:'cooperate'}]);
build('white_tiger',[{area:'S02',kind:'observe',label:t('record1')},{area:'S10',kind:'observe',label:t('record2')},{area:'S10',kind:'observe',label:t('record3')},{area:'S10',kind:'combat',label:t('guard'),trial:'guard'},{area:'S10',kind:'mechanism',label:t('adapt'),trial:'adapt'},{area:'S07',kind:'escort',label:t('cooperate'),trial:'cooperate'}]);
build('dragon',[{area:'S10',kind:'observe',label:t('record1')},{area:'S07',kind:'observe',label:t('record2')},{area:'S10',kind:'observe',label:t('record3')},{area:'S10',kind:'combat',label:t('guard'),trial:'guard'},{area:'S02',kind:'mechanism',label:t('adapt'),trial:'adapt'},{area:'S01',kind:'escort',label:t('cooperate'),trial:'cooperate'}]);
export const PET_JOURNEYS:readonly PetJourneyDefinition[]=definitions;
export const PET_JOURNEY_STEPS:readonly PetJourneyStep[]=definitions.flatMap(def=>def.steps);
// Keep references in authored order. installPetJourneys fills in the points later.
const journeysBySpecies=new Map<string,PetJourneyDefinition>(definitions.map(def=>[def.species,def]));
const stepsById=new Map(PET_JOURNEY_STEPS.map(step=>[step.id,step]));
const stepsByArea=new Map<string,PetJourneyStep[]>();
for(const step of PET_JOURNEY_STEPS){
 const steps=stepsByArea.get(step.area);
 if(steps)steps.push(step);else stepsByArea.set(step.area,[step]);
}
const noSteps:readonly PetJourneyStep[]=[];
export const petJourneyStepsIn=(area:string):readonly PetJourneyStep[]=>stepsByArea.get(area)??noSteps;
export const petJourney=(species:string)=>journeysBySpecies.get(species);
export const petJourneyStep=(id:string)=>stepsById.get(id);
export const petJourneyObject=(id:string)=>{const direct=petJourneyStep(id);if(direct)return {step:direct,part:-1};const match=/^(petj:[a-z_]+:\d+):switch:([0-2])$/.exec(id),step=match&&petJourneyStep(match[1]);return step?.kind==='mechanism'?{step,part:Number(match![2])}:undefined;};
export const petTrialEnemyId=(step:PetJourneyStep,index:number)=>`petj-trial-${step.species}-${step.index}-${index}`;
export const petTrialKinds=(step:PetJourneyStep):EnemySpawn['kind'][]=>step.phase==='training'?['raider','shield','archer']:['raider','archer'];
export const petTrialBaseHp=(kind:EnemySpawn['kind'])=>kind==='shield'?38:kind==='archer'?24:28;
export function petTrialSpawns(step:PetJourneyStep,level:number):EnemySpawn[]{return petTrialKinds(step).map((kind,index)=>({id:petTrialEnemyId(step,index),kind,level,hp:petTrialBaseHp(kind),trainingEnemy:true,trainingAttacks:true,...(step.spawnPoints[index]??{x:step.point.x+(index-1)*2.6,z:step.point.z+4+index*.5})}));}

// Each group is a continuous, walkable four-point stretch of an escort map.
// The first point is the interaction. The remaining three support switches,
// moving escorts and companion trials. Only the current step is visible.
const trails:Record<string,number[][]>={
 S01:[[3,-1],[3,3],[6,1],[6,-3],[4,-6],[2,-9],[6,-9]],
 S02:[[-14,-2],[-16,1],[-18,-2],[-18,-6],[-15,-8],[-12,-10],[-12,-14]],
 S19:[[4,5],[8,5],[8,1],[6,-2],[2,-3],[-2,-3],[-6,-3]],
 S07:[[0,0],[-2,-3],[-6,-3],[-9,-1],[-9,3],[-5,4]],
 S10:[[2,5],[-1,7],[-5,7],[-3,10],[1,10],[-1,13],[-5,13]],
 S09:[[3,-2],[-1,-3],[-4,-1],[-8,-1],[-9,2],[-11,5],[-14,3]],
};
export function installPetJourneys(areas:Record<string,AreaDef>):void {
 if(!petReleaseReady())return;
 const used=new Map<string,number>();
 for(const step of PET_JOURNEY_STEPS){
  const area=areas[step.area],trail=trails[step.area];
  if(!area||!trail)continue;
  const index=used.get(area.id)??0;
  used.set(area.id,index+1);
  const path=index%2?trail.slice().reverse():trail;
  const start=Math.floor(index/2)%(path.length-3);
  const [origin,...points]=path.slice(start,start+4).map(([x,z])=>({x,z}));
  step.point=origin;
  const object:InteractionDef={id:step.id,eventId:step.id,action:'pet_journey',label:step.label,description:step.description,radius:1.35,...origin};
  area.objects.push(object);
  if(step.kind==='mechanism'){
   step.switches=points;
   points.forEach((p,i)=>{
    const id=step.id+':switch:'+i;
    area.objects.push({...object,id,eventId:id,label:t(('switch'+(i+1)) as Parameters<typeof t>[0]),...p});
   });
  }
  if(step.kind==='escort')step.route=points;
  if(step.kind==='combat')step.spawnPoints=points.slice(0,petTrialKinds(step).length);
 }
}
