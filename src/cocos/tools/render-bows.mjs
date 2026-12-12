// Offline catalogue and transparent inventory tiles from the game models.
// No game renderer, camera or item tuning is changed by this script.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const root=new URL('../',import.meta.url);
const assets=new URL('assets/resources/',root);
const props=new URL('actors/props-native/',assets);
const directory=new URL('../../source-art/weapons/3d-bows-v2/',root);
const catalog=JSON.parse(fs.readFileSync(new URL('manifest.json',props),'utf8'));
const items=['W08','W09','W10','DU2-04','DE02','L02','DG_L02'];
const resources=new Map();
const info=items.map(id=>{
  const prop=catalog.props[catalog.equipmentResources[id]];
  const file=new URL(prop.id+'/'+prop.id+'.glb',props);
  const map=prop.materials[0].maps.albedo;
  resources.set('/'+id+'.glb',file);
  resources.set('/'+id+'.png',new URL(map,props));
  return {id};
});

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage();
  // Only the local Three modules and models above are accessible to this page.
  await page.route('**/*',async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/')return route.fulfill({contentType:'text/html',body:
      '<script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script>'});
    const file=resources.get(path)??(path.startsWith('/three/')?new URL('node_modules'+path,root):null);
    if(!file)return route.abort();
    return route.fulfill({path:fileURLToPath(file)});
  });
  await page.goto('http://local.invalid/');
  const renders=await page.evaluate(async items=>{
    const T=await import('three');
    const {GLTFLoader}=await import('/three/examples/jsm/loaders/GLTFLoader.js');
    const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
    renderer.setSize(768,768);
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);
    const key=new T.DirectionalLight(0xfff0db,2.6),rim=new T.DirectionalLight(0xbfdfff,1.8);
    key.position.set(-3,1,3);
    rim.position.set(3,0,1);
    const fill=new T.HemisphereLight(0xfffcf4,0xdfebff,2.15);
    scene.add(key,rim,fill);
    const atlas=document.createElement('canvas');
    atlas.width=1024;atlas.height=512;
    const ctx=atlas.getContext('2d');
    ctx.imageSmoothingQuality='high';
    const out={};
    for(const [i,{id}] of items.entries()){
      const [{scene:model},map]=await Promise.all([new GLTFLoader().loadAsync('/'+id+'.glb'),
        new T.TextureLoader().loadAsync('/'+id+'.png')]);
      map.flipY=false;
      map.colorSpace=T.SRGBColorSpace;
      model.traverse(o=>{
        if(o.isMesh)o.material=new T.MeshStandardMaterial({map,metalness:.12,roughness:.39});
      });
      scene.add(model);
      function render(icon){
        // Frame the actual neutral mesh. Box3 on a morph mesh includes its
        // whole animation range, which would leave a large empty border.
        fill.intensity=icon?3.35:2.15;
        model.rotation.z=icon?-Math.PI/4:0;
        model.updateMatrixWorld();
        const box=new T.Box3(),v=new T.Vector3();
        model.traverse(o=>{
          if(!o.isMesh)return;
          const pos=o.geometry.attributes.position;
          for(let j=0;j<pos.count;j++)box.expandByPoint(v.fromBufferAttribute(pos,j).applyMatrix4(o.matrixWorld));
        });
        const {x,y}=box.getCenter(v),s=box.getSize(v);
        const size=icon?Math.max(s.x,s.y)*1.11:1.38;
        camera.left=-size/2;camera.right=size/2;camera.top=size/2;camera.bottom=-size/2;
        camera.position.set(x,y,3);camera.updateProjectionMatrix();
        renderer.render(scene,camera);
      }
      render(false);
      out[id]=renderer.domElement.toDataURL().split(',')[1];
      // Keep the rim and the wire visible in a 40px slot. Only the icon
      // pass expands along vertex normals. The neutral render and GLB
      // retain their original contours and proportions.
      model.traverse(o=>{
        if(!o.isMesh)return;
        const {position,normal}=o.geometry.attributes;
        for(let j=0;j<position.array.length;j++)position.array[j]+=.0037*normal.array[j];
        position.needsUpdate=true;
      });
      render(true);
      ctx.drawImage(renderer.domElement,(i%4)*256,Math.floor(i/4)*256,256,256);
      scene.remove(model);
      map.dispose();
    }
    out.atlas=atlas.toDataURL().split(',')[1];
    renderer.dispose();
    return out;
  },info);
  for(const [key,image] of Object.entries(renders)){
    const file=key==='atlas'?new URL('equipment/v3/bows-v2.png',assets):new URL(key+'.png',directory);
    fs.writeFileSync(file,Buffer.from(image,'base64'));
  }
}finally{
  await browser.close();
}
