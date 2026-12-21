export interface AnimationModeMemory {realtime:boolean}
/** Keep the real-time evaluator through short action gaps while combat is ready.
 * A safe exploration frame releases it back to Cocos' baked animation path. */
export function useBakedAnimation(memory:AnimationModeMemory,needsRealtime:boolean,combatReady:boolean):boolean {
 memory.realtime=needsRealtime||combatReady&&memory.realtime;
 return !memory.realtime;
}

interface ClipState {destroy():void}
interface ClipPlayer<C> {
 useBakedAnimation:boolean;
 getState(name:string):ClipState|null;
 createState(clip:C,name:string):ClipState;
}

// Imported baked states lack a real-time evaluator. Once initialized in real
// time, the same state supports both sampling modes. Track the state itself:
// different actors can share a clip, and a rebuilt actor has fresh states.
const realtimeStates=new WeakSet<ClipState>();
export function preparePlayerClip<C extends {name:string}>(animation:ClipPlayer<C>,clip:C):void {
 if(animation.useBakedAnimation)return;
 const previous=animation.getState(clip.name);
 if(previous&&realtimeStates.has(previous))return;
 const state=animation.createState(clip,clip.name);
 // Cocos 3.8.8 stops the replaced state but leaves its blend writers attached.
 if(previous&&previous!==state)previous.destroy();
 realtimeStates.add(state);
}
