/* =====================================================================
   ARRANQUE
   1. Trae de Supabase los datos de referencia: tabla "ingredientes" y
      tabla "biblioteca" (teoría, recetas, Gelatología y lecturas).
   2. Los deja en window.DATOS y carga el código de la app en orden.
   Guarda una copia en el navegador: solo vuelve a descargar cuando la
   huella del contenido (contenido_version) cambia, y si un día no hay
   conexión abre con la última copia.
   ===================================================================== */
(function(){
'use strict';
var C=window.HCUENTA||{};
var CACHE='heladeria.contenido.v1';
var CUENTAS='js/89-cuentas.js';
var APP=[
    "js/05-ingredientes.js",
    "js/06-tipos-y-familias.js",
    "js/07-estado.js",
    "js/08-motor-organoleptico.js",
    "js/09-nutricion-reologia-denominacion-legal.js",
    "js/10-biblioteca.js",
    "js/11-interfaz.js",
    "js/13-formulador-2.js",
    "js/15-criticos.js",
    "js/17-tema.js",
    "js/22-deshacer-rehacer.js",
    "js/23-kilo-duro.js",
    "js/25-ajustes-abiertos.js",
    "js/27-ajustes-una-linea.js",
    "js/35-ajustes-fila.js",
    "js/39-fuentes-genericas.js",
    "js/43-grupos-rect.js",
    "js/45-grupos-fijos.js",
    "js/47-paleta-ui.js",
    "js/49-gestion-simple.js",
    "js/51-gestion-ventas.js",
    "js/53-operacion-ventas.js",
    "js/55-simulacion.js",
    "js/57-formulacion-simple.js",
    "js/59-biblioteca-lectura.js",
    "js/61-biblioteca-compacta.js",
    "js/63-biblioteca-textos.js",
    "js/66-solucion-criterio-lectura.js",
    "js/67-monedas-locales.js",
    "js/69-recetas-fallos.js",
    "js/74-produccion-simple.js",
    "js/75-empezar-de-cero.js",
    "js/77-vitrina-agregar.js",
    "js/79-vitrina-pozzetti.js",
    "js/81-imprimir-en-visor.js",
    "js/83-etiquetas-formatos.js",
    "js/85-temperatura-vitrina.js",
    "js/87-escala-pantalla.js",
    "js/88-fusion.js"
  ];
/* Columnas de "ingredientes" en el orden que espera K (js/05-ingredientes.js) */
var COLS_ING=['id','nombre','categoria','rol','mgl','mgc','mgo','gel','cas','ser','pro','lac','azu','pol','cac','sol','agua','pac','pod','kcal','alergenos','precio','fuente'];

function cargar(src){
  return new Promise(function(ok,ko){
    var s=document.createElement('script');
    s.src=src;s.async=false;/* async=false: se ejecutan en el orden en que se añaden */
    s.onload=ok;s.onerror=function(){ko(new Error('No se pudo cargar '+src));};
    document.body.appendChild(s);
  });
}
function aviso(t){
  var d=document.getElementById('hcCarga');
  if(!d){d=document.createElement('div');d.id='hcCarga';document.body.appendChild(d);}
  d.textContent=t;
}
function listo(){
  document.documentElement.classList.remove('hc-cargando');
  var d=document.getElementById('hcCarga');if(d)d.remove();
}
function leerCache(){try{return JSON.parse(localStorage.getItem(CACHE)||'null');}catch(e){return null;}}
function guardarCache(v,datos){
  try{localStorage.setItem(CACHE,JSON.stringify({v:v,datos:datos}));}
  catch(e){try{localStorage.removeItem(CACHE);}catch(_){}}
}
/* Lee una tabla entera, de 1000 en 1000 filas (límite de la API). */
async function todas(sb,tabla,cols,orden){
  var out=[],de=0,P=1000;
  for(;;){
    var q=sb.from(tabla).select(cols);
    orden.forEach(function(o){q=q.order(o);});
    var r=await q.range(de,de+P-1);
    if(r.error)throw r.error;
    out=out.concat(r.data);
    if(r.data.length<P)return out;
    de+=P;
  }
}
function armar(ing,bib){
  var d={ingredientes:ing.map(function(f){return COLS_ING.map(function(c){return f[c];});}),
         teoria:[],recetas:[],gelatologia:[],lecturas:{}};
  bib.forEach(function(f){
    if(f.coleccion==='lecturas')d.lecturas[f.clave]=f.datos;
    else if(d[f.coleccion])d[f.coleccion].push(f.datos);
  });
  return d;
}
async function traer(sb,cache){
  var v=await sb.rpc('contenido_version');
  if(v.error)throw v.error;
  if(cache&&cache.v===v.data&&cache.datos)return cache.datos;
  var ing=await todas(sb,'ingredientes',COLS_ING.join(','),['orden']);
  var bib=await todas(sb,'biblioteca','coleccion,orden,clave,datos',['coleccion','orden']);
  if(!ing.length)throw new Error('La tabla de ingredientes está vacía.');
  var d=armar(ing,bib);
  guardarCache(v.data,d);
  return d;
}
async function arrancar(){
  var cache=leerCache(),datos=null;
  if(C.activa){
    await cargar('vendor/supabase.js');
    if(!C.uid){await cargar('js/88-fusion.js');await cargar(CUENTAS);return;} /* sin sesión: solo la pantalla de entrada */
    aviso('Cargando…');
    var sb=window.hcSb=supabase.createClient(C.url,C.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:C.k}});
    var s=(await sb.auth.getSession()).data.session;
    if(s){
      try{datos=await traer(sb,cache);}
      catch(e){console.warn('Sin datos frescos de Supabase; uso la copia local.',e);datos=cache&&cache.datos;}
    }else datos=cache&&cache.datos;
    if(!datos){
      if(!s){listo();await cargar('js/88-fusion.js');await cargar(CUENTAS);return;} /* sesión vencida: cuentas.js pide entrar de nuevo */
      throw new Error('No se pudo leer la base de datos');
    }
  }else if(!C.login){
    /* inicio de sesión desactivado (js/02-cuentas-puerta.js): ingredientes del archivo local */
    try{
      var r=await fetch('datos/ingredientes.json',{cache:'no-cache'});
      if(!r.ok)throw new Error('HTTP '+r.status);
      var ing=await r.json();
      if(!Array.isArray(ing)||!ing.length)throw new Error('lista vacía');
      datos={ingredientes:ing,teoria:[],recetas:[],gelatologia:[],lecturas:{}};
    }catch(e){
      console.warn('No se pudo leer datos/ingredientes.json; uso la copia local.',e);
      datos=cache&&cache.datos;
    }
    if(!datos){aviso('No se encontraron los ingredientes. Abre la heladería con un servidor (python3 -m http.server 8000) y no como archivo.');return;}
  }else{
    /* abierto como archivo o dentro de otra página: sin Supabase */
    datos=cache&&cache.datos;
    if(!datos){aviso('Abre la heladería desde su dirección web e inicia sesión para cargar los ingredientes y la biblioteca.');return;}
  }
  window.DATOS=datos;
  await Promise.all(APP.concat(C.activa?[CUENTAS]:[]).map(cargar));
  listo();
}
arrancar().catch(function(e){
  console.error(e);
  aviso('No se pudo abrir la heladería ('+((e&&e.message)||e)+'). Revisa la conexión y recarga la página.');
});
})();
