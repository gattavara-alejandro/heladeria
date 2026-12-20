/* GESTIÓN simplificada (12 dic): Panel = ¿cómo estoy hoy?, Análisis = ¿por qué?, Solución = ¿qué hago? */
function gxResumen(){const A=alertas();const bad=A.filter(x=>x.lvl==='bad').length,warn=A.length-bad;return {A,bad,warn,lvl:bad?'bad':warn?'warn':'ok'};}
function viewPanel(){
  const recs=S.recipes, vit=recs.filter(r=>r.enVitrina), plan=S.prod.filter(p=>p.status==='plan');
  const avgCost=recs.length?recs.reduce((t,r)=>t+recipeCost(r.items),0)/recs.length:null;
  const eco=vit.map(economiaDe).filter(e=>e.margen!=null);
  const margen=eco.length?eco.reduce((t,e)=>t+e.margen,0)/eco.length:null;
  const R=gxResumen();
  const txt=R.lvl==='ok'?'Todo en orden':[R.bad?R.bad+' urgente'+(R.bad>1?'s':''):'',R.warn?R.warn+' aviso'+(R.warn>1?'s':''):''].filter(Boolean).join(' · ');
  return `<div class="page-head"><div><h1>${esc(S.settings.nombre)}</h1></div></div>
  <div class="gx-kpis">
    <div class="gx-kpi"><b>${avgCost!=null?money(avgCost):'—'}</b><span>Costo medio por kg</span></div>
    <div class="gx-kpi"><b>${margen!=null?money(margen):'—'}</b><span>Ganas por bola</span></div>
    <div class="gx-kpi"><b>${vit.length}</b><span>Sabores en vitrina</span></div>
    <div class="gx-kpi"><b>${plan.length}</b><span>Producciones planificadas</span></div>
  </div>
  <div class="gx-sem"><span class="luz ${R.lvl}"></span><div class="tx">${txt}</div>${R.A.length?`<button class="btn" data-action="go" data-tab="solucion">Solución</button>`:''}</div>`;
}
function viewAnalisis(){
  const st=S.settings, recs=S.recipes;
  const filas=recs.map(r=>({r,e:economiaDe(r)}));
  filas.sort((a,b)=>{const x=a.e.margen,y=b.e.margen;if(x==null&&y==null)return a.r.name.localeCompare(b.r.name);if(x==null)return 1;if(y==null)return -1;return x-y;});
  const abierta=ui.anaOpen;
  const clase=e=>e.margen==null?'':e.margen<=0?'mal':(e.foodCostReal>st.foodCost?'justo':'bien');
  const det=r=>{const m=r.items.reduce((t,it)=>t+it.g,0)||1000;
    const L=r.items.map(it=>{const I=ing(it.id)||{};const c=it.g/m*(I.price||0);return {n:I.n||it.id,g:it.g,c,sin:!(I.price>0)};}).sort((a,b)=>b.c-a.c);
    const tot=L.reduce((t,x)=>t+x.c,0)||1,max=L[0]?L[0].c||1:1;
    return `<table class="gx-des"><tbody>${L.map(x=>`<tr><td>${esc(x.n)}</td><td class="n">${fmt(x.g,0)} g</td><td class="n${x.sin?' mal':''}">${x.sin?'0':money(x.c)}</td><td class="n">${fmt(x.c/tot*100,0)} %</td><td style="width:32%"><span class="bar" style="width:${(x.c/max*100).toFixed(1)}%"></span></td></tr>`).join('')}</tbody></table>
      <div style="margin-top:10px"><button class="btn xs" data-action="open" data-id="${r.id}">Abrir en el formulador</button></div>`;};
  return `<div class="page-head"><div><h1>Análisis</h1></div></div>
  ${recs.length?`<div class="card"><table class="gx-tab"><thead><tr><th>Sabor</th><th class="n">Mezcla /kg</th><th class="n">Bola</th><th class="n">Precio</th><th class="n">Ganas</th><th class="n">Food cost</th></tr></thead><tbody>
    ${filas.map(({r,e})=>{const ab=abierta===r.id;return `<tr class="fila${ab?' abierta':''}" onclick="ui.anaOpen=ui.anaOpen==='${r.id}'?null:'${r.id}';render()">
      <td><span class="chev">${ab?'▾':'▸'}</span><b>${esc(r.name)}</b></td><td class="n">${money(e.mezclaKg)}</td><td class="n">${money(e.bola)}</td><td class="n">${e.pvp!=null?money(e.pvp):'—'}</td>
      <td class="n ${clase(e)}">${e.margen!=null?money(e.margen):'—'}</td><td class="n ${e.foodCostReal!=null&&e.foodCostReal>st.foodCost?'justo':''}">${e.foodCostReal!=null?fmt(e.foodCostReal,0)+' %':'—'}</td></tr>
      ${ab?`<tr class="det"><td colspan="6">${det(r)}</td></tr>`:''}`;}).join('')}
  </tbody></table></div>`:`<div class="empty">—</div>`}`;
}
function viewSolucion(){
  const R=gxResumen();
  const acc=x=>{const b=[];const T=x.t||'';
    if(x.tab==='produccion') b.push(`<button class="btn xs" data-action="go" data-tab="produccion">Ir a producción</button>`);
    if(/^Falta /.test(T)) b.push(`<button class="btn xs" data-action="go" data-tab="ingredientes">Reponer</button>`);
    if(/no deja nada|va justo/.test(T)){ if(x.rid) b.push(`<button class="btn xs" data-action="open" data-id="${x.rid}">Reformular</button>`); b.push(`<button class="btn xs sec" data-action="go" data-tab="ajustes">Ajustar precio</button>`); }
    if(/el coste no es real/.test(T)) b.push(`<button class="btn xs" data-action="go" data-tab="ingredientes">Poner precios</button>`);
    if(/fuera de rango/.test(T)&&x.rid) b.push(`<button class="btn xs" data-action="open" data-id="${x.rid}">Reformular</button>`);
    if(!b.length) b.push(`<button class="btn xs" data-action="go" data-tab="${x.tab}">Ir</button>`);
    return b.join('');};
  return `<div class="page-head"><div><h1>Solución</h1></div></div>
  <div class="gx-list">${R.A.length?R.A.map(x=>`<div class="gx-it ${x.lvl}"><div class="tx"><b>${esc(x.t)}</b><span>${esc(x.d)}</span></div><div class="acc">${acc(x)}</div></div>`).join('')
    :`<div class="gx-it ok"><div class="tx"><b>Todo en orden</b></div></div>`}</div>`;
}
(function(){ if(['panel','analisis','solucion'].includes(ui.tab)) render(); })();
