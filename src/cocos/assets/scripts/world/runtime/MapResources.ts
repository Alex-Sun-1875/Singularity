import {Asset,Texture2D} from 'cc';
import type {AreaDef} from '../../core/Contracts';
import {gameResources as resources} from '../../shared/assets/GameResources';
import {getMapArt} from '../../data/world/MapArt';

type AssetType<T extends Asset>={new(...args:any[]):T};
type Region={assets:Set<Asset>;pending:Map<string,Promise<Asset>>;prefetched:Set<string>};
const createRegion=():Region=>({assets:new Set(),pending:new Map(),prefetched:new Set()});
const surfacePaths=(area:AreaDef)=>Array.from(new Set(Object.values(getMapArt(area)).filter((value):value is {resource:string}=>!!value&&typeof value==='object'&&'resource'in value).map(surface=>surface.resource+'/texture')));
/** Keep decoded assets in the active map scope. Adjacent maps only prepare
 * bundle manifests so visiting one branch does not allocate the others' textures. */
export class MapResources {
 private regions=new Map<string,Region>();private current='';private revision=0;private disposed=false;
 private prefetching:Promise<void>=Promise.resolve();
 trimNeighbors(){
  this.revision++;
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
 inspect(){return {current:this.current,retainedAreas:Array.from(this.regions.keys()),areas:Array.from(this.regions,([id,region])=>({id,residentAssets:region.assets.size,textureBytes:Array.from(region.assets).reduce((n,a)=>n+(a instanceof Texture2D?a.getGFXTexture()?.size??0:0),0),prefetchedFiles:region.prefetched.size})),neighborPolicy:'direct outgoing exits, one hop; prepare bundles, create textures on entry'};}
 destroy(){this.disposed=true;this.revision++;for(const region of this.regions.values())this.release(region);this.regions.clear();}
}
