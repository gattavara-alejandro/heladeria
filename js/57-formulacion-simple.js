/* FORMULACIÓN (12 dic). Recetas = ¿cómo está cada receta? Una tabla: vitrina, costo, ganancia, ventas, estado.
   Biblioteca = sin párrafos de explicación. */
const _rxOrig=viewRecetas;
viewRecetas=function(){
  const q=(ui.recQ||'').toLowerCase().trim();const st=S.settings;
  const list=S.recipes.filter(r=>recetaCoincide(r,q)&&(!ui.recType||r.type===ui.recType)&&(!ui.recTemp||temporadaDe(r)===ui.recTemp)&&(!ui.recSabor||saborDe(r)===ui.recSabor));
  const A=gvAgg(28);gvCuad(A.L);const V={};A.L.forEach(x=>V[x.r.id]=x);
  const F=list.map(r=>{const e=economiaDe(r);const fr=fueraDeRango(r);const sin=ingsSinPrecio(r).filter(n=>!/^agua$/i.test(n));
    return {r,e,g:gvEco(r).gan,bad:fr.filter(L=>L.st==='bad').length,warn:fr.filter(L=>L.st!=='bad').length,fr,sin,v:V[r.id]};});
  const k=ui.recSort||'nombre',dir=ui.recDir||1;
  const val={nombre:x=>x.r.name.toLowerCase(),fam:x=>TYPES[x.r.type].n,vit:x=>x.r.enVitrina?0:1,kg:x=>x.e.mezclaKg,bola:x=>x.e.bola,gan:x=>x.g,bd:x=>x.v?x.v.bd:-1,est:x=>-(x.bad*10+x.warn+(x.sin.length?5:0))};
  F.sort((a,b)=>{const x=val[k](a),y=val[k](b);return (x<y?-1:x>y?1:0)*dir||a.r.name.localeCompare(b.r.name);});
  const th=(key,t,cls)=>`<th class="s${k===key?' on':''}${cls?' '+cls:''}" onclick="ui.recDir=(ui.recSort==='${key}'?-(ui.recDir||1):1);ui.recSort='${key}';render()">${t}${k===key?(dir>0?' ↑':' ↓'):''}</th>`;
  const sabores=[...new Set(S.recipes.map(saborDe))].sort();
  const nVit=S.recipes.filter(r=>r.enVitrina).length;const todos=S.recipes.map(r=>fueraDeRango(r).filter(L=>L.st==='bad').length);
  const nMal=todos.filter(n=>n>0).length;const nSin=S.recipes.filter(r=>ingsSinPrecio(r).some(n=>!/^agua$/i.test(n))).length;
  const est=x=>x.bad?`<span class="mal" title="${esc(x.fr.filter(L=>L.st==='bad').map(L=>L.n+' '+L.msg).join(' · '))}">✕ ${x.bad} fuera</span>`:x.warn?`<span class="justo" title="${esc(x.fr.map(L=>L.n+' '+L.msg).join(' · '))}">${x.warn} al límite</span>`:'<span class="bien">✓</span>';
  return `<div class="page-head gv-head"><h1>Recetas</h1><span style="display:inline-flex;gap:8px"><button class="btn xs sec" data-action="export-recipes">⬇ Exportar</button><label class="btn xs sec" style="cursor:pointer">⬆ Importar<input type="file" accept="application/json" id="impRec" class="hidden"></label><button class="btn xs" data-action="new-recipe">＋ Nueva</button></span></div>
  <div class="gx-kpis">
    <div class="gx-kpi"><b>${S.recipes.length}</b><span>Recetas</span></div>
    <div class="gx-kpi"><b>${nVit}</b><span>En vitrina</span></div>
    <div class="gx-kpi"><b style="color:${nMal?'var(--red,#ff4a36)':'inherit'}">${nMal}</b><span>Fuera de rango</span></div>
    <div class="gx-kpi"><b style="color:${nSin?'var(--amber,#ffad14)':'inherit'}">${nSin}</b><span>Con ingredientes sin precio</span></div>
  </div>
  <div class="gv-card"><h3><input id="recQ" class="op-q" placeholder="Buscar…" value="${esc(ui.recQ||'')}">
    <select id="recType" class="op-q"><option value="">Familia</option>${Object.entries(TYPES).map(([k2,t])=>`<option value="${k2}" ${ui.recType===k2?'selected':''}>${esc(t.n.replace(/\s*\(.*\)/,''))}</option>`).join('')}</select>
    <select id="recTemp" class="op-q"><option value="">Temporada</option>${TEMPORADAS.map(t=>`<option value="${t.k}" ${ui.recTemp===t.k?'selected':''}>${t.ic} ${esc(t.n)}</option>`).join('')}</select>
    <select id="recSabor" class="op-q"><option value="">Sabor</option>${sabores.map(x=>`<option ${ui.recSabor===x?'selected':''}>${esc(x)}</option>`).join('')}</select>
    <span class="sp"></span>${list.length} de ${S.recipes.length}</h3>
  <table class="gv-rk op-cov rx-tab"><thead><tr>${th('nombre','Receta')}${th('fam','Familia')}${th('vit','Vitrina')}<th>Temporada</th>${th('kg','Mezcla/kg')}${th('bola','Bola')}${th('gan','Ganas/bola')}${th('bd','Bolas/día')}<th></th>${th('est','Estado')}<th></th></tr></thead><tbody>
  ${F.map(x=>{const r=x.r;return `<tr><td class="nm" data-action="open" data-id="${r.id}" title="${esc(r.name)}">${esc(r.name)}${isVegan(allItemsOf(r))?' 🌱':''}</td>
    <td style="text-align:left;font-weight:400">${esc(TYPES[r.type].n.replace(/\s*\(.*\)/,'').replace(/^Helado de (\w)/,(m,c)=>c.toUpperCase()))}</td>
    <td style="text-align:center"><button class="vit${r.enVitrina?' on':''}" data-action="vitrina" data-id="${r.id}">${r.enVitrina?'✓':''}</button></td>
    <td><select data-action="set-temp" data-id="${r.id}">${TEMPORADAS.map(t=>`<option value="${t.k}" ${temporadaDe(r)===t.k?'selected':''}>${t.ic} ${esc(t.n)}</option>`).join('')}</select></td>
    <td>${money(x.e.mezclaKg)}</td><td>${money(x.e.bola)}</td><td class="${x.g<=0?'mal':''}">${money(x.g)}</td>
    <td>${x.v?fmt(x.v.bd,1):'—'}</td><td>${x.v?`<span class="gv-q ${x.v.q}">${GV_Q[x.v.q]}</span>`:''}</td>
    <td style="text-align:left">${est(x)}${x.sin.length?` <span class="justo" title="${esc(x.sin.join(', '))}">· ${x.sin.length} sin precio</span>`:''}</td>
    <td class="acc"><button class="btn xs" data-action="open" data-id="${r.id}">Abrir</button><button class="btn xs sec" data-action="dup" data-id="${r.id}" title="Duplicar">⧉</button><button class="btn xs sec" data-action="ficha" data-id="${r.id}">🖨</button><button class="btn xs sec" data-action="del-recipe" data-id="${r.id}">×</button></td></tr>`;}).join('')}
  </tbody></table></div>`;};
/* Biblioteca: fuera los párrafos de explicación; queda el contenido */
const _bibOrig=viewBiblio;
viewBiblio=function(){let h=_bibOrig();
  h=h.replace(/(<div class="page-head"><div><h1>Biblioteca<\/h1>)<p>[\s\S]*?<\/p>/,'$1');
  h=h.replace(/(<div class="leyes-hd"><h2>Las ocho claves<\/h2>)\s*<p>[\s\S]*?<\/p>/,'$1');
  h=h.replace(/<p class="leyes-pie">[\s\S]*?<\/p>/,'');
  h=h.replace(/(<div class="curso-intro">\s*<h2>[^<]*<\/h2>)\s*<p>[\s\S]*?<\/p>/,'$1');
  h=h.replace('<span class="small muted">o déjalo vacío y lee el curso en orden</span>','');
  return h;};
(function(){ if(['recetas','biblio'].includes(ui.tab)) render(); })();
