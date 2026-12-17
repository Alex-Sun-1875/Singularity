import {OPENING_FAMILIES,OPENING_HAIR,openingGrade,openingWeapon,type OpeningJourney} from '../../data/chapters/chapter-01/OpeningJourney';
import {EQUIPMENT} from '../../data/equipment/Equipment';
import {COMBAT_SKILL_LIST} from '../../data/combat/PureSkills';
import {COMBAT_SKILL_ICONS} from '../../combat/runtime/CombatSkillIcons';
import {PREPARATION_SKINS as S} from '../../shared/ui/PreparationTheme';

export const openingArtPath=(id:string)=>id.includes('/')?id:'ui/quiet-bronze/'+id;
export const openingShade='ui/cinematics/subtitle-gradient';
export const openingSkills=(o:OpeningJourney)=>COMBAT_SKILL_LIST.filter(s=>s.style===(o.family??'WAR')).sort((a,b)=>a.unlockLevel-b.unlockLevel);
export const openingBackdrop=(topic?:string)=>topic==='treasure'?'ford':topic&&topic!=='dice'?topic:'gate';
export function openingWeaponArt(o:OpeningJourney){
 const item=EQUIPMENT[openingWeapon(o.family!,o.score!)];
 return (o.family==='FIR'?'opening-fire-':'equipment/v3/runtime-icons/art_'+item.kind+'_')+(openingGrade(o.score!)+1);
}

/** Only the visible step. In particular, resuming a journey skips all earlier paintings. */
export function openingArtwork(o:OpeningJourney){
 const paths=[S['crest-sword'].asset,S['shell-rule'].asset,openingShade];
 const skill=(id:string)=>'ui/combat-relief/'+COMBAT_SKILL_ICONS[id];
 const weapon=()=>paths.push('ui/treasure-v2/choice-light','ui/treasure-v2/choice-star',openingWeaponArt(o));
 switch(o.step){
  case 'appearance':
   paths.push('opening-hall','opening-attire','opening-collar','loot-drop-aura-v1','skill-soft-shadow-v17',
    'rpg-skill-group-rule-v6',S.identity.asset,S.socket.asset,S['book-row'].asset,...OPENING_HAIR.map(id=>'appearance-hair-'+id));
   break;
  case 'profession':
   paths.push('rpg-material-v3',S.rule.asset,S.socket.asset,'loot-drop-aura-v1',
    ...OPENING_FAMILIES.map(id=>'opening-card-'+id.toLowerCase()),...openingSkills(o).map(s=>skill(s.id)));
   break;
  case 'weapon':case 'result':
   paths.push('opening-gate','skill-soft-shadow-v17','rpg-skill-group-rule-v6',skill(o.family+'_01'));
   if(o.step==='result'){paths.push('start-menu-rule-v8');weapon();}
   break;
  case 'guide':{
   const topic=o.topic??'story';
   paths.push('opening-'+openingBackdrop(topic),'start-menu-rule-v8');
   if(topic==='treasure')paths.push('rpg-material-v3','opening-signet');
   else{
    paths.push('skill-soft-shadow-v17');
    if(topic==='dice')paths.push('ui/treasure-v2/chest-closed','ui/treasure-v2/veil','ui/treasure-v2/lucky-crest','ui/treasure-v2/choice-light','ui/treasure-v2/choice-star');
    else paths.push(S.rule.asset,'rpg-skill-group-rule-v6');
    if(topic==='growth')weapon();
   }
   break;
  }
  default:return [];
 }
 return paths.map(openingArtPath);
}
