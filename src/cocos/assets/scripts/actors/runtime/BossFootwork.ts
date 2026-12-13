/** Screen-left and screen-right soles, relative to the registered ground origin in pixels. */
export type BootAnchors=readonly [number,number,number,number];
export type BootFrame={anchors:BootAnchors;direction:number;width:number;height:number};

const clamp=(n:number)=>Math.max(0,Math.min(n,1));
const ease=(t:number)=>t*t*(3-2*t);

export class BossFootwork {
 private anchors?:BootAnchors;
 private direction=-1;
 private age=1;
 private duration=0;
 private stepping=0;
 private lift=0;
 private readonly start=[0,0,0,0];
 private readonly position=[0,0,0,0];
 readonly offset=[0,0,0,0];

 reset(){
  this.anchors=undefined;this.duration=0;this.offset.fill(0);
 }
 update(frame:BootFrame,stroke:boolean,dt:number){
  const {anchors,direction}=frame;
  const moving=this.age<this.duration;
  if(this.anchors!==anchors||this.direction!==direction){
   // A profile can project both boots onto almost the same point. Only
   // carry a small residual step across cels, never stretch a narrow stance
   // to match the full width of the preceding lunge.
   const horizontal=Math.min(frame.width*.03,Math.abs(anchors[2]-anchors[0])*.05);
   const vertical=frame.height*.025;
   for(let i=0;i<4;i++){
    const limit=i%2?vertical:horizontal;
    this.start[i]=anchors[i]+Math.max(-limit,Math.min(limit,this.position[i]-anchors[i]));
   }
   const left=Math.hypot(anchors[0]-this.start[0],anchors[1]-this.start[1]);
   const right=Math.hypot(anchors[2]-this.start[2],anchors[3]-this.start[3]);
   const stride=Math.max(left,right);
   this.stepping=right>left?2:0;
   this.duration=this.anchors&&direction===this.direction&&stroke&&stride>1?
    Math.min(.17,.078+stride*.0018):0;
   this.age=0;
   this.lift=Math.min(frame.height*.02,stride*.42);
   this.direction=direction;this.anchors=anchors;
  }else this.age+=dt;
  const t=this.duration?clamp(this.age/this.duration):1;
  // The supporting boot takes the weight while the other rises, clears the
  // ground and plants. If another cel arrives mid-stride, start at the sole
  // actually on screen, even when the renderer skipped a source frame.
  for(let i=0;i<4;i+=2){
   const stepping=i===this.stepping;
   const u=ease(stepping?t:clamp((t-.24)/.76));
   this.position[i]=this.start[i]+(anchors[i]-this.start[i])*u;
   this.position[i+1]=this.start[i+1]+(anchors[i+1]-this.start[i+1])*u+
    (stepping?this.lift*4*t*(1-t):0);
   this.offset[i]=this.position[i]-anchors[i];this.offset[i+1]=this.position[i+1]-anchors[i+1];
  }
  return moving||t<1;
 }
}
