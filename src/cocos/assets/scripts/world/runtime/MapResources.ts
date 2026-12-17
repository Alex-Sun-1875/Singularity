import {Asset,JsonAsset,Texture2D} from 'cc';
import type {AreaDef} from '../../core/Contracts';
import {gameResources as resources} from '../../shared/assets/GameResources';
import {getMapArt} from '../../data/world/MapArt';
import type {FlatActorManifest} from '../../actors/runtime/FlatActors';
import {riverDistrict} from '../../data/chapters/chapter-03/RiverFields';
import {visitFor} from '../../data/world/VisitCatalog';

type DestinationArt={cast:string[];native:string[];firstImage:(manifest:FlatActorManifest)=>string|undefined};
type AssetType<T extends Asset>={new(...args:any[]):T};
type Region={assets:Set<Asset>;pending:Map<string,Promise<Asset>>;prefetched:Set<string>};
const createRegion=():Region=>({assets:new Set(),pending:new Map(),prefetched:new Set()});
const surfacePaths=(area:AreaDef)=>Array.from(new Set(Object.values(getMapArt(area)).filter((value):value is {resource:string}=>!!value&&typeof value==='object'&&'resource'in value).map(surface=>surface.resource+'/texture')));
/** Keep decoded assets in the active map scope. Adjacent maps only prepare
 * bundle manifests so visiting one branch does not allocate the others' textures. */
export class MapResources {
 private regions=new Map<string,Region>();private current='';private revision=0;private disposed=false;
 private prefetching:Promise<void>=Promise.resolve();
 private predicted?:{area:string;region:Region;last:number};
 private hits=0;
 private cancelPrediction(){
  if(this.predicted)this.release(this.predicted.region);
  this.predicted=undefined;
 }
 expirePrediction(){if(this.predicted&&Date.now()-this.predicted.last>30_000)this.cancelPrediction();}
 /** Exactly one next hop may hold decoded art. A new target invalidates late callbacks. */
 predict(area:AreaDef,art:()=>DestinationArt){
  if(this.disposed||area.id===this.current)return;
  if(this.predicted?.area===area.id){this.predicted.last=Date.now();return;}
  this.cancelPrediction();
  const region=createRegion(),id=area.id;
  this.revision++;
  this.predicted={area:id,region,last:Date.now()};
  const active=()=>this.predicted?.region===region;
  const warm=<T extends Asset>(path:string,type:AssetType<T>)=>{
   const key=type.name+':'+path;
   const pending=new Promise<T>((resolve,reject)=>resources.load(path,type,(error,asset)=>{
    if(error){reject(error);return;}
    if(active()||this.current===id&&this.regions.get(id)===region){
     if(!region.assets.has(asset)){asset.addRef();region.assets.add(asset);}
    }else{asset.addRef();asset.decRef();}
    resolve(asset);
   },-1));
   region.pending.set(key,pending);
   region.prefetched.add(key);
   void pending.catch(()=>{region.pending.delete(key);region.prefetched.delete(key);});
   return pending;
  };
  const visit=visitFor(id),river=riverDistrict(id);
  if(visit)warm('expedition/interiors/'+visit.style+'/texture',Texture2D);
  else if(river){
   warm('expedition/'+river.key+'/plan',JsonAsset);
   warm('expedition/'+river.key+'/layers/texture',Texture2D);
  }else{
   const profile=getMapArt(area);
   for(const source of new Set([profile.ground.resource,profile.road.resource]))warm(source+'/texture',Texture2D);
  }
  const {cast,native,firstImage}=art();
  for(const path of native)void resources.prepareBundle(path).catch(()=>{ /* Foreground load retries. */ });
  for(const dir of cast.slice(0,2)){
   void warm(dir+'/manifest',JsonAsset).then(manifest=>{
    if(!active())return;
    const image=firstImage(manifest.json as FlatActorManifest);
    if(image)warm(dir+'/'+image+'/texture',Texture2D);
   }).catch(()=>{ /* The scene loader validates and retries unavailable art. */ });
  }
 }
 trimNeighbors(){
  this.revision++;this.cancelPrediction();
  for(const [id,region]of this.regions)if(id!==this.current)region.prefetched.clear();
 }
 private release(region:Region){
  for(const asset of region.assets)asset.decRef();
  region.assets.clear();region.pending.clear();
 }
 select(area:Pick<AreaDef,'id'|'exits'>,lookup:(id:string)=>AreaDef|undefined){
  if(this.disposed)return;
  const previous=this.current;
  this.current=area.id;this.revision++;
  if(this.predicted?.area===area.id){
   const previousRegion=this.regions.get(area.id);
   if(previousRegion)this.release(previousRegion);
   this.regions.set(area.id,this.predicted.region);this.predicted=undefined;
  }else this.cancelPrediction();
  const ids=new Set([area.id,...area.exits.map(exit=>exit.to).filter(id=>!!lookup(id))]);
  for(const [id,region]of this.regions){
   if(!ids.has(id)){this.regions.delete(id);this.release(region);}
   else if(id===previous&&id!==this.current)this.release(region);
  }
  for(const id of ids)if(!this.regions.has(id))this.regions.set(id,createRegion());
 }
 load<T extends Asset>(area:string,path:string,type:AssetType<T>,complete:(error:Error|null,asset:T)=>void){
  const region=this.regions.get(area);
  if(this.disposed||!region||area!==this.current){complete(new Error('Map resource scope is closed: '+area+'/'+path),null);return;}
  const key=type.name+':'+path;let pending=region.pending.get(key) as Promise<T>|undefined;
  if(pending&&region.prefetched.has(key)){
   this.hits++;
   region.prefetched.delete(key);
   // A speculative failure still gets the normal foreground attempt.
   void pending.then(asset=>complete(null,asset),()=>this.load(area,path,type,complete));
   return;
  }
  if(!pending){
   pending=new Promise<T>((resolve,reject)=>resources.load(path,type,(error,asset)=>{
    if(error){reject(error);return;}
    if(!this.disposed&&this.regions.get(area)===region&&region.pending.get(key)===pending&&area===this.current){if(!region.assets.has(asset)){asset.addRef();region.assets.add(asset);}}
    else {asset.addRef();asset.decRef();}
    resolve(asset);
   }));region.pending.set(key,pending);pending.catch(()=>{if(region.pending.get(key)===pending)region.pending.delete(key);});
  }
  void pending.then(asset=>complete(null,asset),error=>complete(error,null));
 }
 /** Begin after the current map has become playable; never block its input. */
 prefetch(lookup:(id:string)=>AreaDef|undefined){
  const revision=this.revision;
  // A single chain bounds platform file work even across rapid map changes.
  this.prefetching=this.prefetching.catch(()=>{}).then(async()=>{
   for(const [id,region]of this.regions){
    if(this.disposed||revision!==this.revision)return;
    if(id===this.current)continue;const area=lookup(id);if(!area)continue;
    const paths=surfacePaths(area);
    for(const path of paths){
     if(this.disposed||revision!==this.revision||this.regions.get(id)!==region)return;
     if(region.prefetched.has(path))continue;
     try{
      await resources.prepareBundle(path);
      if(!this.disposed&&revision===this.revision&&this.regions.get(id)===region)region.prefetched.add(path);
     }catch(error){if(!this.disposed&&revision===this.revision)console.warn('[MapResources] Adjacent preparation failed',id,path,error);}
    }
   }
  });
 }
 inspect(){return {current:this.current,predicted:this.predicted?.area,predictedAssets:this.predicted?.region.assets.size??0,predictionHits:this.hits,retainedAreas:Array.from(this.regions.keys()),areas:Array.from(this.regions,([id,region])=>({id,residentAssets:region.assets.size,textureBytes:Array.from(region.assets).reduce((n,a)=>n+(a instanceof Texture2D?a.getGFXTexture()?.size??0:0),0),prefetchedFiles:region.prefetched.size})),neighborPolicy:'one-hop bundles, decode only one selected destination'};}
 destroy(){this.disposed=true;this.cancelPrediction();this.revision++;for(const region of this.regions.values())this.release(region);this.regions.clear();}
}
