const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {compactMeshUploads,compactSkinningUploads}=require('./compact-webgl-mesh-uploads.cjs');

const hash=text=>createHash('sha256').update(text).digest('hex');
const dimensionPair=/\b([\w$]+)\+([\w$]+)\.x===([\w$]+)\.width>>([\w$]+)\?\1:([\w$]+)\.width,([\w$]+)=([\w$]+)\+\2\.y===\3\.height>>\4\?\7:\5\.height/g;

function fixTextureUpload(engine){
 const pairs=[...engine.matchAll(dimensionPair)].filter(match=>{
  const start=engine.lastIndexOf('case ',match.index),end=engine.indexOf('case ',match.index);
  return engine.startsWith('case 3553:',start)&&engine.slice(match.index,end).includes('.compressedTexSubImage2D(3553,');
 });
 if(pairs.length!==1)throw Error('Expected one Cocos Creator 3.8.8 WebGL 2D mip upload path; inspect the exported engine');
 const {0:original,6:heightVariable,index}=pairs[0];
 const divider=original.indexOf(','+heightVariable+'='),width=original.slice(0,divider),height=original.slice(divider+heightVariable.length+2);
 // Rectangular mip chains outlive the shorter axis. Clamp before FormatSize
 // constructs the view, so ASTC receives the final 1x1 block as well.
 return engine.slice(0,index)+`Math.max(1,${width}),${heightVariable}=Math.max(1,${height})`+engine.slice(index+original.length);
}

// Mini games load the local cc chunk directly, without a Web import map.
function patchMinigameBuild(directory){
 const dir=path.join(directory,'cocos-js');
 const files=fs.readdirSync(dir).filter(name=>/^cc(?:\.[a-z0-9]+)?\.js$/.test(name));
 if(files.length!==1)throw Error('Expected one generated Cocos minigame engine chunk');
 const file=path.join(dir,files[0]),engine=fs.readFileSync(file,'utf8');
 const patched=fixTextureUpload(engine);
 fs.writeFileSync(file,patched);
 return {engineFile:'cocos-js/'+files[0],originalHash:hash(engine),patchedHash:hash(patched)};
}

function patchBuild(directory,compact=true){
 const indexFile=path.join(directory,'index.html'),html=fs.readFileSync(indexFile,'utf8');
 const importMapTag=/<script\b[^>]*\bsrc="(src\/import-map(?:\.[\w-]+)?\.json)"[^>]*\btype="systemjs-importmap"[^>]*>/;
 const match=html.match(importMapTag);
 if(!match)throw Error('Missing Cocos Web SystemJS import map');
 const mapPath=match[1],mapFile=path.join(directory,mapPath),map=JSON.parse(fs.readFileSync(mapFile,'utf8'));
 const engineDirectory=path.join(directory,'cocos-js');
 const engineFiles=fs.readdirSync(engineDirectory).filter(name=>/^_virtual_cc-[\w-]+\.js$/.test(name));
 if(engineFiles.length!==1)throw Error('Expected one generated Cocos Web engine chunk');
 const [engineName]=engineFiles,engineFile=path.join(engineDirectory,engineName),engine=fs.readFileSync(engineFile,'utf8');
 const mip=fixTextureUpload(engine);
 const patched=compact?compactSkinningUploads(compactMeshUploads(mip)):mip,patchedHash=hash(patched);
 const patchedName=engineName.replace(/\.js$/,`.mip.${patchedHash.slice(0,12)}.js`);
 map.imports[`../cocos-js/${engineName}`]=`../cocos-js/${patchedName}`;
 const mapSource=JSON.stringify(map),patchedMap=`src/import-map.${hash(mapSource).slice(0,12)}.json`;
 // Version both URLs: Creator's original hashed chunks may be browser-cached.
 fs.writeFileSync(path.join(engineDirectory,patchedName),patched);
 fs.writeFileSync(path.join(directory,patchedMap),mapSource);
 fs.writeFileSync(indexFile,html.replace(match[0],match[0].replace(mapPath,patchedMap)));
 fs.unlinkSync(engineFile);
 fs.unlinkSync(mapFile);
 const result={engine:'Cocos Creator 3.8.8',originalHash:hash(engine),patchedHash,patch:'webgl-2d-mip-dimensions',meshUploads:compact?'active-lines-particles-instances-and-skinning-with-retained-ui-indices':undefined,engineFile:`cocos-js/${patchedName}`,importMap:patchedMap};
 fs.writeFileSync(path.join(directory,'webgl-mip-fix.json'),JSON.stringify(result,null,2)+'\n');
 return result;
}

if(require.main===module){
 if(process.argv.length!==3)throw Error('Usage: node fix-webgl-mip.cjs <Web build directory>');
 console.log(JSON.stringify(patchBuild(path.resolve(process.argv[2]))));
}
module.exports={fixTextureUpload,patchMinigameBuild,patchBuild};
