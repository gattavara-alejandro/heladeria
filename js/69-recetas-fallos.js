/* RECETAS (14 dic, v50 sobria): lo que falla se lee directo en la tabla, sin pasar el mouse,
   con el arreglo de un paso y su botón. El KPI "Fuera de rango" filtra. */
(function(){
const MAL=r=>fueraDeRango(r).filter(L=>L.st==='bad');
/* exceso relativo fuera del rango de la familia (0 = dentro) */
const exc=L=>{const v=L.v;if(L.min!=null&&v<L.min)return (L.min-v)/Math.max(Math.abs(L.min),1);if(L.max!=null&&v>L.max)return (v-L.max)/Math.max(Math.abs(L.max),1);return 0;};
function probar(r,items){const bk=cur;try{cur={items:items};if(typeof asegurarKilo==="function")asegurarKilo();const it=cur.items;cur=bk;
  const ch=familyChecks(Object.assign({},r,{items:it}),compute(it,r.type));return {it,ch};}catch(e){cur=bk;return null;}}
const CACHE={};
/* El arreglo más pequeño cambiando UN ingrediente; el líquido cierra el kilo como en el formulador. */
window.rxArreglo=function(r){
  const key=r.type+'|'+r.temp+'|'+JSON.stringify(r.items.map(i=>[i.id,i.g]));
  if(CACHE[r.id]&&CACHE[r.id].k===key)return CACHE[r.id].a;
  const base=fueraDeRango(r);const malos=base.filter(L=>L.st==='bad');let a=null;
  if(malos.length){
    const okAntes={};familyChecks(r,compute(r.items,r.type)).forEach(L=>okAntes[L.k]=L.st);
    let best=null;
    r.items.forEach((it,i)=>{
      const g0=+it.g||0;
      const mk=g=>probar(r,r.items.map((x,j)=>j===i?Object.assign({},x,{g,fixed:true}):Object.assign({},x)));
      const exM=ch=>malos.reduce((s,m)=>{const L=ch.find(x=>x.k===m.k);return s+(L?exc(L):9);},0);
      const ex0=malos.reduce((s,m)=>s+exc(m),0);
      const val=P=>{if(!P)return 0;const sinMal=P.ch.every(L=>L.st!=='bad');const nuevo=P.ch.some(L=>L.st!=='ok'&&okAntes[L.k]==='ok');
        const dentro=malos.every(m=>{const L=P.ch.find(x=>x.k===m.k);return L&&L.st==='ok';});return sinMal&&!nuevo?(dentro?2:1):0;};
      const r2=g=>Math.round(g*2)/2;
      [-1,1].forEach(sg=>{
        const d1=Math.max(1,g0*0.1);const g1=r2(g0+sg*d1);if(g1<0)return;
        const P1=mk(g1);if(!P1||exM(P1.ch)>=ex0-1e-9)return; /* por ahí no mejora */
        const paso=Math.max(1,g0*0.05);let prev=g0,hit=null,lvl=0;
        for(let n=1;n<=60;n++){const g=r2(g0+sg*n*paso);if(g<0||g>g0*3+60)break;const P=mk(g);const v=val(P);
          if(v===2){hit=g;lvl=2;break;} if(v===1&&!hit){hit=g;lvl=1;} prev=g;}
        if(hit==null)return;
        /* afinar: el cambio más chico con el mismo nivel */
        let lo=lvl===2?prev:g0,hi=hit;for(let k=0;k<7;k++){const m=r2((lo+hi)/2);if(m===lo||m===hi)break;if(val(mk(m))>=lvl)hi=m;else lo=m;}
        const P=mk(hi);const d=Math.abs(hi-g0)/Math.max(g0,20)+(lvl===2?0:0.5);
        if(!best||d<best.d)best={d,id:it.id,g0,g:hi,items:P.it.map(x=>{const y=Object.assign({},x);delete y.fixed;if(r.items.some(z=>z.id===y.id&&z.fixed))y.fixed=true;return y;})};
      });
    });
    if(best)a={tipo:'g',id:best.id,g0:best.g0,g:best.g,items:best.items,n:(ing(best.id)||{}).n||best.id};
    else if(malos.length>=3&&r.type!=='libre')a={tipo:'libre',fam:TYPES[r.type].n.replace(/\s*\(.*\)/,'')};
  }
  CACHE[r.id]={k:key,a};return a;
};
const nm=x=>fmt(x,Math.round(x)===x?0:1);
window.rxArreglar=function(id){const r=S.recipes.find(x=>x.id===id);if(!r)return;const a=rxArreglo(r);if(!a)return;
  ui.rxDeshacer={id,items:JSON.parse(JSON.stringify(r.items)),type:r.type,summary:r.summary};
  if(a.tipo==='g')r.items=JSON.parse(JSON.stringify(a.items));else r.type='libre';
  const c=compute(r.items,r.type);r.summary={fat:c.fat,msnf:c.msnf,sugars:c.sugars,solids:c.solids,pac:c.pac,pod:c.pod,costKg:c.costKg,kcal:c.kcal};
  r.updatedAt=Date.now();save();render();};
window.rxAuto=function(id){loadRecipe(id);setTimeout(()=>{try{formularTodo();}catch(e){}},60);};
window.rxDeshacer=function(){const u=ui.rxDeshacer;if(!u)return;const r=S.recipes.find(x=>x.id===u.id);
  if(r){r.items=u.items;r.type=u.type;r.summary=u.summary;r.updatedAt=Date.now();save();}ui.rxDeshacer=null;render();};
const corto=m=>m.replace(' · mínimo ',' · mín ').replace(' · máximo ',' · máx ');
function celda(r){
  const fr=fueraDeRango(r);const bad=fr.filter(L=>L.st==='bad'),warn=fr.filter(L=>L.st!=='bad');
  const sin=ingsSinPrecio(r).filter(n=>!/^agua$/i.test(n));
  const a=bad.length?rxArreglo(r):null;let h='';
  if(a&&a.tipo==='libre')h+=`<span class="l"><i>✕</i>No es ${esc(a.fam.toLowerCase())}</span>`;
  else bad.forEach(L=>{const p=corto(L.msg).split(' · ');h+=`<span class="l"><i>✕</i>${esc(L.n)} ${esc(p[0])} <span class="m">${esc(p.slice(1).join(' · '))}</span></span>`;});
  if(!bad.length&&warn.length)h+=`<span class="l warn"><i>!</i>${warn.length===1?'Al límite: '+esc(warn[0].n):warn.length+' valores al límite'}</span>`;
  if(!fr.length)h+='<span class="ok">✓</span>';
  if(sin.length)h+=`<span class="sp">${sin.length} sin precio</span>`;
  return h;
}
function boton(r){
  if(ui.rxDeshacer&&ui.rxDeshacer.id===r.id)return `<button class="btn xs sec rx-fix" onclick="rxDeshacer()">Deshacer</button>`;
  if(!MAL(r).length)return `<button class="btn xs sec rx-fix" style="visibility:hidden" tabindex="-1">Arreglar</button>`;const a=rxArreglo(r);
  const t=a&&a.tipo==='g'?`${a.n}: ${nm(a.g0)} → ${nm(a.g)} g`:a&&a.tipo==='libre'?'Pasar a familia Libre':'Abrir y autoformular';
  return `<button class="btn xs sec rx-fix" title="${esc(t)}" onclick="${a?`rxArreglar('${r.id}')`:`rxAuto('${r.id}')`}">Arreglar</button>`;
}
const _rxPrev=viewRecetas;
viewRecetas=function(){
  const bkF=S.recipes;
  if(ui.recMal)S.recipes=S.recipes.filter(r=>MAL(r).length||(ui.rxDeshacer&&ui.rxDeshacer.id===r.id));
  let h;try{h=_rxPrev();}finally{S.recipes=bkF;}
  const nMal=S.recipes.filter(r=>MAL(r).length).length;
  /* KPI con el total real, clicable */
  h=h.replace(/<div class="gx-kpi"><b style="color:[^"]*">\d+<\/b><span>Fuera de rango<\/span><\/div>/,
    `<div class="gx-kpi rx-k${ui.recMal?' on':''}" onclick="ui.recMal=!ui.recMal;render()"><b style="color:${nMal?'var(--red,#ff4a36)':'inherit'}">${nMal}</b><span>Fuera de rango</span></div>`);
  h=h.replace(/<div class="gx-kpi"><b>\d+<\/b><span>Recetas<\/span>/,`<div class="gx-kpi"><b>${S.recipes.length}</b><span>Recetas</span>`);
  h=h.replace(/<span class="sp"><\/span>\d+ de \d+<\/h3>/,m=>m.replace(/de \d+/,'de '+S.recipes.length));
  /* filas: marca las que fallan y escribe el porqué */
  const dom=document.createElement('div');dom.innerHTML=h;
  dom.querySelectorAll('.rx-tab tbody tr').forEach(tr=>{const id=(tr.querySelector('td.nm')||{}).dataset;const r=id&&S.recipes.find(x=>x.id===id.id);if(!r)return;
    const tds=tr.children;const td=tds[tds.length-2];td.className='rx-est';td.removeAttribute('style');td.innerHTML=celda(r);
    const acc=tr.querySelector('td.acc');if(acc){const b=boton(r);acc.querySelector('.btn').insertAdjacentHTML('afterend',b);}
    if(MAL(r).length)tr.classList.add('rx-mal');});
  return dom.innerHTML;
};
if(ui.tab==='recetas')render();
})();
