/** B · centered captions. All margins are measured in the 844 × 390 reference viewport. */
export const CINEMATIC_STYLE={referenceHeight:390,caption:20,speaker:15.2,lineHeight:27,
 captionWidth:580,controlSize:13.5,hit:48,gap:8,gradientHeight:177,enter:.32,change:.16,exit:.36} as const;
export interface CinematicInsets{left:number;right:number;top:number;bottom:number}
export function cinematicLayout(width:number,height:number,insets:CinematicInsets,pixel=height/390){
 const s=CINEMATIC_STYLE,unit=height/s.referenceHeight,hit=s.hit*Math.max(unit,pixel);
 const left=Math.max(22*unit,insets.left),right=width-Math.max(26*unit,insets.right),
  top=Math.max(8*unit,insets.top),bottom=height-Math.max(28*unit,insets.bottom);
 const controlWidth=Math.max(hit,92*unit),continueX=right-controlWidth/2,continueY=bottom-hit/2;
 // Keep the subtitle on the optical centre, even on a display with a cutout on only one side.
 const captionX=width/2,captionWidth=Math.min(s.captionWidth*unit,2*Math.min(captionX-left,right-controlWidth-s.gap*unit-captionX));
 const captionY=Math.min(315*unit,bottom-47*unit);
 return {unit,hit,controlWidth,left,right,top,bottom,captionWidth,captionX,captionY,
  speakerY:captionY-38*unit,skipX:continueX,skipY:top+hit/2,continueX,continueY};
}
// ASCII advances in thousandths of an em from the bundled rpg-serif-v2.
// Measuring the same face here keeps line breaks stable before the UI font finishes loading.
const advances=[
 255,322,396,586,561,936,786,207,374,374,480,587,329,353,329,366,
 567,469,569,567,566,569,569,560,569,572,329,329,587,587,587,443,
 929,726,681,694,775,656,635,746,857,411,410,742,630,983,801,772,
 650,772,726,576,670,803,720,1064,708,691,611,352,366,352,587,572,
 438,565,648,546,637,554,392,575,670,337,318,620,340,984,668,604,
 647,617,473,481,375,660,557,848,574,561,504,376,322,376,587,
];
const textWidth=(value:string)=>Array.from(value).reduce((sum,c)=>sum+(advances[c.charCodeAt(0)-32]??1000),0);
/** Reserve ink padding and keep closing punctuation with its word across page breaks. */
export function subtitlePages(text:string,width:number,fontSize:number):string[]{
 const limit=Math.max(1000,(width/fontSize-.5)*1000),lines:string[]=[];
 let line='',used=0;
 const flush=()=>{if(line.trim())lines.push(line.trim());line='';used=0;};
 const tokens=text.match(/[A-Za-z0-9]+(?:['’][A-Za-z]+)*|\s+|[^A-Za-z0-9\s]/gu)??[];
 for(let i=0;i<tokens.length;i++){
  let token=tokens[i];
  if(token.includes('\n')){flush();continue;}
  if(!token.trim()&&!line)continue;
  while(i+1<tokens.length&&/^[，。！？；：、,.!?:;）】》”’]$/.test(tokens[i+1]))token+=tokens[++i];
  const span=textWidth(token);
  if(used+span>limit)flush();
  if(span>limit){
   for(const c of token){const advance=textWidth(c);if(used+advance>limit)flush();line+=c;used+=advance;}
  }else if(token.trim()||line){line+=token;used+=span;}
 }
 flush();
 const pages:string[]=[];for(let i=0;i<lines.length;i+=2)pages.push(lines.slice(i,i+2).join('\n'));
 return pages.length?pages:[''];
}
