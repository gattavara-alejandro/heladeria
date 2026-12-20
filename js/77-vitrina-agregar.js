/* 14 dic: agregar y quitar sabores desde la propia Vitrina (antes solo desde Recetas o al fondo de la página). */
(function(){
const base=viewVitrina;
window.vtAgregar=function(id){const r=S.recipes.find(x=>x.id===id);if(!r)return;r.enVitrina=true;if(typeof cur!=='undefined'&&cur&&cur.id===id)cur.enVitrina=true;save();render();};
viewVitrina=function(){
  let h=base();
  const otras=S.recipes.filter(r=>!r.enVitrina).sort((a,b)=>a.name.localeCompare(b.name));
  const sel=S.recipes.length
    ?`<div class="vt-add"><select onchange="if(this.value)vtAgregar(this.value)" ${otras.length?'':'disabled'}><option value="">＋ Agregar sabor</option>${otras.map(r=>`<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select></div>`
    :`<div class="vt-add"><select disabled><option>＋ Agregar sabor</option></select><button class="btn sm" data-action="go" data-tab="recetas">Recetas</button></div>`;
  h=h.replace(/(<div class="gx-kpis">[\s\S]*?<\/div>\s*<\/div>)/,'$1'+sel);
  /* × en cada cubeta */
  h=h.replace(/<div class="op-tub">([\s\S]*?)<b title="([^"]*)">/g,(m,a,t)=>{const r=S.recipes.find(x=>x.enVitrina&&esc(x.name)===t);return r?`<div class="op-tub"><button class="btn xs sec vt-x" data-action="vitrina" data-id="${r.id}" title="Quitar">×</button>${a}<b title="${t}">`:m;});
  /* la lista de abajo ya no hace falta */
  h=h.replace(/<div class="card"><h2>Añadir a la vitrina<\/h2>[\s\S]*?<\/div><\/div>/,'');
  return h;};
})();
