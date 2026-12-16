/** The half-moon lies in the local X/Z plane. All sampled profiles use metres
 * relative to the moving node and the same uniformly spaced side coordinates. */
export type WarriorUltimatePoint = readonly [side:number, forward:number];
// Horizontal silver pressure blade from the middle (before adjustment) panel.
const segments=64,halfSpan=2.55,bodyDepth=.66,coreDepth=.134;
const bladeHeight=.94,coreRadius=.065,archDepth=1.48,bodyWidth=.54;
const sides=Array.from({length:segments+1},(_,i)=>2*i/segments-1);
const envelope=(s:number)=>Math.max(0,1-s*s);
export const WARRIOR_ULTIMATE_OUTER:readonly WarriorUltimatePoint[]=sides.map(s=>
  [s*halfSpan,.10+archDepth*(Math.sqrt(1-.91*s*s)-.3)/.7]);
export const WARRIOR_ULTIMATE_INNER:readonly WarriorUltimatePoint[]=WARRIOR_ULTIMATE_OUTER.map(([x,z],i)=>
  [x,z-bodyWidth*envelope(sides[i])]);
const core=WARRIOR_ULTIMATE_OUTER.map(([x,z],i)=>[x,z+(WARRIOR_ULTIMATE_INNER[i][1]-z)*coreDepth/bodyDepth] as const);
const wakeLength=.42;
const endRange=10.732286628667287,start=.15,speed=13.049924;
const contactAdvance=endRange-start-core[segments/2][1]-coreRadius;
// Expand both ground axes around the foremost damaging point. Its path and speed
// stay unchanged while the two tips open a fan at the same rate per metre.
// The early unobstructed wave reaches the original 5.10 m silhouette.
// Keep the previous 7.488 m maximum damaging span.
const fanPivot=core[segments/2][1],launchScale=4.45/(2*halfSpan),farScale=7.488/(2*halfSpan);
export function warriorUltimateFanScale(distance:number){
  return launchScale+(farScale-launchScale)*Math.max(0,distance-start)/contactAdvance;
}
const endAge=contactAdvance/speed,pulseInterval=.22,launchDelay=.018;
const inverseSmooth=(value:number)=>.5-Math.sin(Math.asin(1-2*value)/3);
const dissolveDuration=.23,dissolveStart=endAge-dissolveDuration*inverseSmooth(.88);
const waveLife=dissolveStart+dissolveDuration;
export const WARRIOR_ULTIMATE={
  planeLift:bladeHeight,pulseInterval,launchDelay,waveLife,appearSeconds:.017,
  visualDuration:launchDelay+2*pulseInterval+waveLife,dissolveStart,dissolveDuration,
  alphaReference:245,silver:[.81,.85,.89],rankWaveCounts:[1,2,2,3,3],
  mesh:{depthSegments:16,bodyDepth,wakeDepth:1-bodyDepth,wakeLength,boundingRadius:3.4},
  travel:{start,contactAdvance,speed},fan:{pivot:fanPivot,launchScale,farScale},
} as const;
export const WARRIOR_ULTIMATE_CONTACT={
  startAge:WARRIOR_ULTIMATE.appearSeconds*inverseSmooth(.02),endAge,bodyHeight:1.8,coreDepth,
} as const;
export function warriorUltimateWaveCount(rank:number):1|2|3{
  return WARRIOR_ULTIMATE.rankWaveCounts[Number.isFinite(rank)?Math.min(4,Math.max(0,Math.floor(rank)-1)):0];
}
export const warriorUltimateWaveDelay=(i:number)=>launchDelay+i*pulseInterval;
export function warriorUltimateDistance(age:number){return start+Math.max(0,Math.min(waveLife,age))*speed;}

/** Extents for the silver silhouettes behind the last wave, in the same local axes as the mesh. */
// The visible blade keeps growing during the brief non-damaging fade. Reserve
// its largest outline once per type for the camera-projected echo clearance.
const widest=warriorUltimateFanScale(warriorUltimateDistance(waveLife));
export const warriorUltimateSections=WARRIOR_ULTIMATE_INNER.map(([side,z],i)=>({
  side:Math.abs(side)*widest,back:fanPivot+(z-wakeLength*envelope(sides[i])-fanPivot)*widest,low:bladeHeight,high:bladeHeight+.045,
}));

export function warriorUltimateContactSpan(bodyHeight:number=WARRIOR_ULTIMATE_CONTACT.bodyHeight,baseHeight=0):readonly [number,number]{
  return baseHeight<=bladeHeight+coreRadius&&bodyHeight>=bladeHeight-coreRadius&&bodyHeight>=baseHeight
    ?[core[0][1],core[segments/2][1]]:[Infinity,-Infinity];
}
export function warriorUltimateContactRange(bodyHeight:number=WARRIOR_ULTIMATE_CONTACT.bodyHeight,baseHeight=0){
  const span=warriorUltimateContactSpan(bodyHeight,baseHeight);
  return span[1]>=span[0]?warriorUltimateDistance(endAge)+span[1]+coreRadius:0;
}
function segmentDistanceSq(x:number,z:number,ax:number,az:number,bx:number,bz:number){
  const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
  return (x-ax-dx*t)**2+(z-az-dz*t)**2;
}
/** Sweep each nearby segment of the visible cutting edge between two ticks.
 * A moving, expanding segment covers a quadrilateral, even if both ends of a tick
 * would miss a moving crest. Nothing in its hollow or trailing air can hit. */
export function warriorUltimateTouches(local:{forward:number;side:number},previousAge:number,age:number,hurtRadius:number,heightOffset=0){
  const {side:x,forward:z}=local;
  if(![x,z,previousAge,age,hurtRadius,heightOffset].every(Number.isFinite)||
    age<previousAge||age<WARRIOR_ULTIMATE_CONTACT.startAge||previousAge>=endAge||
    heightOffset>bladeHeight+coreRadius||heightOffset+WARRIOR_ULTIMATE_CONTACT.bodyHeight<bladeHeight-coreRadius)return false;
  const r=Math.max(0,hurtRadius)+coreRadius,r2=r*r;
  const lo=warriorUltimateDistance(Math.max(previousAge,WARRIOR_ULTIMATE_CONTACT.startAge)),hi=warriorUltimateDistance(Math.min(age,endAge));
  const sl=warriorUltimateFanScale(lo),sh=warriorUltimateFanScale(hi);
  if(Math.abs(x)>halfSpan*sh+r||z<lo+fanPivot+(core[0][1]-fanPivot)*sh-r||z>hi+fanPivot+r)return false;
  // Restrict the search to sections swept through the target's lateral extent.
  const left=x-r,right=x+r,step=2*halfSpan/segments;
  const first=Math.max(0,Math.ceil((Math.min(left/sl,left/sh)+halfSpan)/step)-1);
  const last=Math.min(segments-1,Math.floor((Math.max(right/sl,right/sh)+halfSpan)/step));
  for(let i=first;i<=last;i++){
    const [ax,a]=core[i],[bx,b]=core[i+1],az=a-fanPivot,bz=b-fanPivot;
    const x0=ax*sl,z0=lo+fanPivot+az*sl,x1=bx*sl,z1=lo+fanPivot+bz*sl;
    const x2=bx*sh,z2=hi+fanPivot+bz*sh,x3=ax*sh,z3=hi+fanPivot+az*sh;
    // Linear translation plus uniform expansion sweeps an exact convex trapezoid.
    if(hi>lo&&(x1-x0)*(z-z0)>=(z1-z0)*(x-x0)&&(x2-x1)*(z-z1)>=(z2-z1)*(x-x1)&&
       (x3-x2)*(z-z2)>=(z3-z2)*(x-x2)&&(x0-x3)*(z-z3)>=(z0-z3)*(x-x3))return true;
    if(segmentDistanceSq(x,z,x0,z0,x1,z1)<=r2||segmentDistanceSq(x,z,x1,z1,x2,z2)<=r2||
       segmentDistanceSq(x,z,x2,z2,x3,z3)<=r2||segmentDistanceSq(x,z,x3,z3,x0,z0)<=r2)return true;
  }
  return false;
}
