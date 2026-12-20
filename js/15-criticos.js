/* Criticos no entra en la lista de recuadros movibles de su columna:
   asi siempre queda el primero, arriba, y nadie lo puede desplazar. */
(function(){
  if(typeof panelesDe!=='function')return;
  var _pd=panelesDe;
  panelesDe=function(col){return _pd(col).filter(function(p){return p.dataset.p!=='criticos'&&p.dataset.p!=='componer';});};
})();

/* Los avisos ya no se van solos: quedan en el centro hasta pulsar la X. */
(function(){
  if(typeof toast!=='function')return;
  function cerrarAviso(){var t=document.getElementById('toast');if(t)t.classList.remove('show');}
  toast=function(m){
    var t=document.getElementById('toast');if(!t)return;
    try{clearTimeout(toastT);}catch(e){}
    t.textContent='';
    var x=document.createElement('div');x.className='toast-txt';x.textContent=String(m);
    var b=document.createElement('button');b.className='toast-x';b.type='button';b.title='Cerrar';b.textContent='\u00d7';
    b.onclick=function(e){e.stopPropagation();cerrarAviso();};
    t.appendChild(x);t.appendChild(b);
    t.onclick=null;t.onmouseenter=null;t.onmouseleave=null;
    t.classList.add('show');
  };
  addEventListener('keydown',function(e){if(e.key==='Escape')cerrarAviso();});
})();
