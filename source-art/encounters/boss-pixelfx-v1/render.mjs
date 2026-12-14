// Render only the MIT-licensed effect layers. No demo actors, editor or font.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const root=resolve(process.argv[2]);
const {gitBlobs}=JSON.parse(readFileSync(new URL('pixelfx-sources.json',import.meta.url)));
for(const [path,id] of Object.entries(gitBlobs)){
 const data=readFileSync(resolve(root,path));
 const hash=createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');
 if(hash!==id)throw Error('Unverified PixelFX source '+path);
}
const load=path=>import(pathToFileURL(resolve(root,'src/'+path+'.js')));
const {createFrame,composite,createFx}=await load('core/index');
const hit=await load('fx/impacts/crit-hit');

const width=136,height=72;
function emit(frame){
 process.stdout.write(composite(frame,new Uint8ClampedArray(frame.w*frame.h*4),null,.88));
}
const impact=createFx(hit,{x:68,y:98,height:26,seed:3,
 palette:['#1d151c','#33232b','#803b22','#d77130','#ffbc55','#ffdf85','#fff9bc','#ffffff']});
for(const at of [0,.028,.055,.084,.112,.148,.194,.246]){
 const f=createFrame(width,2*height);
 impact.update(at-impact.t);
 impact.draw(f);
 emit(f);
}
