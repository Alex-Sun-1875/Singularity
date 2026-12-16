// RGBA crops of the source sheets. Reuse the current Cocos UUIDs and the guide's gold chest.
const fs=require('node:fs'),path=require('node:path');
const {PNG}=require('../../../src/cocos/node_modules/playwright-core/lib/utilsBundle.js');
const read=name=>PNG.sync.read(fs.readFileSync(path.join(__dirname,name+'.png')));
const out=path.resolve(__dirname,'../../../src/cocos/assets/resources/ui/treasure-v2');
const common=read('bronze-silver'),rare=read('dragon-divine'),divine=read('divine');
const regions=[
 ['bronze',common,[[28,164,579,418],[635,16,607,566]]],
 ['silver',common,[[21,819,593,395],[634,643,615,571]]],
 ['dragon',rare,[[10,114,621,457],[632,17,603,557]]],
 ['divine',divine,[[24,175,861,664],[884,28,865,811]]],
];
for(const [tier,source,pair] of regions)pair.forEach(([x,y,width,height],i)=>{
 const name='chest-'+tier+(i?'-open':'-closed'),file=path.join(out,name+'.png');
 if(!fs.existsSync(file+'.meta'))throw new Error('Missing texture metadata for '+name);
 const frame=new PNG({width,height});
 PNG.bitblt(source,frame,x,y,width,height,0,0);
 for(let h=0;h<height;h++)for(let w=0;w<width;w++){
  if((!w||!h||w===width-1||h===height-1)&&frame.data[(h*width+w)*4+3]>16)throw new Error('Clipped edge '+name);
 }
 fs.writeFileSync(file,PNG.sync.write(frame));
});
