const path=require('node:path');
const {project,root,read,versionParts,configure}=require('../minigame/config.cjs');
function loadConfig(versionOverride){
 require('../render-policy.cjs').check(project);
 const info=read(path.join(project,'release/wechat/project.json'));
 const version=versionOverride||read(path.join(root,'package.json')).version;
 versionParts(version);
 if(!info.title||!info.projectName)throw new Error('Configure the game name in release/wechat/project.json.');
 return {version,title:info.title,projectName:info.projectName,orientation:read(path.join(project,'release/shared/resources.json')).orientation};
}
module.exports={loadConfig};
if(require.main===module)configure(loadConfig);
