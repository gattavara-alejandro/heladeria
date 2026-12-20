/* 14 dic: vitrina tipo Pozzetti. Un sabor puede ocupar varios pozos (r.pozos, 1 por defecto).
   Ventas, producción y stock siguen siendo por sabor; cada pozo muestra su parte (se llena el primero y luego el siguiente). */
(function(){
const pozos=r=>r.enVitrina?Math.max(1,r.pozos|0):0;
window.vtAgregar=function(id){const r=S.recipes.find(x=>x.id===id);if(!r)return;
  if(r.enVitrina)r.pozos=pozos(r)+1;else{r.enVitrina=true;r.pozos=1;}
  if(typeof cur!=='undefined'&&cur&&cur.id===id){cur.enVitrina=r.enVitrina;cur.pozos=r.pozos;}save();render();};
window.vtQuitar=function(id){const r=S.recipes.find(x=>x.id===id);if(!r)return;
  if(pozos(r)>1)r.pozos=pozos(r)-1;else{r.enVitrina=false;delete r.pozos;}
  if(typeof cur!=='undefined'&&cur&&cur.id===id){cur.enVitrina=r.enVitrina;cur.pozos=r.pozos;}save();render();};
const base=viewVitrina;
viewVitrina=function(){
  let h=base();
  const vit=S.recipes.filter(r=>r.enVitrina);
  const ord={bad:0,warn:1,ok:2};
  const E=vit.map(r=>({r,e:gvVitrinaEstado(r)})).sort((x,y)=>ord[x.e.lvl]-ord[y.e.lvl]||x.r.name.localeCompare(y.r.name));
  const cap=Math.max(4,S.settings.tinaL*kgPerLitre()),kb=gvKgBola();
  const tubs=E.map(({r,e})=>{const n=pozos(r);let resto=e.kg==null?null:e.kg;const out=[];
    for(let i=0;i<n;i++){
      const kg=resto==null?null:(i===n-1?resto:Math.min(cap,resto));if(resto!=null)resto=Math.max(0,resto-kg);
      const pct=kg==null?0:Math.min(100,kg/cap*100);
      out.push(`<div class="op-tub"><button class="btn xs sec vt-x" onclick="vtQuitar('${r.id}')" title="Quitar">×</button><div class="cu"><i class="${e.lvl}" style="height:${pct.toFixed(0)}%"></i></div><div class="tx"><b class="vt-nm" title="${esc(r.name)}">${esc(r.name)}</b>
       <div class="big">${kg==null?'—':fmt(kg/kb,0)}<small>bolas</small>${n>1?`<span class="vt-pz">${i+1}/${n}</span>`:''}</div><div class="meta">${kg==null?'':fmt(kg,1)+' kg · '}${fmt(e.diario,0)}/día</div>
       <div class="st ${e.lvl}">${esc(e.txt)}${i===0&&e.lvl!=='ok'?`<button class="btn xs" onclick="gvPlanificar('${r.id}',${Math.max(1,Math.ceil(e.pM*kb*2*1.15*2)/2)})">Producir</button>`:''}</div></div></div>`);}
    return out.join('');}).join('');
  const a=h.indexOf('<div class="op-tubs">'),b=h.indexOf('<div style="margin-top:18px">');
  if(a>=0&&b>a)h=h.slice(0,a)+`<div class="op-tubs">${tubs}</div>\n  `+h.slice(b);
  /* el selector ofrece todos los sabores: elegir uno que ya está suma otro pozo */
  const todas=[...S.recipes].sort((x,y)=>x.name.localeCompare(y.name));
  if(todas.length)h=h.replace(/<div class="vt-add"><select[\s\S]*?<\/select><\/div>/,`<div class="vt-add"><select onchange="if(this.value)vtAgregar(this.value)"><option value="">＋ Agregar sabor</option>${todas.map(r=>`<option value="${r.id}">${esc(r.name)}${r.enVitrina?' ('+pozos(r)+')':''}</option>`).join('')}</select></div>`);
  return h;};
/* el "Quitar" de la tabla de alérgenos y de Recetas saca el sabor entero */
})();
