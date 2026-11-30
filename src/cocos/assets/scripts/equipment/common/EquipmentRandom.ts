/** Existing deterministic equipment draw, shared without importing reward services. */
export function equipmentRandomWord(seed:number,key:string){let h=seed>>>0;for(let i=0;i<key.length;i++)h=Math.imul(h^key.charCodeAt(i),16777619)>>>0;h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;return(h^(h>>>16))>>>0;}
export const equipmentD20=(seed:number,key:string)=>Math.floor(equipmentRandomWord(seed,key)*20/4294967296)+1;
