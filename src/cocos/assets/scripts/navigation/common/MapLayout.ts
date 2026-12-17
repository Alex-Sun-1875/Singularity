/** Fit whole rows in a scrolling list. Standalone header and footer buttons keep their own hit size. */
export function journalRowHeight(height:number,unit:number):number {
 const count=Math.max(1,Math.floor((height+.01)/(30*unit)));
 return height/count;
}

/** A stopped drag or a resized viewport must never leave a partial row at either edge. */
export function alignedMapOffset(offset:number,rowHeight:number,viewport:number,content:number):number {
 return Math.max(0,Math.min(content-viewport,Math.round(offset/rowHeight)*rowHeight));
}

/** Move the list only enough to make the selected row fully readable. */
export function revealJournalRow(offset:number,top:number,rowHeight:number,viewport:number):number {
 return Math.max(0,Math.min(top,Math.max(offset,top+rowHeight-viewport)));
}

/** The map and every overlay use the same uniform scale. Excess terrain is pannable. */
export function mapFieldSize(viewWidth:number,viewHeight:number,width:number,height:number){
 const scale=Math.max(viewWidth/width,viewHeight/height);
 return {width:width*scale,height:height*scale,scale};
}

/** One linearly filtered mask in atlas space, independent of screen DPI and zoom.
 * Regional distances are in UI units. The world chart uses normalized coordinates. */
export function atlasFogMask(points:readonly {x:number;y:number}[],world:boolean,fieldW:number,fieldH:number,unit:number){
 const width=192,height=128,pixels=new Uint8Array(width*height*4).fill(255);
 const spanX=world?1:fieldW/unit,spanY=world?1:fieldH/unit;
 const centers=points.map(p=>({x:p.x*spanX,y:p.y*spanY}));
 const radius=world?0.11:88,fade=world?0.14:82,base=world?50:0,limit=world?165:135;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const px=(x+.5)*spanX/width,py=(y+.5)*spanY/height;
  let nearest=Infinity;
  for(const p of centers){
   const dx=px-p.x,dy=py-p.y;
   nearest=Math.min(nearest,dx*dx+dy*dy);
  }
  const t=Math.max(0,Math.min(1,(Math.sqrt(nearest)-radius)/fade));
  pixels[(y*width+x)*4+3]=Math.round(base+(limit-base)*t*t*(3-2*t));
 }
 return {width,height,pixels};
}
