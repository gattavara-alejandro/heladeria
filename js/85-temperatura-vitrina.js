/* 15 dic. (1) ARREGLAR DE VERDAD: el botón Arreglar de Recetas ya no lleva al formulador sin guardar;
   arregla la receta ahí mismo (un ingrediente si basta, si no Autoformular completo en segundo plano),
   la guarda y deja Deshacer. Si no hay forma de dejarla en rango, lo dice y no la toca.
   (2) VITRINA: temperatura de trabajo de la vitrina (= obrador.tVitrina, la de Ajustes) y temperatura de
   formulación (obrador.tFormula). "Autoformular" pone esa temperatura a todos los sabores en vitrina y los
   autoformula. El formulador sigue libre: cada receta guarda su propia temperatura. */
(function(){
const clon=x=>JSON.parse(JSON.stringify(x));
const MALES=(r,items)=>{try{return familyChecks(Object.assign({},r,{items}),compute(items,r.type)).filter(L=>L.st==='bad');}catch(e){return [];}};
const AVISOS=(r,items)=>{try{return familyChecks(Object.assign({},r,{items}),compute(items,r.type)).filter(L=>L.st!=='ok');}catch(e){return [];}};
let ocupado=false;
/* Autoformular sobre una copia de la receta, sin abrir el formulador ni tocar lo que está abierto. */
function formularEnFondo(r,temp){return new Promise(res=>{
  const bkCur=cur,bkPrev=ui.prev,bkCh=ui.changes,bkUlt=window._ultimoAuto,bkBase=window._baseUsuario,bkOv=S.settings.overrun;
  const F={};['refreshAll','resumenCorregido','anotarCambios','trabajando','toast'].forEach(k=>F[k]=window[k]);
  let hecho=false,tm=null;
  const fin=ok=>{if(hecho)return;hecho=true;clearTimeout(tm);
    let out=null;try{if(ok&&cur){out={items:clon(cur.items).map(it=>{delete it.auto;return it;}),targets:clon(cur.targets||{}),temp:cur.temp};}}catch(e){}
    Object.keys(F).forEach(k=>window[k]=F[k]);
    cur=bkCur;ui.prev=bkPrev;ui.changes=bkCh;window._ultimoAuto=bkUlt;window._baseUsuario=bkBase;S.settings.overrun=bkOv;window._ajustesBoton=null;window._topeCorregir=false;
    res(out);};
  try{
    cur=clon(r);
    if(!cur.targets||!Object.keys(cur.targets).length)initTargets(cur);
    if(!cur.profile)cur.profile=Object.assign({},DEFAULT_PROFILE);
    /* otra temperatura: igual que moverla en el formulador (onTemp): la meta de PAC se re-mapea a la nueva banda */
    if(temp!=null){const T=clamp(temp,-20,-6);
      if(T!==cur.temp){const oR=pacRangeFor(cur.type,cur.temp),nR=pacRangeFor(cur.type,T),t=cur.targets.pac;
        if(t){if(!t.lock){t.lock=true;t.v=Math.round(clamp(compute(cur.items).pac,oR[0],oR[1]));}
          const rel=clamp((t.v-oR[0])/((oR[1]-oR[0])||1),0,1);t.v=Math.round(nR[0]+rel*(nR[1]-nR[0]));}
        cur.temp=T;try{sincronizarCriterio('temp',T);}catch(e){}}}
    window._ultimoAuto=null;
    window.refreshAll=function(){try{if(typeof asegurarKilo==='function')asegurarKilo();}catch(e){}};
    window.anotarCambios=function(){};window.trabajando=function(){};window.toast=function(){};
    window.resumenCorregido=function(){setTimeout(()=>fin(true),0);};
    tm=setTimeout(()=>fin(false),40000);
    formularTodo();
    if(!hecho&&!(window._ajustesBoton))setTimeout(()=>fin(true),0); /* formularTodo salió sin trabajar */
  }catch(e){fin(false);}
});}
window.formularEnFondo=formularEnFondo;
const resumen=items=>{const c=compute(items);return {fat:c.fat,msnf:c.msnf,sugars:c.sugars,solids:c.solids,pac:c.pac,pod:c.pod,costKg:c.costKg,kcal:c.kcal};};
const sincCur=r=>{if(typeof cur!=='undefined'&&cur&&cur.id===r.id){const keep=cur;cur=clon(r);if(!cur.profile)cur.profile=keep.profile||Object.assign({},DEFAULT_PROFILE);}};
function evalCon(r,items){const bk=cur;try{cur=Object.assign(clon(r),{items:clon(items)});return evaluarHelado(compute(cur.items));}catch(e){return null;}finally{cur=bk;}}
/* el cambio de un ingrediente vale si no empeora la bola ni el diagnóstico */
function noEmpeora(r,items){const a=evalCon(r,r.items),b=evalCon(r,items);if(!a||!b)return false;
  return b.melt<=a.melt+0.03&&(b.modo===a.modo||b.modo==='perfect')&&b.sug.length<=a.sug.length&&b.def.length<=a.def.length&&b.tri.length<=a.tri.length;}
function aplicar(r,items,targets,extra){
  ui.rxDeshacer={id:r.id,items:clon(r.items),type:r.type,summary:r.summary,targets:clon(r.targets||{}),temp:r.temp};
  if(items)r.items=clon(items);if(targets)r.targets=clon(targets);if(extra)Object.assign(r,extra);
  r.summary=resumen(r.items);r.updatedAt=Date.now();sincCur(r);save();}
const nm=x=>fmt(x,Math.round(x)===x?0:1);
const lista=B=>B.map(L=>`${L.n} ${L.msg.replace(' · mínimo ',', mínimo ').replace(' · máximo ',', máximo ')}`).join('; ');
window.rxArreglar=async function(id){
  if(ocupado)return;const r=S.recipes.find(x=>x.id===id);if(!r)return;
  const a=rxArreglo(r);
  if(a&&a.tipo==='libre'){aplicar(r,null,null,{type:'libre'});render();return;}
  const unoOk=a&&a.tipo==='g'&&noEmpeora(r,a.items);
  if(unoOk&&!AVISOS(r,a.items).length){aplicar(r,a.items);render();return;}
  ocupado=true;
  document.querySelectorAll('.rx-fix').forEach(b=>{b.disabled=true;});
  const bt=[...document.querySelectorAll('.rx-fix')].find(b=>(b.getAttribute('onclick')||'').includes(id));if(bt)bt.textContent='Arreglando…';
  let out=null;try{out=await formularEnFondo(r);}catch(e){}
  ocupado=false;
  const antes=MALES(r,r.items);
  if(out&&!MALES(r,out.items).length&&!(unoOk&&AVISOS(r,a.items).length<AVISOS(r,out.items).length)){aplicar(r,out.items,out.targets);render();return;}
  if(a&&a.tipo==='g'){aplicar(r,a.items);render();return;}
  render();
  const queda=out?MALES(r,out.items):antes;
  toast(`${r.name}: con sus ingredientes no se puede dejar dentro de rango (${lista(queda)}). Falta un ingrediente que lo aporte; la receta quedó como estaba.`);
};
window.rxAuto=window.rxArreglar;
window.rxDeshacer=function(){const u=ui.rxDeshacer;if(!u)return;const r=S.recipes.find(x=>x.id===u.id);
  if(r){r.items=u.items;r.type=u.type;r.summary=u.summary;if(u.targets)r.targets=u.targets;if(u.temp!=null)r.temp=u.temp;r.updatedAt=Date.now();sincCur(r);save();}ui.rxDeshacer=null;render();};
/* el botón: siempre arregla aquí mismo */
const _vr=viewRecetas;
viewRecetas=function(){let h=_vr();
  return h.replace(/onclick="rxAuto\('([^']+)'\)"/g,`onclick="rxArreglar('$1')"`).replace(/title="Abrir y autoformular"/g,'title="Autoformular"');};

/* ---------- VITRINA: temperatura de trabajo y de formulación ---------- */
const O=()=>{S.settings.obrador=S.settings.obrador||{};return S.settings.obrador;};
const tV=()=>{const v=O().tVitrina;return v==null||isNaN(v)?-12:+v;};
const tF=()=>{const v=O().tFormula;return v==null||isNaN(v)?tV():+v;};
let vtDeshacer=null,vtProg='';
window.vtSetT=function(k,el){const v=parseFloat(String(el.value).replace(',','.'));if(isNaN(v)){el.value=k==='tVitrina'?tV():tF();return;}
  const x=Math.max(-20,Math.min(-6,Math.round(v*2)/2));
  if(k==='tVitrina'&&O().tFormula==null)O().tFormula=tV();
  O()[k]=x;save();render();};
window.vtFormular=async function(){
  if(ocupado)return;const vit=S.recipes.filter(r=>r.enVitrina);if(!vit.length)return;
  const T=tF();ocupado=true;vtDeshacer=vit.map(r=>({id:r.id,items:clon(r.items),targets:clon(r.targets||{}),temp:r.temp,summary:r.summary}));
  const bien=[],mal=[],lim=[];
  for(let i=0;i<vit.length;i++){const r=vit[i];vtProg=`${i+1}/${vit.length}`;
    const b=document.getElementById('vtAuto');if(b){b.disabled=true;b.textContent='Formulando '+vtProg+'…';}
    await new Promise(z=>setTimeout(z,30));
    let out=null;try{out=await formularEnFondo(r,T);}catch(e){}
    r.temp=T;
    if(out){r.items=out.items;r.targets=out.targets;}
    r.summary=resumen(r.items);r.updatedAt=Date.now();sincCur(r);save();
    const B=AVISOS(r,r.items);
    if(!B.length)bien.push(r);else if(B.some(L=>L.st==='bad'))mal.push(r);else lim.push(r);}
  ocupado=false;vtProg='';render();
  const ns=L=>L.map(r=>r.name).join(', ');
  toast(`${vit.length} sabores formulados a ${nm(T)} °C. En rango: ${bien.length}.`+(lim.length?` Al límite: ${ns(lim)}.`:'')+(mal.length?` Fuera de rango: ${ns(mal)}.`:''));
};
window.vtDeshacerF=function(){if(!vtDeshacer)return;vtDeshacer.forEach(u=>{const r=S.recipes.find(x=>x.id===u.id);if(!r)return;
  r.items=u.items;r.targets=u.targets;r.temp=u.temp;r.summary=u.summary;r.updatedAt=Date.now();sincCur(r);});vtDeshacer=null;save();render();};
const _vv=viewVitrina;
viewVitrina=function(){let h=_vv();
  const n=S.recipes.filter(r=>r.enVitrina).length;
  const caja=`<div class="vt-temps"><button class="btn sec" onclick="vtDeshacerF()" ${vtDeshacer&&!ocupado?'':'style="visibility:hidden" tabindex="-1"'}>Deshacer</button><label>Vitrina<input type="number" step="0.5" value="${tV()}" onchange="vtSetT('tVitrina',this)"> °C</label>`
    +`<label>Formular a<input type="number" step="0.5" value="${tF()}" onchange="vtSetT('tFormula',this)"> °C</label>`
    +`<button class="btn" id="vtAuto" onclick="vtFormular()" ${n&&!ocupado?'':'disabled'}>${ocupado&&vtProg?'Formulando '+vtProg+'…':'Autoformular'}</button>`
    +`</div>`;
  if(/<div class="vt-add">[\s\S]*?<\/select>/.test(h))h=h.replace(/(<div class="vt-add">[\s\S]*?<\/select>(?:<button[^>]*>[^<]*<\/button>)?)/,'$1'+caja);
  return h;};
if(ui.tab==='vitrina'||ui.tab==='recetas')render();
})();
