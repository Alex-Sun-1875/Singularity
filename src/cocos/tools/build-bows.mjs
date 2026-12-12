// Offline prop authoring. A single half-profile supplies both sides of
// the model, its UVs and its Draw target. No procedural work on device.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import {glb} from './native-prop-glb.mjs';
import {unpack,data} from './prepare-runtime-actor.cjs';

const props=new URL('../assets/resources/actors/props-native/',import.meta.url);
const catalogFile=new URL('manifest.json',props);
const catalog=JSON.parse(fs.readFileSync(catalogFile,'utf8'));
const actorFile=new URL('../raphael/manifest.json',props);
const actor=JSON.parse(fs.readFileSync(actorFile,'utf8'));
const draws=actor.cocosBinding.bowDrawWeightByItem;
const {oldRestNockX,fullNockX}=draws.W10;
const X=oldRestNockX*1000;
const hash=data=>createHash('sha256').update(data).digest('hex');

// Coordinates are in the upright model plane, in thousandths of a scene unit.
// Rows: height, centre, half width, texture row, optional UV width and centre.
// Use the painted strips from the matching armoury set on both visible faces.
const styles={
  // Keep the original upper geometry, including the carved surface and antlers.
  W08:{original:'W08',wire:[187,194]},
  // Taper the centre inside the closed fist and blend into the original facets.
  // Narrow the painted faces around each bend. The centreline follows
  // the crystal facets on W09 and the raised bronze bands on W10.
  W09:{original:'W09',wire:[105,180],contour:[
    [0,0,.25],[45,0,.28],[70,0,.44],[128,0,.48],[178,12,.50],[247,38,.47],
    [316,23,.49],[390,-12,.51],[454,-50,.53],[498,-83,.56],
    [560,-151,.61],[607,-210,.7],[636,-257,.84],[676,-303,1],
  ]},
  W10:{original:'W10',wire:[98,426],contour:[
    [0,3,.39],[44,3,.41],[82,1,.62],[100,1,.63],[154,0,.62],[205,-15,.58],[269,-38,.54],
    [315,-53,.61],[385,-89,.64],[449,-143,.66],[498,-196,.74],
    [533,-239,.88],[578,-278,.75],[625,-251,.78],[675,-254,.8],
  ]},
  'DU2-04':{paint:'w02',end:495,trim:71,angular:true,width:33,body:[
    [75,0,15,273],[114,4,18,304],[155,14,22,350],[189,18,21,387],
    [226,9,18,423],[264,-15,16,470],[305,-61,17,550],[352,-127,21,645],
    [378,-165,21,741],[408,-201,16,787],[439,-220,11,861],
    [470,-224,9,912],[495,X,10,945],[516,-236,8,966],[537,-250,.6,1008],
  ],relief:[[[301,-61,1,883],[340,-92,10,919],[361,-111,10,944],
    [382,-128,6,975],[405,-135,.5,1007]]]},
  DE02:{paint:'dr3-03',end:596,trim:73,width:32,body:[
    [77,0,17,273],[121,-5,21,314],[161,-4,28,355],[208,5,34,401],
    [255,7,31,484],[320,-13,23,567],[387,-59,19,630],[446,-118,21,683],
    [501,-182,24,754],[538,-214,23,815],[565,-226,17,869],[596,X,13,918],
    [622,-217,10,954],[652,-189,.5,1009],
  ],relief:[[[107,-6,1,483],[152,22,12,466],[202,50,10,441],[235,58,7,413],[288,52,.5,402]],
    [[415,-78,1,491],[464,-116,14,460],[502,-150,13,443],[536,-170,7,420],[567,-177,.5,402]]]},
  // A single engraved star on each shoulder. Long stretches of plain enamel.
  L02:{paint:'dg-l01',end:570,trim:79,width:31,body:[
    [76,0,16,281],[115,6,25,298],[150,11,30,326],[172,13,30,364],[205,14,27,398],
    [258,8,22,469],[317,-11,21,504],[380,-52,20,555],[437,-107,20,617],
    [492,-169,20,674],[532,-208,17,698],[555,-224,13,730],[570,X,12,800],
    [581,-227,13,915],[599,-220,10,956],[628,-194,.4,1006],
  ]},
  DG_L02:{paint:'heirloom-dg-l02',end:547,trim:435,width:30,body:[
    [77,0,15,422,27,136],[117,6,26,401,40,111],[165,20,39,371,61,81],
    [206,26,43,346,64,77],[249,25,40,317,63,72],[291,12,35,279,61,73],
    [333,-13,32,248,58,81],[382,-60,30,213,53,107],[427,-119,28,180,40,138],
    [468,-177,24,148,30,166],[500,-210,19,127,20,181],[527,-225,14,105,16,192],
    [547,X,12,91,12,180],[555,X,6,89,8,180],
  ]},
};

// Reuse the authored motion in the hero's socket space. Sampling by absolute
// distance keeps the silhouette symmetric even between two animation keys.
const flex=[[0,0,0],[.1,0,0],[.15,-.0067,.001],[.25,-.017,.002],[.30,-.023,.0037],
  [.35,-.0425,-.002],[.4,-.058,-.0082],[.45,-.081,-.0255],[.50,-.0965,-.036],
  [.55,-.1216,-.0585]];
function displacement(distance){
  const i=flex.findIndex(row=>row[0]>distance);
  const [y0,x0,dy0]=flex[i-1],[y1,x1,dy1]=flex[i],t=(distance-y0)/(y1-y0);
  return [THREE.MathUtils.lerp(x0,x1,t),THREE.MathUtils.lerp(dy0,dy1,t)];
}

// Clip each original triangle at the grip plane, interpolating the texture
// seam. The old meshes have separate side materials, so project their very
// narrow rims onto the same painting to keep Draw in a single GLB primitive.
const base=new URL('../../../source-art/weapons/3d-design-v1/',import.meta.url);
const readJSON=path=>JSON.parse(fs.readFileSync(new URL(path,base),'utf8'));
const templates={};
for(const row of readJSON('prepared/models.json')){
  if(!styles[row.id]?.original)continue;
  const contacts=readJSON('models/'+row.id+'-string-contact.json');
  const mesh=unpack(fs.readFileSync(new URL('glb/'+row.id+'.glb',base)));
  const original=mesh.json.meshes.find(m=>m.name===row.id+'_limbs');
  const bounds=mesh.json.accessors[original.primitives[0].attributes.POSITION];
  const yScale=(bounds.max[1]-bounds.min[1])/(2*bounds.max[1]);
  templates[row.id]={...row,mesh,original,yScale,endpoint:contacts.find(c=>c.phase==='Basis'&&c.end===1).newEndpoint};
}

function contourX(rows,x,y){
  if(!rows||y>rows[rows.length-1][0])return x;
  const k=rows.findIndex(row=>row[0]>=y);
  const [start,c0,w0]=rows[Math.max(0,k-1)],[end,c1,w1]=rows[Math.max(0,k)];
  const t=end===start?0:(y-start)/(end-start);
  const centre=THREE.MathUtils.lerp(c0,c1,t),scale=THREE.MathUtils.lerp(w0,w1,t);
  // Preserve the painted ends where the imported geometry joins the string.
  const pin=THREE.MathUtils.smoothstep(y,440,490)*(1-THREE.MathUtils.smoothstep(x,X+11,X+60));
  return THREE.MathUtils.lerp(centre+(x-centre)*scale,x,pin);
}

function upperHalf(id,point,indices){
  const {width,height,grip,length,endpoint,mesh:{json,bin},original,yScale}=templates[id];
  const ratio=height/length;
  const read=i=>data(json,bin,i);
  let count=0;
  for(const part of original.primitives){
    const pos=read(part.attributes.POSITION),tex=read(part.attributes.TEXCOORD_0),tri=read(part.indices);
    const corners=new Map();
    function vertex(i){
      const x=pos[3*i],y=pos[3*i+1],z=pos[3*i+2];
      const [u,v]=part.material===0?[tex[2*i],tex[2*i+1]]:[(grip[0]-x*ratio)/width,(grip[1]-y*ratio)/height];
      return [x*X/endpoint[0],y*1000*yScale,z*1000,u*256,v*1024];
    }
    function index(key,v){
      if(!corners.has(key)){
        point(...v);
        corners.set(key,count++);
      }
      return corners.get(key);
    }
    for(let i=0;i<tri.length;i+=3){
      const face=[];
      for(let j=0;j<3;j++){
        const a=tri[i+j],b=tri[i+(j+1)%3],from=vertex(a),to=vertex(b);
        if(from[1]>=0)face.push(index(a,from));
        if(from[1]*to[1]<0){
          const t=from[1]/(from[1]-to[1]);
          const edge=from.map((n,k)=>k===1?0:THREE.MathUtils.lerp(n,to[k],t));
          face.push(index(Math.min(a,b)+'/'+Math.max(a,b),edge));
        }
      }
      for(let j=2;j<face.length;j++)indices.push(face[0],face[j-1],face[j]);
    }
  }
}

function model(style){
  const {trim,width,body,angular,relief=[],original}=style;
  const end=original?templates[original].endpoint[2]*1000*templates[original].yScale:style.end;
  const p=[],uv=[],indices=[],delta=[];
  const moon=style.paint==='heirloom-dg-l02';
  const [endX,endY]=displacement(.54);

  function point(x,y,z,u,v,cord=false){
    const t=Math.min(Math.abs(y)/end,1);
    const [dx,dy]=cord?[THREE.MathUtils.lerp(fullNockX-oldRestNockX,endX,t),endY*t]:displacement(.54*t);
    p.push(x/1000,y/1000,z/1000);
    uv.push(u/256,v/1024);
    delta.push(dx,Math.sign(y)*dy,0);
  }

  // Each contour wraps around the narrow side. Smooth runs use cubic
  // subdivision, crisp stepped ornament and metal lips use their exact rows.
  function surface(rows,{smooth=false,depth=15,sides=12,cord=false}={}){
    const path=new THREE.CatmullRomCurve3(rows.map(([y,x,r])=>new THREE.Vector3(x,y,r)),false,'catmullrom',.46);
    const count=(rows.length-1)*(smooth?3:1);
    for(let i=0;i<=count;i++){
      const t=i/count,k=Math.min(rows.length-2,Math.floor(t*(rows.length-1)));
      const sample=(col,def)=>THREE.MathUtils.lerp(rows[k][col]??def,rows[k+1][col]??def,t*(rows.length-1)-k);
      const {x,y,z:r}=path.getPoint(t),first=p.length/3;
      const dz=Math.min(depth,r*.87);
      for(let j=0;j<sides;j++){
        const a=j*2*Math.PI/sides,s=Math.sin(a),c=Math.cos(a);
        point(x+s*r,y,c*dz,sample(5,128)+sample(4,width)*s,sample(3),cord);
        if(i){
          const m=first+j,n=first+(j+1)%sides;
          indices.push(m-sides,n-sides,m,m,n-sides,n);
        }
      }
    }
  }

  if(original){
    // Apply after clipping to keep both halves identical at the seam.
    upperHalf(original,(x,y,z,u,v)=>point(contourX(style.contour,x,y),y,z,u,v),indices);
  }else{
    const grip=moon?136:128;
    surface([[0,0,17,moon?512:144,moon?31:17,grip],[44,0,18,moon?471:99,moon?31:17,grip],
      [62,0,19,moon?453:84,moon?31:17,grip],[66,0,23,trim+6,20,grip],
      [70,0,24,trim,20,grip],[75,0,21,trim-4,19,grip],[79,0,23,trim,19,grip],
      [85,0,22,trim-5,18,grip],[88,0,15,trim-7,15,grip]],{depth:21});
    surface(body,{smooth:true,sides:angular?8:12,depth:17});
    for(const accent of relief)surface(accent,{smooth:!angular,depth:11,sides:8});
    if(moon){
      // Mirror the upper open silver crescent, including its inset moonstone.
      for(const side of [-1,1]){
        surface([[539,X,9,98,13,171],[547,X+side*17,21,93,18,164+side*21],
          [562,X+side*35,15,79,17,165+side*46],[581,X+side*39,10,57,12,166+side*61],
          [599,X+side*36,6,37,8,166+side*62],[616,X+side*22,.4,20,2,163+side*47]],
          {smooth:true,depth:11});
      }
      surface(Array.from({length:13},(_,i)=>{
        const a=i*Math.PI/12;
        return [580-23*Math.cos(a),X,23*Math.sin(a),54+21*Math.cos(a),34*Math.sin(a),167];
      }),{sides:16,depth:20});
    }
  }
  const [wireU,wireV]=style.wire??(moon?[118,428]:[128,trim]);
  surface([[0,X,2.9,wireV,2,wireU],[end,X,2.9,wireV,2,wireU]],{cord:true,sides:8});
  const n=p.length/3,m=indices.length;
  for(let i=0;i<n;i++){
    const k=i*3;
    p.push(p[k],-p[k+1],p[k+2]);
    uv.push(uv[i*2],uv[i*2+1]);
    delta.push(delta[k],-delta[k+1],delta[k+2]);
  }
  for(let i=0;i<m;i+=3)indices.push(n+indices[i],n+indices[i+2],n+indices[i+1]);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.morphAttributes.position=[new THREE.Float32BufferAttribute(delta,3)];
  geometry.morphTargetsRelative=true;
  return geometry;
}

const sourceSHA256=hash(fs.readFileSync(new URL(import.meta.url)));
for(const [id,style] of Object.entries(styles)){
  const name=catalog.equipmentResources[id],old=catalog.props[name];
  const material=style.original?'Design_'+id+'_PBR':'Enamel_'+id.replace('-','_'),geometry=model(style);
  const bytes=glb([{geometry,material}],name);
  const paint=style.original?name:style.paint.startsWith('heirloom-')?style.paint:'scabbard-'+style.paint;
  const texture='../props-native/textures/'+paint+'-';
  const maps={albedo:texture+'albedo.png'};
  if(style.original)Object.assign(maps,{normal:texture+'normal.png',orm:texture+'orm.png'});
  if(!fs.existsSync(new URL('textures/'+paint+'-albedo.png',props)))throw Error(paint);
  fs.writeFileSync(new URL(name+'/'+name+'.glb',props),bytes);
  catalog.props[name]={
    id:name,resource:old.resource,
    source:'src/cocos/tools/build-bows.mjs',sourceSHA256,exportSHA256:hash(bytes),
    license:'Project-authored geometry and painted materials. Draw based on the project CC0 animation.',
    materials:[{runtimeName:material,maps,
      sourcePBR:{effectiveFactors:style.original?{roughness:1,metallic:.5}:{roughness:.48,metallic:.16}},
      ...(style.original?{ormChannels:{occlusion:'R',roughness:'G',metallic:'B'}}:{})}],
    triangles:geometry.index.count/3,review:'source-art/weapons/3d-bows-v2/README.md',
  };
  // New profiles match the animation directly, including chapter variants
  // that share this model and have no item-specific calibration.
  draws[id]={scale:1,offset:0,oldRestNockX,restNockX:oldRestNockX,fullNockX};
  console.log(id,name,geometry.index.count/3,bytes.length);
}
fs.writeFileSync(catalogFile,JSON.stringify(catalog,null,2)+'\n');
fs.writeFileSync(actorFile,JSON.stringify(actor,null,2)+'\n');
