/* =====================================================================
   ESTADO PERSISTENTE (localStorage) + utilidades
   ===================================================================== */
const LS_KEY='heladeria.v1'+(window.HCUENTA&&HCUENTA.uid?'.'+HCUENTA.uid:'');
/* autoBalance: el modo Auto/Manual se recuerda. Es la decision mas
   consecuente de todo el formulador -si mandan las perillas o los
   gramos- y al recargar volvia siempre a Auto, asi que quien trabaja a
   mano se la encontraba cambiada cada manana sin avisar. */
const DEFAULT_SETTINGS={theme:'dark',nombre:'Mi Heladería',moneda:'€',densidad:1.08,overrun:30,tinaL:5,bolaG:70,foodCost:30,mermaPast:2,mermaMant:3,autoBalance:true,
  formatos:[{n:'1 bola',bolas:1,precio:3.0},{n:'2 bolas',bolas:2,precio:4.5},{n:'3 bolas',bolas:3,precio:5.5},{n:'Tarrina 500 ml',ml:500,precio:9.0},{n:'Tarrina 1 L',ml:1000,precio:16.0}],
  /* =====================================================================
     CAPA 3 · EL OBRADOR
     ---------------------------------------------------------------------
     Datos de proceso que NO son de la receta: se cargan una vez y valen
     para todo lo que sale de esta casa. De aqui salen tres cosas que
     hasta ahora no se podian calcular: si el proceso alcanza lo que la
     receta necesita, el cristal real frente al potencial, y si los
     veinte sabores caben en la UNICA temperatura que tiene la vitrina.
     ===================================================================== */
  obrador:{
    tPast:85,          // temperatura maxima de pasteurizacion que alcanza el equipo
    homog:'turmix',    // 'si' | 'turmix' | 'no'
    cubaL:6,           // capacidad nominal de la mantecadora, en litros
    tVitrina:-12,      // LA temperatura de la vitrina: una sola para toda la carta
    abatidor:true,
    minAbat:15,        // minutos reales desde la maquina hasta -18 en el centro
    cuchillas:'buenas',// 'buenas' | 'gastadas'
    choques:0          // ciclos de choque termico estimados hasta el consumo
  }};
let S=loadState();
function loadState(){
  try{const raw=localStorage.getItem(LS_KEY);if(raw){const s=JSON.parse(raw);s.settings=Object.assign({},DEFAULT_SETTINGS,s.settings||{});s.settings.obrador=Object.assign({},DEFAULT_SETTINGS.obrador,s.settings.obrador||{});s.ingOverrides=s.ingOverrides||{};s.customIngs=(s.customIngs||[]).map(limpiarIngPropio).filter(ci=>ci.id);s.recipes=s.recipes||[];s.prod=s.prod||[];s.stock=s.stock||{};s.ventas=s.ventas||[];return s;}}catch(e){console.warn('estado corrupto',e);}
  return {settings:Object.assign({},DEFAULT_SETTINGS),ingOverrides:{},customIngs:[],recipes:[],prod:[],stock:{},ventas:[]};
}
/* LIMPIEZA DE DATOS QUE ENTRAN DE FUERA (archivos importados, ingredientes propios).
   Los nombres de ingredientes se pintan en muchos sitios como HTML: se les quitan
   los caracteres que permitirían inyectar código (<, >, comillas dobles, `).
   El id se limita a letras, números, _ y -, porque va dentro de atributos. */
function limpiarIngPropio(ci){
  const o=Object.assign({},ci||{});
  o.n=String(o.n==null?'':o.n).replace(/[<>"`]/g,'').trim().slice(0,120);
  o.id=String(o.id==null?'':o.id).replace(/[^A-Za-z0-9_-]/g,'').slice(0,60);
  if(o.prov!=null)o.prov=String(o.prov).replace(/[<>"`]/g,'').slice(0,120);
  return o;
}
/* Una receta importada puede venir incompleta (sin targets, sin tipo...):
   se completa para que se pueda abrir. Devuelve null si no es una receta. */
function normalizarReceta(r){
  if(!r||typeof r!=='object'||!Array.isArray(r.items))return null;
  const o=Object.assign({},r);
  o.id=o.id?String(o.id):uid();
  o.name=String(o.name==null||o.name===''?'Receta sin nombre':o.name).slice(0,160);
  if(typeof TYPES!=='undefined'&&!TYPES[o.type])o.type=Object.keys(TYPES)[0];
  if(!o.targets||typeof o.targets!=='object'||Array.isArray(o.targets))o.targets={};
  o.items=o.items.filter(it=>it&&it.id!=null).map(it=>Object.assign({},it,{id:String(it.id).replace(/[^A-Za-z0-9_-]/g,''),g:Number(it.g)||0}));
  return o;
}
/* Antes de reemplazar todo con "Importar copia", se descarga lo actual y se
   deja además una copia en el navegador (heladeria.respaldo). */
function respaldoAntesDeImportar(){
  const nombre='heladeria_respaldo_antes_de_importar_'+fechaLocal(0)+'.json';
  try{localStorage.setItem('heladeria.respaldo',JSON.stringify({fecha:new Date().toISOString(),datos:S}));}catch(e){console.warn('No cupo el respaldo en el navegador',e);}
  try{const b=new Blob([JSON.stringify(S,null,1)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=nombre;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);}catch(e){console.warn('No se pudo descargar el respaldo',e);}
}
function save(){try{localStorage.setItem(LS_KEY,JSON.stringify(S));}catch(e){toast('No se pudo guardar (almacenamiento lleno o bloqueado).');}}
const uid=()=>Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-3);
const fmt=(v,d=1)=>(v==null||isNaN(v))?'—':Number(v).toLocaleString('es-ES',{minimumFractionDigits:d,maximumFractionDigits:d});
const fmt0=v=>fmt(v,0);
/* Fecha LOCAL (no UTC): en Chile, desde las 21 h toISOString ya daba el día siguiente. */
const fechaLocal=(n=0)=>{const x=new Date();x.setDate(x.getDate()+n);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');};
const hoyApp=()=>typeof gvHoy==='function'?gvHoy():fechaLocal(0);
const mananaApp=()=>typeof gvMas==='function'?gvMas(hoyApp(),1):fechaLocal(1);
const money=(v,d=2)=>(typeof moneyFmt==='function'?moneyFmt(v,d):fmt(v,d)+' '+S.settings.moneda);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
/* EL AVISO DURA LO QUE CUESTA LEERLO.
   Eran 2,6 segundos fijos para cualquier mensaje, asi que los largos
   -"no hay mezcla que de PAC 291 sin pasarse de tope... el maximo es
   214"- se borraban antes de poder leerlos y parecia que el boton no
   hubiera hecho nada. Ahora el tiempo va con el largo del texto (unos
   18 caracteres por segundo, entre 3 y 14 s), se detiene mientras tengas
   el raton encima y se cierra de un clic si ya lo leiste. */
let toastT;
function toast(m){
  const t=document.getElementById('toast');
  t.textContent=m;t.classList.add('show');
  const cerrar=()=>t.classList.remove('show');
  const programar=ms=>{clearTimeout(toastT);toastT=setTimeout(cerrar,ms);};
  programar(Math.max(3000,Math.min(14000,String(m).length*55)));
  t.onclick=()=>{clearTimeout(toastT);cerrar();};
  t.onmouseenter=()=>clearTimeout(toastT);
  t.onmouseleave=()=>programar(2000);
}

/* Ingredientes efectivos = base + personalizados + overrides (precio, stock, etc.) */
function allIngs(){
  const map=new Map();
  BASE_ING.forEach(i=>map.set(i.id,Object.assign({},i)));
  S.customIngs.forEach(i=>map.set(i.id,Object.assign({src:'u'},i)));
  Object.entries(S.ingOverrides).forEach(([id,o])=>{if(map.has(id))Object.assign(map.get(id),o);});
  return [...map.values()];
}
let ING_CACHE=null;function ings(){if(!ING_CACHE)ING_CACHE=allIngs();return ING_CACHE;}
function ing(id){return ings().find(i=>i.id===id);}
function invalidateIngs(){ING_CACHE=null;}

/* =====================================================================
   MOTOR DE CÁLCULO — composición de la mezcla
   items: [{id, g, fixed}]  → totales por masa real y % sobre mezcla
   ===================================================================== */
const NUM_COLS=['mgl','mgc','mgo','gel','cas','ser','pro','lac','azu','pol','cac','sol','agua','pac','pod','kcal'];

/* =====================================================================
   EL BRIX DEL LOTE
   ---------------------------------------------------------------------
   La fruta es el ingrediente mas variable que existe: dos frutos de la
   misma variedad pueden tener 8 o 16 Brix segun madurez, lluvia y
   cosecha. Eso es el DOBLE de azucar -y como ese azucar es fructosa y
   glucosa, con PAC 190, el PAC de la receta se mueve solo de un lote a
   otro sin que nadie toque nada-.

   Por eso la fruta no puede guardarse como una composicion fija de
   tabla. El Brix viaja con el INGREDIENTE DE LA RECETA (it.brix), no con
   el ingrediente de la biblioteca: la misma fresa puede entrar a 9 Brix
   en marzo y a 14 en junio, y las dos recetas tienen que poder convivir.

   El delta se trata como azucar de fruta, que es lo que es: PAC 190 y
   POD ~130. No se escala la composicion en proporcion -eso reventaria en
   un limon, que tiene 2 % de azucar- sino que se suma la diferencia.
   ===================================================================== */
function esFruta(I){return I&&(I.cat==='Fruta'||/^pure_|^zumo_/.test(I.id||''));}
function brixBase(I){return Math.round(((I.azu||0)+Number.EPSILON)*10)/10;}
function ingBrix(I,brix){
  if(brix==null||!isFinite(brix))return I;
  const d=clamp(brix,0,60)-(I.azu||0);
  if(Math.abs(d)<0.05)return I;
  const J=Object.assign({},I);
  J.azu=Math.max(0,(I.azu||0)+d);
  J.sol=Math.max(0,(I.sol||0)+d);
  J.agua=Math.max(0,(I.agua||0)-d);
  J.pac=Math.max(0,(I.pac||0)+d*1.9);   // fructosa y glucosa: PAC 190
  J.pod=Math.max(0,(I.pod||0)+d*1.3);   // mezcla de azucares de fruta
  J.kcal=Math.max(0,(I.kcal||0)+d*4);
  J._brix=brix;
  return J;
}
/* El ingrediente tal y como entra HOY en esta receta. */
function ingDe(it){const I=ing(it.id);return (I&&it&&it.brix!=null)?ingBrix(I,it.brix):I;}

/* =====================================================================
   CAPA 1 · LO QUE LA PLANILLA NO VE
   ---------------------------------------------------------------------
   Tres cosas que la columna "materia grasa" y el numero unico de PAC
   esconden, y que son la causa de la mitad de los diagnosticos errados:

   1 CLASES DE GRASA. La grasa "otra" no es una sola cosa. El coco y la
     palma cristalizan como la manteca de cacao; los aceites liquidos y
     las pastas de frutos secos no cristalizan nunca. 10 % de grasa de
     pistacho marca igual que 10 % de grasa lactea y da mucha menos
     estructura, porque la grasa liquida NO coalesce. De ahi la grasa
     estructural equivalente: la grasa ponderada por lo que de verdad
     puede sostener la espuma.
   2 PAC POR ORIGEN. Un helado con licor que no cuaja se diagnostica como
     "PAC alto, baja azucar" -y bajando azucar sigue sin cuajar, porque
     el PAC no lo puso el azucar. El alcohol no es azucar.
   3 EMULSIONANTE SEPARADO DEL ESTABILIZANTE. Los neutros comerciales
     llevan los dos en un solo polvo: el de cremas trae 68 % de
     mono/digliceridos y el de sorbetes 2 %. Esa es la diferencia entre
     los dos, no el espesante. Y de eso depende que la grasa coalesca.
   ===================================================================== */
const FAT_HARD_RE=/coco|palma|palm\b|babas[uú]/i;
/* Ponderacion por capacidad de coalescencia parcial. La lactea es la
   referencia; la dura coalesce pero endurece; la blanda casi no aporta. */
const FAT_W={milk:1, cocoa:.9, hard:.9, soft:.25};
function emulPct(I){
  const s=(I.id||'')+' '+(I.n||'');
  if(/lecitina|monodigli|mono y digli|e471|emulsionante|naturemul|polisorbato/i.test(s))return I.sol||100;
  if(I.role==='estab'&&(I.mgo||0)>20)return I.mgo;   // neutro de cremas = espesante + mono/digliceridos
  if(/^yema/.test(I.id||''))return 10;               // ~10 % de fosfolipidos en la yema
  return 0;
}
/* Solo la fibra que fermenta en el colon tiene limite digestivo. */
function fibFermPct(I){
  return /inulina|oligofruct|achicoria|\bfos\b/i.test((I.id||'')+' '+(I.n||''))?(I.sol||0):0;
}

/* Lo que endurece (PAC negativo por kilo) en las plantillas de cada
   familia: la referencia contra la que se mide lo que sobra o falta. */
const _durezaRef={};
function durezaRefFam(tipo){
  if(_durezaRef[tipo]!=null)return _durezaRef[tipo];
  let v=0;
  try{const L=(typeof TEMPLATES!=='undefined'?TEMPLATES:[]).filter(t=>t.type===tipo);
    if(L.length){v=L.reduce((a,tp)=>{let m=0,n=0;tp.items.forEach(([id,g])=>{const I=ing(id);if(!I)return;m+=g;if(I.pac<0)n+=g*I.pac/100;});return a+(m>0?n/m*1000:0);},0)/L.length;}
  }catch(e){return 0;}
  return (_durezaRef[tipo]=v);
}
function compute(items,tipo){
  const t={mass:0};NUM_COLS.forEach(c=>t[c]=0);t.cost=0;t.sePos=0;t.seNeg=0;t.alc=0;t.stabG=0;
  t.fatHardG=0;t.fatSoftG=0;t.emulG=0;t.emulEnNeutroG=0;t.fibFermG=0;t.alcG=0;
  t.pacSrc={azucares:0,lactosa:0,alcohol:0,polioles:0,otros:0};
  items.forEach(it=>{const I=ingDe(it);if(!I||!(it.g>0))return;const g=it.g;t.mass+=g;
    NUM_COLS.forEach(c=>t[c]+=g*(I[c]||0)/100);
    t.cost+=g*(I.price||0)/1000;
    if(I.role==='estab')t.stabG+=g*(I.neutro!=null?I.neutro:1);
    if(I.pac<0)t.seNeg+=g*I.pac/100;   // lo que ENDURECE (grasas, pastas, cacao): el PAC lo resta
    if(I.pac>0)t.sePos+=g*I.pac/100;   // equivalentes de sacarosa (solo contribuciones positivas) para la física de congelación
    /* --- clases de grasa: el emulsionante no cuenta como grasa estructural --- */
    const emu=emulPct(I); t.emulG+=g*emu/100;
    if(I.role==='estab')t.emulEnNeutroG+=g*emu/100;   // solo lo que viene DENTRO del neutro descuenta espesante
    const mgo=g*(I.mgo||0)/100 - (I.role==='estab'?g*emu/100:0);
    if(mgo>0){ if(FAT_HARD_RE.test((I.id||'')+' '+(I.n||'')))t.fatHardG+=mgo; else t.fatSoftG+=mgo; }
    t.fibFermG+=g*fibFermPct(I)/100;
    if(I.cat==='Alcohol')t.alcG+=g;
    /* --- PAC por origen --- */
    const pacG=g*(I.pac||0)/100;
    if(pacG>0){
      if(I.cat==='Alcohol')t.pacSrc.alcohol+=pacG;
      else{const a=I.azu||0,l=I.lac||0,po=I.pol||0,sum=a+l+po;
        if(sum<=0)t.pacSrc.otros+=pacG;
        else{t.pacSrc.azucares+=pacG*a/sum;t.pacSrc.lactosa+=pacG*l/sum;t.pacSrc.polioles+=pacG*po/sum;}}
    }
  });
  const m=t.mass||1;
  const pct=k=>t[k]/m*100;
  const fat=pct('mgl')+pct('mgc')+pct('mgo');
  const milkProt=pct('cas')+pct('ser');
  const msnf=(pct('cas')+pct('ser')+pct('lac'))*1.09;   // ESLM estimado: proteínas lácteas + lactosa + ~9 % sales minerales
  const sugars=pct('azu')+pct('pol');
  const solids=pct('sol'), water=pct('agua');
  const cocoa=pct('cac');
  const other=Math.max(0,solids-fat-msnf-sugars);
  const pacKg=t.pac/m*1000, podKg=t.pod/m*1000;
  const fatHard=t.fatHardG/m*100, fatSoft=t.fatSoftG/m*100, emul=t.emulG/m*100;
  const r={mass:t.mass,fat,msnf,milkProt,prot:milkProt+pct('pro'),lactose:pct('lac'),sugars,solids,water,cocoa,other,
    pac:pacKg,pod:podKg,kcal:t.kcal/m*100,costKg:t.cost/m*1000,
    fatMilk:pct('mgl'),fatCocoa:pct('mgc'),fatOther:pct('mgo'),polyols:pct('pol'),stab:t.stabG/m*100,
    /* --- CAPA 1 --- */
    fatHard,fatSoft,emul,
    alcPct:t.alcG/m*100, fibFerm:t.fibFermG/m*100,
    /* El estabilizante que de verdad ESPESA: el polvo de neutro menos la
       parte de el que en realidad es emulsionante. La lecitina de la yema
       emulsiona pero no es neutro, asi que no descuenta aqui. */
    stabNet:Math.max(0,(t.stabG-t.emulEnNeutroG)/m*100),
    /* Grasa estructural equivalente: lo unico que de verdad sostiene la espuma. */
    fatStruct:pct('mgl')*FAT_W.milk+pct('mgc')*FAT_W.cocoa+fatHard*FAT_W.hard+fatSoft*FAT_W.soft,
    /* Grasa que endurece a temperatura de vitrina (la que cristaliza). */
    fatFirm:pct('mgc')+fatHard,
    pacSrc:{azucares:t.pacSrc.azucares/m*1000, lactosa:t.pacSrc.lactosa/m*1000,
            alcohol:t.pacSrc.alcohol/m*1000, polioles:t.pacSrc.polioles/m*1000,
            otros:t.pacSrc.otros/m*1000, minerales:(msnf*10)*0.21}};
  // Física de congelación (método de Leighton / Goff): equivalentes de sacarosa por 100 g de agua
  const seG=t.sePos/m*1000 + (msnf*10)*0.21;   // + sales de los lácteos (~21 % del ESLM como equivalente sacarosa)
  /* 20 dic: LA BOLA Y EL PAC TIENEN QUE DECIR LO MISMO. El PAC resta lo
     que endurece (aceite -140, pastas de frutos secos, cacao), pero la
     fisica de congelacion solo miraba los azucares: un sorbete con 50 g
     de aceite de oliva marcaba PAC bajo ("demasiado duro") y, al subir
     los azucares hasta la meta, la bola salia derretida. Ningun boton
     podia dejar las dos cosas en verde. Ahora la fisica cuenta tambien lo
     que endurece, MEDIDO RESPECTO A LA RECETA DE REFERENCIA DE SU FAMILIA
     (un chocolate ya trae su cacao en la tabla y en sus rangos de hielo):
     solo pesa lo que se sale de lo normal en esa familia. Libre sigue
     igual (su ventana ya sale de la propia mezcla). */
  const tipoF=tipo||((typeof cur!=='undefined'&&cur&&cur.type)||null);
  const seNegKg=t.seNeg/m*1000;
  const dureza=(tipoF&&tipoF!=='libre'&&typeof durezaRefFam==='function')?(seNegKg-durezaRefFam(tipoF)):0;
  const seF=Math.max(seG*0.4,seG+dureza);
  r.seG=seF; r.seGBruto=seG; r.durezaExtra=dureza; r.waterG=water*10;
  r.frozenAt=T=>frozenFraction(seF,water*10,T);
  r.fp=freezingPoint(seF/(seF+water*10)*100);
  r.tServAt=target=>optimalServingTemp(seF,water*10,target);
  r.tServ=optimalServingTemp(seF,water*10);
  /* Etanol puro sobre el mix: el techo duro esta en 5 %, y por encima de
     3 % ninguna correccion de azucares alcanza. Se estima desde el PAC que
     aporta la categoria Alcohol (etanol ~ PAC 450 en la escala sacarosa). */
  r.ethanol=r.pacSrc.alcohol/4.5/10;
  return r;
}
/* =====================================================================
   PERCEPCION: el POD calculado NO es el dulzor que se siente.
   La grasa enmascara (pide mas POD) y el aire aisla del frio, y en frio
   percibimos menos dulce (pide menos POD). Devuelve el POD percibido
   equivalente, para compararlo contra el objetivo de la familia.
   ===================================================================== */
function podPercibido(c,overrun){
  const ov=(overrun==null?30:overrun);
  const kGrasa=1-(c.fat-8)*0.012;      // +1 % de grasa ~ -1,2 % de dulzor percibido
  const kAire =1+(ov-30)*0.0015;       // +10 % de aire ~ +1,5 % de dulzor percibido
  return c.pod*clamp(kGrasa,0.75,1.25)*clamp(kAire,0.85,1.2);
}
function interp(table,x,ix=0,iy=1){
  if(x<=table[0][ix])return table[0][iy];
  for(let i=1;i<table.length;i++){if(x<=table[i][ix]){const [x0,y0]=[table[i-1][ix],table[i-1][iy]],[x1,y1]=[table[i][ix],table[i][iy]];return y0+(y1-y0)*(x-x0)/(x1-x0);}}
  const a=table[table.length-2],b=table[table.length-1];return b[iy]+(b[iy]-a[iy])*(x-b[ix])/(b[ix]-a[ix]);
}
function freezingPoint(sucrosePct){return interp(SUCROSE_FP,clamp(sucrosePct,0,78));}
function sucrosePctAt(T){ // inversa: % sacarosa en fase líquida que congela a T
  if(T>=0)return 0;const tab=SUCROSE_FP.map(p=>[-p[1],p[0]]);return interp(tab,-T);
}
function frozenFraction(seG,waterG,T){
  if(!(waterG>0))return 0;if(T>=freezingPoint(seG/(seG+waterG)*100))return 0;
  const s=sucrosePctAt(T);if(s<=0||s>=99)return 0;
  const unfrozen=seG*(100-s)/s;return clamp(1-unfrozen/waterG,0,1);
}
function optimalServingTemp(seG,waterG,target=0.72){ // temperatura a la que ~72 % del agua está congelada
  let lo=-30,hi=0;for(let i=0;i<40;i++){const mid=(lo+hi)/2;if(frozenFraction(seG,waterG,mid)>target)lo=mid;else hi=mid;}return (lo+hi)/2;
}

/* Rango de PAC según la temperatura de servicio.
   Tabla del Máster de Heladería EPGB (César Romero): a −10 °C corresponden
   241–260 puntos y cada grado más frío suma 20 puntos. */
/* La temperatura cuya banda de PAC contiene ese PAC. Es la inversa exacta
   de pacRangeFor: si la banda de -12 es 281-300, un PAC de 291 es un
   helado de -12, y pedir 305 es pedir un helado de -13 aunque no lo hayas
   dicho. Mover el PAC sin mover la temperatura era formular contra una
   vitrina que no existe. */
/* EL PAC DE REFERENCIA ES DE CADA FAMILIA, NO UNO SOLO PARA TODAS.
   pacRangeFor aplicaba la misma tabla -241 puntos a -10 grados, +20 por
   cada grado mas frio- a cualquier familia, asi que a -12 le pedia
   281-300 lo mismo a un sorbete que a un chocolate. Y eso no se sostiene:
   el PAC que hace falta depende del agua y de los solidos de la mezcla.
   Resultado: cargabas cualquier plantilla que no fuera de crema y se
   encendian todas las alarmas con el PAC muy fuera, aunque la receta
   fuera correcta.
   Lo comprobado una a una con la fraccion de hielo que calcula el propio
   programa a la temperatura de servicio de cada familia:
     crema 283 -> 68 %   chocolate 175 -> 67 %   frutos secos 195 -> 69 %
     yogur 243 -> 72 %   sorbete   337 -> 66 %   citrico      321 -> 69 %
     vegano 126 -> 74 %  paleta    416 -> 71 %
   Todas congelan entre el 66 y el 74 %: las recetas estaban bien y la
   vara estaba mal. Estas cifras son el PAC de la receta de referencia de
   cada familia a SU temperatura de servicio; de ahi se mueve con la misma
   regla de 20 puntos por grado, que es la que acopla PAC y temperatura. */
/* CENTRO de las recetas de la familia, no la primera de la lista.
   Estaba tomado de la primera plantilla de cada familia, y dentro de una
   misma familia las recetas se separan: en sorbetes, frambuesa da 337 y
   mango 317. Con la referencia en 337 y banda estrecha, el mango salia
   suspendido. Ahora cada cifra es el punto medio entre la mas blanda y
   la mas dura de su familia, medido sobre las propias plantillas. */
const PAC_REF={crema:283,libre:283,chocolate:175,frutosecos:189,yogur:243,
               sorbete:327,citrico:321,vegano:126,paleta:416};
function pacBase(type,temp){
  const T=TYPES[type]||{}, tRef=T.temp||-12;
  const ref=PAC_REF[type]!=null?PAC_REF[type]:241+(-tRef-10)*20;
  return ref+(tRef-clamp(temp,-20,-6))*20;      // cada grado mas frio, +20
}
function tempParaPac(pac){
  const type=(typeof cur!=='undefined'&&cur&&cur.type)||'crema';
  const T=TYPES[type]||{}, tRef=T.temp||-12;
  const ref=PAC_REF[type]!=null?PAC_REF[type]:241+(-tRef-10)*20;
  return clamp(Math.round(tRef-(pac-ref)/20),-20,-6);
}
/* FAMILIA LIBRE: no hay receta de referencia de la familia, asi que la
   blandura buena no puede salir de una tabla. Sale de la propia mezcla:
   el PAC con el que ESTA mezcla congela, a la temperatura de vitrina, la
   parte de agua que pide la bola (un poco por debajo del centro del
   rango de hielo). Antes la tabla pedia PAC 308-338 a -14 C para una
   cereza con coco que con ese PAC ya se derretia: la pantalla decia a la
   vez "demasiado duro" y "se derrite", y ningun boton podia arreglarlo. */
let _pacLibreCache={k:'',v:null};
function pacLibreCentro(temp){
  try{
    if(typeof cur==='undefined'||!cur||cur.type!=='libre'||!cur.items||!cur.items.length)return null;
    const k=temp+'|'+cur.items.map(x=>x.id+':'+(+x.g).toFixed(1)).join(',');
    if(_pacLibreCache.k===k)return _pacLibreCache.v;
    const c=compute(cur.items); if(!(c.mass>0)||!(c.pac>0)){_pacLibreCache={k,v:null};return null;}
    const fzR=TYPES.libre.fz||[66,78], meta=(fzR[0]+0.4*(fzR[1]-fzR[0]))/100;
    let a=-40,b=0; if(!(c.frozenAt(a)>=meta)||!(c.frozenAt(b)<=meta)){_pacLibreCache={k,v:null};return null;}
    for(let i=0;i<30;i++){const m=(a+b)/2; if(c.frozenAt(m)>=meta)a=m; else b=m;}
    const tStar=(a+b)/2;                       // donde esta mezcla tiene la bola en su punto
    const v=c.pac-20*(clamp(temp,-20,-6)-tStar); // 20 de PAC por grado, la misma regla de siempre
    _pacLibreCache={k,v}; return v;
  }catch(e){return null;}
}
function pacRangeFor(type,temp){
  if(type==='libre'){const m=pacLibreCentro(temp); if(m!=null&&isFinite(m)) return [Math.round(m-15),Math.round(m+15)];}
  /* +-15 y no +-10: la dispersion real entre las recetas de una misma
     familia llega a 11 puntos (sorbetes), asi que una banda de 20 dejaba
     fuera recetas correctas. Treinta puntos son metro y medio de grado
     de vitrina: sigue siendo una banda que significa algo. */
  const b=pacBase(type,temp);
  return [Math.round(b-15),Math.round(b+15)];
}
function rangeFor(type,key,temp){return key==='pac'?pacRangeFor(type,temp):TYPES[type][key];}

/* =====================================================================
   BALANCEADOR — mínimos cuadrados no negativos (Lawson–Hanson) con
   regularización hacia la receta actual (cambio mínimo)
   ===================================================================== */
function solveLS(A,b,idx){ // normal equations restringidas a idx
  const n=idx.length;const M=[],v=[];
  for(let r=0;r<n;r++){M.push(new Array(n).fill(0));v.push(0);}
  for(let k=0;k<A.length;k++){for(let r=0;r<n;r++){const ar=A[k][idx[r]];if(!ar)continue;v[r]+=ar*b[k];for(let c=0;c<n;c++)M[r][c]+=ar*A[k][idx[c]];}}
  for(let r=0;r<n;r++)M[r][r]+=1e-9;
  for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;
    if(Math.abs(M[p][c])<1e-14)continue;[M[c],M[p]]=[M[p],M[c]];[v[c],v[p]]=[v[p],v[c]];
    for(let r=c+1;r<n;r++){const f=M[r][c]/M[c][c];if(!f)continue;for(let k=c;k<n;k++)M[r][k]-=f*M[c][k];v[r]-=f*v[c];}}
  const x=new Array(n).fill(0);
  for(let r=n-1;r>=0;r--){let s=v[r];for(let k=r+1;k<n;k++)s-=M[r][k]*x[k];x[r]=Math.abs(M[r][r])<1e-14?0:s/M[r][r];}
  const full=new Array(A[0].length).fill(0);idx.forEach((i,r)=>full[i]=x[r]);return full;
}
function nnls(A,b){
  const m=A.length,n=A[0].length;let x=new Array(n).fill(0);const P=new Array(n).fill(false);
  const resid=()=>{const r=b.slice();for(let k=0;k<m;k++)for(let j=0;j<n;j++)r[k]-=A[k][j]*x[j];return r;};
  const grad=()=>{const r=resid();const w=new Array(n).fill(0);for(let j=0;j<n;j++)for(let k=0;k<m;k++)w[j]+=A[k][j]*r[k];return w;};
  let w=grad(),outer=0;
  while(outer++<3*n+10){
    let j=-1,wm=1e-9;for(let k=0;k<n;k++)if(!P[k]&&w[k]>wm){wm=w[k];j=k;}
    if(j<0)break;P[j]=true;let inner=0;
    while(inner++<3*n+10){
      const idx=[];P.forEach((p,i)=>{if(p)idx.push(i);});
      const s=solveLS(A,b,idx);
      if(idx.every(i=>s[i]>1e-10)){x=s;break;}
      let alpha=1;for(const i of idx)if(s[i]<=1e-10){const a=x[i]/(x[i]-s[i]||1e-12);if(a<alpha)alpha=a;}
      for(const i of idx)x[i]+=alpha*(s[i]-x[i]);
      for(const i of idx)if(x[i]<1e-7){x[i]=0;P[i]=false;}
    }
    w=grad();
  }
  return x;
}
/* Coeficiente por objetivo y por ingrediente (en % sobre 1000 g) */
const TKEYS=['fat','msnf','sugars','solids','pac','pod'];
function coef(I,key){switch(key){
  case 'fat':return ((I.mgl||0)+(I.mgc||0)+(I.mgo||0))/100;
  case 'msnf':return ((I.cas||0)+(I.ser||0)+(I.lac||0))*1.09/100;
  case 'sugars':return ((I.azu||0)+(I.pol||0))/100;
  case 'solids':return (I.sol||0)/100;
  case 'pac':return (I.pac||0)/100;   // PAC por kg → /10 para escala % (se aplica abajo)
  case 'pod':return (I.pod||0)/100;}}
/* =====================================================================
   EL RESOLVEDOR DE AZUCARES
   ---------------------------------------------------------------------
   Hasta aqui, ajustar los azucares era tantear: mover sacarosa, mirar el
   semaforo, mover dextrosa, volver a mirar. Y no puede salir bien a mano,
   porque los tres indices estan atados: subir sacarosa sube POD Y PAC a
   la vez, y bajar dextrosa para quitar PAC te deja sin dulzor.

   Pero no hace falta tantear. Con TRES azucares de coeficientes distintos
   hay tres incognitas y tres ecuaciones -azucares totales, POD y PAC-, y
   el sistema tiene SOLUCION UNICA. Es calculo directo.

   Aqui van cuatro incognitas, no tres: el liquido que compensa la masa es
   la cuarta. Sin el, cambiar los gramos de azucar cambia la masa total y
   con ella TODOS los porcentajes, y la solucion "exacta" dejaba de serlo
   en cuanto se aplicaba. La leche tambien aporta lactosa -y la lactosa
   tiene PAC 100-, asi que entra en el sistema como una incognita mas.

     1)  s1 + s2 + s3 + L           = 1000 - (lo que pesa el resto)
     2)  sum(gi * azucares_i)       = azucares objetivo - lo que ya hay
     3)  sum(gi * PAC_i)            = PAC objetivo     - lo que ya hay
     4)  sum(gi * POD_i)            = POD objetivo     - lo que ya hay

   "Lo que ya hay" es la parte que casi todas las planillas olvidan: la
   lactosa de los lacteos, el azucar de la fruta segun su Brix, el de la
   cobertura, el del praline, el de la pulpa 90/10 y el del dulce de
   leche. Si no se descuenta, el resolvedor resuelve otro problema.
   ===================================================================== */

/* Topes sobre el TOTAL de azucares. Una solucion puede ser exacta y aun
   asi no servir: 40 % de dextrosa cuadra los tres numeros y deja un
   helado con sensacion seca y mentolada que no viene de ningun aroma. */
const TOPE_AZ={dextrosa:25,fructosa:15,azucar_invertido:25,miel:25,agave:25,
  maltodextrina:15,sacarosa:80,glicerina:3,eritritol:20,xilitol:20,sorbitol:20};
function topeDe(id){return TOPE_AZ[id]!=null?TOPE_AZ[id]:100;}

/* Gauss con pivoteo parcial. n es 4; no hace falta nada mas sofisticado. */
function gauss(A,b){
  const n=b.length, M=A.map((r,i)=>r.concat([b[i]]));
  for(let c=0;c<n;c++){
    let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;
    if(Math.abs(M[p][c])<1e-10)return null;          // sistema degenerado
    [M[c],M[p]]=[M[p],M[c]];
    for(let r=0;r<n;r++){if(r===c)continue;const f=M[r][c]/M[c][c];
      for(let k=c;k<=n;k++)M[r][k]-=f*M[c][k];}
  }
  return M.map((r,i)=>r[n]/r[i]);
}

/* El liquido que compensa la masa: el mayor de la receta. */
function liquidoBase(items){
  const cand=items.filter(it=>{const I=ing(it.id);return I&&['liquido','lacteo'].includes(I.role);})
    .sort((a,b)=>b.g-a.g)[0];
  return cand?cand.id:(ings().find(i=>i.id==='leche')?'leche':(ings().find(i=>i.role==='liquido')||{}).id);
}

/* Los azucares que hay hoy en la receta, de mayor a menor. */
function azucaresDe(items){
  return items.filter(it=>{const I=ing(it.id);return I&&I.role==='azucar'&&it.g>0;})
    .sort((a,b)=>b.g-a.g).map(it=>it.id);
}
/* El trio por defecto: uno que endulza, uno que ablanda y uno que da
   cuerpo sin hacer ninguna de las dos cosas. Se respeta lo que ya usa la
   receta siempre que cubra los tres papeles. */
function trioPorDefecto(items){
  const hay=azucaresDe(items);
  const pick=(pref)=>pref.find(id=>hay.includes(id))||pref.find(id=>ing(id))||null;
  return [
    pick(['sacarosa','azucar_moreno','trehalosa']),
    pick(['dextrosa','azucar_invertido','fructosa','miel']),
    pick(['maltodextrina','glucosa_38','glucosa_33','glucosa_21'])
  ].filter(Boolean);
}

/* ---------------------------------------------------------------------
   El resolvedor propiamente dicho.
   obj  = {sugars: % del mix, pac: puntos/kg, pod: puntos/kg}
   trio = tres ids de azucar
   fijos= {id: gramos} azucares que el usuario quiere clavar
   --------------------------------------------------------------------- */
function resolverAzucares(items,obj,trio,fijos){
  fijos=fijos||{};
  const total=1000;
  const libres=trio.filter(id=>fijos[id]==null&&ing(id));
  const liqId=liquidoBase(items);
  if(!liqId)return {ok:false,msg:'No hay ningún líquido en la receta que pueda compensar la masa.'};
  const inc=libres.concat([liqId]);
  /* Con TRES azucares libres el sistema es cuadrado y hay solucion unica.
     Con menos -porque el usuario clavo alguno- hay mas ecuaciones que
     incognitas y ya no se pueden cumplir los tres objetivos a la vez:
     se resuelve por minimos cuadrados y se dice. Es la demostracion de
     por que hacen falta tres y no dos. */
  const insuficiente=libres.length<3;

  /* Lo que aporta TODO lo que no es incognita: el resto de la receta mas
     los azucares que el usuario haya clavado. */
  let mR=0,azR=0,pacR=0,podR=0;
  const sumar=(I,g)=>{mR+=g; azR+=g*((I.azu||0)+(I.pol||0))/100; pacR+=g*(I.pac||0)/100; podR+=g*(I.pod||0)/100;};
  items.forEach(it=>{const I=ing(it.id);if(!I||!(it.g>0))return;
    if(inc.includes(it.id))return;                       // es incognita: no cuenta como fijo
    sumar(I,fijos[it.id]!=null?fijos[it.id]:it.g);});
  Object.entries(fijos).forEach(([id,g])=>{const I=ing(id);
    if(I&&g>0&&!items.some(it=>it.id===id)&&!inc.includes(id))sumar(I,g);});

  const C=id=>{const I=ing(id)||{};return {az:((I.azu||0)+(I.pol||0))/100, pac:(I.pac||0)/100, pod:(I.pod||0)/100};};
  const co=inc.map(C);
  const A=[
    inc.map(()=>1),
    co.map(x=>x.az),
    co.map(x=>x.pac),
    co.map(x=>x.pod)
  ];
  const b=[ total-mR, obj.sugars*10-azR, obj.pac-pacR, obj.pod-podR ];
  const base={inc,liqId,trio,insuficiente,libres,
    aporte:{sugars:azR/10,pac:pacR,pod:podR,masa:mR},objetivo:obj};
  if(insuficiente)return Object.assign({ok:false,exacta:false,negs:[],viola:[],
    msg:`Con ${libres.length===2?'uno clavado quedan dos azúcares libres':'dos clavados queda un azúcar libre'}: no alcanzan para cumplir los tres objetivos a la vez.`},base);
  const x=gauss(A,b);
  if(!x)return Object.assign({ok:false,exacta:false,negs:[],viola:[],
    msg:'Los tres azúcares elegidos no son independientes entre sí: con coeficientes parecidos el sistema no tiene solución única. Cambiá uno por otro de PAC o POD distinto.'},base);

  const g={}; inc.forEach((id,i)=>g[id]=Math.round(x[i]*10)/10);
  Object.entries(fijos).forEach(([id,v])=>{if(trio.includes(id))g[id]=v;});

  /* Validacion: negativos y topes. Una solucion exacta puede ser
     inaplicable, y hay que decirlo en vez de aplicarla. */
  const negs=inc.filter(id=>g[id]<-0.5);
  const totAz=trio.reduce((a,id)=>a+Math.max(0,g[id]||0),0)
    +Object.entries(fijos).reduce((a,[id,v])=>a+(trio.includes(id)?0:v),0);
  const viola=trio.filter(id=>{const t=topeDe(id);return totAz>0&&(g[id]||0)/totAz*100>t+0.5;})
    .map(id=>({id,n:ing(id).n,pct:(g[id]||0)/totAz*100,tope:topeDe(id)}));
  return Object.assign({ok:negs.length===0, exacta:negs.length===0, g, negs, viola, totAz},base);
}

/* Cuando no hay solucion exacta aplicable, la mejor factible: misma
   cuatro ecuaciones, pero con no-negatividad impuesta. Da la mezcla que
   menos se aleja de los tres objetivos sin pedir gramos negativos. */
function resolverFactible(items,obj,trio,fijos){
  const r=resolverAzucares(items,obj,trio,fijos);
  if(!r.inc||!r.inc.length)return r;
  const inc=r.inc, C=id=>{const I=ing(id)||{};return {az:((I.azu||0)+(I.pol||0))/100,pac:(I.pac||0)/100,pod:(I.pod||0)/100};};
  const co=inc.map(C);
  /* La masa es una restriccion dura; los tres indices, objetivos. El PAC
     pesa mas que el POD porque un error de dulzor se cata y uno de
     dureza deja el helado inservible en la vitrina. */
  const W={masa:8,az:1.0,pac:0.9,pod:0.5};
  const A=[ inc.map(()=>W.masa), co.map(x=>x.az*W.az*10), co.map(x=>x.pac*W.pac), co.map(x=>x.pod*W.pod) ];
  const b=[ (1000-r.aporte.masa)*W.masa,
            (obj.sugars*10-r.aporte.sugars*10)*W.az*10,
            (obj.pac-r.aporte.pac)*W.pac,
            (obj.pod-r.aporte.pod)*W.pod ];
  const x=nnls(A,b);
  const g={}; inc.forEach((id,i)=>g[id]=Math.round(x[i]*10)/10);
  Object.entries(fijos||{}).forEach(([id,v])=>{if(trio.includes(id))g[id]=v;});
  const totAz=trio.reduce((a,id)=>a+Math.max(0,g[id]||0),0);
  const viola=trio.filter(id=>{const t=topeDe(id);return totAz>0&&(g[id]||0)/totAz*100>t+0.5;})
    .map(id=>({id,n:ing(id).n,pct:(g[id]||0)/totAz*100,tope:topeDe(id)}));
  return Object.assign({},r,{ok:true,exacta:false,g,totAz,viola});
}

/* EL TERCER AZUCAR SE ELIGE POR LO QUE HACE FALTA, NO POR UNA LISTA FIJA.
   Antes el boton completaba siempre con maltodextrina DE 12 (PAC 22 ·
   POD 21) o glucosa DE 38 (PAC 72 · POD 26), las dos bajas en las dos
   cosas. Para un chocolate que pide PAC 291 y POD 195 el sistema no
   tenia con que llegar: salia en negativo, caia en la solucion factible
   y dejaba la receta PEOR que como estaba -el POD se iba de 197 a 171
   con el objetivo en 195- y encima culpando a una maltodextrina que no
   estaba en la receta. El unico azucar alto en PAC y en POD a la vez es
   la fructosa, y no figuraba entre los candidatos.
   Ahora se prueban varias ternas y se queda la primera que resuelve
   exacto, sin negativos y sin pasarse de tope. Se prueban antes las que
   usan solo azucares que YA estan en la receta: no se mete un
   ingrediente nuevo si con los tuyos alcanza. */
const POOL_AZ=['sacarosa','dextrosa','fructosa','azucar_invertido','glucosa_38',
               'maltodextrina','glucosa_33','glucosa_21','miel','azucar_moreno'];
function ternasAzucares(propios,fijos){
  const out=[],vistos=new Set();
  const add=t=>{const k=t.slice().sort().join(',');
    if(t.length===3&&new Set(t).size===3&&!vistos.has(k)){vistos.add(k);out.push(t.slice());}};
  const libre=id=>ing(id)&&fijos[id]==null;
  const ext=POOL_AZ.filter(id=>libre(id)&&!propios.includes(id));
  /* 1) solo los tuyos   2) dos tuyos + uno de fuera   3) uno tuyo + dos
     de fuera   4) tres de fuera. En ese orden de preferencia. */
  for(let i=0;i<propios.length;i++)for(let j=i+1;j<propios.length;j++)for(let k=j+1;k<propios.length;k++)
    add([propios[i],propios[j],propios[k]]);
  for(let i=0;i<propios.length;i++)for(let j=i+1;j<propios.length;j++)ext.forEach(e=>add([propios[i],propios[j],e]));
  propios.forEach(p=>{for(let i=0;i<ext.length;i++)for(let j=i+1;j<ext.length;j++)add([p,ext[i],ext[j]]);});
  for(let i=0;i<ext.length;i++)for(let j=i+1;j<ext.length;j++)for(let k=j+1;k<ext.length;k++)
    add([ext[i],ext[j],ext[k]]);
  return out;
}
/* Cuanto se aleja una receta de los tres objetivos. Sirve para no
   aplicar nunca un resultado peor que el que ya tenias: un punto de
   azucares pesa como tres de PAC. */
function errorAz(c,obj){
  return Math.abs(c.sugars-obj.sugars)*3+Math.abs(c.pac-obj.pac)*0.9+Math.abs(c.pod-obj.pod)*0.5;
}
/* HASTA QUE PAC SE LLEGA DE VERDAD, con los azucares disponibles y sin
   pasarse del tope de ninguno. Busqueda binaria sobre el mismo resolutor:
   es la cifra que convierte un "no se puede" en algo accionable. */
function techoPac(ternas,fijos,obj){
  const sirve=p=>{const o={sugars:obj.sugars,pac:p,pod:obj.pod};
    for(const t of ternas){const r=resolverAzucares(cur.items,o,t,fijos);
      if(r&&r.ok&&r.g&&!(r.viola||[]).length)return true;}
    return false;};
  let lo=120,hi=obj.pac;
  if(!sirve(lo))return null;
  for(let i=0;i<7;i++){const mid=Math.round((lo+hi)/2);if(mid<=lo||mid>=hi)break;
    if(sirve(mid))lo=mid;else hi=mid;}
  return lo;
}
/* Que daria esta solucion, SIN tocar la receta. Se prueba sobre una copia
   para poder comparar varias y quedarse con la mejor antes de aplicar
   ninguna. */
function simularAz(sol,obj){
  if(!sol||!sol.g)return null;
  const copia=cur.items.map(it=>({id:it.id,g:it.g,fixed:it.fixed}));
  Object.entries(sol.g).forEach(([id,g])=>{
    const v=Math.max(0,Math.round(g*10)/10);
    const it=copia.find(x=>x.id===id);
    if(it)it.g=v; else if(v>0)copia.push({id,g:v,fixed:false});
  });
  const c=compute(copia.filter(it=>it.g>0.05));
  return {c,err:errorAz(c,obj)};
}
/* =====================================================================
   FORMULAR AUTOMATICAMENTE
   ---------------------------------------------------------------------
   Con los ingredientes que haya en la receta -ni uno mas- reparte los
   gramos hasta cumplir los objetivos. Dos pasadas, en este orden:
     1. el balanceador general, que coloca grasa, solidos lacteos,
        azucares totales y cuadra el kilo;
     2. el reparto fino entre los azucares, que es lo unico que puede
        clavar el PAC y el POD a la vez.
   Despues dice que ha conseguido y que no, comparado con lo pedido. No
   inventa ingredientes que usted no haya puesto, salvo que el resolutor
   de azucares necesite otro azucar, y en ese caso lo nombra.
   ===================================================================== */
function formularTodo(){
  if(!cur.items.length){toast('Añada primero los ingredientes con los que quiere trabajar.');return;}
  /* Si algun objetivo sigue sin poner -recetas empezadas desde cero
     antes de este arreglo, o importadas- se ponen los de la familia
     antes de formular. El boton no puede quedarse sin saber a donde ir. */
  window._ajustesBoton=fotoAjustes();
  const puestos=completarObjetivos(cur);
  /* En la familia Libre la grasa y los solidos los decide el heladero:
     el boton no los persigue, solo azucares, PAC y POD. */
  if(cur.type==='libre')['fat','msnf','solids'].forEach(k=>{if(cur.targets[k])cur.targets[k].lock=false;});
  /* En Libre la blandura buena depende de la mezcla (pacLibreCentro):
     el objetivo de PAC se pone en el centro de esa ventana. */
  const pacLibre=()=>{if(cur.type!=='libre'||!cur.targets.pac)return;const r=pacRangeFor('libre',cur.temp);cur.targets.pac.v=Math.round((r[0]+r[1])/2);cur.targets.pac.lock=true;};
  pacLibre();
  const obj={fat:cur.targets.fat.v,msnf:cur.targets.msnf.v,sugars:cur.targets.sugars.v,
             pac:cur.targets.pac.v,pod:cur.targets.pod.v};
  const antes=cur.items.map(it=>({id:it.id,g:it.g}));
  const original=JSON.stringify(cur.items);
  let pOrig=null; try{if(typeof asegurarKilo==='function'){const cp=JSON.parse(original),bk=cur.items;cur.items=cp;asegurarKilo();pOrig=puntuar(compute(cur.items));cur.items=bk;}}catch(e){}
  /* Los gramos de partida, para que ningun ingrediente elegido baje de
     su minimo (minimoElegido). Y el NEUTRO se queda en la dosis que
     tiene: es una dosis tecnica (3-5 g por kilo), no una palanca para
     cuadrar solidos -sin esto acababa en 18 g-. */
  /* Lo que el heladero puso a mano es la referencia de los minimos, no
     lo que dejo una pasada anterior del boton: si no, cada Autoformular
     seguido rebajaba un poco mas la fructosa. */
  const firma0=JSON.stringify(cur.items.map(it=>[it.id,it.g]));
  if(window._ultimoAuto!==firma0){window._baseUsuario={};cur.items.forEach(it=>window._baseUsuario[it.id]=it.g);}
  window._origFormular=Object.assign({},window._baseUsuario);cur.items.forEach(it=>{if(window._origFormular[it.id]==null)window._origFormular[it.id]=it.g;});
  /* El SABOR tambien se queda como esta: la cantidad de fruta, pasta o
     chocolate la decide el heladero. Si no, el boton usaba la fruta como
     fuente de azucar y la subia de 400 a 700 g. */
  const neutros=cur.items.filter(it=>{const I=ing(it.id);return I&&!it.fixed&&it.g>0&&
    (cajaDeIngNeutro(it.id)||['estab','estabilizante'].includes(I.role)||/neutro/i.test(I.n||'')
     ||I.role==='sabor'||((typeof cajaDe==='function')&&cajaDe(it.id)==='sabor'));});
  neutros.forEach(it=>it.fixed=true);
  let rAz=null;
  try{
    runBalance(false);                     // 1. reparto general
    rAz=corregirAzucares();                // 2. reparto fino de azucares
    /* Libre: la ventana se mueve con la mezcla; dos vueltas mas la asientan */
    if(cur.type==='libre')for(let v=0;v<2;v++){pacLibre();runBalance(false);rAz=corregirAzucares();}
    if(cur.type==='libre'){pacLibre();obj.pac=cur.targets.pac.v;}
  }finally{ neutros.forEach(it=>{const x=cur.items.find(y=>y.id===it.id);if(x)x.fixed=false;it.fixed=false;}); window._origFormular=null; }
  if(typeof asegurarKilo==='function')asegurarKilo();
  window._ultimoAuto=JSON.stringify(cur.items.map(it=>[it.id,it.g]));
  anotarCambios(antes);refreshAll('formular');
  const c=compute(cur.items);
  const falla=[];
  const mirar=(k,n,tol,dec)=>{const v=c[k],t=obj[k];
    if(!(t>0))return;
    if(Math.abs(v-t)>tol)falla.push(`${n} ${fmt(v,dec)} (pedido ${fmt(t,dec)})`);};
  mirar('fat','grasa',0.3,1);mirar('msnf','sólidos lácteos',0.3,1);
  mirar('sugars','azúcares',0.3,1);mirar('pac','PAC',6,0);mirar('pod','POD',6,0);
  const kilo=cur.items.reduce((a,x)=>a+x.g,0);
  const cab=`Formulada: grasa ${fmt(c.fat,1)} · ESLM ${fmt(c.msnf,1)} · azúcares ${fmt(c.sugars,1)} % · PAC ${fmt0(c.pac)} · POD ${fmt0(c.pod)} · ${fmt0(kilo)} g.`;
  const coda=puestos.length?` Se fijaron los objetivos de la familia que faltaban (${puestos.join(', ')}).`:'';
  /* EL RESULTADO, EN UN RECUADRO: que se cumple, que no, y que hacer.
     Mira lo mismo que mira la pantalla -los objetivos, los limites de la
     familia, la bola y el diagnostico- para que el boton nunca diga
     "todo bien" mientras la bola se derrite. */
  /* UN SOLO BOTON. Si el reparto ya deja todo en verde (Criticos, bola,
     limites, diagnostico y defectos: evaluarHelado, el mismo criterio que
     la pantalla), se dice y listo. Si no, sigue solo con la busqueda
     completa (corregirPorMi) y al final enseña UN resumen. */
  const ev=evaluarHelado(c);
  if(ev.ok){ devolverAjustes(window._ajustesBoton); refreshAll('formular'); resumenCorregido(antes,[],evaluarHelado(compute(cur.items))); window._ajustesBoton=null; return; }
  trabajando();
  setTimeout(()=>corregirPorMi({antes,original,pOrig}),40);
}
/* TUS AJUSTES MANDAN (pedido de Alejandro, 11 dic).
   La temperatura de servicio, el dulzor, la estacion, el cuerpo, la
   textura, la familia, el preset y el aire los elige el heladero: son la
   base sobre la que se formula, no palancas del boton. Se fotografian al
   apretar AUTOFORMULAR y se devuelven tal cual al terminar, pase lo que
   pase por dentro. Y la meta de PAC y POD que salen de esos ajustes es lo
   que el boton persigue (puntuar la usa). */
function fotoAjustes(){
  return JSON.stringify({temp:cur.temp,tempLock:cur.tempLock,profile:cur.profile,manual:cur.manual,metodo:cur.metodo,
    type:cur.type,overrun:S.settings.overrun,targets:cur.targets});
}
function devolverAjustes(f){
  if(!f)return; const a=JSON.parse(f);
  cur.temp=a.temp; cur.tempLock=a.tempLock; cur.profile=a.profile; cur.manual=a.manual; cur.metodo=a.metodo;
  cur.type=a.type; S.settings.overrun=a.overrun;
  /* las metas: las que tenia el heladero. En Libre la de PAC sigue a la
     mezcla (pacLibreCentro), asi que esa se recoloca en su ventana. */
  const t=cur.targets||{}; cur.targets=a.targets;
  if(cur.type==='libre'&&cur.targets.pac){const w=pacRangeFor('libre',cur.temp);cur.targets.pac.v=Math.round((w[0]+w[1])/2);}
  Object.keys(t).forEach(k=>{if(!cur.targets[k])cur.targets[k]=t[k];});
}
function metaUsuario(){
  try{const a=JSON.parse(window._ajustesBoton||'null');if(!a)return null;
    const m={};['pac','pod'].forEach(k=>{const t=a.targets&&a.targets[k];if(t&&t.lock&&t.v>0)m[k]=t.v;});
    if(cur.type==='libre')delete m.pac;   // en Libre la blandura la decide la mezcla
    return m;}catch(e){return null;}
}
function trabajando(){
  let box=document.getElementById('fmlReport');
  if(!box){box=document.createElement('div');box.id='fmlReport';document.body.appendChild(box);}
  box.innerHTML=`<div class="fr-card fr-fin"><div class="fr-hd"><b>Formulando tu helado…</b></div>
    <p class="fr-sub">Estoy probando combinaciones para dejar los críticos, la bola y el diagnóstico en verde, sin quitar ninguno de tus ingredientes. Tarda unos segundos.</p>
    <p class="fr-ok fr-prog">Ajustando… 0 %</p></div>`;
  box.onclick=null; box.classList.add('show');
}
/* El resolutor de azucares, fuera del switch para que lo puedan usar
   tanto su propio boton como el boton Formular. Devuelve el mensaje en
   vez de enseñarlo: quien llama decide que hacer con el. */
function cajaDeIngNeutro(id){try{return (typeof cajaDe==='function')&&cajaDe(id)==='neutro';}catch(e){return false;}}
function informeFormular({c,obj,coda,rAz,antes,nota}){
  const e=x=>esc(String(x));
  const T=TYPES[cur.type], fam=T.n.replace(/\s*\(.*\)/,'').toLowerCase();
  /* Cada cifra, explicada en lenguaje de obrador: que es, como quedo
     comparada con lo ideal y que se nota en la bola. */
  const EXPL={
    fat:{n:'Grasa',u:' %',d:1,tol:0.3,que:'Da cremosidad y cuerpo.',alto:'Más grasa de lo ideal: más pesado y tapa el sabor.',bajo:'Menos grasa de lo ideal: menos cremoso.'},
    msnf:{n:'Sólidos lácteos (ESLM)',u:' %',d:1,tol:0.3,que:'La parte seca de la leche: da cuerpo y retiene el agua.',alto:'Sobran: puede quedar arenoso y saber a leche en polvo.',bajo:'Faltan: menos cuerpo, más hielo.'},
    sugars:{n:'Azúcares totales',u:' %',d:1,tol:0.3,que:'Todo el azúcar de la mezcla (también el de la fruta). Controla el hielo y el cuerpo.',alto:'Sobra azúcar: queda pesado y pegajoso.',bajo:'Falta azúcar: más hielo, más duro y seco.'},
    pac:{n:'Blandura (PAC)',u:'',d:0,tol:6,que:'El poder anticongelante: decide lo blando que sale a la temperatura de la vitrina. Más alto = más blando.',alto:'Saldrá más blando de lo ideal: puede ceder o derretirse en vitrina.',bajo:'Saldrá más duro de lo ideal: costará servirlo.'},
    pod:{n:'Dulzor (POD)',u:'',d:0,tol:6,que:'Lo dulce que se siente en boca (la sacarosa vale 100).',alto:'Quedará más dulce de lo ideal.',bajo:'Quedará menos dulce de lo ideal.'}};
  const ORD=['sugars','pac','pod','fat','msnf'];
  const objs=ORD.filter(k=>obj[k]>0&&(cur.type!=='libre'||['sugars','pac','pod'].includes(k))).map(k=>{
    const X=EXPL[k],v=c[k],t=obj[k],ok=Math.abs(v-t)<=X.tol;
    const veredicto=ok?'En su punto.':(v>t?X.alto:X.bajo);
    return {ok,html:`<li class="${ok?'ok':'no'}"><i>${ok?'✓':'!'}</i><div><b>${e(X.n)}: ${fmt(v,X.d)}${X.u} <em>· lo ideal ${fmt(t,X.d)}${X.u}</em></b><span>${e(veredicto)}</span><small>${e(X.que)}</small></div></li>`};});
  const malos=[];
  const fila=(t,d)=>`<li class="no"><i>!</i><div><b>${e(t)}</b>${d?`<span>${e(d)}</span>`:''}</div></li>`;
  try{
    const g=scoopGrade(cur,c), fzR=T.fz||[68,76], pacR=pacRangeFor(cur.type,cur.temp);
    if(g.modo==='melt'||g.melt>0.2){
      const causas=[];
      if(c.pac>pacR[1]) causas.push(`Tiene demasiado anticongelante (PAC ${fmt0(c.pac)}, el máximo para servir a ${fmt(cur.temp,0)} °C es ${pacR[1]}). Menos dextrosa o fructosa y más sacarosa, o bajar la vitrina.`);
      if(g.fz<fzR[0]) causas.push(`A ${fmt(cur.temp,0)} °C solo se congela el ${fmt0(g.fz)} % del agua, y hace falta al menos el ${fzR[0]} % para que la bola se sostenga. Más sólidos que no endulcen (fibra, leche en polvo) o menos azúcares que bajan mucho el punto de congelación.`);
      if(cur.temp>T.temp+2) causas.push(`La vitrina está a ${fmt(cur.temp,0)} °C y esta familia pide ${T.temp} °C.`);
      malos.push(fila(g.melt>0.62?'La bola se derrite en la vitrina':'La bola queda blanda en la vitrina',causas.join(' ')||'Revisa la blandura (PAC) y los sólidos.'));
    }
  }catch(err){}
  try{ familyChecks(cur,c).filter(L=>L.st!=='ok').forEach(L=>malos.push(fila(`${L.n}: ${L.msg}`,L.why||''))); }catch(err){}
  try{ suggestions(cur,c).filter(a=>a.lvl==='bad'||a.lvl==='warn').slice(0,6).forEach(a=>malos.push(fila(a.title,a.text))); }catch(err){}
  if(rAz&&!rAz.ok&&rAz.msg&&!objs.every(o=>o.ok)) malos.push(fila('Los azúcares no dan para todo a la vez','Con los azúcares que elegiste no se puede clavar a la vez el total de azúcar, la blandura y el dulzor: se dejó lo más cerca posible. Puedes aceptar un poco más de dulzor, o pulsar "Corregir por mí" para que busque el mejor equilibrio dentro de lo que admite la familia.'));
  const todoOk=objs.every(o=>o.ok)&&!malos.length;
  const cambios=(antes||[]).map(a=>{const it=cur.items.find(x=>x.id===a.id);const g1=it?it.g:0;
    if(Math.abs(g1-a.g)<0.5)return '';const I=ing(a.id),d=g1-a.g;
    return `<span><b>${e(I?I.n:a.id)}</b> ${fmt(a.g,a.g%1?1:0)} g → ${fmt(g1,g1%1?1:0)} g <em class="${d>0?'up':'dn'}">(${d>0?'+':'−'}${fmt(Math.abs(d),Math.abs(d)%1?1:0)} g)</em></span>`;}).filter(Boolean);
  let box=document.getElementById('fmlReport');
  if(!box){box=document.createElement('div');box.id='fmlReport';document.body.appendChild(box);
    addEventListener('keydown',ev=>{if(ev.key==='Escape')box.classList.remove('show');});}
  box.innerHTML=`<div class="fr-card">
    <div class="fr-hd"><b>${todoOk?'La fórmula quedó equilibrada':'La fórmula quedó cerca, pero hay cosas para ajustar'}</b><button class="fr-x" title="Cerrar">×</button></div>
    <p class="fr-sub">${nota?e(nota)+' ':''}Autoformular repartió los gramos entre tus ingredientes, sin quitar ninguno, para acercarse a lo que pide un ${e(fam)} servido a ${fmt(cur.temp,0)} °C.${e(coda||'')}</p>
    <h5>Cómo quedó</h5><ul>${objs.map(o=>o.html).join('')}</ul>
    ${cambios.length?`<h5>Qué cambió en la receta</h5><div class="fr-cambios">${cambios.join('')}</div>`:''}
    ${malos.length?`<h5>Lo que falta ajustar</h5><ul>${malos.join('')}</ul>`:'<p class="fr-ok">La bola, los límites de la familia y el diagnóstico están en orden.</p>'}
    <div class="fr-acc">
      ${todoOk?'':`<button class="fr-auto" title="Prueba varias combinaciones dentro de los rangos de la familia y se queda con la que deja la bola en su punto, sin quitar ningún ingrediente.">⚙ Corregir por mí</button>`}
      <button class="fr-yo">${todoOk?'Listo':'Lo ajusto yo'}</button>
    </div>
    ${todoOk?'':'<p class="fr-nota">"Corregir por mí" busca el mejor equilibrio dentro de los rangos de la familia. Si algo no te gusta, usa Deshacer (arriba a la izquierda).</p>'}
  </div>`;
  const cerrar=()=>box.classList.remove('show');
  box.querySelector('.fr-x').onclick=cerrar; box.querySelector('.fr-yo').onclick=cerrar;
  const au=box.querySelector('.fr-auto'); if(au) au.onclick=()=>{au.disabled=true;au.textContent='Ajustando…';setTimeout(corregirPorMi,30);};
  box.onclick=ev=>{if(ev.target===box)cerrar();};
  box.classList.add('show');
}
/* CORREGIR POR MI.
   Prueba combinaciones de azucares, blandura (PAC) y dulzor (POD) DENTRO
   de los rangos de la familia, formula cada una con los mismos
   ingredientes (sin quitar ninguno) y se queda con la que mejor deja la
   bola: sin derretirse, sin limites rotos y con menos avisos. */
function formularNucleo(){
  window._origFormular=Object.assign({},window._baseUsuario||{}); cur.items.forEach(it=>{if(window._origFormular[it.id]==null)window._origFormular[it.id]=it.g;});
  const pin=cur.items.filter(it=>{const I=ing(it.id);return I&&!it.fixed&&it.g>0&&
    (cajaDeIngNeutro(it.id)||['estab','estabilizante'].includes(I.role)||/neutro/i.test(I.n||'')
     ||I.role==='sabor'||((typeof cajaDe==='function')&&cajaDe(it.id)==='sabor'));});
  pin.forEach(it=>it.fixed=true);
  let rAz=null; const topados=[];
  try{
    runBalance(false);
    /* Tope: ningun ingrediente que eligio el heladero (salvo el liquido
       que cierra el kilo) puede pasar de 3 veces lo que puso, o +40 g si
       era poco. Sin esto, en el vegano de avellana la inulina subia de
       30 a 450 g persiguiendo el PAC. Si alguno se pasa, se clava en su
       tope y se vuelve a repartir. */
    /* 20 dic: los AZUCARES no tienen tope: son la palanca de la blandura
       (PAC) y el dulzor (POD) que piden tus ajustes. Con la dextrosa
       topada en 2x el boton no podia llegar al PAC de -14 C y dejaba la
       barra en rojo. El tope sigue para fibra, polvos, etc. */
    if(window._topeCorregir){
      for(let v=0;v<4;v++){
        const B=window._baseUsuario||{};
        const pas=cur.items.filter(it=>{if(it.fixed||(window._autoIds&&window._autoIds.has(it.id)))return false;
          const I=ing(it.id);if(!I||I.role==='liquido'||I.role==='azucar')return false;const b=+B[it.id]||0;return it.g>Math.max(b*2,b+25);});
        if(!pas.length)break;
        pas.forEach(it=>{const b=+B[it.id]||0;it.g=Math.max(b*2,b+25);it.fixed=true;topados.push(it);});
        runBalance(false);
      }
    }
    rAz=corregirAzucares();
  }
  finally{ pin.concat(topados).forEach(it=>{const x=cur.items.find(y=>y.id===it.id);if(x)x.fixed=false;it.fixed=false;}); window._origFormular=null; }
  if(typeof asegurarKilo==='function')asegurarKilo();
  return rAz;
}
/* PUNTUAR: 0 o menos = helado en su punto (bola sin derretir y perfecta,
   ningun limite de la familia roto, ningun aviso en el diagnostico,
   azucares/blandura/dulzor dentro del rango de la familia). */
function evaluarHelado(c){
  const r={melt:0,perfect:0,modo:'ok',lim:[],sug:[],fuera:0};
  try{const g=scoopGrade(cur,c);r.melt=g.melt;r.perfect=g.perfect;r.modo=g.modo;}catch(e){}
  try{r.lim=familyChecks(cur,c).filter(L=>L.st!=='ok');}catch(e){}
  try{r.sug=suggestions(cur,c).filter(a=>a.lvl==='bad'||a.lvl==='warn');}catch(e){}
  try{const T=TYPES[cur.type],R={sugars:T.sugars,pod:T.pod,pac:pacRangeFor(cur.type,cur.temp)},es={sugars:1,pod:10,pac:10};
    Object.keys(R).forEach(k=>{const q=R[k];if(!q)return;const v=c[k];if(v<q[0])r.fuera+=(q[0]-v)/es[k];else if(v>q[1])r.fuera+=(v-q[1])/es[k];});}catch(e){}
  r.tri=[];try{r.tri=triRows(cur,c).filter(x=>!x.libre&&statusFor(x.v,x.rg,x.soft?0.75:0.08)!=='ok');}catch(e){}
  r.def=[];try{r.def=defectosEstado(c).filter(x=>x.riesgo);}catch(e){}
  r.xtal=0;try{r.xtal=crystalSize(cur,c);}catch(e){}
  r.kilo=Math.abs(cur.items.reduce((a,x)=>a+(+x.g||0),0)-1000);
  /* la meta de PAC y POD que salen de TUS ajustes (temperatura, dulzor,
     estacion...): tolerancia de 8 puntos */
  r.meta=[];const mu=metaUsuario();
  if(mu)Object.keys(mu).forEach(k=>{const d=Math.abs(c[k]-mu[k]);if(d>8)r.meta.push({k,v:c[k],t:mu[k],d});});
  r.ok=r.modo==='perfect'&&r.melt<=0.15&&!r.lim.length&&!r.sug.length&&!r.tri.length&&!r.def.length&&!r.meta.length&&r.kilo<1&&r.fuera<0.05;
  return r;
}
function puntuar(c){
  const r=evaluarHelado(c);
  let p=r.melt*40+(r.modo==='perfect'?(1-r.perfect):4)+r.fuera*3+(r.fuera>0?1:0);
  r.lim.forEach(L=>p+=L.st==='bad'?8:4);
  r.sug.forEach(a=>p+=a.lvl==='bad'?5:3);
  r.meta.forEach(m=>p+=1.5+(m.d-8)/8);
  p+=r.tri.length*3+r.def.length*3+(r.xtal>=40?0.3+(r.xtal-40)*0.1:0)+(r.kilo>=1?20:0);
  return p;
}
/* Ayudantes que el boton puede AÑADIR si con lo que eligio el heladero
   no se llega. Nunca quita ni baja de su minimo lo que el puso. */
const AYUDANTES={
  inulina96:'da cuerpo y sólidos sin endulzar',
  glucosa_38:'da cuerpo y baja el dulzor',
  dextrosa:'da blandura',
  maltodextrina:'da cuerpo sin endulzar',
  lpd:'da cuerpo lácteo',
  prot_serica:'sube la proteína sin sumar lactosa',
  cacao22:'da el cacao magro que pide un chocolate',
  agua:'aligera la mezcla'};
function lacteaFam(){
  return ['crema','chocolate','frutosecos','yogur'].includes(cur.type)||
    (cur.type==='libre'&&cur.items.some(it=>{const I=ing(it.id);return I&&I.role==='lacteo'&&it.g>0&&it.id!=='agua';}));
}
function candidatosAyuda(){
  const lact=['crema','chocolate','frutosecos','yogur'].includes(cur.type)||
    (cur.type==='libre'&&cur.items.some(it=>{const I=ing(it.id);return I&&I.role==='lacteo'&&it.g>0;}));
  const L=[[],['inulina96'],['glucosa_38'],['inulina96','glucosa_38'],['dextrosa'],['maltodextrina'],['inulina96','dextrosa']];
  /* agua solo donde ya se trabaja con agua: en un helado de base lactea
     cambiar leche por agua no es corregir, es estropearlo */
  if(!lacteaFam())L.push(['agua']);
  if(lact)L.push(['lpd'],['lpd','inulina96'],['lpd','glucosa_38'],['prot_serica']);
  /* chocolate: si falta cacao magro, cacao en polvo */
  if(cur.type==='chocolate')L.push(['cacao22']);
  const hay=id=>cur.items.some(it=>it.id===id);
  const vistos=new Set();
  return L.map(s=>s.filter(id=>ing(id)&&!hay(id))).filter(s=>{const k=s.join('+');if(vistos.has(k))return false;vistos.add(k);return true;});
}
function corregirPorMi(opts){
  opts=opts||{};
  /* UN SOLO CLIC Y LISTO. Prueba, por tandas para no congelar la
     pantalla y con un tope de 10 s: (1) cada grupo de ayudantes posible
     -ninguno, inulina, glucosa, dextrosa, leche en polvo...- con una
     rejilla gruesa de azucares/blandura/dulzor dentro de la familia;
     (2) afina los mejores con una rejilla fina. Se queda con el helado
     mejor puntuado, quita los ayudantes que acaben con menos de 2 g y
     enseña UN resumen corto. Si algo falla, deja la receta como estaba. */
  const box=document.getElementById('fmlReport'), au=box&&box.querySelector('.fr-auto');
  /* "antes" es la receta como la dejo el heladero (si venimos del boton
     Autoformular), para que el resumen cuente todo lo que cambio */
  const antes=opts.antes||cur.items.map(it=>({id:it.id,g:it.g}));
  const g0={}; cur.items.forEach(it=>g0[it.id]=it.g);
  const base=JSON.stringify({items:cur.items,targets:cur.targets});
  const T=TYPES[cur.type];
  /* la rejilla se centra en la meta que dan tus ajustes, si la hay */
  const MU=metaUsuario()||{};
  const pacR=MU.pac?[MU.pac-12,MU.pac+12]:pacRangeFor(cur.type,cur.temp), podR=MU.pod?[MU.pod-14,MU.pod+14]:(T.pod||[150,220]), azR=T.sugars||[18,24];
  const mid=r=>(r[0]+r[1])/2;
  const pasos=(r,n,a0=0.15)=>{const a=r[0]+(r[1]-r[0])*a0,b=r[1]-(r[1]-r[0])*a0;
    return n===1?[mid(r)]:Array.from({length:n},(_,i)=>a+(b-a)*i/(n-1));};
  const rejilla=(na,np,nd,a0)=>{const o=[];for(const pac of pasos(pacR,np,a0))for(const pod of pasos(podR,nd,a0))for(const az of pasos(azR,na,a0))o.push([az,pac,pod]);
    return o.sort((x,y)=>Math.abs(x[1]-mid(pacR))-Math.abs(y[1]-mid(pacR)));};
  const gruesa=rejilla(3,3,2,0.2), fina=rejilla(4,4,3,0.1);
  const cands=candidatosAyuda();
  /* la cola de trabajo: primero todos los grupos con la rejilla gruesa */
  /* entrelazada: cada punto de la rejilla con todos los grupos, para que
     si el ordenador es lento y salta el reloj ya se hayan visto todos */
  const cola=[]; gruesa.forEach(v=>cands.forEach((s,ci)=>cola.push({ci,v})));
  let faseFina=false, faseLactea=false, faseFria=false, fasePulido=0, faseDosis=false;
  const restaurar=()=>{const b=JSON.parse(base);cur.items=b.items;cur.targets=b.targets;};
  const ponerAyuda=s=>{window._autoIds=new Set(s);s.forEach(id=>cur.items.push({id,g:20,fixed:false,auto:true}));};
  const ponerObj=(v)=>{['sugars','pac','pod'].forEach((k,i)=>{if(!cur.targets[k])cur.targets[k]={};cur.targets[k].v=Math.round(v[i]*10)/10;cur.targets[k].lock=true;});
    if(v[3]!=null&&cur.targets.msnf){cur.targets.msnf.v=Math.round(v[3]*10)/10;cur.targets.msnf.lock=true;}
    if(v[4]!=null&&cur.targets.fat){cur.targets.fat.v=Math.round(v[4]*10)/10;cur.targets.fat.lock=true;}
    if(cur.type==='libre')['fat','msnf','solids'].forEach(k=>{if(cur.targets[k])cur.targets[k].lock=false;});};
  const limpiarAyuda=()=>{cur.items=cur.items.filter(it=>!(window._autoIds&&window._autoIds.has(it.id)&&it.g<2));};
  /* la dosis fija es para el PRIMER ayudante del grupo; el resto (un
     azucar de apoyo) queda libre */
  let dosisDe=null;
  const fijarDosis=d=>{if(!d)return;const h=[...window._autoIds][0];cur.items.forEach(it=>{if(it.id===h){it.g=d;it.fixed=true;}});};
  const soltarDosis=()=>cur.items.forEach(it=>{if(window._autoIds&&window._autoIds.has(it.id))it.fixed=false;});
  /* Libre: la ventana de blandura se mueve con la mezcla, asi que la
     cifra de la rejilla se toma como desplazamiento sobre el centro de la
     ventana de la mezcla resultante, y se reformula hasta que asiente. */
  const nucleo=v=>{formularNucleo();
    if(cur.type==='libre'&&cur.targets.pac)for(let r=0;r<2;r++){const w=pacRangeFor('libre',cur.temp);
      cur.targets.pac.v=Math.round((w[0]+w[1])/2+(v[1]-mid(pacR)));cur.targets.pac.lock=true;formularNucleo();}};
  const probar=(ci,v,d)=>{restaurar();ponerAyuda(cands[ci]);fijarDosis(d);ponerObj(v);nucleo(v);soltarDosis();limpiarAyuda();
    const c=compute(cur.items);const extra=cur.items.filter(it=>window._autoIds.has(it.id));
    /* y un poco por cada gramo movido: entre dos helados igual de buenos,
       el que menos se aleja de lo que habia */
    const mov=cur.items.reduce((a,it)=>{const o=g0[it.id];return a+(o==null?0:Math.abs(it.g-o));},0);
    return puntuar(c)+extra.length*0.8+extra.reduce((a,x)=>a+x.g,0)*0.004+mov*0.002;};
  const RA=window.refreshAll, TO=window.toast;
  const silencio=on=>{try{ if(on){window.refreshAll=function(){};window.toast=function(){};} else {window.refreshAll=RA;window.toast=TO;} }catch(e){}};
  window._topeCorregir=true;
  const t0=Date.now(); let n=0, mejor=null; const porCand={};
  const pIni=(()=>{try{return puntuar(compute(cur.items));}catch(e){return 1e9;}})();
  const total=()=>cola.length+(faseFina?0:fina.length*2)+(fasePulido?0:60)+(faseLactea||!(T.locks||[]).includes('msnf')?0:36);
  const terminar=()=>{
    silencio(false);
    try{
      restaurar();
      if(mejor&&mejor.p>=pIni){mejor=null;}   // nada mejor que lo que habia: se queda como estaba
      /* Se pone EXACTAMENTE la receta que se puntuo, no se recalcula: asi
         lo que se ve es lo que se evaluo. */
      if(mejor){const f=JSON.parse(mejor.foto);cur.items=f.items;cur.targets=f.targets;cur.items.forEach(it=>{it.fixed=!!it.fixed&&!mejor.aux.includes(it.id)&&it.fixed;});window._autoIds=new Set(mejor.aux);}
      else window._autoIds=new Set();
      /* y si la receta del heladero, tal como la trajo, era mejor que todo
         lo encontrado, se le devuelve la suya */
      if(opts.original&&opts.pOrig!=null){const pNow=puntuar(compute(cur.items));
        if(opts.pOrig<pNow-0.01){cur.items=JSON.parse(opts.original);window._autoIds=new Set();}}
      window._topeCorregir=false;
      const añadidos=cur.items.filter(it=>window._autoIds.has(it.id)).map(it=>{delete it.auto;return it;});
      window._autoIds=null;
      window._ultimoAuto=JSON.stringify(cur.items.map(it=>[it.id,it.g]));
      if(window._ajustesBoton)devolverAjustes(window._ajustesBoton);
      anotarCambios(antes); refreshAll('formular');
      resumenCorregido(antes,añadidos,evaluarHelado(compute(cur.items)));
      window._ajustesBoton=null;
      if(typeof opts.fin==='function')opts.fin();
    }catch(err){
      window._autoIds=null; window._topeCorregir=false;
      try{restaurar();if(window._ajustesBoton)devolverAjustes(window._ajustesBoton);window._ajustesBoton=null;refreshAll('formular');}catch(e){}
      if(au){au.disabled=false;au.textContent='⚙ Corregir por mí';}
      toast('No pude corregir esta receta ('+(err&&err.message||err)+'). La dejé como estaba.');
    }
  };
  let k=0;
  const paso=()=>{
    try{
      silencio(true);
      const fin=Date.now()+120;
      while(k<cola.length&&Date.now()<fin){
        const {ci,v,d}=cola[k++]; n++;
        try{const p=probar(ci,v,d); if(!porCand[ci]||p<porCand[ci].p)porCand[ci]={p,v};
          if(!mejor||p<mejor.p)mejor={p,ci,v,d,foto:JSON.stringify({items:cur.items,targets:cur.targets}),aux:[...window._autoIds]};}catch(e){}
        if(mejor&&mejor.p<=0.5&&!faseFina){k=cola.length;}   // ya esta en su punto: no hace falta seguir
      }
      if(k>=cola.length&&faseFina&&!faseDosis&&mejor&&mejor.p>0.5){
        /* fase 2a: cuando ningun objetivo pide al ayudante (familia Libre,
           o solidos sin fijar), el reparto lo deja en 0 g. Aqui se prueba
           a dosis fijas: 30, 50, 70 y 90 g de inulina, maltodextrina o
           leche en polvo. */
        faseDosis=true;
        const DOSIS={inulina96:[30,50,70,90,110],maltodextrina:[30,50,70,90,110],lpd:[30,50,70,90,110],prot_serica:[5,10,15,20,30],cacao22:[10,20,30,45,60]};
        const hay=id=>cur.items.some(it=>it.id===id)||JSON.parse(base).items.some(it=>it.id===id);
        const extra=[];
        cands.forEach(s0=>{if(s0.length===1&&DOSIS[s0[0]])['dextrosa','glucosa_38'].forEach(a=>{if(!JSON.parse(base).items.some(it=>it.id===a)&&ing(a))extra.push([s0[0],a]);});});
        extra.forEach(x=>cands.push(x));
        cands.forEach((s0,ci)=>{if(!(s0.length===1||extra.includes(s0))||!DOSIS[s0[0]])return;
          const b=mejor.v, dA=(azR[1]-azR[0])*0.08, dP=(pacR[1]-pacR[0])*0.15;
          const cerca=[b,[b[0]+dA,b[1],b[2]],[b[0]-dA,b[1],b[2]],[b[0],b[1]+dP,b[2]],[b[0],b[1]-dP,b[2]]];
          for(const d of DOSIS[s0[0]])for(const v of cerca)cola.push({ci,v,d});});
      }
      if(k>=cola.length&&faseFina&&faseDosis&&!faseFria&&mejor&&mejor.p>0.5&&(()=>{try{return scoopGrade(cur,compute(cur.items))&&true;}catch(e){return false;}})()){
        /* fase 2b: el resolutor no siempre clava la blandura pedida
           (sabores muy dulces, fruta fija...). Prueba a pedirle blanduras
           por debajo y por encima del rango para que caiga dentro. */
        faseFria=true;
        const b=mejor;
        for(const pac of [pacR[0]-50,pacR[0]-25,pacR[0]-10,pacR[1]+8,pacR[1]+18,pacR[1]+30])for(const az of pasos(azR,3,0.1))for(const pod of pasos(podR,2,0.2))
          cola.push({ci:b.ci,d:b.d,v:[az,pac,pod,b.v[3],b.v[4]]});
      }
      if(k>=cola.length&&faseFina&&faseFria&&!faseLactea&&mejor&&mejor.p>0.5&&(T.locks||[]).includes('msnf')&&T.msnf&&T.fat){
        /* fase 3, solo en cremas: si lo que falla es la proteina, la
           lactosa o la grasa, mueve tambien los solidos lacteos y la grasa
           dentro del rango de la familia. */
        faseLactea=true;
        const b=mejor;
        /* la proteina y la lactosa se pelean en una franja estrecha de
           solidos lacteos: rejilla fina en la mitad baja del rango */
        const msR=[T.msnf[0]+0.3,(T.msnf[0]+T.msnf[1])/2+0.5];
        /* 15 dic: tambien con los grupos que traen leche en polvo, que es
           lo que sube el ESLM sin pasarse de proteina */
        const cis=[b.ci];cands.forEach((s0,ci)=>{if(ci!==b.ci&&s0.includes('lpd'))cis.push(ci);});
        cis.forEach(ci=>{for(const ms of pasos(msR,7,0))for(const ft of pasos(T.fat,3,0.15))for(const dp of [-1,0,1])
          cola.push({ci,d:ci===b.ci?b.d:undefined,v:[b.v[0],clamp(b.v[1]+dp*(pacR[1]-pacR[0])*0.15,pacR[0],pacR[1]),b.v[2],ms,ft]});});
      }
      const lacteaHecha=faseLactea||!((T.locks||[]).includes('msnf')&&T.msnf&&T.fat);
      if(k>=cola.length&&faseFina&&faseFria&&lacteaHecha&&fasePulido<3&&mejor&&mejor.p>0.5){
        /* fase 4, pulido: pequeños empujones alrededor de la mejor, tres
           vueltas, cada una con pasos mas cortos */
        const f=[1,0.5,0.25][fasePulido++];
        const b=mejor, dA=(azR[1]-azR[0])*0.06*f, dP=(pacR[1]-pacR[0])*0.12*f, dD=(podR[1]-podR[0])*0.1*f;
        for(const i1 of [-2,-1,0,1,2])for(const i2 of [-2,-1,0,1,2,3,4])for(const i3 of [-1,0,1])
          cola.push({ci:b.ci,d:b.d,v:[b.v[0]+i1*dA,b.v[1]+i2*dP,b.v[2]+i3*dD,b.v[3],b.v[4]]});
      }
      if(k>=cola.length&&!faseFina&&!(mejor&&mejor.p<=0.3)){
        /* fase fina: los dos mejores grupos de ayudantes, rejilla fina */
        faseFina=true;
        Object.keys(porCand).map(Number).sort((a,b)=>porCand[a].p-porCand[b].p).slice(0,2)
          .forEach(ci=>fina.forEach(v=>cola.push({ci,v})));
      }
      silencio(false);
    }catch(e){ silencio(false); }
    const ind=document.querySelector('#fmlReport .fr-prog'); if(ind) ind.textContent=`Ajustando… ${Math.min(99,Math.round(100*k/Math.max(1,total())))} %`;
    if(au) au.textContent=`Ajustando… ${Math.min(99,Math.round(100*k/Math.max(1,total())))} %`;
    if(k<cola.length&&Date.now()-t0<15000) setTimeout(paso,0); else terminar();
  };
  paso();
}
/* EL RESUMEN FINAL: corto, sin otro boton de corregir. */
function resumenCorregido(antes,añadidos,ev){
  const e=x=>esc(String(x));
  const g0=x=>fmt(x,x%1&&x<10?1:0);
  const nom=id=>{const I=ing(id);return I?I.n:id;};
  const nuevos=añadidos.map(it=>`<span><b>${e(nom(it.id))}</b> ${g0(it.g)} g <em>(${e(AYUDANTES[it.id]||'ayuda a cuadrar')})</em></span>`);
  const ajustes=antes.map(a=>{const it=cur.items.find(x=>x.id===a.id);const g1=it?it.g:0;
    if(Math.abs(g1-a.g)<0.5)return '';const d=g1-a.g;
    return `<span><b>${e(nom(a.id))}</b> ${g0(a.g)} → ${g0(g1)} g <em class="${d>0?'up':'dn'}">(${d>0?'+':'−'}${g0(Math.abs(d))})</em></span>`;}).filter(Boolean);
  let queda='';
  if(!ev.ok){
    const q=[];
    if(ev.melt>0.15)q.push('la bola aún queda algo blanda en vitrina');
    /* 20 dic: si lo que se sale lo pone un ingrediente que el heladero
       FIJO (chincheta), se dice cual: el boton no puede tocarlo. */
    const causaFija=L=>{try{if(!/grasa/i.test(L.n||''))return '';
      const gr=it=>{const I=ing(it.id);return I?(+it.g||0)*((I.mgl||0)+(I.mgc||0)+(I.mgo||0))/100:0;};
      const tot=cur.items.reduce((x,it)=>x+gr(it),0), f=cur.items.filter(it=>it.fixed&&gr(it)>0).sort((x,y)=>gr(y)-gr(x))[0];
      return f&&gr(f)>tot*0.5?` (la pone ${nom(f.id).toLowerCase()}, ${g0(f.g)} g, que fijaste)`:'';}catch(e){return '';}};
    ev.lim.forEach(L=>q.push(`${L.n.toLowerCase()} ${L.msg}${causaFija(L)}`));
    ev.sug.slice(0,2).forEach(a=>q.push(a.title.toLowerCase()));
    ev.def.slice(0,2).forEach(d=>q.push('riesgo de '+d.n.toLowerCase()));
    (ev.meta||[]).forEach(m=>q.push(`${m.k==='pac'?'la blandura (PAC)':'el dulzor (POD)'} queda en ${fmt0(m.v)} y tus ajustes piden ${fmt0(m.t)}`));
    if(!ev.sug.length)ev.tri.forEach(x=>q.push(({pac:'la blandura (PAC)',pod:'el dulzor (POD)',temp:'la temperatura de vitrina'}[x.k]||x.k)+' queda fuera de lo ideal'));
    if(!q.length&&ev.modo!=='perfect')q.push('la bola está bien pero no perfecta');
    queda=q.length?`Con estos ingredientes no se puede dejar todo perfecto: ${e(q.join('; '))}.`:'';
  }
  let box=document.getElementById('fmlReport');
  if(!box){box=document.createElement('div');box.id='fmlReport';document.body.appendChild(box);
    addEventListener('keydown',ev=>{if(ev.key==='Escape')box.classList.remove('show');});}
  box.innerHTML=`<div class="fr-card fr-fin">
    <div class="fr-hd"><b>${ev.ok?'✓ Listo: tu helado quedó en su punto':'Listo: lo dejé lo mejor posible'}</b><button class="fr-x" title="Cerrar">×</button></div>
    ${ev.ok?'<p class="fr-ok">Bola firme, límites de la familia y diagnóstico en verde.</p>':`<p class="fr-sub">${queda}</p>`}
    ${nuevos.length?`<h5>Agregué</h5><div class="fr-cambios">${nuevos.join('')}</div>`:''}
    ${ajustes.length?`<h5>Ajusté</h5><div class="fr-cambios">${ajustes.join('')}</div>`:''}
    <div class="fr-acc"><button class="fr-yo">Listo</button></div>
    <p class="fr-nota">No quité ninguno de tus ingredientes. Si algo no te gusta, Deshacer (arriba).</p>
  </div>`;
  const cerrar=()=>box.classList.remove('show');
  box.querySelector('.fr-x').onclick=cerrar; box.querySelector('.fr-yo').onclick=cerrar;
  box.onclick=ev2=>{if(ev2.target===box)cerrar();};
  box.classList.add('show');
}
function corregirAzucares(){

      const c2=compute(cur.items);
      const obj={sugars:cur.targets.sugars.v, pac:cur.targets.pac.v, pod:cur.targets.pod.v};
      if(!(obj.sugars>0&&obj.pac>0&&obj.pod>0)){
        return {ok:false,msg:'Fije primero los tres objetivos en las perillas: azúcares, PAC y POD.'};}
      /* Los azucares de la receta, los clavados aparte. SIN exigir que
         pesen algo: el balanceador general puede haber dejado uno en 0 g
         en su pasada previa -le pasaba a la fructosa recien añadida- y
         entonces el resolutor ya no lo veia, pedia "un tercer azucar" y
         el usuario lo tenia delante puesto a cero. Si esta en la receta,
         esta disponible. */
      const azs=cur.items.filter(it=>{const I=ing(it.id);return I&&I.role==='azucar';})
                         .sort((a,b)=>b.g-a.g);
      const fijos={}; azs.filter(it=>it.fixed).forEach(it=>fijos[it.id]=it.g);
      const propios=azs.filter(it=>!it.fixed).map(it=>it.id);
      /* EL PROGRAMA NO ELIGE INGREDIENTES: LOS ELIGE EL HELADERO.
         Hasta ahora, si con los azucares de la receta no llegaba a los
         tres objetivos, metia los que hicieran falta: en un chocolate
         con sacarosa y dextrosa aparecian solas la fructosa y la glucosa
         DE 33, y el aviso decia "todo en su objetivo" sin nombrarlas.
         Una heladeria trabaja con lo que tiene comprado, asi que eso es
         una receta que no se puede hacer.
         Ahora solo se reparte entre los azucares que YA estan. Si con
         ellos no se llega, no se inventa nada: se calcula cual haria
         falta y se dice, para que decida el usuario si lo compra. */
      const ternas=ternasAzucares(propios,fijos)
        .filter(t=>t.every(id=>propios.includes(id)||fijos[id]!=null));
      const sugerir=()=>{
        /* Que UN azucar de fuera arreglaria esto. Solo para decirlo. */
        for(const t of ternasAzucares(propios,fijos)){
          const nuevos=t.filter(id=>!propios.includes(id)&&fijos[id]==null);
          if(nuevos.length!==1)continue;
          const s=resolverAzucares(cur.items,obj,t,fijos);
          if(s&&s.ok&&s.g&&!(s.viola||[]).length)return ing(nuevos[0]).n.toLowerCase();
        }
        return null;
      };
      let r=null, exacta=false, conTope=null;
      for(const t of ternas){
        const s=resolverAzucares(cur.items,obj,t,fijos);
        if(!s||!s.ok||!s.g)continue;
        /* Si TODAS las ternas exactas se pasan de algun tope, se usa la
           que menos se pasa, no la primera que aparezca: quedarse con la
           primera dejaba la dextrosa al 81 % de los azucares (tope 25)
           habiendo mezclas mucho mas sensatas igual de exactas. */
        const exceso=(s.viola||[]).reduce((a,v)=>a+Math.max(0,v.pct-v.tope),0);
        if(!exceso){ r=s; exacta=true; break; }
        if(!conTope||exceso<conTope.exceso)conTope={s,exceso};
      }
      /* UNA SOLUCION EXACTA QUE ROMPE UN TOPE NO SE APLICA. Daba los tres
         numeros clavados a costa de dejar el 70 % de los azucares en
         dextrosa (tope 25 %) y meter miel en un chocolate: eso no es una
         receta, es un sistema de ecuaciones resuelto. Se dice hasta donde
         se llega de verdad y no se toca nada. */
      if(!r&&conTope){
        const v0=conTope.s.viola[0];
        const techo=techoPac(ternas,fijos,obj);
        const sug=sugerir();
        return {ok:false,msg:`Con ${fmt(obj.sugars,1)} % de azúcares y POD ${fmt0(obj.pod)} no hay mezcla que dé PAC ${fmt0(obj.pac)}`
          +` sin pasarse de tope: saldría ${fmt0(v0.pct)} % de ${v0.n.toLowerCase()}, y el tope es ${v0.tope} %.`
          +(techo?` El PAC máximo que se alcanza aquí es ${fmt0(techo)}.`:'')
          +(sug?` Añadiendo ${sug} sí saldría.`:'')
          +` La receta no se modifica.`};
      }
      if(!r){                                            // ninguna exacta: la mejor factible
        let mejor=null;
        for(const t of ternas.slice(0,12)){
          const s=resolverFactible(cur.items,obj,t,fijos);
          const sim=simularAz(s,obj);
          if(sim&&(!mejor||sim.err<mejor.err))mejor={sol:s,err:sim.err};
        }
        r=mejor?mejor.sol:null;
      }
      if(!r||!r.g){
        /* Con menos de tres azucares libres el sistema no es cuadrado y
           no hay reparto exacto posible: hacen falta tres para cumplir
           tres objetivos. Se dice eso, y cual seria el tercero. */
        const sug=sugerir();
        const n=propios.length;
        return {ok:false,msg:(n<3
            ? `Para cuadrar azúcares, PAC y POD a la vez hacen falta tres azúcares libres y hay ${n}. `
            : 'Con sus azúcares no hay reparto que cumpla los tres objetivos. ')
          +(sug?`Añadiendo ${sug} sí saldría.`:'Conviene relajar uno de los tres objetivos.')};}
      /* NO EMPEORAR NUNCA LA RECETA. El boton existe para acercarte a los
         objetivos; si lo mejor que sale esta mas lejos que lo que ya
         tenias, no se toca nada y se dice que falta. */
      const cAntes=compute(cur.items), eAntes=errorAz(cAntes,obj);
      const antes=cur.items.map(it=>({id:it.id,g:it.g}));
      r.antes=antes.map(a=>{const o=cur.items.find(y=>y.id===a.id);return {id:a.id,g:a.g,fixed:o?o.fixed:false};});
      aplicarAzucares(r);
      const d=compute(cur.items), eDespues=errorAz(d,obj);
      if(eDespues>=eAntes-0.5&&!exacta){
        cur.items=antes.map(x=>{const o=cur.items.find(y=>y.id===x.id);return {id:x.id,g:x.g,fixed:o?o.fixed:false};});
        refreshAll('resolver');
        const sug=sugerir();
        return {ok:false,msg:`Con sus azúcares no se llega a la vez a ${fmt(obj.sugars,1)} %, PAC ${fmt0(obj.pac)} y POD ${fmt0(obj.pod)}, y lo más cerca queda peor que la receta actual: no se modifica. `
          +(sug?`Añadiendo ${sug} sí saldría.`:'Conviene relajar uno de los tres objetivos.')};
      }
      anotarCambios(antes); refreshAll('resolver');
      const cifras=`${fmt(d.sugars,1)} % · PAC ${fmt0(d.pac)} · POD ${fmt0(d.pod)}`;
      const nuevos=Object.keys(r.g||{}).filter(id=>!antes.some(a=>a.id===id)&&(r.g[id]||0)>0.05&&(ing(id)||{}).role==='azucar')
        .map(id=>ing(id).n.toLowerCase());
      const coda=nuevos.length?` Entró ${nuevos.join(' y ')}.`:'';
      if(exacta&&r.viola&&r.viola.length){
        const v0=r.viola[0];
        return {ok:true,msg:`Resuelto (${cifras}), pero la ${v0.n.toLowerCase()} queda al ${fmt0(v0.pct)} % de los azúcares, sobre el tope del ${v0.tope} %.${coda}`};
      } else if(exacta){
        return {ok:true,msg:`Resuelto exacto: ${cifras}.${coda}`};
      } else {
        return {ok:true,msg:`No se llega a los tres a la vez. Lo más cerca: ${cifras}.${coda}`};
      }
      
  return {ok:true,msg:''};
}

/* Aplica la solucion a la receta: pone los gramos de cada azucar y del
   liquido, y deja el resto como estaba. */
function aplicarAzucares(sol){
  if(!sol||!sol.g)return false;
  Object.entries(sol.g).forEach(([id,g])=>{
    const v=Math.max(0,Math.round(g*10)/10);
    let it=cur.items.find(x=>x.id===id);
    if(!it){ if(v<=0)return; it={id,g:0,fixed:false}; cur.items.push(it); }
    it.g=v;
  });
  /* Ningun azucar que puso el heladero se va de la receta ni se queda en
     cero: si la cuenta lo dejaba por debajo de su minimo, se le devuelve
     ese minimo y los gramos salen del azucar mas abundante. El total de
     azucares se mantiene; si el PAC o el POD se mueven un poco, el
     recuadro del resultado lo dice. */
  const elegidos=(sol.antes||[]);
  elegidos.forEach(a=>{
    const I=ing(a.id); if(!I||I.role!=='azucar') return;
    let it=cur.items.find(x=>x.id===a.id);
    if(!it){it={id:a.id,g:0,fixed:!!a.fixed};cur.items.push(it);}
    const min=minimoElegido({id:a.id,g:a.g});
    if(it.g<min){
      const falta=min-it.g;
      const mayor=cur.items.filter(x=>x!==it&&(ing(x.id)||{}).role==='azucar'&&x.g-falta>=minimoElegido({id:x.id,g:x.g})).sort((p,q)=>q.g-p.g)[0];
      if(mayor){mayor.g=Math.round((mayor.g-falta)*10)/10;}
      it.g=Math.round(min*10)/10;
    }
  });
  cur.items=cur.items.filter(it=>it.g>0.05||!(ing(it.id)||{}).role||ing(it.id).role!=='azucar'||elegidos.some(a=>a.id===it.id));
  return true;
}

/* El minimo de cada ingrediente elegido (ver balance). */
function minimoElegido(it){
  const I=ing(it.id); if(!I) return 0;
  if(window._autoIds&&window._autoIds.has(it.id)) return 0;   // ayudante añadido por Corregir por mi: puede bajar a 0
  const o=window._origFormular, g=(o&&o[it.id]!=null)?+o[it.id]:(+it.g||0);
  const caja=(typeof cajaDe==='function')?cajaDe(it.id):'';
  const esSabor=caja==='sabor'||['sabor','fruta','pasta'].includes(I.role);
  const esNeutro=caja==='neutro'||['estab','estabilizante'].includes(I.role)||/neutro/i.test(I.n||'');
  if(g<=0) return esNeutro?1:5;
  if(esSabor) return g;
  return Math.max(esNeutro?1:3,Math.round(g*0.35*10)/10);
}
function balance(items,targets,total=1000){
  const adj=items.map((it,i)=>i).filter(i=>!items[i].fixed&&ing(items[i].id));
  if(!adj.length)return {items,ok:false,msg:'No hay ingredientes ajustables (todos están fijos).'};
  const fixedTot={};TKEYS.forEach(k=>fixedTot[k]=0);let fixedMass=0;
  items.forEach(it=>{if(it.fixed||!ing(it.id))return;});
  items.forEach(it=>{const I=ing(it.id);if(!I||!it.fixed)return;fixedMass+=it.g;TKEYS.forEach(k=>fixedTot[k]+=coef(I,k)*it.g);});
  const A=[],b=[];
  const now=compute(items);
  const active=TKEYS.filter(k=>targets[k]&&targets[k].lock);
  const PRIO={pac:1.8,pod:1.1};
  active.forEach(k=>{const w=(targets[k].w||PRIO[k]||1)*(k==='pac'||k==='pod'?0.1:1); // PAC/POD por kg → escala comparable a %
    const scale=(k==='pac'||k==='pod')?1:10; // % → g/1000
    const row=adj.map(i=>coef(ing(items[i].id),k)*w);A.push(row);
    b.push((targets[k].v*scale-fixedTot[k])*w);});
  // Las dimensiones que nadie ha fijado se anclan a donde están: sin esto el
  // solver puede llegar a soluciones absurdas (rellenar con fibra, por ejemplo).
  // Con una excepcion: los SOLIDOS TOTALES son la suma de grasa, solidos
  // lacteos, azucares y el resto, no una dimension independiente. Si hay
  // algun componente fijado y ademas anclamos el total donde estaba, le
  // estamos pidiendo al solver dos cosas incompatibles y reparte el error
  // entre las cuatro: pides grasa 8 y te deja 7,2. Cuando mandan los
  // componentes, el total les sigue.
  /* TODOS los componentes, no alguno. Con "alguno" bastaba con que la
     grasa y los azucares estuvieran fijados para soltar el total, y en un
     vegano -que no tiene solidos lacteos- no quedaba nada sujetando el
     agua: el solver cuadraba grasa, azucares, PAC y POD rellenando con
     678 g de inulina y dejaba una receta con 98 % de solidos y 1,5 % de
     agua. Con "todos", el total solo sigue a sus componentes cuando los
     tres mandan de verdad; si falta uno, el total se queda anclado donde
     estaba y el agua no se va a ninguna parte. */
  const compFijado=['fat','msnf','sugars'].every(k=>targets[k]&&targets[k].lock);
  TKEYS.filter(k=>!(targets[k]&&targets[k].lock)).forEach(k=>{
    if(k==='solids'&&compFijado)return;
    /* El ancla de los solidos esta para que el solver no deshidrate la
       receta, no para mandar: pesa menos que las demas anclas, porque si
       no le gana a una perilla que el usuario ha fijado (en un vegano,
       pedir 9 % de grasa daba 10). */
    const w=(k==='solids'?0.18:0.45)*(k==='pac'||k==='pod'?0.1:1);
    const scale=(k==='pac'||k==='pod')?1:10;
    const row=adj.map(i=>coef(ing(items[i].id),k)*w);A.push(row);
    b.push((now[k]*scale-fixedTot[k])*w);});
  // masa total (restricción fuerte)
  const wm=6;A.push(adj.map(()=>wm*0.1));b.push((total-fixedMass)*wm*0.1);
  // regularización: cambio mínimo respecto a la receta actual
  const lam=0.0012;adj.forEach((i,r)=>{const row=adj.map(()=>0);row[r]=lam;A.push(row);b.push(lam*items[i].g);});
  /* LO QUE ELIGE EL HELADERO NO SE QUITA.
     Cada ingrediente de la receta tiene un minimo por encima de cero: el
     sabor (la fruta, la pasta...) no baja de lo que puso (puede subir), y el
     resto no baja de un 35 % de lo que tenia (1 g si es neutro,
     5 g si acaba de entrar en 0). Asi Autoformular reparte los gramos
     entre TODOS los elegidos: si pusiste fructosa es por algo -el frio en
     boca- y no la puede borrar. Se resuelve x = minimo + y, con y >= 0. */
  const lb=adj.map(i=>minimoElegido(items[i]));
  A.forEach((row,k)=>{let s=0;for(let r=0;r<adj.length;r++)s+=row[r]*lb[r];b[k]-=s;});
  const x=nnls(A,b).map((v,r)=>v+lb[r]);
  const out=items.map(it=>Object.assign({},it));
  adj.forEach((i,r)=>out[i].g=Math.round(x[r]*10)/10);
  /* =====================================================================
     EL KILO ES INNEGOCIABLE
     ---------------------------------------------------------------------
     Aqui se cuadraba la masa con el liquido principal, pero la condicion
     era "si al liquido le cabe, ajusta" — y si NO le cabia, no se hacia
     nada: la receta se quedaba fuera del kilo sin decirlo. Caso real: la
     plantilla de yogur tiene 430 g de yogur griego clavados; al pedirle
     20 % de grasa el solver sube la nata, deja la leche en cero y ya no
     hay liquido suelto del que restar, asi que el lote acababa en 1153 g
     -1257 antes de cuadrar las plantillas- y la hoja de pesada
     renormalizaba todos los "g por kg" en silencio.
     Ahora el liquido principal absorbe lo que pueda hasta cero y el resto
     se reparte en proporcion entre los demas ingredientes sueltos. La
     cifra pedida no se alcanza -no cabe en un kilo-, y eso ya lo dice la
     pantalla: "lo pides y la receta no llega".
     ===================================================================== */
  let mass=out.reduce((s,it)=>s+(it.g||0),0);let diff=total-mass;
  if(Math.abs(diff)>0.05){
    const libres=adj.map(i=>out[i]).filter(it=>ing(it.id));
    const liq=libres.filter(it=>['liquido','lacteo'].includes(ing(it.id).role)).sort((a,b)=>b.g-a.g)[0]
      ||libres.slice().sort((a,b)=>b.g-a.g)[0];
    if(liq){const puede=Math.max(-(liq.g-Math.min(liq.g,minimoElegido(liq))),diff);liq.g=Math.round((liq.g+puede)*10)/10;diff-=puede;}
    if(Math.abs(diff)>0.05){
      const resto=libres.filter(it=>it!==liq&&it.g>0);
      const m2=resto.reduce((s,it)=>s+it.g,0);
      /* El margen no es capricho: cuando el sobrante es EXACTAMENTE lo
         que pesan los sueltos -subir la sal al tope deja 136,9 g de
         glucosa y sobran 136,9-, m2+diff da −2,8e−14 por coma flotante
         y un ">=0" pelado lo rechazaba. Resultado: el lote se quedaba en
         1136,9 g justo en el caso en que la cuenta salia redonda. */
      if(m2>0&&m2+diff>=-0.05){
        const k=Math.max(0,(m2+diff)/m2);resto.forEach(it=>{it.g=Math.round(it.g*k*10)/10;});
        /* El redondeo a una decima deja unas migas: se las lleva el mayor. */
        const d3=total-out.reduce((s,it)=>s+(it.g||0),0);
        const mayor=resto.slice().sort((a,b)=>b.g-a.g)[0];
        if(mayor&&Math.abs(d3)>0.05&&mayor.g+d3>=0)mayor.g=Math.round((mayor.g+d3)*10)/10;
      }
    }
  }
  return {items:out,ok:true};
}

/* =====================================================================
   REGLAS / SUGERENCIAS INTELIGENTES
   ===================================================================== */
/* Lo que se enseña redondeado a una décima no puede salir avisado por una
   millonésima. Con el criterio de César Romero, que fija la grasa en 6 % y
   el rango de la familia empieza en 6, la receta daba 5,9999 y la perilla
   se quedaba en ámbar diciendo "▼ 0,0 bajo 6,0": desajustada a la vista
   estando exactamente donde se le pedía. */
function statusFor(v,[lo,hi],tol=0.08){const span=hi-lo;
  const eps=Math.max(span*0.002,0.05);
  if(v>=lo-eps&&v<=hi+eps)return 'ok';
  if(v>=lo-span*tol*2&&v<=hi+span*tol*2)return 'warn';
  return 'bad';}
function suggestions(cur,c){
  const T=TYPES[cur.type];const out=[];const temp=cur.temp;
  const has=id=>cur.items.some(it=>it.id===id&&it.g>0);
  const add=(lvl,title,text,action)=>out.push({lvl,title,text,action});
  const pacR=pacRangeFor(cur.type,temp);
  const fz=c.frozenAt(temp)*100, fz18=c.frozenAt(-18)*100;const fzR=T.fz||[68,76];const tOpt=c.tServAt((fzR[0]+fzR[1])/200);
  // PAC / dureza
  /* El consejo tiene que valer para la receta que hay delante. Decia
     "sustituye parte de la sacarosa" tambien cuando ya no quedaba
     sacarosa ninguna -pasa en un chocolate alto, donde el balanceador se
     la come entera para compensar el PAC negativo del cacao-, y entonces
     mandaba a hacer algo imposible y sin boton que lo hiciera. */
  if(c.pac<pacR[0]-3){
    const duros=[['el cacao',c.cocoa||0],['la pasta de fruto seco',pctOfRole(cur,'pasta')||0]]
      .filter(x=>x[1]>2).map(x=>x[0]).join(' y ');
    add('bad','Helado demasiado duro',
      `PAC ${fmt0(c.pac)} por debajo de ${pacR[0]}–${pacR[1]} para servir a ${temp} °C (≈${fmt0(fz)} % de agua congelada). `
      +(has('sacarosa')
        ? 'Sustituir parte de la sacarosa por dextrosa o azúcar invertido sube el PAC sin cambiar casi el dulzor.'
        : 'Ya no queda sacarosa que cambiar: el balanceador se la ha comido entera.'
          +(duros?` Lo que endurece es ${duros}: resta PAC.`:'')
          +' Añade azúcar invertido o sube la dextrosa, o baja ese ingrediente; también puedes servir más frío.'),
      has('sacarosa')?{label:'Sacarosa → dextrosa (20 g)',fn:()=>swap(cur,'sacarosa','dextrosa',20)}:null);
  }
  else if(c.pac>pacR[1]+3)add('bad','Helado blando / se funde rápido',`PAC ${fmt0(c.pac)} por encima de ${pacR[0]}–${pacR[1]}. Sustituir dextrosa o invertido por sacarosa (o glucosa DE 38) baja el PAC.`,
      has('dextrosa')?{label:'Dextrosa → sacarosa (20 g)',fn:()=>swap(cur,'dextrosa','sacarosa',20)}:null);
  else add('ok','Dureza correcta',`PAC ${fmt0(c.pac)} dentro del rango para ${temp} °C. Agua congelada estimada a esa temperatura: ${fmt0(fz)} % (ideal ${fzR[0]}–${fzR[1]} % para este tipo).`);
  // POD
  const podR=T.pod;
  if(c.pod>podR[1]+5)add('warn','Demasiado dulce',`POD ${fmt0(c.pod)} supera ${podR[1]}. Cambiar sacarosa por dextrosa, glucosa DE 38 o trehalosa reduce el dulzor; la inulina aporta sólidos sin dulzor.`,has('sacarosa')?{label:'Sacarosa → glucosa DE 38 (20 g)',fn:()=>swap(cur,'sacarosa','glucosa_38',20)}:null);
  else if(c.pod<podR[0]-5)add('warn','Poco dulce',`POD ${fmt0(c.pod)} por debajo de ${podR[0]}. Reemplazar glucosa/maltodextrina por sacarosa o un toque de azúcar invertido.`);
  // Azúcares
  const sg=T.sugars;
  if(c.sugars>sg[1]+1)add('warn','Exceso de azúcares',`${fmt(c.sugars)} % frente a ${sg[0]}–${sg[1]} %. El helado resultará empalagoso y blando. Parte de los sólidos puede venir de inulina o leche en polvo.`);
  if(c.sugars<sg[0]-1)add('warn','Faltan azúcares',`${fmt(c.sugars)} % frente a ${sg[0]}–${sg[1]} %: textura áspera y helado duro.`);
  // Grasa
  if(c.fat>T.fat[1]+1.5)add('warn','Mucha grasa',`${fmt(c.fat)} % de grasa (ref. ${T.fat[0]}–${T.fat[1]} %). Sensación grasa en boca, riesgo de "mantequilla" en la mantecadora y menor liberación de aroma.`);
  if(cur.type!=='sorbete'&&cur.type!=='citrico'&&cur.type!=='paleta'&&c.fat<T.fat[0]-1)add('warn','Poca grasa',`${fmt(c.fat)} % (ref. ${T.fat[0]}–${T.fat[1]} %): menos cremosidad y cuerpo. Subir nata o incorporar mantequilla / grasa vegetal.`);
  // ESLM / lactosa
  if(c.msnf>T.msnf[1]+1)add('warn','Exceso de sólidos lácteos',`ESLM ${fmt(c.msnf)} % (ref. ${T.msnf[0]}–${T.msnf[1]} %).`);
  const lactMax=0.11*c.water; // regla práctica: lactosa ≤ ~11 % del agua para evitar arenosidad
  if(c.lactose>lactMax)add('bad','Riesgo de arenosidad (lactosa)',`Lactosa ${fmt(c.lactose)} % frente a ${fmt(lactMax)} % máx. para ${fmt0(c.water)} % de agua. Cristaliza en conservación. Reducir leche en polvo o usar lácteos sin lactosa / proteína sérica.`);
  if(c.msnf>0&&c.msnf>0.16*(100-c.solids+c.msnf))add('warn','ESLM alto para el agua disponible',`Los sólidos lácteos superan el 16 % del suero (agua + ESLM): textura arenosa con el tiempo.`);
  // Sólidos
  if(c.solids<T.solids[0]-1)add('warn','Pocos sólidos totales',`${fmt(c.solids)} % (ref. ${T.solids[0]}–${T.solids[1]} %): helado acuoso, cristales grandes, derretido rápido. Añadir inulina, maltodextrina o leche en polvo.`,{label:'Añadir 15 g inulina',fn:()=>addG(cur,'inulina96',15,'agua')});
  if(c.solids>T.solids[1]+1.5)add('warn','Muchos sólidos totales',`${fmt(c.solids)} % (ref. ${T.solids[0]}–${T.solids[1]} %): pesado, pastoso.`);
  // Estabilizante
  const stabG=cur.items.filter(it=>ing(it.id)&&ing(it.id).role==='estab').reduce((s,it)=>s+it.g*(ing(it.id).neutro!=null?ing(it.id).neutro:1),0);
  const stabPct=stabG/(c.mass||1000)*100;
  if(stabPct<0.15)add('warn','Sin estabilizante / emulsionante',`Solo ${fmt(stabPct,2)} %. Recomendado 0,3–0,5 % de ${ing(T.stab).n.toLowerCase()} para retener agua y evitar cristales en conservación.`,{label:`Añadir ${ing(T.stab).n} (${T.stabPct} %)`,fn:()=>addG(cur,T.stab,Math.round(T.stabPct*10),'agua',true)});
  else if(stabPct>0.8)add('warn','Exceso de estabilizante',`${fmt(stabPct,2)} %: textura gomosa, sabor enmascarado.`);
  // Conservación a −18
  if(fz18>88)add('info','Muy duro para llevar a casa',`A −18 °C habría ${fmt0(fz18)} % de agua congelada: en congelador doméstico quedará muy duro. Para venta en tarrina subir PAC o indicar 10 min de atemperado.`);
  // Alcohol
  const alc=cur.items.filter(it=>ing(it.id)&&ing(it.id).cat==='Alcohol').reduce((s,it)=>s+it.g,0)/(c.mass||1000)*100;
  if(alc>5)add('warn','Mucho alcohol',`${fmt(alc)} % de licor: el alcohol tiene PAC muy alto y el helado no cuajará bien. Máx. recomendado 3–5 %.`);
  // Proteína (overrun / estructura)
  if(['crema','chocolate','frutosecos','yogur'].includes(cur.type)&&c.prot<3)add('info','Poca proteína',`${fmt(c.prot)} % de proteína. Entre 3,5 y 5 % mejora el overrun, la estabilidad y la cremosidad (leche en polvo, caseinato, proteína sérica).`);
  if(cur.type==='vegano'&&c.prot<1.5)add('info','Poca proteína (vegano)',`${fmt(c.prot)} %. Añadir proteína de guisante o pasta de fruto seco para dar estructura.`);
  // Temp óptima
  add('info','Temperatura de servicio sugerida',`Con esta fórmula el ${Math.round((fzR[0]+fzR[1])/2)} % del agua se congela a ≈ ${fmt(tOpt)} °C: esa es la temperatura de vitrina ideal según la física del agua${c.fat+c.cocoa>5?' (la grasa y el cacao añaden firmeza que el hielo no refleja)':''}. Punto de congelación inicial: ${fmt(c.fp,2)} °C.`);
  return out;
}
function swap(cur,fromId,toId,g){const f=cur.items.find(it=>it.id===fromId);if(!f)return;const d=Math.min(g,f.g);f.g=Math.round((f.g-d)*10)/10;let t=cur.items.find(it=>it.id===toId);if(!t){t={id:toId,g:0,fixed:f.fixed};cur.items.push(t);}t.g=Math.round((t.g+d)*10)/10;}
function addG(cur,id,g,takeFrom,fixed=false){let t=cur.items.find(it=>it.id===id);if(!t){t={id,g:0,fixed};cur.items.push(t);}t.g=Math.round((t.g+g)*10)/10;
  const src=cur.items.find(it=>it.id===takeFrom&&it.g>=g)||cur.items.filter(it=>!it.fixed&&['liquido','lacteo'].includes((ing(it.id)||{}).role)).sort((a,b)=>b.g-a.g)[0];if(src)src.g=Math.round((src.g-g)*10)/10;}

/* =====================================================================
   COSTOS, ALÉRGENOS, ETIQUETAS
   ===================================================================== */
function recipeCost(items){return items.reduce((s,it)=>{const I=ing(it.id);return s+(I?it.g*(I.price||0)/1000:0);},0)/(items.reduce((s,it)=>s+it.g,0)||1)*1000;} // €/kg mezcla
/* EL AIRE (OVERRUN) ES DE CADA RECETA, NO SOLO DE LA CASA.
   Habia un unico overrun en Ajustes para todo el obrador. Pero el aire
   depende de la receta y de la maquina: un sorbete monta mucho menos que
   una crema, y hasta la misma receta monta distinto en dos mantecadoras.
   Como el coste por litro y por bola se calcula dividiendo por el aire,
   un numero generico daba un coste que no es el real.
   Ahora cada receta puede llevar el suyo -cur.overrun-, y si no lo lleva
   se usa el de la casa. Se guarda con la receta, asi que al abrirla
   despues el coste sigue siendo el de verdad. */
function overrunDe(r){
  const v=(r&&r.overrun!=null)?r.overrun:S.settings.overrun;
  return clamp(+v||0,0,150);
}
/* Recibe la receta de la que se habla. Sin argumento usa el aire de la
   casa, que es lo correcto en las pantallas que listan varias recetas:
   tomar el de la que este abierta en el formulador daria costes falsos
   en Recetas y en Produccion. */
function kgPerLitre(r){return S.settings.densidad/(1+overrunDe(r)/100);}
function allergensOf(items){const set=new Set();items.forEach(it=>{const I=ing(it.id);if(I&&it.g>0)(I.alg||[]).forEach(a=>set.add(a));});return [...set];}
function isVegan(items){return !items.some(it=>{const I=ing(it.id);return I&&it.g>0&&((I.alg||[]).includes('L')||(I.alg||[]).includes('H')||I.id==='miel');});}
function ingredientList(items){return items.filter(it=>it.g>0&&ing(it.id)).sort((a,b)=>b.g-a.g).map(it=>{const I=ing(it.id);const n=I.n.replace(/\s*\(.*?\)\s*/g,' ').trim();return I.alg&&I.alg.length?`<b>${esc(n)}</b>`:esc(n);}).join(', ');}


/* Inclusiones y variegatos: van sobre el helado ya mantecado, así que no
   entran en el balance del mix, pero sí en el coste, el peso y la etiqueta. */
function extrasOf(r){return (r&&r.extras)||[];}
function extrasPct(r){const m=(r.items||[]).reduce((s,it)=>s+it.g,0)||1000;
  return extrasOf(r).reduce((s,e)=>s+e.g,0)/m*100;}
function extrasCost(r){return extrasOf(r).reduce((s,e)=>{const I=ing(e.id);return s+(I?e.g*(I.price||0)/1000:0);},0);}
/* Coste por kg de helado terminado, con inclusiones y mermas de proceso */
function finishedCost(r){
  const m=(r.items||[]).reduce((s,it)=>s+it.g,0)||1000;
  const mixKg=recipeCost(r.items);
  const ex=extrasCost(r)/m*1000;
  const merma=(1+(S.settings.mermaPast||0)/100)*(1+(S.settings.mermaMant||0)/100);
  return (mixKg*merma+ex)/(1+extrasPct(r)/100);
}
/* Alérgenos y veganía contando también las inclusiones */
function allItemsOf(r){return (r.items||[]).concat(extrasOf(r));}
