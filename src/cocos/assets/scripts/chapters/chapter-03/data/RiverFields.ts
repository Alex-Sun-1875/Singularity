import type {AreaDef,Point,Obstacle} from '../../../core/Contracts';
import {CHAPTER_THREE_OPEN} from '../../../progression/data/CampaignProgression';
import {MAIN_STORY_BOSSES} from '../../data/MainStoryBosses';
import {RIVER_PINS} from './RiverPins';

type Rect=[left:number,top:number,width:number,depth:number];
export function riverObstacles(plan:{width:number;depth:number;blocked:Rect[]}):Obstacle[]{
 return plan.blocked.map(([x,z,w,d])=>({x:(x+w/2-plan.width)/2,z:(z+d/2-plan.depth)/2,width:w/2,depth:d/2,height:2}));
}

interface District {
 key:string; name:string; center:string;
 exits:Record<string,string>; targets:Record<string,string>; guards?:string[];
}
const fields:Record<string,District>={
 B03:{key:'3',name:'风暴河湾',center:'3',exits:{B01:'s10',B04:'2',B05:'s2',B06:'s3',B18:'18',B13:'s8',B11:'12','U2-05':'8'},
  targets:{'q3-identify':'4','b03-elise':'s5','river-roll':'3','river-home':'3'}},
 B04:{key:'31',name:'雾灯外海',center:'D',exits:{B03:'A',B15:'T',B14:'M',B11:'R'},targets:{'b04-mirror-test':'D','campaign-find-J01':'Q'}},
 B13:{key:'32',name:'听骨湿地',center:'C',exits:{B03:'A',B12:'G',B14:'T',B16:'K',B11:'Q'},targets:{'investigate-B13':'E','river-reeds':'O'},guards:['L','S','E','D','P']},
 B11:{key:'33',name:'潮闸船坞',center:'I',exits:{B03:'A',B04:'S',B13:'D',B09:'F',B12:'T',B10:'R','U2-05':'N'},targets:{'b11-open-arm':'O'},guards:['O','O']},
 'U2-05':{key:'34',name:'沉钟禁域',center:'C',exits:{B08:'B','U2-04':'G','U2-06':'K',B03:'A',B11:'Q'},targets:{'u205-skill-archive':'I','river-stairs':'I'},guards:['I','I']}
};

export function riverDistrict(id:string):District|undefined{return CHAPTER_THREE_OPEN?fields[id]:undefined;}
const landing=(field:District,site:string,dx=0,dz=0):Point=>{
 const [x,z]=RIVER_PINS[field.key][site];
 return {x:x+dx,z:z+dz};
};

// Survey geometry is streamed with its scene. Keep the travel graph and the
// positions used for off-screen quest tracking available before that load.
export function installRiverFields(areas:Record<string,AreaDef>){
 if(!CHAPTER_THREE_OPEN)return;
 for(const [id,field] of Object.entries(fields)){
  const area=areas[id];
  area.width=360;area.depth=240;area.obstacles=[];area.buildings=[];
  area.name=field.name+' · '+area.name;
  area.spawn=landing(field,field.center,0,2);
  for(const object of area.objects){
   const site=field.targets[object.eventId??object.id]??field.center;
   const offset=object.action==='checkpoint'?-2.5:object.action==='journey_board'?2.5:0;
   Object.assign(object,landing(field,site,offset,object.id.startsWith('campaign-clue-')?3.6:0));
  }
  let fixed=0;
  for(const enemy of area.enemies){
   if(enemy.bossId===MAIN_STORY_BOSSES.sails.id)continue;
   if(enemy.packId){
    const slot=Number(enemy.id.split('-').pop()),theta=slot*Math.PI/4;
    Object.assign(enemy,landing(field,enemy.packId.endsWith('-0')?'O':'R',Math.cos(theta)*2.7,Math.sin(theta)*2.7+1.65));
   }else{
    const site=field.guards![fixed++];
    Object.assign(enemy,landing(field,site,id==='B13'?0:fixed===1?-2:2,1));
   }
  }
  // Each regional sigil has a reciprocal landing just off the trigger.
  for(const [to,site] of Object.entries(field.exits)){
   const point=landing(field,site);
   let exit=area.exits.find(e=>e.to===to);
   if(exit)Object.assign(exit,point);
   else area.exits.push({id:'river-'+id+'-'+to,to,label:'前往'+fields[to].name,requiredLevel:20,...point,entry:landing(fields[to],fields[to].exits[id])});
  }
 }
 for(const area of Object.values(areas))for(const exit of area.exits){
  const field=fields[exit.to];if(!field)continue;
  exit.entry=landing(field,field.exits[area.id],0,2.1);
  exit.label='前往'+areas[exit.to].name+' · Lv20';
 }
}
