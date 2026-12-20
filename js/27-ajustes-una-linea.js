/* Una linea con lo que hay puesto, para ver los ajustes sin desplegarlos */
function resumenAjustes(){
  try{const pr=cur.profile||{};
    const t=(cur.temp!=null?fmt(cur.temp,cur.temp%1?1:0)+' °C':'');
    const L=['temporada','clima','cuerpo','textura'].map(k=>{const c=CRITERIA.find(x=>x.k===k);if(!c)return '';
      const v=pr[k];if(v==='manual')return 'Manual';const o=c.opts.find(x=>x.v===v);return o?o.l:'';}).filter(Boolean);
    return esc(L.join(' · '));}catch(e){return '';}
}
(function(){const PC=window.pintarCriterios;if(typeof PC!=='function')return;
  window.pintarCriterios=function(){const r=PC.apply(this,arguments);const el=document.getElementById('ajResumen');if(el)el.innerHTML=resumenAjustes();return r;};})();
