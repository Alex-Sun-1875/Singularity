import {Camera,Color,EventTouch,Graphics,KeyCode,Label,Mask,Node,Sprite,SpriteFrame,sys,Texture2D} from 'cc';
import type {Point} from '../core/Contracts';
import type {EquipmentState} from '../core/GameSession';
import {riverMaps,expeditionNames,expeditionOrder as keyList,type ExpeditionRoom} from '../world/data/ExpeditionAreas';
import {ExpeditionField} from '../world/runtime/ExpeditionField';
import type {Hud} from './Hud';

const gold=new Color(250,215,148),ivory=new Color(246,239,214),cyan=new Color(116,240,219),ink=new Color(19,17,19,237);
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
type Page='walk'|'map'|'art'|'regions'|'loading'|'error';
type WalkSource={from:'title'}|{from:'journal';gear:Readonly<EquipmentState>};

/** Test-profile survey, mounted over the title or journal. The parked journey always owns
 * its own GameSession, save store, HUD, audio and camera restore point. */
export class ExpeditionWalk {
 field?:ExpeditionField;
 private next?:ExpeditionField;
 private page:Page='loading';
 private panel:Node;
 private keys=new Set<number>();
 private mapFrames:SpriteFrame[]=[];
 private here='';
 private visited=new Set<string>();
 private goal='';
 private notice='';
 private noticeTime=0;
 private status:Label;
 private current:Label;
 private compass:Node;
 private miniInk:Graphics;
 private miniKey='';
 private dot:Node;
 private overlay:Graphics;
 private drag?:{x:number;y:number;dx:number;dz:number};
 private closing=false;
 private hidden=new Map<Node,boolean>();
 private restoreCamera:()=>void;
 private renderedHere='';
 private get bounds(){
  const r=sys.getSafeAreaRect(false),w=this.hud.width,h=this.hud.height;
  return {left:Math.max(-w/2+24,r.x-w/2+12),right:Math.min(w/2-24,r.x+r.width-w/2-12),
   top:Math.min(h/2-15,r.y+r.height-h/2-10),bottom:Math.max(15-h/2,r.y-h/2+10)};
 }
 constructor(private hud:Hud,private camera:Camera,private parked:Node,private leave:()=>void,
             private readonly source:WalkSource){
  const node=camera.node,pos=node.position.clone(),rot=node.rotation.clone(),height=camera.orthoHeight,bg=camera.clearColor.clone();
  this.restoreCamera=()=>{node.setPosition(pos);node.setRotation(rot);camera.orthoHeight=height;camera.clearColor=bg;};
  camera.clearColor=new Color(12,11,17);parked.active=false;
  const title=hud.modal.getChildByName('JourneyStartScreen');if(title)title.active=false;
  this.hideHud();
 }
 private get regions(){return this.source.from==='journal'?riverMaps:keyList;}
 private get exitLabel(){return this.source.from==='journal'?'返回日志':'返回标题';}
 private hideHud(){
  for(const node of this.hud.root.children){
   if(node===this.hud.modal)continue;
   if(!this.hidden.has(node))this.hidden.set(node,node.active);
   node.active=false;
  }
 }
 async enter(key:string,arrival?:string,room?:ExpeditionRoom){
  if(!this.regions.includes(key)||this.next||this.closing)return;
  this.clearInput();this.goal='';this.here='';this.noticeTime=0;
  const next=this.next=new ExpeditionField(key,this.camera,room);
  this.render('loading');
  try{
   await next.load(this.parked.parent!,arrival,this.regions,this.source.from==='journal'?this.source.gear:undefined);
   if(this.closing){next.destroy();return;}
   this.resetPanel();
   this.field?.destroy();this.field=next;this.next=undefined;
   next.world.root.active=true;next.focus();this.arrive();this.render('walk');
  }catch(e){
   next.destroy();this.next=undefined;
   if(this.closing)return;
   console.error('[Expedition]',e);this.render('error');
  }
 }
 clearInput(){this.keys.clear();this.drag=undefined;this.field?.stop();}
 private resetPanel(){
  if(this.panel?.isValid){this.panel.active=false;this.panel.destroy();}
  for(const frame of this.mapFrames)frame.destroy();
  this.mapFrames=[];
 }
 private label(parent:Node,text:string,x:number,y:number,w:number,h:number,size=24,c=ivory){
  const label=this.hud.text(parent,text,x,y,w,size,c,h);
  label.horizontalAlign=Label.HorizontalAlign.CENTER;
  label.enableOutline=true;label.outlineColor=new Color(14,11,14);label.outlineWidth=2;
  return label;
 }
 private button(title:string,x:number,y:number,w:number,action:string){
  const b=this.hud.button(this.panel,title,x,y,w,Math.max(86,this.hud.touchTargetSize),'expedition:'+action);
  const label=b.getComponentInChildren(Label);if(label)label.fontSize=25;
  return b;
 }
 private picture(parent:Node,texture:Texture2D,w:number,h:number){
  const n=this.hud.node('Surface',parent,0,0,w,h),frame=new SpriteFrame();frame.texture=texture;this.mapFrames.push(frame);
  const sprite=n.addComponent(Sprite);sprite.sizeMode=Sprite.SizeMode.CUSTOM;sprite.spriteFrame=frame;return n;
 }
 private render(page:Page){
  this.resetPanel();this.page=page;this.drag=undefined;
  const {width:w,height:h}=this.hud,{left,right,top,bottom}=this.bounds;
  const panel=this.panel=this.hud.node('Expedition',this.hud.modal,0,0,w,h);
  if(page!=='walk'){
   const shade=panel.addComponent(Graphics);shade.fillColor=ink;shade.rect(-w/2,-h/2,w,h);shade.fill();
   if(page==='loading'||page==='error'){
    this.label(panel,page==='loading'?'正在进入'+(this.next!.room?.room[1]??expeditionNames[this.next!.key]):'地图载入失败，请重新选择区域',0,20,w-90,84,37,gold);
    if(page==='error')this.button('选择区域',0,-94,250,'regions');
    this.button(this.exitLabel,left+93,top-47,186,'close');return;
   }
   if(page==='regions'){
    this.label(panel,'选择试走区域',0,top-54,w*.54,76,38,gold);
    const size=Math.min(288,(right-left-72)/5);
    const row=(keys:string[],y:number)=>keys.forEach((key,i)=>this.button(expeditionNames[key],
     (left+right)/2+(i%5-2)*(size+16),y-Math.floor(i/5)*105,size,'enter:'+key));
    const chapterOnly=this.source.from==='journal';
    this.label(panel,'第三章  ·  风暴河湾与沉钟禁域',0,top-(chapterOnly?201:137),w-96,46,25,cyan);
    row(riverMaps,top-(chapterOnly?298:211));
    if(!chapterOnly){
     this.label(panel,'其他区域',0,top-294,w-96,46,24,gold);
     row(keyList.slice(riverMaps.length),top-371);
    }
    this.label(panel,'试走进度仅在本次保留。主线章节、物品和存档保持原状。',0,bottom+56,w-100,60,24);
    this.button(this.exitLabel,left+93,top-47,186,'close');
    if(this.field)this.button('继续走图',right-93,top-47,186,'walk');
    return;
   }
   this.drawMap(page==='art');return;
  }
  const f=this.field!;
  const pad=this.hud.node('TouchGround',panel,0,0,w,h);
  pad.on(Node.EventType.TOUCH_START,(event:EventTouch)=>{
   const p=event.getUILocation();this.drag={x:p.x,y:p.y,dx:0,dz:0};
  });
  pad.on(Node.EventType.TOUCH_MOVE,(event:EventTouch)=>{
   if(!this.drag)return;
   const p=event.getUILocation();this.drag.dx=p.x-this.drag.x;this.drag.dz=this.drag.y-p.y;
  });
  pad.on(Node.EventType.TOUCH_END,(event:EventTouch)=>{
   if(!this.drag)return;
   const p=event.getUILocation();
   if(Math.hypot(p.x-this.drag.x,p.y-this.drag.y)<14){
    const u=(p.x-w/2)/h,v=(p.y-h/2)/h,entry=f.entrance(u,v);
    if(entry)this.travel(entry,entry.label);
    else this.travel(f.pick(u,v));
   }
   this.drag=undefined;
  });
  pad.on(Node.EventType.TOUCH_CANCEL,()=>{this.drag=undefined;});
  this.overlay=this.hud.node('Path',panel,0,0,w,h).addComponent(Graphics);
  this.button('区域',left+70,top-45,140,'regions');
  const area=this.hud.panel(panel,left+342,top-45,374,78);
  this.current=this.label(area,'',0,0,351,62,26,gold);
  this.status=this.label(panel,'',0,bottom+46,Math.min(800,w-496),78,26);
  const radius=97,mini=this.hud.node('SurveyMap',panel,right-radius,top-radius,radius*2,radius*2);
  const ring=mini.addComponent(Graphics);ring.fillColor=ink;ring.circle(0,0,radius);ring.fill();ring.strokeColor=gold;ring.lineWidth=3;ring.stroke();
  const mask=this.hud.node('LocalMap',mini,0,0,184,184);
  mask.addComponent(Mask).type=Mask.Type.GRAPHICS_ELLIPSE;
  const scale=92/this.miniRange(f);
  this.compass=this.picture(mask,f.chart,f.plan.width*scale,f.plan.depth*scale);
  this.miniInk=this.hud.node('MapPoints',this.compass,0,0,184,184).addComponent(Graphics);this.miniKey='';
  this.dot=this.hud.node('Hero',mask,0,0,18,18);
  const dot=this.dot.addComponent(Graphics);dot.fillColor=cyan;dot.moveTo(0,10);dot.lineTo(-8,-8);dot.lineTo(0,-5);dot.lineTo(8,-8);dot.close();dot.fill();dot.strokeColor=ink;dot.lineWidth=2;dot.stroke();
  mini.on(Node.EventType.TOUCH_END,()=>this.render('map'));
  this.label(panel,sys.isMobile?'地图':'地图  M',right-radius,top-radius*2-18,165,42,22,gold);
  this.renderedHere=this.here;
  const door=f.doorway(this.here);
  if(door)this.button(door.label,right-116,bottom+46,232,'door');
  const exits=f.gates.filter(g=>g.site===this.here);
  exits.forEach((g,i)=>this.button('传送至'+this.destination(g.region,g.arrival),right-116,bottom+46+104*(i+Number(!!door)),232,'pass:'+g.region+':'+g.arrival));
  this.hudFrame();
 }
 private destination(region:string,arrival:string){
  const f=this.field!;
  return region===f.key?f.plan.sites[arrival][0]:expeditionNames[region];
 }
 private drawMap(art:boolean){
  const f=this.field!,{width:w,depth:d}=f.plan,{left,right,top,bottom}=this.bounds;
  const mw=Math.min((top-bottom-20)*w/d,right-left-332),mh=mw*d/w,x=left+mw/2,y=(top+bottom)/2;
  const side=(left+mw+right)/2,sw=Math.min(360,right-left-mw-32);
  const frame=this.hud.node('AreaChart',this.panel,x,y,mw,mh);
  this.picture(frame,f.chart,mw,mh);
  const pen=this.hud.node('SurveyPaths',frame,0,0,mw,mh).addComponent(Graphics);
  const scale=mw/w,pos=(p:Point)=>({x:p.x*scale,y:-p.z*scale});
  const sites=f.world.area.objects;
  const byId=(id:string)=>sites.find(s=>s.id===id)!;
  if(art){
   pen.lineWidth=2;pen.strokeColor=new Color(255,226,169,165);
   for(const [a,b,...turns] of f.plan.paths){
    if(f.plan.crossings?.some(([i,j])=>a===i&&b===j||a===j&&b===i))continue;
    const from=pos(byId(a)),end=pos(byId(b));pen.moveTo(from.x,from.y);
    for(const [u,v] of turns)pen.lineTo(u*scale,-v*scale);
    pen.lineTo(end.x,end.y);pen.stroke();
   }
  }
  const exits=f.gates;
  if(f.target){
   pen.strokeColor=cyan;pen.lineWidth=3;
   pen.moveTo(f.player.x*scale,-f.player.z*scale);
   for(const point of f.route){
    if(point.transfer)pen.moveTo(point.x*scale,-point.z*scale);
    else pen.lineTo(point.x*scale,-point.z*scale);
   }
   pen.stroke();
  }
  const labels:{x:number;y:number;half:number;site:typeof sites[number]}[]=[];
  const pins=sites.map(pos);
  for(const s of sites){
   const p=pos(s),color=this.visited.has(f.key+'/'+s.id)?cyan:gold;
   pen.fillColor=ink;pen.circle(p.x,p.y,9);pen.fill();pen.fillColor=color;pen.circle(p.x,p.y,5);pen.fill();
   const gate=exits.some(g=>g.site===s.id);
   if(gate){pen.strokeColor=cyan;pen.lineWidth=2;pen.circle(p.x,p.y,11);pen.stroke();}
   const door=f.plan.rooms?.[s.id]||(f.room&&s.id==='out');
   const title=s.label+(door?' ↗':''),font=mw<900?18:21,half=(title.length*.5+.28)*font;
   // Keep the actual anchor fixed. Place the caption clear of neighbouring
   // anchors and use its final rectangle for touch selection.
   const cx=Math.max(half-mw/2,Math.min(mw/2-half,p.x));
   const options=[[cx,p.y+24],[cx,p.y-24],[p.x+half+14,p.y],[p.x-half-14,p.y],
    [cx+half*.63,p.y+24],[cx-half*.63,p.y+24],[cx+half*.63,p.y-24],[cx-half*.63,p.y-24]];
   const [tx,ty]=options.find(([x,y])=>Math.abs(x)+half<=mw/2&&Math.abs(y)+15<=mh/2&&
    pins.every(q=>Math.abs(x-q.x)>=half+10||Math.abs(y-q.y)>=22)&&
    labels.every(q=>Math.abs(x-q.x)>=half+q.half||Math.abs(y-q.y)>=font+6))??options[p.y>mh/2-42?1:0];
   this.label(frame,title,tx,ty,half*2+6,36,font,color);
   labels.push({x:tx,y:ty,half,site:s});
  }
  const hero=pos(f.player);pen.strokeColor=cyan;pen.lineWidth=3;pen.circle(hero.x,hero.y,14);pen.stroke();
  frame.on(Node.EventType.TOUCH_END,(event:EventTouch)=>{
   const p=event.getUILocation(),px=p.x-this.hud.width/2-x,py=p.y-this.hud.height/2-y;
   const metric=(s:Point)=>Math.hypot(px-s.x*scale,py+s.z*scale);
   const target=[...sites].sort((a,b)=>metric(a)-metric(b))[0];
   const label=labels.find(q=>Math.abs(q.x-px)<=q.half&&Math.abs(q.y-py)<=16);
   if(metric(target)<19)this.travel(target,target.label);
   else if(label)this.travel(label.site,label.site.label);
   else this.travel({x:px/scale,z:-py/scale});
  });
  this.label(this.panel,f.plan.name,side,top-53,sw,70,36,gold);
  const near=sites.find(o=>o.id===this.here);
  this.label(this.panel,near?near.label:'点击地名自动寻路',side,top-136,sw,56,28,cyan);
  this.label(this.panel,near?.description??'青色表示已到访。点击地名或实景图上的空地，可以穿过旷野、绕开障碍。',side,(top+bottom)/2+88,sw,148,23);
  const destinations=exits.filter(g=>g.site===this.here).map(g=>this.destination(g.region,g.arrival));
  const hint=f.room?'点标记调查    ↗ 出入口':destinations.length?'传送至 '+destinations.join(' / '):'青色圆环为传送阵    ↗ 门口';
  this.label(this.panel,hint,side,bottom+330,sw,46,21,gold);
  if(f.room)this.button(f.room.parent?'前往上行阶梯':'前往出口',side,bottom+252,sw,'exitRoute');
  else this.button(art?'隐藏道路':'显示道路',side,bottom+252,sw,'toggle');
  this.button('选择区域',side,bottom+150,sw,'regions');
  this.button('返回行走',side,bottom+48,sw,'walk');
 }
 private travel(p:Point,label=''){
  if(!this.field?.walk(p)){this.notice='这里无法落脚，请点附近空地';this.noticeTime=2;}
  else{this.goal=label;this.noticeTime=0;}
  if(this.page!=='walk')this.render('walk');
 }
 private arrive(){
  const f=this.field!,site=f.world.area.objects.find(o=>{
   if(f.gates.some(g=>g.site===o.id))return distance(o,f.player)<=1.35;
   return distance(o,f.player)<=(f.room?1.28:3);
  });
  if(this.here===(site?.id??''))return false;
  this.here=site?.id??'';
  if(site)this.visited.add(f.key+'/'+site.id);
  return true;
 }
 private miniRange(f:ExpeditionField){
  return f.room?Math.hypot(f.plan.width,f.plan.depth)*.52:Math.min(26,f.plan.depth/2);
 }
 private hudFrame(){
  const f=this.field!,p=f.player,{width:w,depth:d}=f.plan,range=this.miniRange(f),s=92/range;
  const clamp=(v:number,r:number)=>Math.max(-r,Math.min(r,v));
  const cx=clamp(p.x,Math.max(0,w/2-range)),cz=clamp(p.z,Math.max(0,d/2-range));
  this.compass.setPosition(-cx*s,cz*s);this.dot.setPosition((p.x-cx)*s,(cz-p.z)*s);
  this.dot.angle=180+p.angle*180/Math.PI;
  const sites=f.world.area.objects,near=sites.find(o=>o.id===this.here);
  const key=this.visited.size+'/'+f.route.length+'/'+f.target?.x+'/'+f.target?.z;
  if(key!==this.miniKey){
   this.miniKey=key;
   const ways=f.gates,marks=this.miniInk;
   marks.clear();
   if(f.target){
    marks.strokeColor=cyan;marks.lineWidth=2;marks.moveTo(p.x*s,-p.z*s);
    for(const q of f.route){
     if(q.transfer)marks.moveTo(q.x*s,-q.z*s);
     else marks.lineTo(q.x*s,-q.z*s);
    }
    marks.stroke();
   }
   for(const site of sites){
    const r=ways.some(g=>g.site===site.id)||f.plan.rooms?.[site.id]?7:4;
    marks.fillColor=this.visited.has(f.key+'/'+site.id)?cyan:gold;marks.strokeColor=ink;marks.lineWidth=2;
    const x=site.x*s,y=-site.z*s;
    marks.moveTo(x-r,y);marks.lineTo(x,y+r);marks.lineTo(x+r,y);marks.lineTo(x,y-r);marks.close();marks.fill();marks.stroke();
    if(ways.some(g=>g.site===site.id)){marks.strokeColor=cyan;marks.circle(x,y,9);marks.stroke();}
   }
  }
  const n=sites.filter(o=>this.visited.has(f.key+'/'+o.id)).length;
  this.current.string=f.plan.name+'  ·  '+(near?.label??('已到访 '+n+'/'+sites.length));
  const remaining=f.route.reduce((metres,point,i)=>metres+(point.transfer?0:distance(i?f.route[i-1]:p,point)),0);
  this.status.string=this.noticeTime>0?this.notice:f.target?'前往'+(this.goal||'标记点')+'   '+Math.ceil(remaining)+' 米':
   f.room?(near?.description??'走近金色标记调查'):
   f.gates.some(g=>g.site===this.here)?'符文传送阵 · 选择目的地后传送':
   f.plan.rooms?.[this.here]?(sys.isMobile?'点右下角进入建筑':'点击右下角或按 E 进入'):
   sys.isMobile?'点地面寻路   /   拖动移动':'点地面寻路   /   拖动或 WASD 移动';
  const pen=this.overlay;pen.clear();
  if(!f.target&&!f.room)return;
  const up=this.camera.node.up,scale=this.hud.height/(this.camera.orthoHeight*2);
  const project=(q:Point)=>({x:(q.x-f.center.x)*scale,y:((q.z-f.center.z)*up.z+(f.world.height(q)-f.center.y)*up.y)*scale});
  if(f.room){
   for(const site of sites){
    if(site===near)continue;
    const q=project(site);
    if(Math.abs(q.y)>this.hud.height/2-92)continue;
    pen.fillColor=this.visited.has(f.key+'/'+site.id)?cyan:gold;
    pen.strokeColor=ink;pen.lineWidth=2;
    pen.moveTo(q.x-8,q.y);pen.lineTo(q.x,q.y+10);pen.lineTo(q.x+8,q.y);pen.lineTo(q.x,q.y-10);pen.close();pen.fill();pen.stroke();
   }
  }
  if(!f.target)return;
  pen.fillColor=new Color(255,221,148,205);
  let prev:Point=p;
  for(const next of f.route){
   if(next.transfer){prev=next;continue;}
   const len=distance(prev,next);
   for(let a=.65;a<len;a+=.85){
    const q=project({x:prev.x+(next.x-prev.x)*a/len,z:prev.z+(next.z-prev.z)*a/len});
    if(Math.abs(q.x)<this.hud.width/2&&Math.abs(q.y)<this.hud.height/2-85){pen.circle(q.x,q.y,3);pen.fill();}
   }
   prev=next;
  }
  const end=project(f.target);pen.strokeColor=gold;pen.lineWidth=2;pen.ellipse(end.x,end.y,14,10);pen.stroke();
 }
 action(action:string){
  const [op,id,arrival]=action.split(':');
  if(op==='close'){this.leave();return;}
  if(this.next)return;
  if(op==='regions'){this.render('regions');return;}
  if(op==='enter'){void this.enter(id);return;}
  if(!this.field)return;
  if(op==='door'&&this.page==='walk'){
   const door=this.field.doorway(this.here);
   if(door)void this.enter(this.field.region,door.arrival,door.room);
   return;
  }
  if(op==='exitRoute'&&this.field.room){
   const exit=this.field.world.area.objects.find(o=>o.id==='out')!;
   if(this.here==='out'){this.render('walk');this.action('door');}
   else this.travel(exit,exit.label);
   return;
  }
  if(op==='pass'&&this.page==='walk'){
   const link=this.field.gates.find(x=>x.region===id&&x.site===this.here&&x.arrival===arrival);
   const site=this.field.world.area.objects.find(o=>o.id===this.here);
   if(!link||!site||distance(site,this.field.player)>1.35)return;
   if(id===this.field.key){
    const end=this.field.world.area.objects.find(o=>o.id===link.arrival)!;
    this.travel(end,end.label);
   }else void this.enter(id,link.arrival);
  }
  if(op==='toggle')this.render(this.page==='art'?'map':'art');
  if(op==='walk'||op==='map')this.render(op);
 }
 key(code:number,down:boolean){
  if(!down){this.keys.delete(code);return;}
  if(this.keys.has(code))return;
  this.keys.add(code);
  if(code===KeyCode.ESCAPE){
   if(this.page==='walk'&&this.field?.room)this.action('exitRoute');
   else if(this.page==='walk'||!this.field)this.leave();
   else this.action('walk');
  }
  else if(code===KeyCode.KEY_E&&this.page==='walk')this.action('door');
  else if(code===KeyCode.KEY_M&&this.field)this.action(this.page==='walk'?'map':'walk');
 }
 update(dt:number){
  if(this.hud.resize()){this.hideHud();this.render(this.page);}
  if(!this.field||this.page!=='walk'||dt<=0)return;
  const held=(a:number,b:number)=>Number(this.keys.has(a)||this.keys.has(b));
  let x=held(KeyCode.KEY_D,KeyCode.ARROW_RIGHT)-held(KeyCode.KEY_A,KeyCode.ARROW_LEFT);
  let z=held(KeyCode.KEY_S,KeyCode.ARROW_DOWN)-held(KeyCode.KEY_W,KeyCode.ARROW_UP);
  if(this.drag&&Math.hypot(this.drag.dx,this.drag.dz)>14){x=this.drag.dx;z=this.drag.dz;}
  this.noticeTime-=dt;
  if(!this.field.step(Math.min(.1,dt),x,z)){this.noticeTime=2;this.notice='道路受阻，请重新选择地点';}
  this.arrive();if(this.renderedHere!==this.here&&!this.drag)this.render('walk');else this.hudFrame();
 }
 destroy(){
  this.closing=true;this.resetPanel();this.field?.destroy();this.restoreCamera();
  if(this.parked.isValid)this.parked.active=true;
  for(const [node,active] of this.hidden)if(node.isValid)node.active=active;
  const title=this.hud.modal.getChildByName('JourneyStartScreen');if(title)title.active=true;
 }
}
