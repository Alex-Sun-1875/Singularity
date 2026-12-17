(()=>{
 const dialog=document.createElement('dialog');
 dialog.style.cssText='position:fixed;margin:0;border:0;padding:0;width:100%;height:100%;max-width:none;max-height:none;overflow:hidden;background:#10161a';
 const frame=document.createElement('iframe');
 frame.title='剑与火 · 数据调试';
 frame.style.cssText='width:100%;height:100%;border:0;display:block';
 dialog.append(frame);
 document.body.append(dialog);
 // Creator keeps running behind a modal. Resume only a director we paused ourselves.
 let paused=null;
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
 window.__SINGULARITY_WEB_DATA_LAB__=Object.freeze({open});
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
