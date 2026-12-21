import test from 'node:test';
import assert from 'node:assert/strict';
import {GameSession} from '../assets/scripts/core/GameSession';
import {characterStats,attributeValue} from '../assets/scripts/equipment/common/CharacterStats';
import {petIncomingDamage,petOutgoingDamage} from '../assets/scripts/pets/common/PetBenefits';
import {defenseRating,playerDamageTakenMultiplier,primaryAttack} from '../assets/scripts/data/combat/CombatBalance';
import {EQUIPMENT} from '../assets/scripts/data/equipment/Equipment';
import {prepareCombatLoadout} from '../assets/scripts/progression/common/CombatLoadouts';

function fixture(){
 const game=new GameSession(1,{move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),height:()=>0,visible:()=>true});
 const s=game.state;
 s.combat.family='WAR';s.progression.level=25;
 s.progression.attributes={strength:58,dexterity:22,intellect:10,vitality:46};
 return game;
}
const view=(g:GameSession)=>characterStats(g.state,g.progressionView());

test('character rows separate permanent points and weapon rolls without modifying a save',()=>{
 const g=fixture(),before=g.snapshot(),p=g.progressionView(),{rows,details}=view(g);
 assert.deepEqual(g.snapshot(),before);
 assert.equal(rows[0].value,'48');assert.equal(rows[0].bonus,'+(5–8)');
 assert.equal(rows[1].bonus,undefined);assert.equal(rows[1].current,'20.6');
 assert.equal(rows[2].value,'0%');assert.equal(rows[2].bonus,undefined);
 assert.equal(rows[3].value,'40.76%');assert.equal(rows[3].bonus,undefined);
 assert.ok(details.every(d=>!d.gear&&!d.spirit));
 assert.deepEqual(attributeValue(82,90),{value:'82',bonus:'+8',current:'90'});
 assert.equal(p.attackPower[0],53);
});

test('class changes use the equipped weapon family and matching unmodified attribute',()=>{
 const g=fixture(),s=g.state;
 for(const [family,kind,attribute] of [['BOW','bow','dexterity'],['FIR','staff','intellect'],['THU','staff','intellect'],['WAR','sword','strength']] as const){
  const weapon=Object.values(EQUIPMENT).find(i=>i.kind===kind&&!i.exclusiveFamily)!;
  s.equipment.weapon=weapon.id;
  prepareCombatLoadout(s.combat,weapon.id,s.progression,family);
  const {rows,primary}=view(g),p=g.progressionView();
  assert.equal(primary,attribute);
  assert.equal(+rows[0].value,p.attack.levelAttack+primaryAttack(p.baseAttributes[primary]));
 }
});

test('active spirits and gear use combat multipliers, never sums of displayed rates',()=>{
 const g=fixture(),s=g.state;
 Object.assign(s.equipment,{weapon:'LC3_T_L1_WAR',chest:'A07',head:'A03',hands:'A09',feet:'A13',ringLeft:'J02',ringRight:'J01',necklace:'J06',offhand:'GUILD_2_OFFHAND'});
 s.spirits={fragments:{},standby:['fox','lion','monkey','unicorn','phoenix'],owned:{fox:true,lion:true,monkey:true,unicorn:true,phoenix:true},contracts:{fox:5,lion:4,monkey:3,unicorn:2,phoenix:1}};
 const p=g.progressionView(),{rows,details}=view(g);
 assert.equal(details.length,5);
 assert.equal(rows[2].bonus,'+7.79%');assert.equal(rows[2].value,'');
 assert.ok(Math.abs(1+details[0].total-petOutgoingDamage(s,p.damageBonus.multiplier))<1e-9);
 for(const [i,e] of (['physical','fire','lightning','arcane'] as const).entries()){
  const d=details[i+1],row=rows[3+i],taken=playerDamageTakenMultiplier(defenseRating(p.defense,e));
  assert.ok(Math.abs(1-d.total-petIncomingDamage(s,100*taken)/100)<1e-9);
  assert.ok(Math.abs((1-d.innate!)*(1-d.gear)*(1-d.spirit)-(1-d.total))<1e-9);
  assert.equal((parseFloat(row.value)+parseFloat(row.bonus!)).toFixed(2)+'%',row.current);
 }
 s.spirits.standby=[];
 const after=view(g);
 assert.equal(after.rows[2].bonus,'+3.00%');
 assert.ok(after.details.every(d=>!d.spirit));
 assert.ok(after.details[1].total<details[1].total);
});
