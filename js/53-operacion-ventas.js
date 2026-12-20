/* OPERACIÓN conectada a ventas (12 dic).
   Producción = ¿qué hago hoy en el obrador?  Inventario = ¿qué me falta y cuánto me dura?
   Vitrina = ¿cuánto me queda de cada sabor? */
/* kg de helado en vitrina estimados: lotes hechos en los últimos 10 días menos lo vendido y tirado desde el primero */
function gvStockVit(rid){const hoy=gvHoy(),kb=gvKgBola();const ini=gvMas(hoy,-45);
  const prods=S.prod.filter(p=>p.recipeId===rid&&p.status==='hecho'&&p.date>=ini&&p.date<=hoy);if(!prods.length)return null;
  const P={},V={};prods.forEach(p=>P[p.date]=(P[p.date]||0)+p.kg);
  S.ventas.forEach(v=>{if(v.rid===rid&&v.d>=ini&&v.d<=hoy)V[v.d]=(V[v.d]||0)+(v.b||0)*kb+(v.m||0);});
  let d=prods.map(p=>p.date).sort()[0],bal=0;for(let k=0;k<60&&d<=hoy;k++,d=gvMas(d,1)){bal+=P[d]||0;bal=Math.max(0,bal-(V[d]||0));}
  return bal;}
/* bolas esperadas un día concreto (media de los 4 mismos días de la semana; si no hay, media diaria) */
function gvPron(rid,d){let t=0,n=0;for(let k=1;k<=4;k++){const v=gvReg(gvMas(d,-7*k),rid);if(v){t+=v.b||0;n++;}}
  if(n)return t/4;const A=S.ventas.filter(v=>v.rid===rid&&v.d>=gvMas(gvHoy(),-28));return A.reduce((s,v)=>s+(v.b||0),0)/28;}
/* consumo diario de cada ingrediente según lo que se vende (28 días) */
function gvConsumo(){const kb=gvKgBola();const ini=gvMas(gvHoy(),-28);const kgR={};
  S.ventas.filter(v=>v.d>=ini&&v.d<gvHoy()).forEach(v=>{kgR[v.rid]=(kgR[v.rid]||0)+(v.b||0)*kb+(v.m||0);});
  const mf=typeof mermaFactor==='function'?mermaFactor():1;const out={};
  Object.entries(kgR).forEach(([rid,kg])=>{const r=S.recipes.find(x=>x.id===rid);if(!r)return;const m=r.items.reduce((s,it)=>s+it.g,0)||1000;
    r.items.forEach(it=>{if(it.g>0)out[it.id]=(out[it.id]||0)+it.g/m*kg*mf/28;});});
  return out;}
/* plan de mañana: lo que queda en vitrina menos lo que falta vender hoy, contra lo que se venderá mañana */
gvPlanManana=function(){const hoy=gvHoy(),man=gvMas(hoy,1),kb=gvKgBola();const A=gvAgg(28);
  return A.L.map(x=>{const rid=x.r.id;const pron=gvPron(rid,man)||x.bd;const vH=gvReg(hoy,rid);
    const restaHoy=Math.max(0,gvPron(rid,hoy)-(vH?vH.b:0))*kb;const sv=gvStockVit(rid);const stock=Math.max(0,(sv||0)-restaHoy);
    const kgNec=pron*kb*1.15;const yaPlan=S.prod.filter(p=>p.recipeId===rid&&p.status==='plan'&&p.date<=man).reduce((t,p)=>t+p.kg,0);
    let falta=kgNec-stock;falta=falta>0.25?Math.ceil(falta*2)/2:0;
    return {r:x.r,pron,kgNec,stock,yaPlan,falta:Math.max(0,Math.ceil((falta-yaPlan)*2)/2),total:falta};}).sort((a,b)=>b.falta-a.falta||b.pron-a.pron);};
/* ---------- PRODUCCIÓN ---------- */
const _opProdOrig=viewProd;
viewProd=function(){
  const hoy=gvHoy(),man=gvMas(hoy,1),st=S.settings,kpl=kgPerLitre(),mf=mermaFactor();
  const plan=S.prod.filter(p=>p.status==='plan').sort((a,b)=>a.date.localeCompare(b.date));
  const hechosHoy=S.prod.filter(p=>p.status==='hecho'&&p.date===hoy);const cerca=[...hechosHoy,...plan.filter(p=>p.date<=man)];
  /* ingredientes: se reparte el stock por orden de fecha */
  const disp=Object.assign({},S.stock);const falta={};
  plan.forEach(p=>{const r=S.recipes.find(x=>x.id===p.recipeId);if(!r)return;const m=r.items.reduce((s,it)=>s+it.g,0)||1000;const F=[];
    r.items.forEach(it=>{if(!(it.g>0))return;const need=it.g/m*p.kg*mf;const hay=disp[it.id]||0;if(hay+1e-6<need)F.push((ing(it.id)||{}).n||it.id);disp[it.id]=Math.max(0,hay-need);});falta[p.id]=F;});
  const sug=gvHayDatos()?gvPlanManana().filter(x=>x.falta>0):[];
  const kgHoy=cerca.filter(p=>p.date<=hoy).reduce((t,p)=>t+p.kg,0),kgMan=cerca.filter(p=>p.date===man).reduce((t,p)=>t+p.kg,0);
  const cubHoy=kgHoy/kpl/st.tinaL;const costoHoy=cerca.filter(p=>p.date<=hoy).reduce((t,p)=>{const r=S.recipes.find(x=>x.id===p.recipeId);return t+(r?finishedCost(r)*p.kg:0);},0);
  const fl=d=>d<hoy?'<span class="f bad">Atrasado</span>':d===hoy?'<span class="f hoy">Hoy</span>':d===man?'<span class="f">Mañana</span>':`<span class="f">${d.slice(8)}/${d.slice(5,7)}</span>`;
  const lot=p=>{const r=S.recipes.find(x=>x.id===p.recipeId);const L=p.kg/kpl;const F=p.status==='hecho'?[]:(falta[p.id]||[]);
    return `<div class="op-lot">${fl(p.date)}<div class="nm"><b>${esc(r?r.name:'—')}</b>${p.status==='hecho'?`<span class="ok">✓ hecho</span>`:F.length?`<span class="bad">Falta ${esc(F.slice(0,3).join(', '))}${F.length>3?'…':''}</span>`:`<span class="ok">✓ ingredientes</span>`}</div>
      <div class="v"><b>${fmt(p.kg*mf,1)}</b><span>kg a pesar</span></div><div class="v c"><b>${fmt(L/st.tinaL,1)}</b><span>cubetas</span></div><div class="v c"><b>${r?money(finishedCost(r)*p.kg,0):'—'}</b><span>costo</span></div>
      <div class="acc">${r?`<button class="btn sm prod-pesada" data-action="prod-sheet" data-id="${p.id}">🖨 Hoja de pesada</button>`:''}${F.length?`<button class="btn xs sec" data-action="go" data-tab="ingredientes">Reponer</button>`:''}${p.status==='hecho'?'':`<button class="btn xs" data-action="prod-done" data-id="${p.id}">✓ Hecho</button>`}</div></div>`;};
  const sugH=sug.map(x=>`<div class="op-lot"><span class="f">Mañana</span><div class="nm"><b>${esc(x.r.name)}</b><span style="color:var(--muted,#b6b6c0)">≈ ${fmt(x.pron,0)} bolas · vitrina ${fmt(x.stock,1)} kg</span></div><div class="v"><b>${fmt(x.falta,1)}</b><span>kg mezcla</span></div><div class="v c"><b>${fmt(x.falta/kpl/st.tinaL,1)}</b><span>cubetas</span></div><div class="v c"></div><div class="acc"><button class="btn xs" onclick="gvPlanificar('${x.r.id}',${x.falta})">Planificar</button></div></div>`).join('');
  let orig=_opProdOrig().replace(/<div class="page-head"><div><h1>Producción<\/h1><p>[\s\S]*?<\/p><\/div><\/div>/,'').replace('<div id="sheet"></div>','');
  return `<div class="page-head gv-head"><h1>Producción</h1>${gvBotonDemo()}</div>
  <div class="gx-kpis">
    <div class="gx-kpi"><b>${fmt(kgHoy,1)} kg</b><span>Hoy · ${(n=>n+(n===1?' lote':' lotes'))(cerca.filter(p=>p.date<=hoy).length)}</span></div>
    <div class="gx-kpi"><b>${fmt(cubHoy,1)}</b><span>Cubetas hoy</span></div>
    <div class="gx-kpi"><b>${money(costoHoy,0)}</b><span>Costo de hoy</span></div>
    <div class="gx-kpi"><b>${fmt(kgMan+sug.reduce((t,x)=>t+x.falta,0),1)} kg</b><span>Mañana</span></div>
  </div>
  <div class="gv-grid" style="margin-bottom:14px">
    <div class="gv-card full"><h3>Hoy y mañana<span class="sp"></span>${sug.length?`<button class="btn xs" onclick="gvPlanificarTodo()">Planificar lo sugerido</button>`:''}</h3>
      <div class="op-lots">${cerca.map(lot).join('')}${sugH}${!cerca.length&&!sug.length?'<div class="gv-vacio">✓</div>':''}</div></div>
  </div>
  <div id="sheet"></div>
  ${orig}`;};
/* ---------- VITRINA ---------- */
const _opVitOrig=viewVitrina;
function gvVitrinaEstado(r){const kb=gvKgBola();const kg=gvStockVit(r.id);const hoy=gvHoy();
  const pH=gvPron(r.id,hoy),pM=gvPron(r.id,gvMas(hoy,1));const vHoy=gvReg(hoy,r.id);const restaHoy=Math.max(0,pH-(vHoy?vHoy.b:0));
  const bolas=kg==null?null:kg/kb;const diario=(pH+pM)/2||0;
  let lvl='ok',txt='';if(bolas==null){lvl='bad';txt='Sin lote';}
  else if(bolas<restaHoy){lvl='bad';txt='Se acaba hoy';}
  else if(bolas<restaHoy+pM){lvl='warn';txt='Se acaba mañana';}
  else {txt=diario?`${fmt(Math.floor(bolas/diario),0)} días`:'OK';}
  return {kg,bolas,diario,lvl,txt,pM};}
viewVitrina=function(){
  const vit=S.recipes.filter(r=>r.enVitrina).sort((a,b)=>a.name.localeCompare(b.name));
  const A=gvAgg(28);const c=gvCuad(A.L);const M={};A.L.forEach(x=>M[x.r.id]=x);
  const E=vit.map(r=>({r,e:gvVitrinaEstado(r),a:M[r.id]}));const ord={bad:0,warn:1,ok:2};E.sort((x,y)=>ord[x.e.lvl]-ord[y.e.lvl]||x.r.name.localeCompare(y.r.name));
  const tot=E.reduce((t,x)=>t+(x.e.kg||0),0);const nb=E.filter(x=>x.e.lvl==='bad').length,nw=E.filter(x=>x.e.lvl==='warn').length;
  const cap=st=>Math.max(4,S.settings.tinaL*kgPerLitre());
  const tubs=E.map(({r,e,a})=>{const pct=e.kg==null?0:Math.min(100,e.kg/cap()*100);return `<div class="op-tub"><div class="cu"><i class="${e.lvl}" style="height:${pct.toFixed(0)}%"></i></div><div class="tx"><b title="${esc(r.name)}">${esc(r.name)}</b>
     <div class="big">${e.bolas==null?'—':fmt(e.bolas,0)}<small>bolas</small></div><div class="meta">${e.kg==null?'':fmt(e.kg,1)+' kg · '}${fmt(e.diario,0)}/día${a?` · merma ${fmt(a.mPct,0)} %`:''}</div>
     <div class="st ${e.lvl}">${esc(e.txt)}${e.lvl!=='ok'?`<button class="btn xs" onclick="gvPlanificar('${r.id}',${Math.max(1,Math.ceil(e.pM*gvKgBola()*2*1.15*2)/2)})">Producir</button>`:(a&&a.q==='perro'?`<button class="btn xs sec" data-action="vitrina" data-id="${r.id}">Quitar</button>`:'')}</div></div></div>`;}).join('');
  const orig=_opVitOrig().replace(/<div class="page-head"><div><h1>Vitrina<\/h1><p>[\s\S]*?<\/p><\/div>/,'<div class="page-head"><div><h1 style="font-size:18px">Alérgenos y carta</h1></div>');
  return `<div class="page-head gv-head"><h1>Vitrina</h1>${gvBotonDemo()}</div>
  <div class="gx-kpis">
    <div class="gx-kpi"><b>${vit.length}</b><span>Sabores</span></div>
    <div class="gx-kpi"><b>${fmt(tot,1)} kg</b><span>Helado en vitrina</span></div>
    <div class="gx-kpi"><b style="color:${nb?'var(--red,#ff4a36)':'inherit'}">${nb}</b><span>Se acaban hoy</span></div>
    <div class="gx-kpi"><b style="color:${nw?'var(--amber,#ffad14)':'inherit'}">${nw}</b><span>Se acaban mañana</span></div>
  </div>
  ${vit.length?`<div class="op-tubs">${tubs}</div>`:''}
  <div style="margin-top:18px">${orig}</div>`;};
/* ---------- INVENTARIO ---------- */
const _opIngsOrig=viewIngs;
function gvKgTxt(v){return v<1?fmt(v*1000,0)+' g':fmt(v,v<10?1:0)+' kg';}
function gvStockSet(id,v){if(S.demoStock)delete S.demoStock[id];S.stock[id]=Math.max(0,parseFloat(String(v).replace(',','.'))||0);save();render();}
function gvRecibir(id,kg){S.stock[id]=(S.stock[id]||0)+kg;save();render();}
function gvRecibirTodo(){gvPedido().forEach(x=>{S.stock[x.id]=(S.stock[x.id]||0)+x.ped;});save();render();}
function gvPedido(){return gvCobertura().filter(x=>x.ped>0);}
function gvCobertura(){const C=gvConsumo();const need={};lowStock().forEach(x=>need[x.id]=x.need);
  S.prod.filter(p=>p.status==='plan').forEach(p=>{});
  const ids=new Set([...Object.keys(C),...Object.keys(need)]);
  return [...ids].map(id=>{const I=ing(id)||{};const st=S.stock[id]||0;const uso=C[id]||0;const nec=need[id]||0;
    const dias=uso>0?(st-nec)/uso:(st>=nec?Infinity:0);
    const objetivo=uso*14+nec;let ped=objetivo-st;ped=ped>0.05?Math.ceil(ped*(ped<2?10:1))/(ped<2?10:1):0;
    return {id,n:I.n||id,st,uso,nec,dias,ped,precio:I.price||0,lvl:dias<3?'bad':dias<7?'warn':'ok'};}).sort((a,b)=>a.dias-b.dias||b.uso-a.uso);}
viewIngs=function(){
  const q=(ui.ingQ||'').toLowerCase();const todos=ui.invTodos||!!q||!!ui.ingCat;
  const cov={};gvCobertura().forEach(x=>cov[x.id]=x);
  const usados=new Set();S.recipes.filter(r=>r.enVitrina).forEach(r=>r.items.forEach(it=>{if(it.g>0)usados.add(it.id);}));
  S.prod.filter(p=>p.status==='plan').forEach(p=>{const r=S.recipes.find(x=>x.id===p.recipeId);r&&r.items.forEach(it=>usados.add(it.id));});
  const cats=[...new Set(ings().map(i=>i.cat))].sort();
  let L=ings().filter(I=>todos?((!q||I.n.toLowerCase().includes(q))&&(!ui.ingCat||I.cat===ui.ingCat)):(cov[I.id]||usados.has(I.id)||(S.stock[I.id]||0)>0));
  L=L.map(I=>{const c=cov[I.id]||{st:S.stock[I.id]||0,uso:0,nec:0,dias:Infinity,ped:0,lvl:'ok'};return Object.assign({I},c);});
  const o={bad:0,warn:1,ok:2};L.sort((a,b)=>(a.uso||a.nec?0:1)-(b.uso||b.nec?0:1)||o[a.lvl]-o[b.lvl]||a.dias-b.dias||a.I.n.localeCompare(b.I.n));
  const ped=Object.values(cov).filter(x=>x.ped>0);const costoPed=ped.reduce((t,x)=>t+x.ped*x.precio,0);
  const valor=Object.entries(S.stock).reduce((t,[id,kg])=>t+(kg||0)*((ing(id)||{}).price||0),0);
  const C=Object.values(cov);const nb=C.filter(x=>x.lvl==='bad').length,nw=C.filter(x=>x.lvl==='warn').length;
  const e=ui.editIng;const mon=esc(S.settings.moneda);
  const fila=x=>{const I=x.I;const usa=x.uso||x.nec;const d=x.dias;
    return `<tr><td title="${esc(I.n)}">${esc(I.n)}</td>
    <td><input class="tx" value="${esc((S.ingOverrides[I.id]||{}).prov||'')}" data-prov="${I.id}" placeholder="—"></td>
    <td><input value="${I.price||0}" data-price="${I.id}" inputmode="decimal" class="${I.price?'':'sin'}"></td>
    <td><input value="${fmt(x.st,2)}" onchange="gvStockSet('${I.id}',this.value)"></td>
    <td>${x.uso?gvKgTxt(x.uso):'—'}</td>
    <td class="dias">${usa?`<span class="b ${x.lvl}" style="width:${(isFinite(d)?Math.max(0,Math.min(1,d/14)):1)*100}%"></span>`:''}</td>
    <td class="${!usa?'':x.lvl==='bad'?'mal':x.lvl==='warn'?'justo':'bien'}">${!usa?'—':isFinite(d)?fmt(Math.max(0,d),0):'∞'}</td>
    <td>${x.ped?'<b>'+gvKgTxt(x.ped)+'</b>':'—'}</td><td>${x.ped&&x.precio?money(x.ped*x.precio,0):'—'}</td>
    <td style="white-space:nowrap">${x.ped?`<button class="btn xs" onclick="gvRecibir('${I.id}',${x.ped})">Entró</button> `:''}${I.src==='u'?`<button class="btn xs sec" data-action="ing-edit" data-id="${I.id}">Editar</button>`:`<button class="btn xs sec" data-action="ing-dup" data-id="${I.id}">Duplicar</button>`}</td></tr>`;};
  return `<div class="page-head gv-head"><h1>Inventario</h1>${gvBotonDemo()}<button class="btn xs sec" data-action="ing-new">＋ Ingrediente</button></div>
  <div class="gx-kpis">
    <div class="gx-kpi"><b style="color:${nb?'var(--red,#ff4a36)':'inherit'}">${nb}</b><span>Se acaban en 3 días</span></div>
    <div class="gx-kpi"><b>${nw}</b><span>Se acaban esta semana</span></div>
    <div class="gx-kpi"><b>${money(valor,0)}</b><span>Valor del stock</span></div>
    <div class="gx-kpi"><b>${money(costoPed,0)}</b><span>Pedido para 14 días</span></div>
  </div>
  ${e?ingFormHTML(e):''}
  <div class="gv-card"><h3><span class="gv-seg"><button class="${todos?'':'on'}" onclick="ui.invTodos=false;ui.ingQ='';ui.ingCat='';render()">En uso</button><button class="${todos?'on':''}" onclick="ui.invTodos=true;render()">Todos</button></span>
    <input id="ingQ" class="op-q" placeholder="Buscar…" value="${esc(ui.ingQ||'')}"><select id="ingCat" class="op-q"><option value="">Categoría</option>${cats.map(c=>`<option ${ui.ingCat===c?'selected':''}>${esc(c)}</option>`).join('')}</select>
    <span class="sp"></span>${L.length}${ped.length?` <button class="btn xs" onclick="gvRecibirTodo()">Entró todo el pedido</button>`:''}</h3>
  <table class="gv-rk op-cov"><thead><tr><th>Ingrediente</th><th>Proveedor</th><th>${mon}/kg</th><th>Stock kg</th><th>Uso/día</th><th></th><th>Días</th><th>Pedir</th><th>${mon}</th><th></th></tr></thead>
  <tbody>${L.map(fila).join('')}</tbody></table></div>`;};
/* demo: stock de ejemplo para los ingredientes de los sabores de ejemplo, que se borra con el resto */
(function(){const cargar=gvCargarDemo,borrar=gvBorrarDemo;
  gvCargarDemo=function(){cargar();const C=gvConsumo();let s=777;const rnd=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
    S.demoStock=S.demoStock||{};Object.entries(C).forEach(([id,uso])=>{if(S.stock[id])return;const d=[1.5,4,6,9,12,18,25][Math.floor(rnd()*7)];S.stock[id]=Math.max(0.5,Math.round(uso*d*10)/10);S.demoStock[id]=1;});save();render();};
  gvBorrarDemo=function(){if(S.demoStock){Object.keys(S.demoStock).forEach(id=>{delete S.stock[id];});delete S.demoStock;}borrar();};
  const hay=gvHayDemo;gvHayDemo=function(){return hay()||!!(S.demoStock&&Object.keys(S.demoStock).length);};
})();
(function(){ if(['produccion','ingredientes','vitrina'].includes(ui.tab)) render(); })();
