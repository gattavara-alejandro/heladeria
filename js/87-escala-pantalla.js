/* Las reglas @media se escriben en pixeles de la pantalla de diseño: al
   achicar, cada ancho se multiplica por la escala para que la pagina
   elija la misma maquetacion que a 1840 px. */
(function(){
  const orig=new WeakMap();
  function recorrer(reglas,z){
    for(const r of reglas){
      if(r.media&&r.cssRules&&typeof CSSMediaRule!=='undefined'&&r instanceof CSSMediaRule){
        if(!orig.has(r))orig.set(r,r.media.mediaText);
        const t=orig.get(r);
        const n=z===1?t:t.replace(/((?:min|max)-width\s*:\s*)([\d.]+)px/g,(m,a,v)=>a+(+v*z).toFixed(2)+'px');
        if(r.media.mediaText!==n)r.media.mediaText=n;
      }
      if(r.cssRules)recorrer(r.cssRules,z);
    }
  }
  function medias(z){for(const sh of document.styleSheets){try{recorrer(sh.cssRules,z);}catch(e){}}}
  let ocupado=false;
  function ajustar(forzar){
    if(ocupado)return;
    const z=window.__zCalc();
    if(!forzar&&z===window.__zv)return;
    window.__zAplicar(z);medias(z);
    ocupado=true;
    try{if(typeof render==='function')render();}catch(e){}
    try{dispatchEvent(new Event('resize'));}catch(e){}
    ocupado=false;
  }
  addEventListener('resize',()=>ajustar(false));
  medias(window.__zv||1);
  if((window.__zv||1)!==1)ajustar(true);
})();
