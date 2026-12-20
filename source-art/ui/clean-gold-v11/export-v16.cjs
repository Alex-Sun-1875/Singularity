// Supply-matched continuous line scrolls; deterministic native/resvg artwork.
const artWork = require('../../../tools/art-work.cjs');
const artOutput = artWork.output(__dirname);
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=__dirname,project=path.resolve(root,'../../..');
const {Resvg}=require(path.join(project,'src/cocos/node_modules/@resvg/resvg-js'));
const output=path.join(project,'src/cocos/assets/resources/ui/quiet-bronze');
const P={metal:'#B99456',light:'#D2B985',ornament:'#C29B5A',glint:'#D9CCA2',low:'#AB853B',mid:'#BE995A',shadow:'#1D170C'};
const f=n=>Number(n.toFixed(3));
const write=(file,data)=>{fs.writeFileSync(file+'.v16tmp',data);fs.renameSync(file+'.v16tmp',file);};
const defs=`<linearGradient id="gold-metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${P.low}"/><stop offset=".16" stop-color="${P.metal}"/><stop offset=".29" stop-color="${P.light}"/><stop offset=".44" stop-color="${P.mid}"/><stop offset=".62" stop-color="${P.metal}"/><stop offset=".79" stop-color="${P.light}"/><stop offset="1" stop-color="${P.low}"/></linearGradient><linearGradient id="gold-highlight" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${P.glint}"/><stop offset=".26" stop-color="${P.light}"/><stop offset=".58" stop-color="${P.ornament}"/><stop offset=".86" stop-color="${P.light}"/><stop offset="1" stop-color="${P.mid}"/></linearGradient><linearGradient id="dark-inset" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#211910"/><stop offset=".4" stop-color="#19130E"/><stop offset="1" stop-color="#100D09"/></linearGradient>`;
function circlePath(r){return `M${256-r} 256a${r} ${r} 0 1 0 ${r*2} 0a${r} ${r} 0 1 0 ${-r*2} 0Z`;}
function scrolls(kind){
 const map=kind==='ring',inner=map?216.5:195,mid=(250.5+inner)/2-1.5,n=map?12:8,amp=map?6:12,width=map?2.8:5.2,L=Math.PI*2*mid/n;
 // Each repeat is a pair of OPEN C/S returns in one continuous stem. There is
 // no baseline behind the curls to close their mouths into beads or medallions.
 const recipe=[[0,0,1],[.22,1,1],[.26,0,-1],[.24,-.25,1],[.5,0,1],[.72,-1,1],[.76,0,-1],[.74,.25,1],[1,0,1]];
 const anchor=(u,v,sign)=>{const a=u/mid,r=mid+v,tangent=.11*L*sign*r/mid;return {x:f(256+Math.cos(a)*r),y:f(256+Math.sin(a)*r),tx:f(-Math.sin(a)*tangent),ty:f(Math.cos(a)*tangent)};};
 const anchors=[];for(let i=0;i<n;i++)for(let j=0;j<8;j++){const [u,v,sign]=recipe[j];anchors.push(anchor((i+u)*L,v*amp,sign));}anchors.push({...anchors[0]});
 let d=`M${anchors[0].x} ${anchors[0].y}`,maxJoinError=0;
 for(let i=0;i<anchors.length-1;i++){const p=anchors[i],q=anchors[i+1],c1={x:f(p.x+p.tx),y:f(p.y+p.ty)},c2={x:f(q.x-q.tx),y:f(q.y-q.ty)};d+=`C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${q.x} ${q.y}`;maxJoinError=Math.max(maxJoinError,Math.abs(c1.x-p.x-p.tx),Math.abs(c1.y-p.y-p.ty),Math.abs(q.x-c2.x-q.tx),Math.abs(q.y-c2.y-q.ty));}
 d+='Z';const paths=[{d,role:'continuous-stem-with-integral-open-returns'}];
 // Same three-pass convention as UiChrome.frame: warm shadow, gold, fine glint.
 const layer=(color,w,opacity,transform='')=>`<g fill="none" stroke="${color}" stroke-width="${w}" stroke-opacity="${opacity}" stroke-linecap="round" stroke-linejoin="round" ${transform}>${paths.map(({d,role})=>`<path data-role="${role}" d="${d}"/>`).join('')}</g>`;
 return {body:layer(P.shadow,width+1.8,.9,'transform="translate(.8 .9)"')+layer(P.light,width,.96)+layer(P.glint,width*.32,.55,'transform="translate(-.35 -.4)"'),cycles:n,count:n*2,inner,stem:d,continuity:{pathCount:1,cubicSegments:n*8,positionSeamError:0,tangentSeamError:0,maxTangentJoinArithmeticError:maxJoinError,curlConnection:'Integral to the main stem at repeat/half-repeat anchors; no disconnected secondary hooks.'}};
}
function surround(kind){
 const map=kind==='ring',inner=map?216.5:195,s=scrolls(kind);let body=map?`<path d="${circlePath(250.5)}${circlePath(inner)}" fill-rule="evenodd" fill="url(#dark-inset)"/>`:`<circle cx="256" cy="256" r="250.5" fill="url(#dark-inset)"/>`;
 body+=`<circle cx="256" cy="256" r="250.5" stroke="#070501" stroke-width="5"/><circle cx="256" cy="256" r="247.5" stroke="url(#gold-metal)" stroke-width="6"/><circle cx="256" cy="256" r="249.5" stroke="url(#gold-highlight)" stroke-width="1.8"/><circle cx="256" cy="256" r="241.7" stroke="${P.shadow}" stroke-width="2.8"/><circle cx="256" cy="256" r="239.5" stroke="${P.ornament}" stroke-width="1.6"/>`;
 body+=s.body;
 body+=`<circle cx="256" cy="256" r="${inner+8}" stroke="${P.ornament}" stroke-width="1.7"/><circle cx="256" cy="256" r="${inner+6}" stroke="${P.shadow}" stroke-width="2.6"/><circle cx="256" cy="256" r="${inner+3.1}" stroke="url(#gold-metal)" stroke-width="5.4"/><circle cx="256" cy="256" r="${inner+1.1}" stroke="url(#gold-highlight)" stroke-width="1.8"/>`;
 return {svg:`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512" fill="none"><title>Supply-matched dark inset and continuous gold ${kind} scrolls</title><defs>${defs}</defs>${body}</svg>\n`,...s};
}
const sha=data=>crypto.createHash('sha256').update(data).digest('hex'),records=[];
for(const kind of ['skill','ring']){
 const {svg,cycles,count,inner,continuity}=surround(kind),id='unified-gold-'+kind+'-v16',png=new Resvg(svg).render().asPng();
 write(path.join(root,id+'.svg'),svg);write(path.join(output,id+'.png'),png);
 records.push({id,source:'source-art/ui/clean-gold-v11/'+id+'.svg',sourceSHA256:sha(svg),asset:'src/cocos/assets/resources/ui/quiet-bronze/'+id+'.png',pngSHA256:sha(png),bytes:png.length,size:[512,512],outerRadius:250.5,innerApertureRadius:inner,continuousClosedStem:true,cycles,integralOpenReturns:count,continuity,engraving:'A single 360-degree C1-closed stem with integrated open C/S returns. There is no baseline behind the curls, closed leaf block or detached ornament. Three-pass gold strokes on dark inset match UiChrome.frame.'});
}
const raster=(kind,x,y,d)=>{const svg=fs.readFileSync(path.join(root,'unified-gold-'+kind+'-v16.svg'),'utf8'),png=new Resvg(svg,{fitTo:{mode:'width',value:d}}).render().asPng();return `<image href="data:image/png;base64,${png.toString('base64')}" x="${x}" y="${y}" width="${d}" height="${d}"/>`;};
const reference=fs.readFileSync(path.join(root,'supply-reference-v16.png'));
const preview=`<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="500" viewBox="0 0 1040 500"><rect width="1040" height="500" fill="#16110D"/><g font-family="sans-serif" font-size="20" fill="${P.light}"><text x="22" y="32">Supply frame: style reference</text><text x="610" y="32">Continuous compass scrolls - 240px</text><text x="22" y="300">Continuous skill scrolls - 58 / 86 / 160px</text></g><image href="data:image/png;base64,${reference.toString('base64')}" x="22" y="52" width="450" height="172"/>${raster('skill',30,340,58)}${raster('skill',130,326,86)}${raster('skill',285,290,160)}${raster('ring',610,60,240)}${raster('ring',660,320,160)}</svg>`;
write(path.join(artOutput,'isolated-preview-v16.svg'),preview);write(path.join(artOutput,'isolated-preview-v16.png'),new Resvg(preview).render().asPng());
const provenance={version:'supply-matched-continuous-gold-v16',date:'2026-11-08',userDirection:'Continuous ornamental patterns on skill and minimap frames, matching the middle supply belt style.',ownership:'Project-original deterministic SVG adaptation of existing UiChrome.frame gold line scrolls and v13 supply panel. No new model generation, dependencies or external downloads.',palette:P,reference:{runtime:'src/cocos/test-results/hud-supplies-v13-frame-comparison.png',crop:[18,317,468,489],derived:'source-art/ui/clean-gold-v11/supply-reference-v16.png',source:'src/cocos/assets/scripts/shared/ui/UiChrome.ts frame() plus unified-gold-panel-v13.svg'},construction:'Dark inset wide ribbon with raised inner/outer gold lips. Continuous gold line vine and connected open return curls replace separated dark engraved acanthus crowns.',continuity:'Main stem is one closed cubic Hermite path over analytic polar radius r=mid+amp*sin(n*theta); periodic positions and derivatives ensure a C1 seam at 0/360 degrees. Return hooks start on the main stem at each half-cycle root with matching initial tangent.',sampling:'Use non-atlased trilinear mipmapped textures, as v15.',exporter:'@resvg/resvg-js@2.6.2 (MPL-2.0), existing project dependency',assets:records,artReview:{isolated:'First actual-size preview generated with the unchanged supply frame reference; pending parent review.',runtime:'Pending parent integration and screenshot inspection.',userAcceptance:'Not recorded.'}};
provenance.continuity='One closed periodic cubic Bezier path per texture. Repeat anchors carry shared rounded tangent vectors: previous control2 is anchor minus tangent; next control1 is anchor plus tangent. The final anchor/tangent is the same object value as the first. Open C/S returns are integral parts of the stem at repeat/half-repeat anchors, with no disconnected hooks or underpassing baseline.';
provenance.artReview.isolated='Parent reviewed the final fused continuous C/S sample against the unchanged supply belt reference. Deep inset, shared gold lips and open line scrolls approved for runtime integration; geometry frozen.';
write(path.join(root,'provenance-v16.json'),JSON.stringify(provenance,null,2)+'\n');console.log(JSON.stringify(records.map(({id,bytes,cycles,integralOpenReturns,continuity})=>({id,bytes,cycles,integralOpenReturns,continuity}))));
