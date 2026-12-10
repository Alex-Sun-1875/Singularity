export type NpcConversation={actorId:string;talking:boolean};

export function npcTurn(from:number,to:number,dt:number,immediate:boolean){
 const difference=Math.atan2(Math.sin(to-from),Math.cos(to-from));
 return from+difference*(immediate?1:1-Math.exp(-11*dt));
}
