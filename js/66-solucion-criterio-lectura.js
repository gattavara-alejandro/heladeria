/* --- sin saltos: el menú de la biblioteca no mueve la página ni el índice --- */
function lecAncla(){const a=document.querySelector('.lec');if(!a)return;const y=a.getBoundingClientRect().top+window.scrollY-72;if(window.scrollY>y)window.scrollTo(0,Math.max(0,y));}
lecIr=function(m,k){ui.lec={m,k:k||0};if(k!=null){ui.lecOpen=ui.lecOpen||{};ui.lecOpen[lecKey(m,k)]=true;}render();
  if(k!=null){const t=document.getElementById('lf-'+m+'-'+k);if(t){const y=t.getBoundingClientRect().top+window.scrollY-80;window.scrollTo(0,Math.max(0,y));}}else lecAncla();};
(function(){const r=render;render=function(){const ix=document.querySelector('.lec-ix');const st=ix?ix.scrollTop:0;const o=r.apply(this,arguments);const n=document.querySelector('.lec-ix');if(n&&st)n.scrollTop=st;return o;};})();
function bibIx(items,act){return items.map(it=>`<div class="lec-mod${it.on?' on':''}"><button onclick="${it.go}"><span class="nn">${it.nn||''}</span>${esc(it.n)}<span class="ct">${it.ct!=null?it.ct:''}</span></button></div>`).join('');}
function bibSec(h){return h.split(/(?=<h4>)/).map(s=>`<div class="lec-sec">${s}</div>`).join('');}

/* --- SOLUCIÓN: familias a la izquierda, defectos en tarjetas legibles --- */
function solIr(f){ui.solFam=f;render();lecAncla();}
bibSolucion=function(){
  const q=(ui.solQ||'').toLowerCase().trim();const todos=soluciones();
  const fams=[];const cuenta={};todos.forEach(d=>{if(!(d.famK in cuenta)){cuenta[d.famK]=0;fams.push([d.famK,d.fam]);}cuenta[d.famK]++;});
  const fam=fams.some(f=>f[0]===ui.solFam)?ui.solFam:'';
  const lista=todos.filter(d=>(q||!fam||d.famK===fam)&&(!q||[d.n,d.s,d.c,d.f,d.fam].join(' ').toLowerCase().includes(q)));
  const ix=bibIx([{n:'Todos',ct:todos.length,on:!q&&!fam,go:"ui.solQ='';solIr('')"},...fams.map(([k,n])=>({n,ct:cuenta[k],on:!q&&fam===k,go:`ui.solQ='';solIr('${k}')`}))]);
  const tarjeta=d=>`<div class="sol-c"><h3>${esc(d.n)}${d.proceso?'<i>de proceso</i>':''}</h3>
     <h4>Se nota así</h4><p>${lecMarca(d.s,q)}</p><h4>Causa</h4><p>${lecMarca(d.c,q)}</p><div class="fx"><h4>Corrección</h4><p>${lecMarca(d.f,q)}</p></div></div>`;
  const grupos=[];const G={};lista.forEach(d=>{if(!G[d.fam]){G[d.fam]=[];grupos.push(d.fam);}G[d.fam].push(d);});
  let teo='';
  if(q){const M=lecModulos();const R=[];M.forEach((m,mi)=>m.fichas.forEach((f,k)=>{if((lecTit(f)+' '+f.p.join(' ')).toLowerCase().includes(q))R.push(lecFicha(f,mi,k,q));}));
    if(R.length)teo=`<div class="lec-grp"><button>En la teoría<span class="n">${R.length}</span></button>${R.slice(0,24).join('')}</div>`;}
  const titulo=q?`“${esc(ui.solQ.trim())}”`:fam?esc((fams.find(f=>f[0]===fam)||[])[1]||''):'Todos los defectos';
  const main=`<h2 class="lec-h">${titulo}<span class="sp"></span></h2>
    ${lista.length?grupos.map(g=>`${(!fam||q)?`<div class="lec-grp" style="display:block"><button style="cursor:default">${esc(g)}<span class="n">${G[g].length}</span></button></div>`:''}<div class="sol-g">${G[g].map(tarjeta).join('')}</div>`).join('<div style="height:14px"></div>'):'<p style="font-size:18px!important">Ningún defecto coincide.</p>'}
    ${teo?`<div class="lec-main" style="display:grid;margin-top:18px">${teo}</div>`:''}`;
  return `<div class="lec"><aside class="lec-ix"><input id="solQ" placeholder="¿Qué le pasa al helado?" value="${esc(ui.solQ||'')}">${ix}</aside><div class="sol-main">${main}</div></div>`;
};

/* --- CRITERIO: secciones a la izquierda, tablas y fichas legibles --- */
function critIr(s){ui.critS=s;render();lecAncla();}
function critTog(k){ui.critOpen=ui.critOpen||{};ui.critOpen[k]=!ui.critOpen[k];render();}
function critFicha(key,tit,sub,cuerpo){const on=!!(ui.critOpen||{})[key];
  return `<div class="lec-f${on?' on':''}"><button onclick="critTog('${key}')"><span class="ch">▶</span><span>${esc(tit)}</span>${sub?`<span class="src">${esc(sub)}</span>`:''}</button>${on?`<div class="lec-txt">${bibSec(cuerpo)}</div>`:''}</div>`;}
bibMetodos=function(){
  const S=[['rangos','Rangos de cada autor',null],['discr','Dónde no coinciden',DISCREPANCIAS.length],['azuc','Azúcares: PAC y dulzor',null],['ingr','Composición de ingredientes',null],['autores','El criterio de cada autor',METODOS.length]];
  const s=S.some(x=>x[0]===ui.critS)?ui.critS:'rangos';
  const ix=bibIx(S.map(([k,n,c],i)=>({nn:i+1,n,ct:c,on:k===s,go:`critIr('${k}')`})));
  const num=v=>String(v).replace('.',',');
  const cel=v=>{if(v==null||v==='')return '<span class="v0">—</span>';if(typeof v==='number')return num(v);if(typeof v==='string')return esc(v);if(!Array.isArray(v))return '<span class="v0">—</span>';
    if(v[1]==null)return '&gt;'+num(v[0]);if(v[0]==null)return '&lt;'+num(v[1]);return num(v[0])+'–'+num(v[1]);};
  let main='';
  if(s==='rangos'){
    const filas=[['agua','Agua'],['azucares','Azúcares'],['grasa','Grasa'],['st','Sólidos totales'],['magros','Magros de leche'],['proteina','Proteína láctea'],['lactosa','Lactosa'],['overrun','Aire (overrun)'],['neutro','Neutro'],['aguaLibre','Agua libre'],['sal','Sal']];
    const tempDe=m=>{const sv=(m.perfil||{}).servicio;if(!sv)return null;const o=critOpt('servicio',sv);return o&&o.temp!=null?o.temp+' °C':null;};
    const val=(m,k)=>(m.rangos&&m.rangos[k]!=null)?m.rangos[k]:(m.extra&&m.extra[k]);
    const tabla=fam=>{const ms=metodosDeFamilia(fam);if(!ms.length)return '';
      const us=filas.filter(([k])=>ms.filter(m=>val(m,k)!=null).length>0);
      return `<div class="crit-c${ms.length>5?' ancho':''}"><h3>${esc(fam)}</h3><p class="cita">En %, salvo la temperatura</p><div class="crit-scroll"><table class="crit-t"><thead><tr><th></th>${ms.map(m=>`<th>${esc(m.autor)}<small>${esc(m.n)}</small></th>`).join('')}</tr></thead><tbody>
        <tr><td>Servir a</td>${ms.map(m=>`<td>${cel(tempDe(m))}</td>`).join('')}</tr>
        ${us.map(([k,n])=>`<tr><td>${n}</td>${ms.map(m=>`<td>${cel(val(m,k))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;};
    main=`<h2 class="lec-h">Rangos de cada autor</h2><div class="crit-grid crit-fit">${tabla('Crema')}${tabla('Sorbete')}</div>`;
  }else if(s==='discr'){
    main=`<h2 class="lec-h">Dónde no coinciden</h2>`+DISCREPANCIAS.map((d,i)=>critFicha('d'+i,d.t,d.quien.length+' fuentes',
      `<h4>Qué dice cada una</h4><ul>${d.quien.map(([a,v])=>`<li><b>${esc(a)}:</b> ${esc(v)}</li>`).join('')}</ul><h4>Por qué no coinciden</h4><p>${esc(d.porque)}</p><h4>Qué cambia en la receta</h4><p>${esc(d.consecuencia)}</p><h4>En este sistema</h4><p>${esc(d.sistema)}</p>`)).join('');
    main=main.replace('</h2>','</h2><div class="lec-main" style="display:grid">')+'</div>';
  }else if(s==='azuc'){
    const corv={};CORVITTO_AZUCARES.forEach(a=>corv[a.n.toLowerCase()]=a);
    const hayPod=AROMITALIA_AZUCARES.some(a=>(corv[a.n.toLowerCase()]||{}).pod!=null);const d=(a,b)=>a!=null&&b!=null&&a!==b?' class="dif"':'';
    main=`<h2 class="lec-h">Azúcares: PAC y dulzor</h2><div class="crit-grid">
      <div class="crit-c"><h3>PAC según el peso molecular</h3><p class="cita">Corvitto, pág. 77 · PAC = 342 ÷ peso molecular × 100</p>
        <table class="crit-t"><thead><tr><th>Azúcar</th><th>Peso molecular</th><th>PAC</th></tr></thead><tbody>${CORVITTO_AZUCARES.map(a=>`<tr><td>${esc(a.n)}</td><td>${a.pm}</td><td>${a.pac}</td></tr>`).join('')}</tbody></table></div>
      <div class="crit-c"><h3>Una escala sola</h3><p class="cita">Por qué no mezclar tablas</p><div class="lec-txt" style="padding:0!important;column-width:auto">
        <p>Las escuelas no calculan el PAC igual. Para la dextrosa circulan PAC 190 y 173; para el azúcar invertido, 190 y 139. Ninguno está mal: son métodos distintos.</p>
        <p>Este sistema usa la escala del peso molecular, con la sacarosa como patrón. Un azúcar nuevo se calcula con esa regla, no se copia de otra tabla.</p></div></div>
      <div class="crit-c"><h3>Dos fuentes comparadas</h3><p class="cita">Aromitalia frente a Corvitto · en ámbar, donde dan valores distintos</p><div class="crit-scroll">
        <table class="crit-t"><thead><tr><th>Azúcar</th><th>POD<small>Aromitalia</small></th>${hayPod?'<th>POD<small>Corvitto</small></th>':''}<th>PAC<small>Aromitalia</small></th><th>PAC<small>Corvitto</small></th><th>Solubilidad</th></tr></thead><tbody>
        ${AROMITALIA_AZUCARES.map(a=>{const c=corv[a.n.toLowerCase()]||{};return `<tr><td>${esc(a.n)}</td><td${d(a.pod,c.pod)}>${a.pod}</td>${hayPod?`<td>${cel(c.pod)}</td>`:''}<td${d(a.pac,c.pac)}>${a.pac}</td><td>${cel(c.pac)}</td><td>${esc(a.sol)}</td></tr>`;}).join('')}</tbody></table></div></div></div>`;
  }else if(s==='ingr'){
    const vc=(v,k,r)=>v==null?'<span class="v0">—</span>':(r.pend.includes(k)?`<span class="dif" title="Lectura sin confirmar">${num(v)} ?</span>`:num(v));
    main=`<h2 class="lec-h">Composición de ingredientes</h2><div class="crit-grid"><div class="crit-c"><h3>Crema blanca</h3><p class="cita">Corvitto, pág. 147</p>
      <table class="crit-t"><thead><tr><th>Ingrediente</th><th>Grasa</th><th>POD</th><th>Magros</th><th>Sólidos</th><th>PAC</th></tr></thead><tbody>
      ${CORVITTO_INGREDIENTES.map(r=>`<tr><td>${esc(r.n)}</td><td>${vc(r.mg,'mg',r)}</td><td>${vc(r.pod,'pod',r)}</td><td>${vc(r.lpd,'lpd',r)}</td><td>${vc(r.st,'st',r)}</td><td>${vc(r.pac,'pac',r)}</td></tr>`).join('')}</tbody></table></div>
      <div class="crit-c"><h3>Cómo leerla</h3><div class="lec-txt" style="padding:0!important;column-width:auto"><ul><li>Valores por cada 100 g de ingrediente.</li><li>Magros: sólidos lácteos no grasos.</li><li>La leche en polvo tiene PAC 50 porque es casi mitad lactosa, y la lactosa vale 100.</li></ul></div></div></div>`;
  }else{
    main=`<h2 class="lec-h">El criterio de cada autor</h2><div class="lec-main" style="display:grid">`+METODOS.map(m=>{
      const pb=METODO_PDF[m.autor];const pag=m.pag?(m.autor==='Angelo Corvitto'?paginaCorvitto(m.pag):m.pag):null;const pdf=pb?pb+(pag?'#page='+pag:''):null;
      return critFicha('m'+m.id,m.autor+': '+m.n,m.familia,`<h4>Qué propone</h4><p>${esc(m.propone)}</p><h4>Por qué</h4><p>${esc(m.porque)}</p>${m.ojo?`<h4>Ojo</h4><p>${esc(m.ojo)}</p>`:''}<p><button class="crit-btn" data-action="metodo-go" data-id="${m.id}">Aplicar en el formulador</button></p><div class="cita">${esc(m.autor)}${m.anio?', '+m.anio:''}${pdf?` · <a href="${esc(pdf)}" target="_blank" rel="noopener">PDF</a>`:''}</div>`);}).join('')+'</div>';
  }
  return `<div class="lec"><aside class="lec-ix">${ix}</aside><div class="sol-main">${main}</div></div>`;
};
(function(){ if(ui.tab==='biblio') render(); })();
