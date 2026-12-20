import test from 'node:test';
import assert from 'node:assert/strict';
import {SPIRIT_BESTIARY as beasts} from '../assets/scripts/data/pets/SpiritBestiary';
import {spiritNotes} from '../assets/scripts/pets/locales/SpiritBestiaryText';
import {spiritPieceLabel} from '../assets/scripts/journey/locales/MercenaryText';
import {currentLocale,setLocale} from '../assets/scripts/shared/i18n/Localization';

test('开箱碎片显示品阶名和灵兽名，省略阶数',()=>{
 const previous=currentLocale();
 try{
  setLocale('zh-CN');
  const grades=['灵兽','珍兽','玄兽','圣兽','神兽'];
  for(const {stars,id} of beasts){
   const name=spiritNotes[id].name;
   assert.equal(spiritPieceLabel(stars,name),grades[stars-1]+' · '+name+'碎片');
  }
  setLocale('en');
  assert.equal(spiritPieceLabel(5,'Phoenix'),'Divine · Phoenix fragment');
 }finally{setLocale(previous);}
});

test('灵兽图鉴与二十张画的顺序一一对应',()=>{
 const tiles='赤狐 锦猫 雪兔 狂狮 蛮牛 碧鹿 苍狼 银豹 灵猴 岩熊 铁犀 雷鹫 三头犬 独角兽 夜枭 巨龙 白虎 玄龟 凤凰 熊猫'.split(' ');
 assert.equal(beasts.length,tiles.length);
 assert.equal(new Set(beasts.map(b=>b.tile)).size,tiles.length);
 for(const {tile,id} of beasts){
  const note=spiritNotes[id];
  assert.equal(note.name,tiles[tile]);
  assert.ok(note.story);
  assert.deepEqual(Object.keys(note).sort(),['name','story']);
 }
 assert.match(spiritNotes.dragon.story,/小黑/);
 assert.doesNotMatch(spiritNotes.dragon.story,/夜影|厄兰图斯/);
});

test('名册按品阶区分十只攻击型与十只防御型灵兽',()=>{
 const totals=[1,2,3,4,5].map(stars=>beasts.filter(b=>b.stars===stars));
 assert.deepEqual(totals.map(row=>row.length),[3,4,4,4,5]);
 assert.deepEqual(totals.map(row=>row.filter(b=>b.role==='attack').length),[2,2,2,2,2]);
 assert.deepEqual(totals.map(row=>row.filter(b=>b.role==='guard').length),[1,2,2,2,3]);
});

test('每张灵兽插画对应名册中的固定品阶',()=>{
 const tiles=[1,1,1,2, 2,2,2,3, 3,3,3,4, 4,4,4,5, 5,5,5,5];
 for(const {id,tile,stars} of beasts){
  assert.equal(stars,tiles[tile],id);
 }
});
