'use strict';
// Offline V5.2 model. No profile, game save or build output is touched.
const path=require('node:path'),assert=require('node:assert/strict');
const cocos=path.resolve(__dirname,'../../src/cocos');
require(require.resolve('tsx/cjs',{paths:[cocos]}));
const simulation=require('./gem-simulation.cjs');
const {evaluate,journey,seed,limit,drills,fit,reserved,gross}=simulation;
const roster=[
 ['V5.1 只用直掉',{legacy:true}],
 ['V5.2 各级合成',{mode:'all'}],
 ['V5.2 只用直掉',{}],
 ['V5.2 专合五级',{mode:'priority'}],
 ['各级合成 · 双手弓',{mode:'all',bow:true}],
 ['各级合成 · 章节活跃日',{mode:'all',skip:true}],
 ['各级合成 · 每日 8 单',{mode:'all',orders:8}],
 ['各级合成 · 每日 4 单',{mode:'all',orders:4}],
 ['各级合成 · 每日 4 单补购开孔材料',{mode:'all',orders:4,shop:true}],
 ['专合五级 · 只花悬赏和箱内金币',{mode:'priority',story:false}],
 ['敏感性 · 专合五级工费 4320',{mode:'priority',price:4320}],
 ['敏感性 · 各级合成工费 4320',{mode:'all',price:4320}]
];
function main(){
 const trials=Number(process.argv.find(a=>a.startsWith('--trials='))?.split('=')[1]||10000);
 assert(Number.isInteger(trials)&&trials>0);
 const schedules=roster.map(([label,settings])=>evaluate(label,settings,trials));
 const summary={seed,trials,limit,drills,fit,reserved,storyGold:gross*2/3,journey:journey(),oldJourney:journey(true),schedules};
 if(process.argv.includes('--json'))return console.log(JSON.stringify(summary));
 console.log({trials,seed,limit,drills,fit,reserved,storyGold:gross*2/3});
 console.table(schedules);
 console.table([summary.oldJourney.total,summary.journey.total]);
}
if(require.main===module)main();
module.exports=simulation;
