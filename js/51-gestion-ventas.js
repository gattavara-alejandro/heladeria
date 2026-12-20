/* GESTIÓN con ventas (12 dic): registro diario de bolas y merma por sabor, análisis de rotación/margen/merma
   y sugerencias que se ejecutan. Datos en S.ventas=[{d,rid,b,m,demo}] (m = merma en kg). */
(function(){
if(!S.ventas)S.ventas=[];
if(!ui.regDia)ui.regDia=null;
if(!ui.anaDias)ui.anaDias=28;
ui.regExtra=ui.regExtra||[];
})();
function gvD(dt){const x=new Date(dt);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');}
function gvHoy(){return gvD(Date.now());}
function gvMas(d,n){const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return gvD(x);}
function gvDow(d){return (new Date(d+'T12:00:00').getDay()+6)%7;} /* 0 = lunes */
const GV_DIAS=['L','M','X','J','V','S','D'];
function gvKgBola(){return (S.settings.bolaG||70)/1000;}
function gvEco(r){const e=economiaDe(r);const precio=e.pvp!=null?e.pvp:e.pvpSug;return {precio,costo:e.bola,gan:precio-e.bola,kgCost:e.bola/gvKgBola()};}
function gvRango(desde,hasta){return S.ventas.filter(v=>v.d>=desde&&v.d<=hasta);}
/* Agregado por sabor de los últimos n días (hasta hoy incluido) */
function gvAgg(n,fin){fin=fin||gvHoy();const ini=gvMas(fin,-(n-1));const V=gvRango(ini,fin);const M={};
  V.forEach(v=>{const r=S.recipes.find(x=>x.id===v.rid);if(!r)return;const o=M[v.rid]||(M[v.rid]={r,b:0,m:0,dias:new Set()});o.b+=v.b||0;o.m+=v.m||0;if(v.b)o.dias.add(v.d);});
  const kb=gvKgBola();
  const L=Object.values(M).map(o=>{const e=gvEco(o.r);const kgV=o.b*kb;return {r:o.r,b:o.b,m:o.m,bd:o.b/n,gan:o.b*e.gan,venta:o.b*e.precio,ganB:e.gan,mPct:(kgV+o.m)>0?o.m/(kgV+o.m)*100:0,mCost:o.m*e.kgCost};});
  const T={b:0,m:0,gan:0,venta:0,mCost:0};L.forEach(x=>{T.b+=x.b;T.m+=x.m;T.gan+=x.gan;T.venta+=x.venta;T.mCost+=x.mCost;});
  T.dias=new Set(V.filter(v=>v.b).map(v=>v.d)).size;T.mPct=(T.b*kb+T.m)>0?T.m/(T.b*kb+T.m)*100:0;T.gan-=T.mCost;
  return {L,T,ini,fin,n};}
/* Cuadrantes rotación × ganancia por bola, cortados en la mediana */
function gvCuad(L){if(!L.length)return {mx:0,my:0};const med=a=>{const s=[...a].sort((x,y)=>x-y);const k=s.length>>1;return s.length%2?s[k]:(s[k-1]+s[k])/2;};
  const mx=med(L.map(x=>x.bd)),my=med(L.map(x=>x.ganB));
  L.forEach(x=>{const a=x.bd>=mx,g=x.ganB>=my;x.q=a&&g?'estrella':a?'vaca':g?'duda':'perro';});return {mx,my};}
const GV_Q={estrella:'Estrella',vaca:'Vaca',duda:'Duda',perro:'Perro'};
function gvHayDemo(){return S.ventas.some(v=>v.demo)||S.prod.some(p=>p.demo)||S.recipes.some(r=>r.demoVit);}
function gvHayDatos(){return S.ventas.length>0;}
function gvBotonDemo(){return gvHayDemo()?`<button class="btn xs sec" onclick="gvBorrarDemo()">Borrar ejemplo</button>`:(!gvHayDatos()&&S.recipes.length?`<button class="btn xs sec" onclick="gvCargarDemo()">Cargar ejemplo</button>`:'');}
/* ---------- registro ---------- */
function gvReg(d,rid){return S.ventas.find(v=>v.d===d&&v.rid===rid);}
function gvSet(rid,campo,val){const d=ui.regDia||gvHoy();let v=gvReg(d,rid);if(!v){v={d,rid,b:0,m:0};S.ventas.push(v);}
  delete v.demo;v[campo]=Math.max(0,campo==='b'?Math.round(val):Math.round(val*100)/100);
  if(!v.b&&!v.m)S.ventas=S.ventas.filter(x=>x!==v);save();render();}
function gvMasB(rid,n){const v=gvReg(ui.regDia||gvHoy(),rid);gvSet(rid,'b',(v?v.b:0)+n);}
function gvDia(n){ui.regDia=gvMas(ui.regDia||gvHoy(),n);if(ui.regDia>gvHoy())ui.regDia=gvHoy();render();}
function gvSaboresReg(){const desde=gvMas(gvHoy(),-14);const ids=new Set();
  S.recipes.filter(r=>r.enVitrina).forEach(r=>ids.add(r.id));
  S.ventas.filter(v=>v.d>=desde).forEach(v=>ids.add(v.rid));
  ui.regExtra.forEach(id=>ids.add(id));
  return S.recipes.filter(r=>ids.has(r.id)).sort((a,b)=>a.name.localeCompare(b.name));}
function gvRegistro(){const d=ui.regDia||gvHoy();const L=gvSaboresReg();const resto=S.recipes.filter(r=>!L.includes(r));
  const tot=L.reduce((t,r)=>{const v=gvReg(d,r.id);return t+(v?v.b:0);},0);
  return `<div class="gv-card full"><h3>Registro <span class="gv-day"><button onclick="gvDia(-1)">‹</button><input type="date" value="${d}" max="${gvHoy()}" onchange="ui.regDia=this.value||null;render()"><button onclick="gvDia(1)">›</button></span><span class="sp"></span>${fmt(tot,0)} bolas</h3>
  <div class="gv-reg">${L.map(r=>{const v=gvReg(d,r.id)||{b:0,m:0};return `<div class="gv-r"><span class="n" title="${esc(r.name)}">${esc(r.name)}</span>
    <button onclick="gvMasB('${r.id}',-1)">−</button><input value="${v.b||0}" inputmode="numeric" onchange="gvSet('${r.id}','b',parseFloat(this.value)||0)"><button onclick="gvMasB('${r.id}',1)">+</button><button class="p10" onclick="gvMasB('${r.id}',10)">+10</button>
    <input class="m" value="${v.m?fmt(v.m,2):''}" placeholder="0" inputmode="decimal" onchange="gvSet('${r.id}','m',parseFloat(this.value.replace(',','.'))||0)"><span class="u">kg</span></div>`;}).join('')}
    ${resto.length?`<select class="gv-add" onchange="if(this.value){ui.regExtra.push(this.value);render();}"><option value="">+ Sabor</option>${resto.map(r=>`<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select>`:''}
  </div></div>`;}
/* ---------- gráficos ---------- */
function gvBarras(vals,labs,opt){opt=opt||{};const W=opt.w||560,H=opt.h||150,pad=18,n=vals.length,max=Math.max(1,...vals);const bw=(W-8)/n;
  return `<svg class="gv-svg" viewBox="0 0 ${W} ${H}">${vals.map((v,i)=>{const h=(H-pad-14)*v/max;const x=4+i*bw;return `<rect class="bar${opt.marca===i?' hoy':''}" x="${(x+bw*.14).toFixed(1)}" y="${(H-pad-h).toFixed(1)}" width="${(bw*.72).toFixed(1)}" height="${Math.max(h,1).toFixed(1)}" rx="3"><title>${labs[i]}: ${fmt(v,opt.dec||0)}</title></rect>${opt.valores?`<text x="${(x+bw/2).toFixed(1)}" y="${(H-pad-h-4).toFixed(1)}" text-anchor="middle">${fmt(v,opt.dec||0)}</text>`:''}${labs[i]&&(n<=16||i%Math.ceil(n/14)===0)?`<text x="${(x+bw/2).toFixed(1)}" y="${H-4}" text-anchor="middle">${labs[i]}</text>`:''}`;}).join('')}<line class="ax" x1="0" x2="${W}" y1="${H-pad}" y2="${H-pad}"/></svg>`;}
function gvMatriz(L,c){const W=560,H=300,pl=40,pr=12,pt=12,pb=26;if(!L.length)return '';
  const xs=L.map(x=>x.bd),ys=L.map(x=>x.ganB);let x0=0,x1=Math.max(...xs)*1.1||1;let y0=Math.min(...ys),y1=Math.max(...ys);const dy=(y1-y0)||Math.abs(y1)*.1||1;y0-=dy*.12;y1+=dy*.15;
  const X=v=>pl+(v-x0)/(x1-x0)*(W-pl-pr),Y=v=>pt+(y1-v)/(y1-y0)*(H-pt-pb);
  const col={estrella:'var(--green,#18c964)',vaca:'var(--btn,#3e5fd6)',duda:'var(--amber,#ffad14)',perro:'var(--red,#ff4a36)'};
  const esq=[['estrella',W-pr-4,pt+12,'end'],['vaca',W-pr-4,H-pb-6,'end'],['duda',pl+4,pt+12,'start'],['perro',pl+4,H-pb-6,'start']];
  return `<svg class="gv-svg" viewBox="0 0 ${W} ${H}">
   <line class="ax" x1="${pl}" x2="${W-pr}" y1="${H-pb}" y2="${H-pb}"/><line class="ax" x1="${pl}" x2="${pl}" y1="${pt}" y2="${H-pb}"/>
   <line class="med" x1="${X(c.mx).toFixed(1)}" x2="${X(c.mx).toFixed(1)}" y1="${pt}" y2="${H-pb}"/><line class="med" x1="${pl}" x2="${W-pr}" y1="${Y(c.my).toFixed(1)}" y2="${Y(c.my).toFixed(1)}"/>
   ${esq.map(([q,x,y,a])=>`<text x="${x}" y="${y}" text-anchor="${a}" style="fill:${col[q]};font-weight:800;letter-spacing:.06em">${GV_Q[q].toUpperCase()}S</text>`).join('')}
   <text x="${W-pr}" y="${H-6}" text-anchor="end">bolas/día →</text><text x="4" y="${pt+4}" transform="rotate(-90 10 ${pt+4})" text-anchor="end">${esc(S.settings.moneda)}/bola →</text>
   <text x="${pl-4}" y="${(Y(c.my)+4).toFixed(1)}" text-anchor="end">${fmt(c.my,2)}</text>
   ${L.map(x=>{const cx=X(x.bd),cy=Y(x.ganB);const der=cx<W-130;return `<g style="cursor:pointer" onclick="ui.anaOpen='${x.r.id}';render();setTimeout(()=>{const e=document.querySelector('.gx-tab tr.abierta');e&&e.scrollIntoView({block:'center'})},30)"><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(5+Math.min(9,x.b/Math.max(1,...L.map(z=>z.b))*9)).toFixed(1)}" style="fill:${col[x.q]};fill-opacity:.85;stroke:rgba(0,0,0,.25)"><title>${esc(x.r.name)}: ${fmt(x.bd,1)} bolas/día · ${money(x.ganB)} por bola</title></circle><text class="lab" x="${(der?cx+12:cx-12).toFixed(1)}" y="${(cy+4).toFixed(1)}" text-anchor="${der?'start':'end'}">${esc(x.r.name.length>16?x.r.name.slice(0,15)+'…':x.r.name)}</text></g>`;}).join('')}
  </svg>`;}
/* ---------- panel ---------- */
const _gxPanelCostos=viewPanel;
function gvDelta(a,b,inv,ok){if(!b||ok===false)return '';const p=(a-b)/Math.abs(b)*100;if(!isFinite(p)||Math.abs(p)<1)return '';const up=p>0;return `<small class="${(up!==!!inv)?'up':'dn'}">${up?'▲':'▼'} ${fmt(Math.abs(p),0)} %</small>`;}
viewPanel=function(){
  const R=gxResumen();const vit=S.recipes.filter(r=>r.enVitrina);
  const A=gvAgg(7),P=gvAgg(7,gvMas(gvHoy(),-7));const plan=gvPlanManana();const kgM=plan.reduce((t,x)=>t+x.falta,0);
  const hoy=gvHoy();const dias=[...Array(28)].map((_,i)=>gvMas(hoy,i-27));const porDia=dias.map(d=>S.ventas.filter(v=>v.d===d).reduce((t,v)=>t+(v.b||0),0));
  const partes=[];if(kgM>0)partes.push(`Mañana: ${fmt(kgM,1)} kg en ${plan.filter(x=>x.falta>0).length} sabores`);if(R.bad)partes.push(R.bad+' urgente'+(R.bad>1?'s':''));if(R.warn)partes.push(R.warn+' aviso'+(R.warn>1?'s':''));
  const lvl=R.bad?'bad':(R.warn||kgM>0)?'warn':'ok';
  return `<div class="page-head gv-head"><h1>${esc(S.settings.nombre)}</h1>${gvBotonDemo()}</div>
  <div class="gx-kpis">
    <div class="gx-kpi"><b>${gvHayDatos()?fmt(A.T.b,0):'—'}${gvDelta(A.T.b,P.T.b,0,P.T.dias>=4)}</b><span>Bolas · 7 días</span></div>
    <div class="gx-kpi"><b>${gvHayDatos()?money(A.T.gan,0):'—'}${gvDelta(A.T.gan,P.T.gan,0,P.T.dias>=4)}</b><span>Ganancia · 7 días</span></div>
    <div class="gx-kpi"><b>${gvHayDatos()?fmt(A.T.mPct,1)+' %':'—'}${gvDelta(A.T.mPct,P.T.mPct,true,P.T.dias>=4)}</b><span>Merma · 7 días</span></div>
    <div class="gx-kpi"><b>${vit.length||gvSaboresReg().length}</b><span>Sabores en vitrina</span></div>
  </div>
  <div class="gx-sem"><span class="luz ${lvl}"></span><div class="tx">${partes.length?partes.join(' · '):'Todo en orden'}</div>${partes.length?`<button class="btn" data-action="go" data-tab="solucion">Solución</button>`:''}</div>
  <div class="gv-grid">
    ${gvRegistro()}
    ${gvHayDatos()?`<div class="gv-card full"><h3>Bolas por día · 28 días</h3>${gvBarras(porDia,dias.map(d=>GV_DIAS[gvDow(d)]),{w:1100,h:120,marca:27})}</div>`:''}
  </div>`;};
/* ---------- análisis ---------- */
const _gxAnaCostos=viewAnalisis;
viewAnalisis=function(){
  const n=ui.anaDias||28;const A=gvAgg(n),P=gvAgg(n,gvMas(gvHoy(),-n));const c=gvCuad(A.L);
  const seg=`<span class="gv-seg">${[7,28,90].map(k=>`<button class="${k===n?'on':''}" onclick="ui.anaDias=${k};render()">${k} días</button>`).join('')}</span>`;
  const costos=_gxAnaCostos().replace(/^\s*<div class="page-head">[\s\S]*?<\/div><\/div>/,'');
  if(!A.L.length) return `<div class="page-head gv-head"><h1>Análisis</h1>${gvBotonDemo()}${seg}</div>${costos}`;
  const L=[...A.L].sort((a,b)=>b.bd-a.bd);const maxB=L[0].bd||1;
  const dSem=[0,0,0,0,0,0,0],nSem=[0,0,0,0,0,0,0];for(let i=0;i<n;i++){const d=gvMas(A.fin,-i);const w=gvDow(d);nSem[w]++;dSem[w]+=S.ventas.filter(v=>v.d===d).reduce((t,v)=>t+(v.b||0),0);}
  const sem=dSem.map((v,i)=>nSem[i]?v/nSem[i]:0);
  const dias=[...Array(n)].map((_,i)=>gvMas(A.fin,i-(n-1)));let serie=dias.map(d=>S.ventas.filter(v=>v.d===d).reduce((t,v)=>t+(v.b||0),0)),labs=dias.map(d=>d.slice(8)+'/'+d.slice(5,7));
  if(n>28){const S2=[],L2=[];for(let i=0;i<serie.length;i+=7){S2.push(serie.slice(i,i+7).reduce((t,v)=>t+v,0));L2.push(labs[i]);}serie=S2;labs=L2;}
  const mermaL=[...A.L].filter(x=>x.m>0).sort((a,b)=>b.mCost-a.mCost).slice(0,8);const maxM=mermaL[0]?mermaL[0].mCost:1;
  const cls=p=>p>15?'mal':p>8?'justo':'bien';
  return `<div class="page-head gv-head"><h1>Análisis</h1>${gvBotonDemo()}${seg}</div>
  <div class="gx-kpis">
    <div class="gx-kpi"><b>${fmt(A.T.b,0)}${gvDelta(A.T.b,P.T.b,0,P.T.dias>=n*.5)}</b><span>Bolas vendidas</span></div>
    <div class="gx-kpi"><b>${money(A.T.venta,0)}${gvDelta(A.T.venta,P.T.venta,0,P.T.dias>=n*.5)}</b><span>Ventas</span></div>
    <div class="gx-kpi"><b>${money(A.T.gan,0)}${gvDelta(A.T.gan,P.T.gan,0,P.T.dias>=n*.5)}</b><span>Ganancia real</span></div>
    <div class="gx-kpi"><b>${money(A.T.mCost,0)}<small class="${A.T.mPct>8?'dn':'up'}">${fmt(A.T.mPct,1)} %</small></b><span>Merma</span></div>
  </div>
  <div class="gv-grid">
    <div class="gv-card"><h3>Rotación</h3><table class="gv-rk"><thead><tr><th>Sabor</th><th></th><th>Bolas/día</th><th>Ganancia</th><th>Merma</th><th></th></tr></thead><tbody>
      ${L.map(x=>`<tr><td title="${esc(x.r.name)}">${esc(x.r.name)}</td><td class="bar"><span class="b" style="width:${(x.bd/maxB*100).toFixed(1)}%"></span></td><td>${fmt(x.bd,1)}</td><td class="${x.gan-x.mCost<=0?'mal':''}">${money(x.gan-x.mCost,0)}</td><td class="${cls(x.mPct)}">${fmt(x.mPct,0)} %</td><td><span class="gv-q ${x.q}">${GV_Q[x.q]}</span></td></tr>`).join('')}
    </tbody></table></div>
    <div class="gv-card"><h3>Rotación × ganancia por bola</h3>${gvMatriz(A.L,c)}</div>
    <div class="gv-card"><h3>Día de la semana · bolas promedio</h3>${gvBarras(sem,GV_DIAS,{h:150,valores:true,marca:gvDow(gvMas(gvHoy(),1))})}</div>
    <div class="gv-card"><h3>${n>28?'Bolas por semana':'Bolas por día'}</h3>${gvBarras(serie,labs,{h:150})}</div>
    <div class="gv-card full"><h3>Merma · lo que tiras</h3>${mermaL.length?`<table class="gv-rk"><tbody>${mermaL.map(x=>`<tr><td>${esc(x.r.name)}</td><td class="bar" style="width:50%"><span class="b" style="width:${(x.mCost/maxM*100).toFixed(1)}%;background:var(--red,#ff4a36)"></span></td><td>${fmt(x.m,2)} kg</td><td class="${cls(x.mPct)}">${fmt(x.mPct,0)} %</td><td class="mal">${money(x.mCost)}</td></tr>`).join('')}</tbody></table>`:'<div class="gv-vacio">0 kg</div>'}</div>
  </div>
  <div style="margin-top:14px">${costos}</div>`;};
/* ---------- solución ---------- */
function gvPlanManana(){const man=gvMas(gvHoy(),1),w=gvDow(man),kb=gvKgBola();const hoy=gvHoy();
  const A=gvAgg(28);const out=[];
  A.L.forEach(x=>{const rid=x.r.id;const mism=[];for(let k=1;k<=4;k++){const d=gvMas(man,-7*k);const v=gvReg(d,rid);mism.push(v?v.b:0);}
    let pron=mism.reduce((t,v)=>t+v,0)/4;if(!pron)pron=x.bd;
    const kgNec=pron*kb*1.15;
    const ini=gvMas(hoy,-6);const prods=S.prod.filter(p=>p.recipeId===rid&&p.status==='hecho'&&p.date>=ini&&p.date<=hoy);
    let stock=0;if(prods.length){const d0=prods.map(p=>p.date).sort()[0];stock=prods.reduce((t,p)=>t+p.kg,0)-S.ventas.filter(v=>v.rid===rid&&v.d>=d0&&v.d<=hoy).reduce((t,v)=>t+(v.b||0)*kb+(v.m||0),0);stock=Math.max(0,stock);}
    const yaPlan=S.prod.filter(p=>p.recipeId===rid&&p.status==='plan'&&p.date===man).reduce((t,p)=>t+p.kg,0);
    let falta=kgNec-stock;falta=falta>0.25?Math.ceil(falta*2)/2:0;
    out.push({r:x.r,pron,kgNec,stock,yaPlan,falta:Math.max(0,falta-yaPlan),total:falta});});
  return out.sort((a,b)=>b.falta-a.falta||b.pron-a.pron);}
function gvPlanificar(rid,kg){S.prod.push({id:uid(),recipeId:rid,kg:Math.round(kg*100)/100,date:gvMas(gvHoy(),1),status:'plan'});save();render();}
function gvPlanificarTodo(){gvPlanManana().filter(x=>x.falta>0).forEach(x=>S.prod.push({id:uid(),recipeId:x.r.id,kg:x.falta,date:gvMas(gvHoy(),1),status:'plan'}));save();render();}
viewSolucion=function(){
  const R=gxResumen();const A=gvAgg(28);const c=gvCuad(A.L);const plan=gvPlanManana();const man=gvMas(gvHoy(),1);
  const pend=plan.filter(x=>x.falta>0);
  const prodHtml=plan.length?plan.filter(x=>x.total>0||x.yaPlan>0).map(x=>`<div class="gv-pr"><div class="tx"><b>${esc(x.r.name)}</b><span>≈ ${fmt(x.pron,0)} bolas · vitrina ${fmt(x.stock,1)} kg</span></div>
     ${x.falta>0?`<div class="kg">${fmt(x.falta,1)} kg</div><div class="acc"><button class="btn xs" onclick="gvPlanificar('${x.r.id}',${x.falta})">Planificar</button></div>`:`<div class="kg">${fmt(x.yaPlan,1)} kg</div><div class="acc"><span class="ok">✓</span></div>`}</div>`).join('')||`<div class="gv-vacio">0 kg</div>`:'';
  const vit=[];
  A.L.forEach(x=>{const fuera=x.q==='perro'||x.mPct>15;if(!fuera)return;
    vit.push(`<div class="gv-pr ${x.mPct>15?'bad':'warn'}"><div class="tx"><b>${esc(x.r.name)}</b><span>${fmt(x.bd,1)} bolas/día · merma ${fmt(x.mPct,0)} % · <span class="gv-q ${x.q}" style="display:inline">${GV_Q[x.q]}</span></span></div><div class="acc">${x.r.enVitrina?`<button class="btn xs" data-action="vitrina" data-id="${x.r.id}">Sacar de vitrina</button>`:''}<button class="btn xs sec" data-action="open" data-id="${x.r.id}">Reformular</button></div></div>`);});
  const vendidos=new Set(A.L.map(x=>x.r.id));
  const cand=S.recipes.filter(r=>!vendidos.has(r.id)&&!r.enVitrina).map(r=>({r,g:gvEco(r).gan})).filter(x=>isFinite(x.g)).sort((a,b)=>b.g-a.g).slice(0,2);
  cand.forEach(x=>vit.push(`<div class="gv-pr"><div class="tx"><b>${esc(x.r.name)}</b><span>${money(x.g)} por bola</span></div><div class="acc"><button class="btn xs" data-action="vitrina" data-id="${x.r.id}">Poner en vitrina</button></div></div>`));
  const pre=[];
  A.L.filter(x=>x.q==='vaca'&&(c.my-x.ganB)*x.bd*30>=5).forEach(x=>{const e=economiaDe(x.r);const pierde=(c.my-x.ganB)*x.bd*30;
    pre.push(`<div class="gv-pr warn"><div class="tx"><b>${esc(x.r.name)}</b><span>${fmt(x.bd,1)} bolas/día · bola ${money(e.bola)} · ${money(c.my-x.ganB)} menos por bola · −${money(pierde,0)}/mes</span></div><div class="acc"><button class="btn xs" data-action="open" data-id="${x.r.id}">Reformular</button>${e.pvp==null?`<button class="btn xs sec" data-action="go" data-tab="ajustes">Poner precio</button>`:''}</div></div>`);});
  R.A.filter(x=>/no deja nada|va justo|fuera de rango|el coste no es real/.test(x.t)&&!/^1 ingrediente a 0 .*: Agua\.$/.test(x.d)).forEach(x=>{
    const b=/el coste no es real/.test(x.t)?`<button class="btn xs" data-action="go" data-tab="ingredientes">Poner precios</button>`:`${x.rid?`<button class="btn xs" data-action="open" data-id="${x.rid}">Reformular</button>`:''}${/no deja|va justo/.test(x.t)?`<button class="btn xs sec" data-action="go" data-tab="ajustes">Subir precio</button>`:''}`;
    pre.push(`<div class="gv-pr ${x.lvl}"><div class="tx"><b>${esc(x.t)}</b><span>${esc(x.d)}</span></div><div class="acc">${b}</div></div>`);});
  const rep=lowStock().slice(0,8).map(x=>`<div class="gv-pr ${x.stock<=0?'bad':'warn'}"><div class="tx"><b>${esc(x.n)}</b><span>stock ${fmt(x.stock,2)} kg · pide ${fmt(x.need,2)} kg</span></div><div class="kg">${fmt(x.need-x.stock,2)} kg</div><div class="acc"><button class="btn xs" data-action="go" data-tab="ingredientes">Reponer</button></div></div>`);
  R.A.filter(x=>x.tab==='produccion').forEach(x=>rep.unshift(`<div class="gv-pr ${x.lvl}"><div class="tx"><b>${esc(x.t)}</b><span>${esc(x.d)}</span></div><div class="acc"><button class="btn xs" data-action="go" data-tab="produccion">Ir a producción</button></div></div>`));
  const kgT=pend.reduce((t,x)=>t+x.falta,0);
  return `<div class="page-head gv-head"><h1>Solución</h1>${gvBotonDemo()}</div>
  <div class="gv-sol">
    <div style="display:flex;flex-direction:column;gap:14px;min-width:0"><div class="gv-card"><h3>Producir mañana · ${GV_DIAS[gvDow(man)]} ${man.slice(8)}/${man.slice(5,7)}<span class="sp"></span>${kgT>0?`<span style="font-size:14px;color:var(--ink,#eee)">${fmt(kgT,1)} kg</span><button class="btn xs" onclick="gvPlanificarTodo()">Planificar todo</button>`:''}</h3>${A.L.length?prodHtml:`<div class="gv-vacio">—</div>`}</div>
      <div class="gv-card"><h3>Vitrina</h3>${vit.join('')||'<div class="gv-vacio">✓</div>'}</div></div>
    <div style="display:flex;flex-direction:column;gap:14px;min-width:0">
      <div class="gv-card"><h3>Precio y receta</h3>${pre.join('')||'<div class="gv-vacio">✓</div>'}</div>
      <div class="gv-card"><h3>Reponer</h3>${rep.join('')||'<div class="gv-vacio">✓</div>'}</div>
    </div>
  </div>`;};
/* ---------- datos de ejemplo ---------- */
function gvCargarDemo(){
  let s=20251212;const rnd=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
  const vit=S.recipes.filter(r=>r.enVitrina);const sab=(vit.length>=5?vit:S.recipes.slice(0,8)).slice(0,10);if(vit.length<5)sab.forEach(r=>{if(!r.enVitrina){r.enVitrina=true;r.demoVit=true;}});
  const fDia=[.7,.75,.85,.95,1.25,1.5,1.35];const hoy=gvHoy();const kb=gvKgBola();
  const bases=[42,34,28,22,18,14,10,7,6,12];const mermas=[.03,.04,.05,.06,.08,.12,.18,.24,.28,.1];
  const ocup=new Set(S.ventas.map(v=>v.d+'|'+v.rid));
  sab.forEach((r,i)=>{const base=bases[i%bases.length],mr=mermas[i%mermas.length];
    for(let k=28;k>=1;k--){const d=gvMas(hoy,-k);if(ocup.has(d+'|'+r.id))continue;const tr=1+(28-k)/28*.15;
      const b=Math.max(0,Math.round(base*fDia[gvDow(d)]*tr*(0.8+rnd()*0.4)));const m=Math.round(b*kb*mr*(0.5+rnd())*100)/100;
      if(b||m)S.ventas.push({d,rid:r.id,b,m,demo:true});}
    [6,3].forEach(k=>{const d=gvMas(hoy,-k);let kg=0;for(let j=0;j<3;j++){const v=gvReg(gvMas(d,j),r.id);if(v)kg+=v.b*kb+v.m;}
      kg=Math.max(1,Math.round(kg*(i%3===0?0.9:1.25)*2)/2);S.prod.push({id:uid(),recipeId:r.id,kg,date:d,status:'hecho',demo:true});});
  });
  save();render();}
function gvBorrarDemo(){S.recipes.forEach(r=>{if(r.demoVit){r.enVitrina=false;delete r.demoVit;}});S.ventas=S.ventas.filter(v=>!v.demo);S.prod=S.prod.filter(p=>!p.demo);save();render();}
(function(){ if(['panel','analisis','solucion'].includes(ui.tab)) render(); })();
