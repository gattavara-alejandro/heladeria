/* Ancho del menú fijo: no depende de la barra de desplazamiento de cada página */
(function(){const nav=document.getElementById('tabs');
  function fija(){const b=document.querySelector('.topbar .brand'),r=document.querySelector('.topbar .right');if(!b||!r)return;
    const cs=getComputedStyle(nav),bar=getComputedStyle(document.querySelector('.topbar'));
    const z=window.__zv||1;const w=window.innerWidth/z-20-parseFloat(bar.paddingLeft)-parseFloat(bar.paddingRight)-b.getBoundingClientRect().width/z-r.getBoundingClientRect().width/z-parseFloat(cs.marginLeft)-parseFloat(cs.marginRight)-4;
    nav.style.flex='0 0 auto';nav.style.width=Math.max(300,Math.floor(w))+'px';}
  window.addEventListener('resize',fija);const G0=window.go;window.go=function(){const x=G0.apply(this,arguments);fija();return x;};fija();
})();
