import {platformStorage} from '../../platform/PlatformStorage';
import {htmlPreviewOption,rememberHtmlPreviewOption} from '../../platform/html/HtmlPreview';

export interface HairstyleDefinition {id:string;label:string;description:string;nodes:string[];geometryRoot?:string}
export interface HairstyleOption {id:string;label:string;description:string;selected:boolean}
export const DEFAULT_HAIRSTYLE_ID='dante';
/** Painted variants preserve the approved face and costume while matching each hair choice. */
export const HAIRSTYLE_PORTRAITS:Readonly<Record<string,string>>={
 curly:'portraits/raphael-hair-curly-v1',dante:'portraits/raphael-hair-dante-v1',
 nero:'portraits/raphael-hair-nero-v1',vergil:'portraits/raphael-hair-vergil-v1',
};
export const HAIRSTYLE_ICONS:Readonly<Partial<Record<string,string>>>={
 curly:'ui/quiet-bronze/appearance-hair-curly',dante:'ui/quiet-bronze/appearance-hair-dante',
 nero:'ui/quiet-bronze/appearance-hair-nero',vergil:'ui/quiet-bronze/appearance-hair-vergil',
};
const KEY='sword-and-fire:player-hairstyle:v1';
const HEADGEAR_KEY='sword-and-fire:hide-headgear:v1';
let hiddenHeadgear:boolean|undefined;

/** Cosmetic visibility is a platform preference, independent of equipment and saves. */
export function headgearHidden():boolean {
 if(hiddenHeadgear===undefined){try{hiddenHeadgear=platformStorage.getItem(HEADGEAR_KEY)==='1';}catch{return false;}}
 return hiddenHeadgear;
}
export function headgearVisible(head:string|null|undefined):boolean{return head==='A02'&&!headgearHidden();}
export function rememberHeadgearHidden(hidden:boolean):boolean {
 try{platformStorage.setItem(HEADGEAR_KEY,hidden?'1':'0');hiddenHeadgear=hidden;return true;}catch{return false;}
}

/** Cosmetic preference stays independent of journey progress and equipment. */
export function readHairstyle():string {
 const preview=htmlPreviewOption('hair');
 if(isKnownHairstyle(preview))return preview;
 try{const saved=platformStorage.getItem(KEY);if(isKnownHairstyle(saved))return saved;}catch{/* Cosmetic preferences cannot prevent play. */}
 return DEFAULT_HAIRSTYLE_ID;
}
function isKnownHairstyle(id:string|null):id is string{return id!==null&&Object.prototype.hasOwnProperty.call(HAIRSTYLE_PORTRAITS,id);}
export function rememberHairstyle(id:string){
 try{platformStorage.setItem(KEY,id);}catch{/* Cosmetic preferences cannot prevent play. */}
 rememberHtmlPreviewOption('hair',id);
}
