/* Twenty fixed faces, a continuously rounded shell and original face engravings. */
const TreasureD20 = (() => {
 const TAU = Math.PI * 2;
 const DURATION = 1120;
 const Y = [0, 1, 0], Z = [0, 0, 1];
 const add = (a, b) => a.map((v, i) => v + b[i]);
 const sub = (a, b) => a.map((v, i) => v - b[i]);
 const mul = (a, n) => a.map(v => v * n);
 const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
 const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
 const unit = a => mul(a, 1 / Math.hypot(...a));
 const center = points => mul(points.reduce(add), 1 / points.length);
 const clamp = value => Math.max(0, Math.min(1, value));
 const smooth = t => t * t * (3 - 2 * t);
 const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
 const rgb = values => `rgb(${values.map(Math.round).join(' ')})`;

 const phi = (1 + Math.sqrt(5)) / 2;
 const vertices = [[-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],[0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],[phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]].map(unit);
 const indices = [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
 const faces = indices.map(keys => {
  const corners = keys.map(key => vertices[key]);
  const centroid = center(corners);
  const normal = unit(centroid);
  const up = unit(sub(corners[0], centroid));
  return {keys, centroid, normal, up, right: cross(up, normal), value: 0};
 });
 for (const value of [20, 7, 16, 13, 18, 11, 19, 17, 12, 15]) {
  const face = faces.find(f => !f.value);
  face.value = value;
  faces.find(f => dot(f.normal, face.normal) < -.999).value = 21 - value;
 }

 // Offset the planes, edges and corners by the same radius. The edge strips
 // are cylindrical and the corner patches spherical, so the outline is round in every pose.
 const ROUND = .071;
 const CORE = 1 - ROUND;
 const ARC = 6;
 const square = 128, atlasWidth = 5 * square, atlasHeight = 4 * square;
 const skin = document.createElement('canvas');
 skin.width = atlasWidth;
 skin.height = atlasHeight;
 const ink = skin.getContext('2d');
 const facePosition = (face, point) => {
  const relative = sub(point, add(mul(face.centroid, CORE), mul(face.normal, ROUND)));
  return [.5 + dot(relative, face.right) * .91, .5 - dot(relative, face.up) * .91];
 };
 const cell = face => [(face.value - 1) % 5, Math.floor((face.value - 1) / 5)];
 const pointOn = (vertex, normal) => add(mul(vertex, CORE), mul(normal, ROUND));
 function inkCenter(g, text, x, y) {
  const bounds=g.measureText(text);
  return [x+(bounds.actualBoundingBoxLeft-bounds.actualBoundingBoxRight)/2,
   y+(bounds.actualBoundingBoxAscent-bounds.actualBoundingBoxDescent)/2];
 }
 function carvedBorder(g, points){
  const roundToward = (a,b) => mix(a,b,.12);
  g.beginPath();
  for (const [i, point] of points.entries()) {
   const from = roundToward(point, points[(i+2)%3]);
   const to = roundToward(point, points[(i+1)%3]);
   if (i === 0) g.moveTo(...from);
   else g.lineTo(...from);
   g.quadraticCurveTo(...point,...to);
  }
  g.closePath();
 }
 function strokeBorder(g, face, color) {
  const cap = face.keys.map(key => facePosition(face,pointOn(vertices[key],face.normal)));
  const border = cap.map(pos => mix(pos,[.5,.5],.105).map(a=>a*square));
  carvedBorder(g,border);
  g.lineWidth = 1.35;
  g.strokeStyle = color;
  g.stroke();
 }
 function engrave(g, face, originX, originY) {
  g.save();
  g.translate(originX,originY);
  strokeBorder(g,face,'#00ff00');
  g.fillStyle = '#ff0000';
  g.font = '55px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const value=String(face.value);
  g.fillText(value,...inkCenter(g,value,64,64));
  if (face.value === 6 || face.value === 9) g.fillRect(58,88,12,1.6);
  g.restore();
 }
 const buffer = [];
 const patches = [];
 function triangle(points, norms, face){
  const [col,row] = face ? cell(face) : [-1,-1];
  for(const [i,pt] of points.entries()){
   const [u,v] = face ? facePosition(face,pt) : [0,0];
   buffer.push(...pt,...norms[i],face?(col+u)/5:-1,face?(row+v)/4:-1);
  }
  patches.push({points,normal:unit(center(norms)),face,mid:center(points)});
 }
 function arcBetween(a,b){
  return Array.from({length:ARC+1},(_,i)=>unit(mix(a,b,i/ARC)));
 }
 for(const [i,face] of faces.entries()){
  const [col,row] = cell(face);
  engrave(ink,face,col*square,row*square);
  const norm = face.normal;
  triangle(face.keys.map(key=>pointOn(vertices[key],norm)),[norm,norm,norm],face);
  for(const other of faces.slice(i+1)){
   const common = face.keys.filter(key=>other.keys.includes(key));
   if(common.length!==2) continue;
   const [a,b] = common.map(key=>vertices[key]);
   const arc = arcBetween(norm,other.normal);
   for(let step=0;step<ARC;step++){
    const u=arc[step],v=arc[step+1];
    const a0=pointOn(a,u),a1=pointOn(a,v),b0=pointOn(b,u),b1=pointOn(b,v);
    triangle([a0,b0,b1],[u,u,v]);
    triangle([a0,b1,a1],[u,v,v]);
   }
  }
 }
 for(const [key,vert] of vertices.entries()){
  const right=unit(cross(Y,vert));
  const up=cross(vert,right);
  const azimuth=n=>Math.atan2(dot(n,up),dot(n,right));
  const adjacent=faces.filter(f=>f.keys.includes(key)).map(f=>f.normal).sort((a,b)=>azimuth(a)-azimuth(b));
  const rim=adjacent.flatMap((n,i)=>arcBetween(n,adjacent[(i+1)%adjacent.length]).slice(0,ARC));
  for(const [i,n] of rim.entries()){
   const following=rim[(i+1)%rim.length];
   for(let step=0;step<4;step++){
    const lo=step/4,hi=(step+1)/4;
    const a=unit(mix(vert,n,lo)),b=unit(mix(vert,following,lo));
    const c=unit(mix(vert,following,hi)),d=unit(mix(vert,n,hi));
    triangle([a,c,d].map(v=>pointOn(vert,v)),[a,c,d]);
    if(step) triangle([a,b,c].map(v=>pointOn(vert,v)),[a,b,c]);
   }
  }
 }

 const quaternion = (axis, radians) => [...mul(axis, Math.sin(radians/2)), Math.cos(radians/2)];
 function compose(a, b) {
  const u = a.slice(0, 3), v = b.slice(0, 3);
  return [...add(add(mul(v, a[3]), mul(u, b[3])), cross(u, v)), a[3]*b[3] - dot(u, v)];
 }
 function rotate(q, v) {
  const axis = q.slice(0, 3);
  const twice = mul(cross(axis, v), 2);
  return add(v, add(mul(twice, q[3]), cross(axis, twice)));
 }
 function slerp(a, b, t) {
  const d = dot(a, b);
  const end = d < 0 ? mul(b, -1) : b;
  if (Math.abs(d) > .999) return unit(mix(a, end, t));
  const angle = Math.acos(Math.abs(d));
  return add(mul(a, Math.sin((1-t)*angle)/Math.sin(angle)), mul(end, Math.sin(t*angle)/Math.sin(angle)));
 }
 function facing(face) {
  const align = quaternion(unit(cross(face.normal, Z)), Math.acos(dot(face.normal, Z)));
  const up = rotate(align, face.up);
  return compose(quaternion(Z, Math.PI/2 - Math.atan2(up[1], up[0])), align);
 }
 const poses = new Map(faces.map(face => [face.value, facing(face)]));
 const still = value => ({q: poses.get(value || 16), drift: 0, lift: 0, opacity: 1, focus: 1});

 // The integral of a rising and falling cosine speed curve. Both ends are at rest.
 function pacedTravel(t, peak) {
  if (t < peak) return t - peak * Math.sin(Math.PI * t / peak) / Math.PI;
  const rest = 1 - peak;
  return t + rest * Math.sin(Math.PI * (t - peak) / rest) / Math.PI;
 }

 // The result is recorded before this animation. Only the pose and travel change here.
 function throwState(value, milliseconds, side = 1, motion) {
  if(motion){
   const {tumble,turns}=motion,axis=unit([.82,side*.94,side*.31]);
   const q=tumble>=1?poses.get(value):compose(quaternion(axis,turns*TAU),slerp(poses.get(16),poses.get(value),tumble));
   return {...motion,q};
  }
  const t = clamp(milliseconds / DURATION);
  if (t === 1) return still(value);
  const slide = pacedTravel(clamp(t / .55), .40);
  const centerward = smooth(clamp((t - .55) / .45));
  const drift = side * (-.213 + .262 * slide - .049 * centerward);
  let lift;
  if (t < .43) {
   const flight = t / .43;
   lift = (.033 + .408 * flight) * (1 - flight);
  } else if (t < .62) {
   lift = .045 * Math.sin(Math.PI * (t - .43) / .19);
  } else if (t < .75) {
   lift = .014 * Math.sin(Math.PI * (t - .62) / .13);
  } else {
   lift = 0;
  }
  const spin = pacedTravel(clamp(t / .91), .30) * 2 * TAU;
  const axis = unit([.82, side * .94, side * .31]);
  const settle = clamp((t - .62) / .38);
  const wobble = .13 * Math.sin(settle * TAU) * (1 - settle) ** 2;
  const tip = quaternion(Z, side * wobble);
  const pose = slerp(poses.get(16), poses.get(value), smooth(t));
  const q = compose(tip, compose(quaternion(axis, spin), pose));
  return {q, drift, lift, opacity: smooth(clamp(t / .063)), focus: smooth(settle)};
 }


 const SHEET = 384;
 const PROJECTION = .822;
 const CAMERA = 5.8;
 const VERTEX_SHADER = [
  'attribute vec3 point;',
  'attribute vec3 normal;',
  'attribute vec2 uv;',
  'uniform vec4 pose;', 'uniform float perspective;',
  'uniform mediump float focus;',
  'varying vec3 position;',
  'varying vec3 rest;',
  'varying vec3 direction;',
  'varying vec2 marking;',
  'vec3 turn(vec3 v) {',
  '  vec3 d=2.0*cross(pose.xyz,v);',
  '  return v+pose.w*d+cross(pose.xyz,d);',
  '}',
  'void main(){',
  '  position=turn(point); rest=point; direction=turn(normal); marking=uv;',
  '  gl_Position=vec4(position.xy*0.822,-position.z*0.52,1.0-position.z*perspective/5.8);',
  '}'
 ].join('\n');
 // The data lab injects the game's colour shader. Standalone art previews use gold.
 const finishShader=typeof D20_FINISH_GLSL==='string'?D20_FINISH_GLSL:'';
 const FRAGMENT_SHADER = [
  'precision highp float;',
  'uniform float finishId;',
  'uniform sampler2D carving;',
  'uniform mediump float focus;',
  'varying vec3 position;',
  'varying vec3 rest;',
  'varying vec3 direction;',
  'varying vec2 marking;',
  'float hash(vec3 p){p=fract(p*0.3183099+0.17);p*=19.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}',
  'float grain(vec3 p){',
  ' vec3 i=floor(p);vec3 f=fract(p);f=f*f*(3.0-2.0*f);',
  ' return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),',
  '            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);',
  '}',
  'vec2 mark(vec2 p){vec4 s=texture2D(carving,p);return vec2(s.r,s.g)*s.a;}',
  'float lit(vec3 n,vec3 light){',
  ' return 0.5*(max(dot(n,light),0.0)+max(dot(n,light*vec3(-1,1,1)),0.0));',
  '}',
  'float reflection(vec3 r,vec3 light){',
  ' return 0.5*(smoothstep(0.19,0.98,dot(r,light))+smoothstep(0.19,0.98,dot(r,light*vec3(-1,1,1))));',
  '}',
  'float ribbon(vec3 r,vec3 light){',
  ' return 0.5*(pow(max(dot(r,light),0.0),11.0)+pow(max(dot(r,light*vec3(-1,1,1)),0.0),11.0));',
  '}',
  finishShader||[
  'vec3 dieSurface(float finishId,float eyeScale){',
  ' vec3 n=normalize(direction);',
  ' vec3 eye=normalize(vec3(0,0,1)-position*eyeScale);',
  ' vec3 r=reflect(-eye,n);',
  ' vec3 vertical=vec3(1,-1,1);',
  ' vec3 broadLight=normalize(vec3(-0.6,0.65,1.0));',
  ' float key=mix(lit(n,broadLight),lit(n*vertical,broadLight),focus*0.5);',
  ' float sky=mix(smoothstep(-0.4,0.86,r.y),smoothstep(-0.4,0.86,-r.y),focus*0.5);',
  ' vec3 softLight=normalize(vec3(-0.55,0.49,0.73));',
  ' float window=mix(reflection(r,softLight),reflection(r*vertical,softLight),focus*0.5);',
  ' vec3 thinLight=normalize(vec3(0.39,0.19,1.0));',
  ' float strip=mix(ribbon(r,thinLight),ribbon(r*vertical,thinLight),focus*0.5);',
  ' float rim=pow(1.0-max(dot(n,eye),0.0),3.0);',
  ' float m=grain(rest*56.0)*0.44+grain(rest*17.0)*0.56;',
  ' float light=clamp(0.17+key*0.46+sky*0.23+window*0.22+strip*0.14+(m-0.5)*0.12,0.0,1.0);',
  ' vec3 gold=vec3(0.27+0.725*pow(light,0.88),0.15+0.72*pow(light,2.02),0.012+0.075*pow(light,3.2));',
  ' gold=mix(gold,vec3(1.0,0.916,0.31),window*0.065+strip*0.17+rim*0.075);',
  ' if(marking.x>=0.0){',
  '   vec2 cut=mark(marking);',
  '   vec2 shifted=mark(marking+vec2(-0.0015,-0.0020));',
  '   vec2 glint=max(vec2(0),cut-mark(marking+vec2(0.0011,0.0016)));',
  '   gold*=1.0-0.38*max(0.0,shifted.x-cut.x)-0.16*cut.y;',
  '   gold=mix(gold,vec3(1.0,0.88,0.29),cut.y*(0.19+key*0.24));',
  '   gold+=vec3(0.12,0.095,0.027)*glint.y;',
  '   vec3 inset=mix(vec3(0.89,0.76,0.36),vec3(1.0,0.991,0.846),0.40+key*0.60);',
  '   gold=mix(gold,inset,cut.x*0.96);',
  '   gold*=1.0-glint.x*0.13;',
  ' } else {',
  '   float edge=clamp(window*0.25+strip*0.58+sky*0.16,0.0,0.76);',
  '   gold=mix(gold,vec3(1.0,0.936,0.335),edge);',
  ' }',
  ' return gold;',
  '}'
  ].join('\n'),
  'void main(){',
  ' vec3 surface=dieSurface(finishId,(1.0-focus)/5.8);',
  ' gl_FragColor=vec4(clamp(surface,0.0,1.0),1.0);',
  '}'
 ].join('\n');

 function gpuRenderer(){
  const sprite=document.createElement('canvas');
  sprite.width=sprite.height=SHEET;
  const gl=sprite.getContext('webgl',{alpha:true,antialias:true,depth:true,preserveDrawingBuffer:true});
  if(!gl)return null;
  function shader(type,source){
   const sh=gl.createShader(type);
   gl.shaderSource(sh,source);
   gl.compileShader(sh);
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
   return sh;
  }
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,VERTEX_SHADER));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,FRAGMENT_SHADER));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.viewport(0,0,SHEET,SHEET);
  gl.clearColor(0,0,0,0);
  gl.enable(gl.DEPTH_TEST);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(buffer),gl.STATIC_DRAW);
  for(const [name,count,offset] of [['point',3,0],['normal',3,12],['uv',2,24]]){
   const location=gl.getAttribLocation(program,name);
   gl.enableVertexAttribArray(location);
   gl.vertexAttribPointer(location,count,gl.FLOAT,false,32,offset);
  }
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,skin);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.uniform1i(gl.getUniformLocation(program,'carving'),0);
  const pose=gl.getUniformLocation(program,'pose');
  const focus=gl.getUniformLocation(program,'focus'),perspective=gl.getUniformLocation(program,'perspective');
  const material=gl.getUniformLocation(program,'finishId');
  return (frame,finish)=>{
   if(gl.isContextLost())return null;
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.uniform4fv(pose,frame.q);
   gl.uniform1f(material,finish==='silver'?1:finish==='purple'?2:0);
   gl.uniform1f(focus,frame.focus);gl.uniform1f(perspective,frame.perspective??(1-frame.focus));
   gl.drawArrays(gl.TRIANGLES,0,buffer.length/8);
   return sprite;
  };
 }

 // A single bilinear resize can skip whole strokes in the small palette tiles.
 // Reuse half-size surfaces across rolls, averaging four source pixels at a time.
 const reduced=[];
 function downsample(image,size){
  for(let i=0;image.width>=size*2;i++){
   if(!reduced[i]){
    const c=document.createElement('canvas');
    c.width=c.height=image.width/2;
    const ctx=c.getContext('2d');
    ctx.globalCompositeOperation='copy';
    reduced[i]=ctx;
   }
   const ctx=reduced[i];
   ctx.drawImage(image,0,0,ctx.canvas.width,ctx.canvas.height);
   image=ctx.canvas;
  }
  return image;
 }
 let paint3D;
 function flatPath(ctx, points){
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for(const pt of points.slice(1))ctx.lineTo(...pt);
  ctx.closePath();
 }
 function drawFallback(g,frame,x,y,radius,parallax,finish){
  const silver=finish==='silver',purple=finish==='purple';
  const transform=p=>rotate(frame.q,p);
  const project=p=>{
   const [px,py,pz]=transform(p);
   const scale=radius/(1-pz*parallax);
   return [x+px*scale,y-py*scale];
  };
  const leftLight=unit([-.59,.65,1]),rightLight=[-leftLight[0],leftLight[1],leftLight[2]];
  const sideLight=n=>(Math.max(0,dot(n,leftLight))+Math.max(0,dot(n,rightLight)))/2;
  const facingSurfaces=patches.map(p=>({p,n:transform(p.normal),c:transform(p.mid)}))
   .filter(({n,c})=>dot(n,sub(Z,mul(c,parallax)))>0).sort((a,b)=>a.c[2]-b.c[2]);
  for(const {p,n} of facingSurfaces){
   const points=p.points.map(project);
   flatPath(g,points);
   const frontLight=sideLight(n);
   const lit=frontLight+(sideLight([n[0],-n[1],n[2]])-frontLight)*frame.focus/2;
   const amount=clamp(.28+lit*.63);
   const gold=[69+185*amount**.88,38+184*amount**2.02,3+19*amount**3.2];
   if(silver){
    const tone=smooth(clamp((dot(gold,[.2126,.7152,.0722])/255-.132)/.688));
    const metal=mix([116,118,126],[244,244,249],tone);
    if(p.face){
     const [cx,cy]=center(points),span=radius*.35;
     const sheen=g.createLinearGradient(cx-span*.5,cy-span,cx+span*.5,cy+span);
     sheen.addColorStop(0,rgb(mul(metal,.93)));
     sheen.addColorStop(.48,rgb(mix(metal,[255,252,250],.72)));
     sheen.addColorStop(1,rgb(metal));
     g.fillStyle=sheen;
    }else g.fillStyle=rgb(metal);
   }else if(purple){
    g.fillStyle=rgb([dot(gold,[-.132,1.5746,-.4425]),dot(gold,[.2551,.4596,.2853]),dot(gold,[.814,.7151,-.5291])]);
   }else g.fillStyle=rgb(gold);
   g.fill();
   g.lineWidth=.5;
   g.strokeStyle=g.fillStyle;
   g.stroke();
   if(!p.face)continue;
   const f=p.face;
   const origin=add(mul(f.centroid,CORE),mul(f.normal,ROUND));
   const at=project(origin), toRight=project(add(origin,mul(f.right,.1))), toTop=project(add(origin,mul(f.up,.1)));
   g.save();
   g.clip();
   g.transform(...mul(sub(toRight,at),10),...mul(sub(at,toTop),10),...at);
   if(silver){
    g.save();
    const scale=1/(square*.91);
    g.scale(scale,scale);
    g.translate(-square/2,-square/2);
    strokeBorder(g,f,'rgba(249,249,255,.28)');
    g.restore();
   }
   // Measure the ink at normal font size. Subpixel font metrics can put the digit outside its face.
   g.scale(.01,.01);
   g.textAlign='center';
   g.textBaseline='middle';
   g.font='49px Georgia, serif';
   g.fillStyle=silver?'#20242c':purple?'#ffecff':'#fff0c5';
   g.strokeStyle=silver?'#fafcff':purple?'#47257b':'#703306';
   g.lineWidth=2.6;
   const value=String(f.value),labelAt=inkCenter(g,value,0,0);
   g.strokeText(value,...labelAt);
   g.fillText(value,...labelAt);
   g.restore();
  }
 }
 function draw(canvas, frame, finish='gold') {
  const width=canvas.clientWidth,height=canvas.clientHeight;
  if(!width||!height)return;
  const pixels=Math.min(2,window.devicePixelRatio||1);
  if(canvas.width!==Math.round(width*pixels)||canvas.height!==Math.round(height*pixels)){
   canvas.width=Math.round(width*pixels);
   canvas.height=Math.round(height*pixels);
  }
  const g=canvas.getContext('2d');
  g.setTransform(pixels,0,0,pixels,0,0);
  g.clearRect(0,0,width,height);
  if(!frame.opacity)return;
  const radius=Math.min(73,height*.29,width*.23)*(frame.perspective===undefined?1+.035*frame.focus:1.035);
  const x=width/2+width*frame.drift;
  const floor=height*.805;
  const parallax=(frame.perspective??(1-frame.focus))/CAMERA;
  const support=Math.max(...vertices.map(vertex=>{
   const [,y,z]=rotate(frame.q,vertex);
   return (ROUND-y*CORE)*radius/(1-z*CORE*parallax);
  }));
  const y=floor-support-frame.lift*height;
  g.save();
  g.globalAlpha=frame.opacity;
  g.save();
  const shadowFocus=finish==='silver'?frame.focus*.18:frame.focus;
  g.translate(x,floor+3+(y-floor-3)*shadowFocus);
  g.scale(1,.23+.77*shadowFocus);
  const span=radius*(.86+frame.lift*1.4+.26*frame.focus);
  const shadow=g.createRadialGradient(0,0,0,0,0,span);
  shadow.addColorStop(0,'rgba(8,5,5,'+(.49-frame.lift*1.35-.26*frame.focus)+')');
  shadow.addColorStop(.49,'rgba(11,6,6,'+(.24-frame.lift*.7-.13*frame.focus)+')');
  shadow.addColorStop(1,'rgba(11,6,6,0)');
  g.fillStyle=shadow;
  g.fillRect(-span,-span,span*2,span*2);
  g.restore();
  if(paint3D===undefined)paint3D=gpuRenderer();
  const sprite=paint3D?.(frame,finish);
  if(sprite){
   const span=2*radius/PROJECTION;
   g.drawImage(downsample(sprite,span*pixels),x-span/2,y-span/2,span,span);
  }else{
   drawFallback(g,frame,x,y,radius,parallax,finish);
  }
  g.restore();
 }
 function front(q) {
  return faces.reduce((best, face) => rotate(q, face.normal)[2] > rotate(q, best.normal)[2] ? face : best).value;
 }
 return {DURATION, draw, still, throwState, front};
})();
