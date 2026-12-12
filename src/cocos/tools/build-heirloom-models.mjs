// Offline only. Coordinates trace the approved portraits in pixels from the top centre.
import {sword} from './heirloom-sword.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {glb} from './native-prop-glb.mjs';

const root = fileURLToPath(new URL('../assets/resources/actors/props-native/',import.meta.url));
const height = 1471, scale = 1.68 / height, rest = .57, palm = .63;

// The turned section follows the metal collars. Keep the leather centred in the
// fingers without shifting the two fittings, or moving the shared spine socket.
function shaft() {
  const rings = [
    [447,8],[452,26],[458,34],[464,37],[470,33],[478,36],[485,36],[491,33],[498,35],[505,32],
    [520,25],[535,24],[620,24],[706,24],[780,24],[814,24],[830,26],[842,29],
    [847,31],[851,28],[858,28],[865,31],[870,31],[875,23],[885,19],
    [903,18],[926,18],[950,18],[976,19],[988,22],[992,26],[997,27],
    [1004,26],[1010,29],[1018,28],[1023,24],[1040,23],[1120,23],[1200,23],
    [1245,23],[1257,25],[1265,28],[1273,26],[1280,31],[1289,32],[1297,25],[1301,7]
  ];
  // Lathe winding runs from the base to the tip in +Y.
  return new THREE.LatheGeometry(rings.reverse().map(([y,r])=>new THREE.Vector2(r,-y)),16);
}

function staff(fire, width) {
  const parts = [];
  // Project the original paint onto both faces, including the sides of the
  // raised stones. The glTF UV origin is the upper left.
  function add(mesh, shaftPart=false, edgeDepth=0) {
    const g = mesh.index ? mesh.toNonIndexed() : mesh;
    const {position:p,uv} = g.attributes;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), y=-p.getY(i);
      const paintY = shaftPart ? y + 58*Math.max(0,Math.min(1,(y-535)/295,(1250-y)/230)) : y;
      const paintX = shaftPart ? x * (1 + .98*Math.max(0,Math.min(1,(y-840)/42,(1018-y)/42))) : x;
      uv.setXY(i, Math.max(.002, Math.min(.998,.5+paintX/width)), Math.max(.001,Math.min(.999,paintY/height)));
      // Sample the collar across the rim thickness to avoid streaks when
      // viewing an openwork crest almost edge-on during a casting motion.
      if(edgeDepth && Math.abs(g.attributes.normal.getZ(i))<.01){
        const t=p.getZ(i)/edgeDepth;
        uv.setXY(i,.5+(fire?20:-18)/width,((fire?468:470)+t*15)/height);
      }
      p.setXYZ(i,x*scale,(rest*height-y)*scale,p.getZ(i)*scale);
    }
    parts.push(g);
  }
  add(shaft(),true);
  // Each contour is a separate solid. The open spaces are true gaps, including
  // the spaces between the chain links, the suspended jewel and the silver wings.
  function plate(depth, outline, paired=false) {
    for(const sign of paired?[1,-1]:[1]){
      const s=new THREE.Shape();
      for(const [i,coords] of outline.entries()){
        const args=coords.map((v,k)=>v*(k%2?-1:sign));
        if(!i)s.moveTo(...args);
        else if(args.length===2)s.lineTo(...args);
        else if(args.length===4)s.quadraticCurveTo(...args);
        else s.bezierCurveTo(...args);
      }
      s.closePath();
      const g=new THREE.ExtrudeGeometry(s,{depth,curveSegments:6,bevelSegments:1,bevelThickness:2,bevelSize:1.4});
      add(g.translate(0,0,-depth/2),false,depth);
    }
  }
  function stone(y,rx,ry,base,rise) {
    // Four broad facets and a smaller table on each side of a solid rhombus.
    const s=new THREE.Shape();
    s.moveTo(0,ry);s.lineTo(rx,0);s.lineTo(0,-ry);s.lineTo(-rx,0);s.closePath();
    const inset=Math.min(rx,ry)*.53;
    const g=new THREE.ExtrudeGeometry(s,{depth:base*2,bevelSegments:1,bevelThickness:rise,
      bevelSize:inset/Math.SQRT2,bevelOffset:-inset/Math.SQRT2});
    add(g.translate(0,-y,-base));
  }
  if(fire){
    // Three distinct curls surround the wick, each at a different depth.
    plate(21,[[-15,2],[42,39,35,83,15,108],[0,130,22,155,25,186],
      [-4,169],[-41,129,-45,105,-13,63],[1,43,2,20,-15,2]]);
    plate(17,[[69,86],[44,103,49,142,75,166],[89,180,93,191,93,212],
      [107,225],[110,182,96,161,74,146],[54,129,53,105,69,86]],true);
    plate(24,[[57,187],[122,213,112,268,71,299],[45,317,27,319,19,355],
      [48,367],[104,319,146,308,142,262],[142,217,95,191,57,187]],true);
    plate(32,[[112,351],[77,317,41,333,17,372],[2,399],[12,453],[39,453],
      [27,424,45,395,67,388],[59,361,83,340,112,351]],true);
    plate(30,[[0,280],[37,325],[17,383],[49,429],[34,464],[-34,464],
      [-49,429],[-17,383],[-37,325]]);
    stone(248,92,93,17,21);
    stone(424,18,26,19,8);
  }else{
    plate(23,[[0,63],[55,149],[118,224],[130,199],[33,73],[0,28]],true);
    plate(34,[[0,3],[18,59,51,98],[17,85],[0,116],[-17,85],[-51,98],[-18,59,0,3]]);
    plate(21,[[74,119],[163,249],[137,240],[163,352],[139,288,91,270],
      [104,226],[63,196],[124,221]],true);
    plate(31,[[64,195],[158,247],[93,218],[128,294],[144,305,158,325,162,354],
      [137,297,70,300,16,398],[23,341,62,313,81,298],[92,288,71,225,64,195]],true);
    plate(22,[[21,398],[53,340,97,332,126,331],[105,335,105,356],
      [83,353,73,379,75,393],[47,395,26,430,30,470],[1,470],[5,414]],true);
    plate(30,[[0,343],[28,398],[14,458],[0,478],[-14,458],[-28,398]]);
    for(const [i,y] of [112,137,162,183].entries()){
      const link=new THREE.TorusGeometry(9,3.5,6,16);
      link.scale(1,1.78,1).rotateY(i%2?.82:-.38);
      add(link.translate(0,-y,0));
    }
    stone(254,68,73,13,22);
    stone(401,14,33,18,7);
  }
  plate(20,[[0,1252],[31,1287],[17,1314,20,1349,44,1360],[33,1368],
    [55,1393],[22,1415,12,1443,0,1468],[-12,1443,-22,1415,-55,1393],
    [-33,1368],[-44,1360],[-20,1349,-17,1314,-31,1287]]);
  stone(fire?1397:1402,23,35,13,9);
  return mergeVertices(mergeGeometries(parts),1e-6);
}

function save(id,mesh){
  const name='heirloom-'+id.toLowerCase().replace('_','-');
  const dir=path.join(root,name);
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,name+'.glb'),glb([{geometry:mesh,material:'Inlay_'+id}],name));
  return mesh.index.count/3;
}

const heroFile=path.join(root,'../raphael/manifest.json');
const hero=JSON.parse(fs.readFileSync(heroFile,'utf8'));
const carry=hero.cocosBinding.swordBackCarry.items;
const counts={},heldPosition={};
// Retain the ordinary staff angles. Move just these two wider crests past the
// shoulder, leaving clearance at the lower edge of Raphael's coat.
for(const [id,width] of [['DG_L03',288],['DG_L04',334]]){
  counts[id]=save(id,staff(id==='DG_L03',width));
  heldPosition[id]=[-.036,+((palm-rest)*1.68).toFixed(5),.018];
  carry[id]={...carry[id==='DG_L03'?'W12':'W14'],position:[-.059373,1.27136,-.242461]};
}
counts.DG_L01=save('DG_L01',sword());
// DG_L02 is rebuilt with the other mirrored models by build-bows.mjs.
fs.writeFileSync(heroFile,JSON.stringify(hero,null,2)+'\n');
console.log(JSON.stringify({counts,heldPosition}));
