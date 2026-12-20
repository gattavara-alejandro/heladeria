function ajPosicion(){const b=document.getElementById('ajBtn'),p=document.getElementById('ajPop');if(!b||!p)return;
  const fila=b.closest('label')||b,r=fila.getBoundingClientRect(),z=window.__zv||1;p.style.left=(r.left/z)+'px';p.style.top=(r.bottom/z+4)+'px';p.style.width=Math.max(r.width/z,260)+'px';}
function ajAbrir(e){if(e){e.preventDefault();e.stopPropagation();}window._ajOpen=!window._ajOpen;ajPintar();}
function ajPintar(){const p=document.getElementById('ajPop');if(!p)return;p.classList.toggle('abierto',!!window._ajOpen);if(window._ajOpen)ajPosicion();}
document.addEventListener('mousedown',e=>{if(!window._ajOpen)return;const p=document.getElementById('ajPop'),b=document.getElementById('ajBtn');
  if((p&&p.contains(e.target))||(b&&b.contains(e.target)))return;window._ajOpen=false;ajPintar();},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&window._ajOpen){window._ajOpen=false;ajPintar();}});
window.addEventListener('resize',()=>{if(window._ajOpen)ajPosicion();});
document.addEventListener('scroll',()=>{if(window._ajOpen)ajPosicion();},true);
(function(){const R=window.refreshAll;if(typeof R==='function')window.refreshAll=function(){const r=R.apply(this,arguments);setTimeout(ajPintar,0);return r;};
  const PC=window.pintarCriterios;if(typeof PC==='function')window.pintarCriterios=function(){const r=PC.apply(this,arguments);setTimeout(ajPintar,0);return r;};})();
