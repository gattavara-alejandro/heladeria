/* La primera vez con esta version, Tus ajustes se abre (si estaba plegado). */
(function(){try{if(!S.settings.ajustesV16){S.settings.ajustesV16=1;S.settings.panels=S.settings.panels||{};S.settings.panels.ajustes=false;save();
  const p=document.querySelector('.pnl[data-p="ajustes"]');if(p)p.classList.remove('closed');}}catch(e){}})();
