/* 20 dic: el sistema se dibuja SIEMPRE como en una pantalla de 1840 px y
   se achica entero para caber (como el zoom del navegador), sin que nadie
   tenga que tocar el zoom. De 1150 a 1840 px escala entre 0,68 y 1. */
(function(){
  const D=1840,MIN=.68;
  window.__zCalc=()=>{const w=innerWidth;return (w>=D||w<1150)?1:Math.max(MIN,Math.round(w/D*1000)/1000);};
  window.__zAplicar=z=>{window.__zv=z;const h=document.documentElement;h.style.zoom=z===1?'':String(z);h.style.setProperty('--zv',String(z));};
  window.__zAplicar(window.__zCalc());
})();
