// Shared by the native treasure mesh, the check overlay and the review renderer.
// All time values are milliseconds. The caller supplies the saved roll, never RNG.
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const ease=(x:number)=>{const t=clamp(x);return t*t*(3-2*t)};
const glide=(x:number,fastWeight:number)=>{const r=1-clamp(x);return 1-((1-fastWeight)*r*r+fastWeight*r**5)};
const rebound=(x:number)=>Math.sin(Math.PI*x)**2;
export const D20Motion={
 single:2400,settled:2500,
 pair:1800,read:300,select:600,center:460,reveal:180,spacing:111,
 get pairSettled(){return this.pair+this.read+this.select+this.center+this.reveal;},
 pose(elapsed:number,duration:number,side:number){
  const t=clamp(elapsed/duration),flight=t/.32;
  const lift=t<.32?(.033+.70*flight)*(1-flight)**2:t<.49 ? .045*rebound((t-.32)/.17) : t<.64 ? .014*rebound((t-.49)/.15) : 0;
  // Spin slows faster than the lateral glide. The extra half turn eases out at first contact.
  const tumble=glide(t/.97,.5);
  const turns=2*tumble-.5*(1-clamp(flight))**2;
  return {lift,tumble,turns,drift:-.213*side*(1-glide(t,.35)),focus:ease((t-.49)/.51),opacity:ease(elapsed/75),perspective:1-ease((t-.32)/.32)};
 },
 compare(ms:number,kept:boolean){
  // Let both values read at full brightness before spotlighting one in place.
  const elapsed=ms-this.pair-this.read,choice=clamp(elapsed/this.select);
  const pick=ease(choice/.34),move=ease((elapsed-this.select)/this.center);
  const pulse=rebound(clamp(choice/.68)),accent=pick*(1-move);
  return {
   offset:kept?1-move:1+.45*move,
   opacity:kept?1:(1-.62*pick)*(1-move),
   scale:kept?1+.065*accent+.035*pulse:1-.07*pick-.18*move,
   lift:kept?3*accent+7*rebound(move):0,
   glow:kept?pick*(1-.58*move):0,
   sweep:kept?clamp(choice/.86):0,
   choice,move,
  };
 },
};

// The last retained face reaches its final position before the action becomes available.
export const D20Reveal={
 lap:880,end:1020,batchPause:240,stagger:24,
 start(duration:number,batch?:number[][],second?:number){
  const pair=batch?batch.some(group=>group.length>1):second!==undefined;
  return duration-(pair?D20Motion.reveal:batch?this.batchPause:0);
 },
 frame(age:number){
  const t=clamp(age/this.lap);
  return {
   phase:t-.185*Math.sin(2*Math.PI*t)/(2*Math.PI),
   glow:ease(age/86)*(1-.21*ease((age-360)/(this.end-360))),
   spark:ease(age/48)*(1-ease((age-this.lap)/(this.end-this.lap))),
   caption:ease(age/155),
  };
 },
};
