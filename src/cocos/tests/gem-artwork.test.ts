import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GEM_STATS,GEM_TIERS} from '../assets/scripts/data/gems/Gems';
import {GEM_ATLAS,gemArtworkPath} from '../assets/scripts/gems/runtime/GemArtwork';
import {rewardRegions} from '../assets/scripts/shared/ui/RewardAtlas';

test('all stat and tier combinations select their own cut from the approved gem sheet',()=>{
 const png=readFileSync('assets/resources/'+GEM_ATLAS+'.png');
 assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1024,1024]);
 const rows={power:12,maxHp:212,armor:412,criticalChance:612,criticalDamage:812};
 for(const stat of GEM_STATS)for(const tier of GEM_TIERS){
  const region=rewardRegions[gemArtworkPath(tier,stat)];
  assert.equal(region.path,GEM_ATLAS);
  assert.deepEqual(region.rect,[12+200*(tier-1),rows[stat],200,200]);
 }
});
