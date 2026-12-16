// Lossless extraction only. Retain source RGBA and a transparent gutter around each chest.
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
const {PNG}=require('../../../src/cocos/node_modules/playwright-core/lib/utilsBundle.js');
const read=name=>PNG.sync.read(fs.readFileSync(path.join(__dirname,name+'.png')));
const out=path.resolve(__dirname,'../../../src/cocos/assets/resources/ui/treasure-v2');
const template=fs.readFileSync(path.join(out,'chest-closed.png.meta'),'utf8');
// Tier III uses the original opening-guide textures in place.
const common=read('bronze-silver'),rare=read('dragon-divine');
const regions=[
 ['bronze',common,[[32,160,582,430],[638,47,596,544]]],
 ['silver',common,[[40,725,568,488],[645,619,576,596]]],
 ['dragon',rare,[[17,171,604,380],[633,49,606,504]]],
 ['divine',rare,[[17,749,614,460],[631,625,608,584]]],
];
for(const [tier,source,pair] of regions)pair.forEach(([x,y,width,height],i)=>{
 const name='chest-'+tier+(i?'-open':'-closed'),file=path.join(out,name+'.png');
 const frame=new PNG({width,height});
 PNG.bitblt(source,frame,x,y,width,height,0,0);
 for(let h=0;h<height;h++)for(let w=0;w<width;w++){
  if((!w||!h||w===width-1||h===height-1)&&frame.data[(h*width+w)*4+3]>16)throw new Error('Clipped edge '+name);
 }
 fs.writeFileSync(file,PNG.sync.write(frame));
 if(!fs.existsSync(file+'.meta')){
  const uuid=JSON.parse(template).uuid;
  const metadata=JSON.parse(template.replaceAll(uuid,randomUUID()).replaceAll('chest-closed',name));
  metadata.subMetas['6c48a'].userData.mipfilter='linear';
  fs.writeFileSync(file+'.meta',JSON.stringify(metadata,null,2)+'\n');
 }
});
