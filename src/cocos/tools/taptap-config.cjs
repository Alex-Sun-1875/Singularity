// Compatibility entry point for local Cocos tooling.
module.exports=require('./taptap/config.cjs');
if(require.main===module)module.exports.main();
