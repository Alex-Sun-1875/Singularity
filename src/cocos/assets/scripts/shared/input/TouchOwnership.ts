export class TouchOwnership {
 private moveId:number|undefined;
 private action:{id:number;control:string}|undefined;
 private readonly movement={x:0,z:0};
 begin(id:number,control:string):boolean {
   if(id===this.moveId||id===this.action?.id)return false;
   if(control==='move'){
    if(this.moveId!==undefined)return false;
    this.moveId=id;
   }else{
    if(this.action)return false;
    this.action={id,control};
   }
   return true;
 }
 move(id:number,x:number,z:number):void {
   if(id!==this.moveId)return;
   const length=Math.hypot(x,z); const scale=length>.15?Math.min(1,length)/length:0;
   this.movement.x=x*scale;this.movement.z=z*scale;
 }
 end(id:number,cancelled:boolean):string|undefined {
   if(id===this.moveId){
    this.moveId=undefined;this.movement.x=0;this.movement.z=0;
    return undefined;
   }
   if(this.action?.id!==id)return undefined;
   const {control}=this.action;this.action=undefined;
   return cancelled?undefined:control;
 }
 owner(id:number){return this.moveId===id?'move':this.action?.id===id?this.action.control:undefined;}
 vector():Readonly<{x:number;z:number}>{return this.movement;}
 clear(){this.moveId=undefined;this.action=undefined;this.movement.x=0;this.movement.z=0;}
}
