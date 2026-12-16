(()=>{
 const button=document.createElement('button');
 button.id='sf-web-data-lab-open';
 button.type='button';
 button.title='数据调试 · F9 · 可拖动';
 button.textContent='数据调试';
 button.style.cssText='position:fixed;z-index:2147483645;box-sizing:border-box;color:#efd399;font:600 14px system-ui;letter-spacing:1px;cursor:pointer;touch-action:none;user-select:none;';
 const dialog=document.createElement('dialog');
 dialog.style.cssText='position:fixed;margin:0;border:0;padding:0;width:100%;height:100%;max-width:none;max-height:none;overflow:hidden;background:#10161a';
 const frame=document.createElement('iframe');
 frame.title='剑与火 · 数据调试';
 frame.style.cssText='width:100%;height:100%;border:0;display:block';
 dialog.append(frame);
 document.body.append(button,dialog);
 // Keep the title tabs accessible on landscape phone previews. Preserve a dragged position.
 const compact=matchMedia('(orientation: landscape) and (max-height: 700px)');
 function dock(){
  const side=compact.matches;
  Object.assign(button.style,side?{
   width:'48px',height:'76px',padding:'0 24px 0 0',writingMode:'vertical-rl',border:'none',borderRadius:'0',
   background:'linear-gradient(90deg,#10191ef5 0 22px,#937347 23px,transparent 35px)'
  }:{
   width:'90px',height:'48px',padding:'0',writingMode:'horizontal-tb',border:'1px solid #937347',borderTop:'0',borderRadius:'0 0 10px 10px',
   background:'linear-gradient(#151f25ee,#0d1318f5)'
  });
  if(button.style.transform==='none')clamp(button.offsetLeft,button.offsetTop);
  else Object.assign(button.style,side?{left:'0',top:'50%',transform:'translateY(-50%)'}:
   {left:'50%',top:'env(safe-area-inset-top,0)',transform:'translateX(-50%)'});
 }
 compact.addEventListener('change',dock);
 dock();
 // Creator keeps running behind a modal. Resume only a director we paused ourselves.
 let paused=null,drag=null,moved=false;
 function clamp(left,top){
  const w=button.offsetWidth,h=button.offsetHeight;
  button.style.transform='none';
  button.style.left=Math.max(0,Math.min(innerWidth-w,left))+'px';
  button.style.top=Math.max(0,Math.min(innerHeight-h,top))+'px';
 }
 button.onpointerdown=e=>{
  const rect=button.getBoundingClientRect();
  drag={x:e.clientX,y:e.clientY,left:rect.left,top:rect.top,id:e.pointerId};moved=false;
  button.setPointerCapture(e.pointerId);
 };
 button.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(Math.hypot(dx,dy)>6)moved=true;
  if(moved)clamp(drag.left+dx,drag.top+dy);
 };
 button.onlostpointercapture=()=>{drag=null;};
 window.addEventListener('resize',()=>{if(button.style.transform==='none')clamp(button.offsetLeft,button.offsetTop);});
 function open(){
  if(dialog.open)return;
  if(!frame.hasAttribute('src'))frame.src='./data-lab/';
  dialog.showModal();
  frame.focus();
  window.System?.import('cc').then(({director,game})=>{
   if(dialog.open&&game.inited&&!director.isPaused()){
    director.pause();paused=director;
   }
  }).catch(error=>console.warn('Web preview pause unavailable',error));
 }
 button.onclick=e=>{if(!moved||e.detail===0)open();moved=false;};
 for(const event of ['pointerdown','pointerup','touchstart','touchend','mousedown','mouseup','click'])button.addEventListener(event,e=>e.stopPropagation());
 window.addEventListener('keydown',e=>{
  if(e.key==='F9'&&!e.repeat){e.preventDefault();dialog.open?dialog.close():open();}
 },true);
 window.addEventListener('message',e=>{
  if(e.source===frame.contentWindow&&e.origin===location.origin&&e.data==='sf-web-data-lab:close')dialog.close();
 });
 dialog.addEventListener('close',()=>{
  paused?.resume();paused=null;
  document.getElementById('GameCanvas')?.focus();
 });
})();
