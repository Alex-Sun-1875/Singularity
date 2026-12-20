export interface RewardItem {
 label:string;
 icon?:string;
 equipment?:string;
 quantity?:number;
 value?:string;
 group?:string;
}
export interface RewardGroup {title:string;items:RewardItem[];}

/** Group before paging. Never combine a pending entitlement with an issued one. */
export function rewardPages(input:readonly RewardItem[],heading:string,columns:number){
 if(!Number.isInteger(columns)||columns<1)throw new RangeError('Invalid reward column count');
 const groups=new Map<string,Map<string,RewardItem>>();
 for(const item of input){
  if(item.quantity!==undefined&&item.quantity<=0)continue;
  const title=item.group??heading;
  if(!groups.has(title))groups.set(title,new Map());
  const entries=groups.get(title)!;
  const key=JSON.stringify([item.equipment,item.icon,item.label,item.value]);
  const existing=entries.get(key);
  if(existing)existing.quantity=(existing.quantity??1)+(item.quantity??1);
  else entries.set(key,{...item});
 }
 const pages:RewardGroup[][]=[[]];
 let used=0;
 for(const [title,entries] of groups){
  const items=Array.from(entries.values());
  while(items.length){
   if(used===columns){pages.push([]);used=0;}
   const row=items.splice(0,columns-used);
   pages[pages.length-1].push({title,items:row});used+=row.length;
  }
 }
 return pages;
}

/** All dimensions are logical pixels. Pagers share the action row's minimum gap. */
export function rewardFooter(width:number,hit:number,actions:number,paged:boolean){
 const margin=20,gap=8;
 const side=(width-hit)/2-margin;
 const available=width-2*margin-(paged?2*(hit+gap):0);
 const actionWidth=Math.min(actions===1?310:192,(available-gap*(actions-1))/actions);
 return {side,actionWidth,step:actionWidth+gap};
}

/** Independent rolls and selectable alternatives keep one slot per entry.
 * On a short screen use the receipt pager instead of shrinking the touch targets. */
export function rewardTileLayout(count:number,maxWidth:number,bodyHeight:number){
 const columns=Math.max(1,Math.min(5,count,Math.floor((maxWidth-32)/96)));
 const rows=count>columns&&bodyHeight>=256?2:1;
 return {columns,rows,capacity:columns*rows,width:Math.min(maxWidth,Math.max(320,columns*116+32)),height:rows===2?310:222};
}

/** Probability of the best of several independent results landing in this band. */
export function rewardBandChance(low:number,high:number,attempts=1){
 const chance=(high/20)**attempts-((low-1)/20)**attempts;
 return Number((chance*100).toFixed(4))+'%';
}
