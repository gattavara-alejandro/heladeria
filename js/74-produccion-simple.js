/* Producción en el orden de trabajo: 1 Planificar · 2 Pesar y producir (Hoja de pesada → ✓ Hecho) · Hechos.
   Mismos ids y acciones de antes (pRec, pQty, pMode, pDate, prod-add, prod-done, prod-del, prod-tanda, print-sheet). */
(function(){
const dm=d=>d.slice(8)+'/'+d.slice(5,7);
function sheetInline(p){let h=prodSheetHTML(p);if(!h)return '';
  return h.replace(/<span class="h-actions">[\s\S]*?<\/span>/,`<span class="h-actions" style="display:inline-flex;gap:8px"><button class="btn sm prod-pesada" data-action="print-sheet" data-id="${p.id}">🖨 Imprimir</button><button class="btn sm sec" data-ps-cerrar="1">Cerrar</button></span>`);}
viewProd=function(){
  const hoy=gvHoy(),man=gvMas(hoy,1),st=S.settings,kpl=kgPerLitre(),mf=mermaFactor();
  const plan=S.prod.filter(p=>p.status==='plan').sort((a,b)=>a.date.localeCompare(b.date));
  const hechos=S.prod.filter(p=>p.status==='hecho').sort((a,b)=>b.date.localeCompare(a.date)||(b.doneAt||0)-(a.doneAt||0));
  const hechosHoy=hechos.filter(p=>p.date===hoy);
  const disp=Object.assign({},S.stock);const falta={};
  plan.forEach(p=>{const r=S.recipes.find(x=>x.id===p.recipeId);if(!r)return;const m=r.items.reduce((s,it)=>s+it.g,0)||1000;const F=[];
    r.items.forEach(it=>{if(!(it.g>0))return;const need=it.g/m*p.kg*mf;const hay=disp[it.id]||0;if(hay+1e-6<need)F.push((ing(it.id)||{}).n||it.id);disp[it.id]=Math.max(0,hay-need);});falta[p.id]=F;});
  const sug=gvHayDatos()?gvPlanManana().filter(x=>x.falta>0):[];
  const hoyL=[...hechosHoy,...plan.filter(p=>p.date<=hoy)];
  const kgHoy=hoyL.reduce((t,p)=>t+p.kg,0),kgMan=plan.filter(p=>p.date===man).reduce((t,p)=>t+p.kg,0);
  const cubHoy=kgHoy/kpl/st.tinaL;const costoHoy=hoyL.reduce((t,p)=>{const r=S.recipes.find(x=>x.id===p.recipeId);return t+(r?finishedCost(r)*p.kg:0);},0);
  const fl=d=>d<hoy?'<span class="f bad">Atrasado</span>':d===hoy?'<span class="f hoy">Hoy</span>':d===man?'<span class="f">Mañana</span>':`<span class="f">${dm(d)}</span>`;
  if(ui.psHoja&&!plan.some(p=>p.id===ui.psHoja))ui.psHoja=null;
  const lot=p=>{const r=S.recipes.find(x=>x.id===p.recipeId);const L=p.kg/kpl;const F=falta[p.id]||[];const ab=ui.psHoja===p.id;
    return `<div class="op-lot${ab?' ps-abierta':''}">${fl(p.date)}<div class="nm"><b>${esc(r?r.name:'(receta borrada)')}</b>${F.length?`<span class="bad">Falta ${esc(F.slice(0,3).join(', '))}${F.length>3?'…':''}</span>`:`<span class="ok">✓ ingredientes</span>`}</div>
      <div class="v"><b>${fmt(p.kg,1)}</b><span>kg mezcla</span></div><div class="v c"><b>${fmt(L/st.tinaL,1)}</b><span>cubetas</span></div><div class="v c"><b>${r?money(finishedCost(r)*p.kg,0):'—'}</b><span>costo</span></div>
      <div class="acc">${r?`<button class="btn sm prod-pesada" data-action="prod-sheet" data-id="${p.id}">🖨 Hoja de pesada</button>`:''}${F.length?`<button class="btn xs sec" data-action="go" data-tab="ingredientes">Reponer</button>`:''}<button class="btn sm hecho" data-action="prod-done" data-id="${p.id}">✓ Hecho</button><button class="btn xs danger ps-x" data-action="prod-del" data-id="${p.id}" title="Borrar">×</button></div></div>
      ${ab&&r?`<div class="ps-hoja">${sheetInline(p)}</div>`:''}`;};
  const hecho=p=>{const r=S.recipes.find(x=>x.id===p.recipeId);const L=p.kg/kpl;
    return `<div class="op-lot"><span class="f">${p.date===hoy?'Hoy':dm(p.date)}</span><div class="nm"><b>${esc(r?r.name:'(receta borrada)')}</b></div>
      <div class="v"><b>${fmt(p.kg,1)}</b><span>kg mezcla</span></div><div class="v c"><b>${fmt(L/st.tinaL,1)}</b><span>cubetas</span></div><div class="v c"><b>${r?money(finishedCost(r)*p.kg,0):'—'}</b><span>costo</span></div>
      <div class="acc"><button class="btn xs sec" data-action="prod-tanda" data-id="${p.id}">Tanda${p.tanda?' ✓':''}</button><button class="btn xs danger ps-x" data-action="prod-del" data-id="${p.id}" title="Borrar">×</button></div></div>`;};
  const sugH=sug.map(x=>`<div class="op-lot"><span class="f">Mañana</span><div class="nm"><b>${esc(x.r.name)}</b><span style="color:var(--muted,#b6b6c0)">≈ ${fmt(x.pron,0)} bolas · vitrina ${fmt(x.stock,1)} kg</span></div><div class="v"><b>${fmt(x.falta,1)}</b><span>kg mezcla</span></div><div class="v c"><b>${fmt(x.falta/kpl/st.tinaL,1)}</b><span>cubetas</span></div><div class="acc"><button class="btn xs" onclick="gvPlanificar('${x.r.id}',${x.falta})">Planificar</button></div></div>`).join('');
  const low=lowStock();const nH=ui.psHechosTodos?hechos.length:Math.min(5,hechos.length);
  const pre=ui.prodPre&&S.recipes.some(r=>r.id===ui.prodPre)?ui.prodPre:null;
  return `<div class="ps-page"><div class="page-head gv-head"><h1>Producción</h1>${gvBotonDemo()}</div>
  <div class="gx-kpis">
    <div class="gx-kpi"><b>${fmt(kgHoy,1)} kg</b><span>Hoy · ${(n=>n+(n===1?' lote':' lotes'))(hoyL.length)}</span></div>
    <div class="gx-kpi"><b>${fmt(cubHoy,1)}</b><span>Cubetas hoy</span></div>
    <div class="gx-kpi"><b>${money(costoHoy,0)}</b><span>Costo de hoy</span></div>
    <div class="gx-kpi"><b>${fmt(kgMan+sug.reduce((t,x)=>t+x.falta,0),1)} kg</b><span>Mañana</span></div>
  </div>
  <div class="gv-grid" style="margin-bottom:14px">
   <div class="gv-card full"><h3><span class="ps-n">1</span>Planificar<span class="sp"></span>${sug.length>1?`<button class="btn xs" onclick="gvPlanificarTodo()">Planificar todo lo sugerido</button>`:''}</h3>
    <div class="ps-plan">
      <div class="field rec"><label>Receta</label><select id="pRec">${S.recipes.map(r=>`<option value="${r.id}" ${pre===r.id?'selected':''}>${esc(r.name)}</option>`).join('')}</select></div>
      <div class="field"><label>Cantidad</label><input type="number" id="pQty" step="0.5" min="0.5" value="5"></div>
      <div class="field por"><label>En</label><select id="pMode"><option value="kg">kg de mezcla</option><option value="l">litros de helado</option><option value="cub">cubetas de ${st.tinaL} L</option></select></div>
      <div class="field fe"><label>Para el día</label><input type="date" id="pDate" value="${hoy}"></div>
      <div class="field"><label>&nbsp;</label><button class="btn ps-go" data-action="prod-add" ${S.recipes.length?'':'disabled'}>Planificar</button></div>
    </div>
    ${sug.length?`<div class="ps-sug"><div class="op-lots">${sugH}</div></div>`:''}
   </div>
   <div class="gv-card full"><h3><span class="ps-n">2</span>Pesar y producir</h3>
    <div class="op-lots">${plan.map(lot).join('')||'<div class="gv-vacio">Nada planificado</div>'}</div></div>
   ${low.length?`<div class="gv-card full"><h3>Falta comprar</h3><table class="t"><thead><tr><th>Ingrediente</th><th class="num">Falta kg</th><th class="num">Costo aprox.</th></tr></thead><tbody>${low.map(x=>`<tr><td>${esc(x.n)}</td><td class="num">${fmt(x.need-x.stock,2)}</td><td class="num">${money((x.need-x.stock)*((ing(x.id)||{}).price||0),0)}</td></tr>`).join('')}</tbody></table><div style="margin-top:8px"><button class="btn xs sec" data-action="go" data-tab="ingredientes">Ir a Inventario</button></div></div>`:''}
   ${hechos.length?`<div class="gv-card full ps-hechos"><h3>Hechos<span class="sp"></span></h3><div class="op-lots">${hechos.slice(0,nH).map(hecho).join('')}</div>${hechos.length>5?`<div class="ps-mas"><button class="btn xs sec" data-ps-todos="1">${ui.psHechosTodos?'Ver menos':'Ver todos ('+hechos.length+')'}</button></div>`:''}</div>`:''}
  </div>
  <div id="sheet"></div>
  <div id="tanda"></div></div>`;};
document.addEventListener('click',e=>{
  const pg=e.target.closest('.ps-page');if(!pg)return;
  const hs=e.target.closest('[data-action="prod-sheet"]');
  if(hs){e.stopPropagation();e.preventDefault();ui.psHoja=ui.psHoja===hs.dataset.id?null:hs.dataset.id;const y=scrollY;render();scrollTo(0,y);return;}
  if(e.target.closest('[data-ps-cerrar]')){e.stopPropagation();ui.psHoja=null;const y=scrollY;render();scrollTo(0,y);return;}
  if(e.target.closest('[data-ps-todos]')){e.stopPropagation();ui.psHechosTodos=!ui.psHechosTodos;const y=scrollY;render();scrollTo(0,y);return;}
},true);
})();
