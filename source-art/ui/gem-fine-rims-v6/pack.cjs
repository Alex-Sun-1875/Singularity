// Pack the approved contact sheet with the same framing as the review.
const fs=require('node:fs');
const path=require('node:path');
const {Resvg}=require('../../../src/cocos/node_modules/@resvg/resvg-js');
const bounds=require('./bounds.json');
const source=fs.readFileSync(path.join(__dirname,'metals.png')).toString('base64');
const tile=200,offset=12;
const ratios=[.735,1,1,Math.sqrt(3)/2,1],heights=[.78,.80,.93,.96,1];
const clips=[],images=[];
bounds.forEach((row,i)=>row.forEach(([left,top,right,bottom],j)=>{
 const hex=j===3,pad=hex?0:3,id='tile'+i+j;
 const h=tile*heights[j],w=h*ratios[j],x=offset+tile*j+(tile-w)/2,y=offset+tile*i+(tile-h)/2;
 const sx=w/(right-left+pad*2),sy=h/(bottom-top+pad*2);
 const shape=hex
  ?`<polygon points="${x+w/2},${y} ${x+w},${y+h/4} ${x+w},${y+h*.75} ${x+w/2},${y+h} ${x},${y+h*.75} ${x},${y+h/4}"/>`
  :`<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`;
 clips.push(`<clipPath id="${id}">${shape}</clipPath>`);
 images.push(`<g clip-path="url(#${id})"><use xlink:href="#source" transform="matrix(${sx} 0 0 ${sy} ${x-(left-pad)*sx} ${y-(top-pad)*sy})"/></g>`);
}));
const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1024" height="1024">
 <defs><image id="source" width="1254" height="1254" xlink:href="data:image/png;base64,${source}"/>${clips.join('')}</defs>
 ${images.join('')}
</svg>`;
const png=new Resvg(svg).render().asPng();
fs.writeFileSync(path.join(__dirname,'../../../src/cocos/assets/resources/equipment/gem-jewels-v2.png'),png);
