(function(){
/* ---------- color utils ---------- */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function hex2rgb(h){h=h.replace('#','');if(h.length===3||h.length===4)h=h.split('').map(c=>c+c).join('');const n=parseInt(h.slice(0,6),16);const a=h.length===8?parseInt(h.slice(6,8),16)/255:1;return [n>>16&255,n>>8&255,n&255,a];}
function rgb2hsl(r,g,b){r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b);let h=0,s=0;const l=(mx+mn)/2;if(mx!==mn){const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;h*=60;}return [h,s,l];}
function hsl2rgb(h,s,l){h=((h%360)+360)%360/360;if(s===0){const v=Math.round(l*255);return [v,v,v];}const q=l<.5?l*(1+s):l+s-l*s,p=2*l-q;const f=t=>{t<0&&(t+=1);t>1&&(t-=1);return t<1/6?p+(q-p)*6*t:t<1/2?q:t<2/3?p+(q-p)*(2/3-t)*6:p;};return [Math.round(f(h+1/3)*255),Math.round(f(h)*255),Math.round(f(h-1/3)*255)];}
const out=(r,g,b,a)=>a<1?`rgba(${r}, ${g}, ${b}, ${+a.toFixed(3)})`:'#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join('');
const TOK=/#[0-9a-fA-F]{3,8}\b|rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(?:,\s*[\d.]+\s*)?\)/g;
function parse(t){if(t[0]==='#'){if(![4,5,7,9].includes(t.length))return null;return hex2rgb(t);}const m=t.match(/[\d.]+/g).map(Number);return [m[0],m[1],m[2],m.length>3?m[3]:1];}
/* ---------- qué se puede recolorear ---------- */
const ACENTO0=rgb2hsl(62,95,214);  // #3e5fd6
function esAcento(h,s,l){return s>.5&&h>=222&&h<=232&&l>.45&&l<.62;}       // familia del azul de botones
function esDorado(h,s,l){return s>.5&&h>=34&&h<=46&&l<.4;}                 // títulos de Ingredientes
function esNeutro(h,s,l,ch){return s<.30||ch<.10;}
function mapea(t,modo,P){const c=parse(t);if(!c)return t;const [r,g,b,a]=c;const [h,s,l]=rgb2hsl(r,g,b);
  if(P.acento&&esAcento(h,s,l)){const A=rgb2hsl(...hex2rgb(P.acento));return out(...hsl2rgb(A[0],A[1],clamp(A[2]+(l-ACENTO0[2]),0,1)),a);}
  if(P.titulos&&esDorado(h,s,l)){const A=rgb2hsl(...hex2rgb(P.titulos));return out(...hsl2rgb(A[0],A[1],clamp(A[2]+(l-.31),0,1)),a);}
  if(esNeutro(h,s,l,(Math.max(r,g,b)-Math.min(r,g,b))/255)){const T=modo==='dia'?P.dia:P.noche;if(!T)return t;if(l>.985||l<.015)return t;
    const sat=T.s*(1-Math.pow(Math.abs(2*l-1),8));return out(...hsl2rgb(T.h,sat,l),a);}
  return t;}
/* ---------- recorrer el CSS una vez y guardar los valores originales ---------- */
let ORIG=null;
function recoge(){ORIG=[];const visita=(rules,dentroLight)=>{for(const r of rules){if(r.cssRules&&!r.style){visita(r.cssRules,dentroLight);continue;}if(!r.style)continue;
  const light=/\.light\b/.test(r.selectorText||'');for(let i=0;i<r.style.length;i++){const p=r.style[i];const v=r.style.getPropertyValue(p);if(v&&TOK.test(v)){TOK.lastIndex=0;ORIG.push([r.style,p,v,r.style.getPropertyPriority(p),light?'dia':'noche']);}TOK.lastIndex=0;}}};
  for(const sh of document.styleSheets){if(sh.ownerNode&&sh.ownerNode.id==='paleta-ui')continue;try{visita(sh.cssRules,false);}catch(e){}}}
function aplica(P){if(!ORIG)recoge();for(const [st,p,v,pr,modo] of ORIG){const nv=(P&&P.id!=='actual')?v.replace(TOK,t=>mapea(t,modo,P)):v;if(st.getPropertyValue(p)!==nv)st.setProperty(p,nv,pr);}}
/* ---------- paletas ---------- */
const PALETAS=[
 {id:'actual',n:'Actual',noche:null,dia:null,acento:null,titulos:null,mini:['#1b1b1e','#e2e2e7','#3e5fd6','#8a6514','#f4f1e8']},
 {id:'grafito',n:'Grafito',noche:{h:230,s:.08},dia:{h:225,s:.10},acento:'#3e5fd6',titulos:'#2f4fbf'},
 {id:'azul',n:'Azul noche',noche:{h:222,s:.38},dia:{h:215,s:.40},acento:'#2f6bff',titulos:'#1b7fc4'},
 {id:'pizarra',n:'Pizarra',noche:{h:200,s:.30},dia:{h:195,s:.32},acento:'#0f8fb0',titulos:'#2f5fd0'},
 {id:'violeta',n:'Violeta',noche:{h:255,s:.30},dia:{h:250,s:.34},acento:'#6a4cff',titulos:'#a0307a'},
 {id:'menta',n:'Menta',noche:{h:170,s:.22},dia:{h:160,s:.28},acento:'#3e5fd6',titulos:'#0f7a62'},
 {id:'carbon',n:'Carbón puro',noche:{h:0,s:0},dia:{h:0,s:0},acento:'#3e5fd6',titulos:'#3e5fd6'}];
const ACENTOS=['#3e5fd6','#2f6bff','#0f8fb0','#6a4cff','#d6336c','#0f7a62','#e0590b','#20232a'];
const TITULOS=['#8a6514','#2f4fbf','#1b7fc4','#0f7a62','#a0307a','#6a4cff','#c2410c','#2a2a30'];
const TONOS=[{h:0,s:0},{h:230,s:.08},{h:222,s:.38},{h:200,s:.30},{h:170,s:.22},{h:255,s:.30},{h:330,s:.22},{h:40,s:.25}];
const tonoHex=(T,l)=>out(...hsl2rgb(T.h,T.s,l),1);
function estado(){S.settings=S.settings||{};return S.settings.paleta||null;}
function guarda(P){S.settings.paleta=P;try{save();}catch(e){}}
function mini(P){if(P.mini)return P.mini;const n=P.noche||{h:0,s:0},d=P.dia||{h:0,s:0};return [tonoHex(n,.16),tonoHex(n,.88),P.acento||'#3e5fd6',P.titulos||'#8a6514',tonoHex(d,.9)];}
function pinta(){const el=document.getElementById('palPanel');const P=estado()||{id:'actual'};
  const card=x=>{const m=mini(x);return `<button class="pp-card${P.id===x.id?' on':''}" data-pal="${x.id}"><div class="pp-mini"><div style="background:${m[0]}"><i style="background:${m[2]}"></i><i style="background:${m[3]}"></i></div><div style="background:${m[4]}"><i style="background:${m[2]}"></i><i style="background:${m[1]}"></i></div></div><span class="pp-n">${x.n}</span></button>`;};
  const sw=(lista,clave,actual)=>lista.map(c=>`<button data-k="${clave}" data-v="${c}" class="${(actual||'').toLowerCase()===c?'on':''}" style="background:${c}"></button>`).join('');
  const swT=(clave,actual)=>TONOS.map((T,i)=>`<button data-k="${clave}" data-i="${i}" class="${actual&&actual.h===T.h&&Math.abs(actual.s-T.s)<.001?'on':''}" style="background:linear-gradient(135deg,${tonoHex(T,.22)} 50%,${tonoHex(T,.86)} 50%)"></button>`).join('');
  el.innerHTML=`<div class="pp-hd"><b>Paletas</b><button class="pp-x" data-x="1">×</button></div>
   <div class="pp-grid">${PALETAS.map(card).join('')}</div>
   <div class="pp-fila"><span>Botones</span><div class="pp-sw">${sw(ACENTOS,'acento',P.acento||'#3e5fd6')}</div></div>
   <div class="pp-fila"><span>Títulos de ingredientes</span><div class="pp-sw">${sw(TITULOS,'titulos',P.titulos||'#8a6514')}</div></div>
   <div class="pp-fila"><span>Tono noche</span><div class="pp-sw">${swT('noche',P.noche)}</div></div>
   <div class="pp-fila"><span>Tono día</span><div class="pp-sw">${swT('dia',P.dia)}</div></div>
   <div class="pp-pie"><button data-pal="actual">Volver a la original</button></div>`;}
function usa(P){aplica(P);guarda(P);pinta();}
document.getElementById('palPanel').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.x){abrir(false);return;}
  if(b.dataset.pal){const P=PALETAS.find(x=>x.id===b.dataset.pal);usa(JSON.parse(JSON.stringify(P)));return;}
  const k=b.dataset.k;if(!k)return;const P=JSON.parse(JSON.stringify(estado()||PALETAS[0]));P.id='propia';
  if(k==='acento'||k==='titulos')P[k]=b.dataset.v;else P[k]=TONOS[+b.dataset.i];usa(P);});
function abrir(v){const el=document.getElementById('palPanel');const on=v===undefined?!el.classList.contains('abierto'):v;if(on)pinta();el.classList.toggle('abierto',on);const bt=document.getElementById('btnPaleta');if(bt)bt.classList.toggle('active',on);}
window.abrirPaletas=abrir;
document.addEventListener('keydown',e=>{if(e.key==='Escape')abrir(false);});
const P0=estado();if(P0&&P0.id!=='actual')aplica(P0);
})();
