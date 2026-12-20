/* BIBLIOTECA PARA LEER (12 dic): índice a la izquierda, una ficha por vez a la derecha, letra grande y contraste alto. */
function lecModulos(){if(window._lecM)return window._lecM;
  const leyes={n:'Las cinco leyes',fichas:LEYES.map(L=>({t:L.n,p:[L.d],src:'',cita:'',ley:L.id}))};
  window._lecM=[leyes,...cursoModulos().map(m=>({n:m.n,fichas:m.fichas}))];return window._lecM;}
function lecTit(f){return f.ley?f.t:(typeof tituloFicha==='function'?tituloFicha(f):f.t);}
function lecIr(m,k){ui.lec={m,k};render();const a=document.querySelector('.lec');if(a){const y=a.getBoundingClientRect().top+window.scrollY-80;if(window.scrollY>y)window.scrollTo(0,y);}
  const on=document.querySelector('.lec-list a.on');on&&on.scrollIntoView({block:'nearest'});}
function lecBusca(v){ui.lecQ=v;render();const i=document.getElementById('lecQ');if(i){i.focus();i.setSelectionRange(v.length,v.length);}}
function lecMarca(t,q){const e=esc(t);if(!q)return e;const r=new RegExp('('+q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','gi');return e.replace(r,'<mark>$1</mark>');}
function lecKey(m,k){return m+':'+k;}
function lecTog(m,k){ui.lecOpen=ui.lecOpen||{};const K=lecKey(m,k);ui.lecOpen[K]=!ui.lecOpen[K];render();}
function lecGrp(m,g){ui.lecGC=ui.lecGC||{};const K=m+'|'+g;ui.lecGC[K]=!ui.lecGC[K];render();}
function lecTodas(m,abrir){ui.lecOpen=ui.lecOpen||{};lecModulos()[m].fichas.forEach((f,k)=>{ui.lecOpen[lecKey(m,k)]=abrir;});render();}
function lecIr(m,k){ui.lec={m,k:k||0};if(k!=null){ui.lecOpen=ui.lecOpen||{};ui.lecOpen[lecKey(m,k)]=true;}render();
  const t=k!=null?document.getElementById('lf-'+m+'-'+k):document.querySelector('.lec-main');if(t){const y=t.getBoundingClientRect().top+window.scrollY-80;window.scrollTo(0,Math.max(0,y));}}
function lecFicha(f,m,k,q){const on=!!(ui.lecOpen||{})[lecKey(m,k)];
  const body=on?(()=>{const par=f.p.map(p=>{const t=String(p).trim();if(/^[•·-]\s/.test(t))return `<ul><li>${lecMarca(t.replace(/^[•·-]\s*/,''),q)}</li></ul>`;return `<p>${lecMarca(t,q)}</p>`;}).join('').replace(/<\/ul><ul>/g,'');
    const pdf=f.pag&&(f.pdf||f.src==='Gelatología')?` · <a href="${esc(f.pdf||GELATO_PDF)}#page=${f.pag}" target="_blank" rel="noopener">PDF, página ${f.pag}</a>`:(f.pdf?` · <a href="${esc(f.pdf)}" target="_blank" rel="noopener">PDF</a>`:'');
    return `<div class="lec-txt">${par}${f.cita?`<div class="cita">${esc(f.cita)}${pdf}</div>`:''}</div>`;})():'';
  return `<div class="lec-f${on?' on':''}" id="lf-${m}-${k}"${f.ley?` data-ley="${f.ley}"`:''}><button onclick="lecTog(${m},${k})"><span class="ch">▶</span><span>${lecMarca(lecTit(f),q)}</span>${f.src?`<span class="src">${esc(f.src)}</span>`:''}</button>${body}</div>`;}
bibCurso=function(){
  const M=lecModulos();let cur=ui.lec||{m:0,k:0};if(!M[cur.m])cur={m:0,k:0};
  const q=(ui.lecQ||'').trim().toLowerCase();
  const ix=M.map((m,mi)=>`<div class="lec-mod${!q&&mi===cur.m?' on':''}"><button onclick="ui.lecQ='';lecIr(${mi})"><span class="nn">${mi===0?'★':mi}</span>${esc(m.n)}<span class="ct">${m.fichas.length}</span></button></div>`).join('');
  let main='';
  if(q){const R=[];M.forEach((m,mi)=>m.fichas.forEach((f,k)=>{const t=lecTit(f).toLowerCase();if(t.includes(q)||f.p.join(' ').toLowerCase().includes(q))R.push({mi,k,f,s:t.includes(q)?0:1});}));R.sort((a,b)=>a.s-b.s);
    ui.lecOpen=ui.lecOpen||{};
    main=`<h2 class="lec-h">“${esc(ui.lecQ.trim())}”<span class="sp"></span></h2><div class="lec-res2">${R.length}</div>${R.slice(0,80).map(x=>{const K=lecKey(x.mi,x.k);const on=!!ui.lecOpen[K];return lecFicha(x.f,x.mi,x.k,q).replace('class="lec-f on"','class="lec-f on"');}).join('')}`;
    /* en búsqueda los títulos van plegados: se abren al tocarlos */
    main=main.replace(/<div class="lec-f on"/g,'<div class="lec-f on"');}
  else{const m=M[cur.m];const grupos=[];const G={};m.fichas.forEach((f,k)=>{const g=f.grupo||'';if(!G[g]){G[g]=[];grupos.push(g);}G[g].push(k);});
    const algun=m.fichas.some((f,k)=>(ui.lecOpen||{})[lecKey(cur.m,k)]);
    main=`<h2 class="lec-h">${esc(m.n)}<span class="sp"></span><button onclick="lecTodas(${cur.m},${algun?'false':'true'})">${algun?'Cerrar todas':'Abrir todas'}</button></h2>
      ${grupos.map(g=>{const cerr=!!(ui.lecGC||{})[cur.m+'|'+g];const fs=G[g].map(k=>lecFicha(m.fichas[k],cur.m,k,'')).join('');
        return g&&grupos.length>1?`<div class="lec-grp"><button onclick="lecGrp(${cur.m},'${esc(g).replace(/'/g,'')}')">${cerr?'▸':'▾'} ${esc(g)}<span class="n">${G[g].length}</span></button>${cerr?'':fs}</div>`:fs;}).join('')}`;}
  return `<div class="lec"><aside class="lec-ix"><input id="lecQ" placeholder="Buscar…" value="${esc(ui.lecQ||'')}" oninput="lecBusca(this.value)">${ix}</aside><div class="lec-main">${main}</div></div>`;};
/* los "por qué" del formulador abren la ley en el lector */
(function(){const ab=abrirTeoria;abrirTeoria=function(sec){const k=LEYES.findIndex(L=>L.id===(sec||'s-que'));ui.lec={m:0,k:Math.max(0,k)};ui.lecOpen=ui.lecOpen||{};ui.lecOpen['0:'+Math.max(0,k)]=true;ui.lecQ='';ab(sec);setTimeout(()=>{const e=document.getElementById('lf-0-'+Math.max(0,k));e&&e.scrollIntoView({block:'center'});},120);};})();
/* ← → para pasar de ficha */
document.addEventListener('keydown',e=>{if(ui.tab!=='biblio'||!document.querySelector('.lec')||/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).nodeName||''))return;
  const b=e.key==='ArrowRight'?document.querySelector('.lec-nav .sig'):e.key==='ArrowLeft'?document.querySelector('.lec-nav button:not(.sig)'):null;if(b){e.preventDefault();b.click();}});
(function(){const vb=viewBiblio;viewBiblio=function(){return `<div class="bib-lee">${vb()}</div>`;};})();
(function(){ if(ui.tab==='biblio') render(); })();
