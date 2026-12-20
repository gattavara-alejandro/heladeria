/* 14 dic: Cartel, Etiquetas, Hoja de pesada y Ficha se ven primero en una vista previa (hoja blanca).
   Desde ahí: Imprimir (navegador) o, dentro del visor de Claude que no deja imprimir, Descargar para imprimir
   (un .html que al abrirlo se imprime solo). Exportar en el visor guarda el .json con la misma vía. */
(function(){
let DL=null;
const enVisor=window.top!==window&&window.claude&&typeof window.claude.use==='function';
if(enVisor){try{window.claude.use('downloads').then(n=>{DL=n||null;}).catch(()=>{});}catch(e){}}
const printOrig=window.print.bind(window);
function nombre(a){if(a.querySelector('.cartel'))return 'cartel_alergenos.html';
  if(a.querySelector('.label,.etq'))return 'etiquetas.html';
  if(/Hoja de pesada/i.test(a.textContent))return 'hoja_de_pesada.html';
  return 'ficha.html';}
async function guardar(filename,data){
  try{await DL.save({filename,data});toast('Archivo listo: '+filename);return true;}
  catch(e){if(!(e&&e.code==='declined'))toast('No se pudo guardar el archivo aquí.');return false;}}
const EXTRA=`#printArea,#printArea *{background:#fff!important;color:#000!important;box-shadow:none!important}#printArea .dot{background:none!important;width:auto!important;height:auto!important}#printArea .dot::before{content:"●";color:#000}`;
function docHTML(inner,cls,paraPantalla){
  let css=[...document.querySelectorAll('style,link[rel="stylesheet"]')].filter(s=>s.id!=='vista-previa-impresion').map(s=>{
    if(s.tagName==='STYLE')return s.outerHTML;
    try{return '<style>'+[...s.sheet.cssRules].map(r=>r.cssText).join('\n')+'</style>';}
    catch(e){return '<link rel="stylesheet" href="'+s.href+'">';}
  }).join('\n');
  if(paraPantalla)css=css.replace(/@media\s+print/g,'@media all');
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Imprimir</title>${css}
<style>html,body{background:#fff!important;color:#000!important;overflow:visible!important}body>*:not(#printArea){display:none!important}#printArea{display:block!important}${paraPantalla?'#printArea{padding:12mm 12mm 20mm}':''}${EXTRA}</style>
</head><body class="${cls}"><div id="printArea">${inner}</div>${paraPantalla?'':'<script>window.addEventListener("load",()=>setTimeout(()=>window.print(),300));<\/script>'}</body></html>`;}
function cerrar(){const o=document.getElementById('impPrev');if(o)o.remove();document.removeEventListener('keydown',esc,true);
  const a=document.getElementById('printArea');if(a)a.innerHTML='';}
function esc(e){if(e.key==='Escape'){e.stopPropagation();cerrar();}}
window.print=function(){
  const a=document.getElementById('printArea');if(!a||!a.innerHTML.trim())return printOrig();
  const inner=a.innerHTML,cls=document.body.className.replace(/"/g,''),fn=nombre(a);
  cerrar();a.innerHTML=inner;
  const o=document.createElement('div');o.id='impPrev';
  o.innerHTML=`<div class="ip-bar"><button class="ip-go">🖨 ${DL?'Descargar para imprimir':'Imprimir'}</button><button class="ip-x" title="Cerrar">×</button></div><iframe></iframe>`;
  document.body.appendChild(o);
  o.querySelector('iframe').srcdoc=docHTML(inner,cls,true);
  o.querySelector('.ip-x').onclick=cerrar;
  o.addEventListener('click',e=>{if(e.target===o)cerrar();});
  o.querySelector('.ip-go').onclick=async()=>{
    if(DL){if(await guardar(fn,docHTML(inner,cls,false)))cerrar();}
    else{o.style.display='none';a.innerHTML=inner;printOrig();cerrar();}};
  document.addEventListener('keydown',esc,true);};
const dlOrig=download;
download=function(name,obj){if(!DL)return dlOrig(name,obj);guardar(name,JSON.stringify(obj,null,2));};
})();
