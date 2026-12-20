(function(){
  const GRUPO_DE={panel:'gestion',analisis:'gestion',solucion:'gestion',produccion:'operacion',ingredientes:'operacion',vitrina:'operacion',formulador:'formulacion',recetas:'formulacion',biblio:'formulacion',costos:'formulacion'};
  const nav=document.getElementById('tabs');
  function abrir(g){ nav.querySelectorAll('.gslot').forEach(x=>x.classList.toggle('abierto',x.dataset.grupo===g)); }
  window.abrirGrupo=abrir;
  nav.addEventListener('click',e=>{const b=e.target.closest('.gbtn');if(!b)return;e.stopPropagation();const pri=b.parentElement.querySelector('.tgrp button[data-tab]');if(pri)go(pri.dataset.tab);else abrir(b.dataset.grupo);},true);
  const G0=window.go;
  window.go=function(tab){ if(GRUPO_DE[tab]) abrir(GRUPO_DE[tab]); return G0.apply(this,arguments); };
  abrir(GRUPO_DE[ui.tab]||'gestion');
})();
