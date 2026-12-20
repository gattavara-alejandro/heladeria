/* DESHACER Y REHACER EN EL FORMULADOR.
   Cada vez que la receta cambia (un ingrediente, una perilla,
   Autoformular, un ajuste...) se guarda una foto del paso anterior. Los
   cambios seguidos en menos de medio segundo -un arrastre, una cifra que
   se teclea- cuentan como un solo paso. Al abrir otra receta o plantilla
   el historial empieza de cero. Hasta 60 pasos. */
(function(){
  const MAX=60; let undo=[], redo=[], foto=null, ref=null, t=0, aplicando=false;
  const sacar=()=>{try{return JSON.stringify(cur);}catch(e){return null;}};
  function pintarBotones(){
    document.querySelectorAll('[data-hist=undo]').forEach(b=>b.disabled=!undo.length);
    document.querySelectorAll('[data-hist=redo]').forEach(b=>b.disabled=!redo.length);
  }
  function mirar(){
    if(aplicando||typeof cur==='undefined'||!cur){pintarBotones();return;}
    if(cur!==ref){ref=cur;foto=sacar();undo=[];redo=[];pintarBotones();return;}
    const ahora=sacar(); if(ahora==null||ahora===foto){pintarBotones();return;}
    undo.push(foto); if(undo.length>MAX)undo.shift(); redo=[]; foto=ahora; pintarBotones();
  }
  function poner(json){
    const o=JSON.parse(json); aplicando=true;
    try{ Object.keys(cur).forEach(k=>delete cur[k]); Object.assign(cur,o); foto=json;
         render(); }finally{ aplicando=false; }
    pintarBotones();
  }
  window.histDeshacer=function(){mirar(); if(!undo.length)return; redo.push(foto); poner(undo.pop()); };
  window.histRehacer=function(){ if(!redo.length)return; undo.push(foto); poner(redo.pop()); };
  const RA=window.refreshAll;
  if(typeof RA==='function') window.refreshAll=function(){const r=RA.apply(this,arguments); clearTimeout(t); t=setTimeout(mirar,450); return r;};
  setInterval(mirar,700);
  setInterval(mirar,1500);
  const marcar=()=>document.body.classList.toggle('en-formulador',!!document.querySelector('#app .std'));
  setInterval(marcar,300); marcar();
  document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-hist]'); if(!b)return;
    e.preventDefault(); if(b.dataset.hist==='undo')histDeshacer(); else histRehacer();});
  addEventListener('keydown',e=>{
    if(!(e.ctrlKey||e.metaKey))return;
    const t=e.target, escribe=t&&(t.tagName==='INPUT'&&t.type!=='range'||t.tagName==='TEXTAREA'||t.isContentEditable);
    if(escribe)return;                       // dentro de un campo, el deshacer es el del campo
    if(!document.querySelector('.std'))return; // solo en el formulador
    const k=e.key.toLowerCase();
    if(k==='z'&&!e.shiftKey){e.preventDefault();histDeshacer();}
    else if(k==='y'||(k==='z'&&e.shiftKey)){e.preventDefault();histRehacer();}
  });
  setTimeout(mirar,800);
})();
