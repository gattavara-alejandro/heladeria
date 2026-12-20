/* 14 dic: etiquetas a medida de la hoja autoadhesiva. Formatos [id, nombre, hoja, columnas, filas, ancho, alto, margen sup., margen izq., sep. horizontal, sep. vertical] en mm. */
(function(){
const HOJAS={carta:[215.9,279.4],a4:[210,297]};
const ETQ=[
 ['c5163','Carta · 2×5 · 101,6×50,8 mm (5163)','carta',2,5,101.6,50.8,12.7,4,4.8,0],
 ['c5164','Carta · 2×3 · 101,6×84,7 mm (5164)','carta',2,3,101.6,84.7,12.7,4,4.8,0],
 ['c5161','Carta · 2×10 · 101,6×25,4 mm (5161)','carta',2,10,101.6,25.4,12.7,4,4.8,0],
 ['c5160','Carta · 3×10 · 66,7×25,4 mm (5160)','carta',3,10,66.7,25.4,12.7,4.8,3.2,0],
 ['a2x4','A4 · 2×4 · 99,1×67,7 mm (L7165)','a4',2,4,99.1,67.7,13.1,4.65,2.5,0],
 ['a2x5','A4 · 2×5 · 105×57 mm','a4',2,5,105,57,6,0,0,0],
 ['a2x7','A4 · 2×7 · 99,1×38,1 mm (L7163)','a4',2,7,99.1,38.1,15.15,4.65,2.5,0],
 ['a3x7','A4 · 3×7 · 70×42,3 mm','a4',3,7,70,42.3,0.45,0,0,0],
 ['a3x7b','A4 · 3×7 · 63,5×38,1 mm (L7160)','a4',3,7,63.5,38.1,15.15,7.2,2.5,0],
 ['a3x8','A4 · 3×8 · 70×37 mm','a4',3,8,70,37,0.5,0,0,0],
 ['a4x10','A4 · 4×10 · 52,5×29,7 mm','a4',4,10,52.5,29.7,0,0,0,0],
 ['a5x13','A4 · 5×13 · 38,1×21,2 mm (L7651)','a4',5,13,38.1,21.2,10.7,4.75,2.5,0],
 ['r5030','Rollo · 50×30 mm','rollo',1,1,50,30,0,0,0,0],
 ['r6229','Rollo · 62×29 mm','rollo',1,1,62,29,0,0,0,0],
 ['r10050','Rollo · 100×50 mm','rollo',1,1,100,50,0,0,0,0],
 ['r100150','Rollo · 100×150 mm','rollo',1,1,100,150,0,0,0,0],
 ['custom','Personalizado','',0,0,0,0,0,0,0,0]];
const CUS0={hoja:'carta',cols:2,rows:5,w:101.6,h:50.8,top:12.7,left:4,gx:4.8,gy:0};
function fmtActual(){const st=S.settings;const id=st.etqFmt||'c5163';let f=ETQ.find(x=>x[0]===id)||ETQ[0];
  if(f[0]==='custom'){const c=Object.assign({},CUS0,st.etqCus||{});return {id:'custom',hoja:c.hoja,cols:+c.cols||1,rows:+c.rows||1,w:+c.w||50,h:+c.h||30,top:+c.top||0,left:+c.left||0,gx:+c.gx||0,gy:+c.gy||0};}
  return {id:f[0],hoja:f[2],cols:f[3],rows:f[4],w:f[5],h:f[6],top:f[7],left:f[8],gx:f[9],gy:f[10]};}
const n1=v=>String(Math.round(v*100)/100);
function etq(r,F){const it=allItemsOf(r);const a=allergensOf(it);const c=compute(r.items,r.type);const veg=isVegan(it);
  const h=F.h,w=F.w;const t=h<28||w<45?'xs':h<45?'s':h<70?'m':'l';
  const nm=Math.min(h*0.13,w*0.06,7);
  const tx=t==='xs'?2.0:t==='s'?2.2:t==='m'?2.6:3.1;
  const alg=a.length?`<b>Alérgenos:</b> <span class="eu">${a.map(x=>`<span class="ex">${esc(ALG[x])}</span>`).join('<span class="sep">·</span>')}</span>`:'<b>Sin alérgenos declarados</b>';
  const vg=veg?'<span class="vg">🌱 Vegano</span>':'';
  return `<div class="etq etq-${t}" style="font-size:${tx}mm"><div class="en" style="font-size:${n1(nm)}mm">${esc(r.name)}</div>
   ${t!=='xs'?`<div class="es">${TYPES[r.type].n} · ${esc(S.settings.nombre)}</div>`:''}
   ${t!=='xs'?`<div class="ei"><b>Ingredientes:</b> ${ingredientList(it)}.</div>`:''}
   <div class="ea">${alg}${vg?' '+vg:''}</div>
   ${t==='l'||t==='m'?`<div class="ev">Valor energético ${fmt0(c.kcal)} kcal/100 g · Grasas ${fmt(c.fat)} g · Azúcares ${fmt(c.sugars+c.lactose)} g · Proteínas ${fmt(c.prot)} g (por 100 g de mezcla). Conservar a −18 °C.</div>`:t==='s'?`<div class="ev">Conservar a −18 °C.</div>`:''}</div>`;}
function hojasHTML(vit,F,copias){
  const lista=[];vit.forEach(r=>{for(let i=0;i<copias;i++)lista.push(r);});
  const rollo=F.hoja==='rollo';const P=rollo?[F.w,F.h]:HOJAS[F.hoja]||HOJAS.carta;const porHoja=rollo?1:F.cols*F.rows;
  const pages=[];for(let i=0;i<lista.length;i+=porHoja)pages.push(lista.slice(i,i+porHoja));
  const css=`<style>@page{size:${P[0]}mm ${P[1]}mm;margin:0}
  #printArea{padding:0!important}
  .etq-page{position:relative;width:${P[0]}mm;height:${P[1]}mm;overflow:hidden;background:#fff;page-break-after:always;break-after:page;box-sizing:border-box}
  .etq-page:last-child{page-break-after:auto;break-after:auto}
  .etq-cell{position:absolute;width:${F.w}mm;height:${F.h}mm;box-sizing:border-box;overflow:hidden}
  .etq{position:absolute;inset:${rollo?1.5:Math.min(2.5,F.h*0.07)}mm;overflow:hidden;color:#000;line-height:1.22;font-family:Inter,system-ui,sans-serif}
  .etq .en{font-weight:800;text-transform:uppercase;line-height:1.05;letter-spacing:.01em;margin-bottom:.6mm}
  .etq .es{color:#444;margin-bottom:.6mm}
  .etq .ea{margin:1.4mm 0 1.2mm;line-height:1.5}.etq .eu{font-weight:800;text-transform:uppercase;letter-spacing:.04em;margin-left:.8mm}.etq .ex{white-space:nowrap}.etq .sep{display:inline-block;padding:0 1.6mm}.etq .ea .vg{margin:.6mm 0 0 0}
  .etq .vg{display:inline-block;border:.35mm solid #000;border-radius:2mm;padding:0 1.2mm;font-weight:800;text-transform:uppercase;white-space:nowrap;line-height:1.35}.etq .ei{margin-bottom:.6mm}.etq .ev{color:#444;margin-top:.6mm}
  @media screen{html body,html{background:#d9d9de!important}html body #printArea{background:transparent!important;padding:8mm 0!important}.etq-page{margin:0 auto 8mm;box-shadow:0 1px 6px rgba(0,0,0,.25)}.etq-cell{outline:.3mm dashed #c4c4cc}}
  </style>`;
  return css+pages.map(pg=>`<div class="etq-page">${pg.map((r,k)=>{const col=k%F.cols,row=Math.floor(k/F.cols);
    const x=rollo?0:F.left+col*(F.w+F.gx),y=rollo?0:F.top+row*(F.h+F.gy);
    return `<div class="etq-cell" style="left:${n1(x)}mm;top:${n1(y)}mm">${etq(r,F)}</div>`;}).join('')}</div>`).join('');}
const pvOrig=printVitrina;
printVitrina=function(kind){
  if(kind!=='labels')return pvOrig(kind);
  const vit=S.recipes.filter(r=>r.enVitrina).sort((a,b)=>a.name.localeCompare(b.name));
  const F=fmtActual();const cop=Math.max(1,Math.min(99,S.settings.etqCopias|0||1));
  document.body.classList.remove('print-labels');
  document.getElementById('printArea').innerHTML=hojasHTML(vit,F,cop);
  setTimeout(()=>{window.print();controles(F,cop);},50);};
function controles(F,cop){
  const bar=document.querySelector('#impPrev .ip-bar');if(!bar)return;
  const st=S.settings;const c=Object.assign({},CUS0,st.etqCus||{});
  const d=document.createElement('div');d.className='ip-etq';
  d.innerHTML=`<select data-e="fmt">${ETQ.map(f=>`<option value="${f[0]}" ${F.id===f[0]?'selected':''}>${f[1]}</option>`).join('')}</select>
   <label>Copias <input type="number" min="1" max="99" data-e="cop" value="${cop}"></label>
   ${F.id==='custom'?`<div class="ip-cus"><label>Hoja <select data-c="hoja">${[['carta','Carta'],['a4','A4'],['rollo','Rollo']].map(([v,t])=>`<option value="${v}" ${c.hoja===v?'selected':''}>${t}</option>`).join('')}</select></label>
     ${[['w','Ancho'],['h','Alto'],['cols','Columnas'],['rows','Filas'],['top','Sup.'],['left','Izq.'],['gx','Sep. H'],['gy','Sep. V']].map(([k,t])=>`<label>${t} <input type="number" step="${k==='cols'||k==='rows'?1:0.1}" min="0" data-c="${k}" value="${c[k]}"></label>`).join('')}</div>`:''}`;
  bar.insertBefore(d,bar.firstChild);
  const otra=()=>{save();printVitrina('labels');};
  d.querySelector('[data-e="fmt"]').onchange=e=>{st.etqFmt=e.target.value;otra();};
  d.querySelector('[data-e="cop"]').onchange=e=>{st.etqCopias=Math.max(1,Math.min(99,parseInt(e.target.value)||1));otra();};
  d.querySelectorAll('[data-c]').forEach(i=>i.onchange=e=>{const k=e.target.dataset.c;st.etqCus=Object.assign({},CUS0,st.etqCus||{});st.etqCus[k]=k==='hoja'?e.target.value:(parseFloat(String(e.target.value).replace(',','.'))||0);otra();});}
})();
