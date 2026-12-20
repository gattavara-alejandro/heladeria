/* =====================================================================
   FUSIÓN DE CAMBIOS ENTRE EQUIPOS
   ---------------------------------------------------------------------
   Antes, al guardar en la cuenta, el último equipo en subir pisaba al
   otro. Ahora se compara a TRES bandas:
     base   = lo último que este equipo sabe que estaba en el servidor
     local  = lo que hay en este equipo
     remoto = lo que hay ahora en el servidor
   Lo que cambió solo en un lado se queda; si cambió en los dos, se
   decide por pieza:
     - recetas, producción e ingredientes propios: se combinan por id
       (una receta nueva en cada equipo → quedan las dos)
     - ventas: se combinan por día + sabor y las bolas y la merma
       registradas en cada equipo se SUMAN
     - ajustes, stock y precios: clave por clave
     - el mismo campo cambiado en los dos lados: gana este equipo
   Funciones puras: no tocan la página ni la red (js/89-cuentas.js las
   usa y tests/fusion.test.mjs las prueba).
   ===================================================================== */
(function(raiz){
'use strict';

/* Texto canónico: las claves ordenadas, porque Postgres (jsonb) devuelve
   los objetos con otro orden y no por eso son distintos. */
function canon(x){
  if(x===undefined)return 'undefined';
  if(x===null||typeof x!=='object')return JSON.stringify(x);
  if(Array.isArray(x))return '['+x.map(canon).join(',')+']';
  return '{'+Object.keys(x).filter(k=>x[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}';
}
function igual(a,b){return canon(a)===canon(b);}
function esObj(x){return !!x&&typeof x==='object'&&!Array.isArray(x);}

/* Colecciones del estado que se combinan elemento a elemento. */
const CLAVES={
  recipes:x=>x&&x.id,
  prod:x=>x&&x.id,
  customIngs:x=>x&&x.id,
  ventas:x=>x&&(x.d+'|'+x.rid)
};

/* Ventas registradas en los dos equipos: se suman las diferencias.
   Sin base conocida (equipo con la versión anterior) no se sabe qué parte
   ya estaba contada: se toma el mayor, para no contar nada dos veces. */
function fusionarVenta(b,l,r,hayBase){
  const o=Object.assign({},fusionarValor(b,l,r,1));
  ['b','m'].forEach(k=>{
    const vb=(b&&+b[k])||0,vl=(l&&+l[k])||0,vr=(r&&+r[k])||0;
    if(!hayBase){if(vl!==vr)o[k]=Math.max(vl,vr);return;}
    if(vl!==vb&&vr!==vb)o[k]=Math.round((vr+(vl-vb))*100)/100;
  });
  return o;
}

function fusionarLista(base,local,remoto,clave,porElemento){
  /* Si una lista trae dos elementos con la misma clave (datos viejos o
     importados), el segundo se distingue con #2, #3... para no perderlo. */
  const mapa=a=>{const m=new Map(),n={};(Array.isArray(a)?a:[]).forEach(x=>{let k=clave(x);if(k==null)return;k=String(k);n[k]=(n[k]||0)+1;if(n[k]>1)k+='#'+n[k];m.set(k,x);});return m;};
  const B=mapa(base),L=mapa(local),R=mapa(remoto);
  const sinClave=(Array.isArray(local)?local:[]).filter(x=>clave(x)==null);
  const salida=[];
  const decidir=k=>{
    const b=B.get(k),l=L.get(k),r=R.get(k);
    if(l!==undefined&&r!==undefined)return porElemento(b,l,r,Array.isArray(base));
    if(l!==undefined){ /* solo aquí: nuevo, o borrado en el otro equipo */
      if(b!==undefined&&igual(l,b))return undefined;   /* el otro lo borró y aquí no se tocó */
      return l;                                         /* nuevo, o editado aquí: se conserva */
    }
    if(r!==undefined){
      if(b!==undefined&&igual(r,b))return undefined;   /* lo borró este equipo */
      return r;
    }
    return undefined;
  };
  /* orden: el de este equipo, y al final lo que solo trae el otro */
  L.forEach((_,k)=>{const v=decidir(k);if(v!==undefined)salida.push(v);});
  R.forEach((_,k)=>{if(L.has(k))return;const v=decidir(k);if(v!==undefined)salida.push(v);});
  return salida.concat(sinClave);
}

/* nivel 0 = el estado entero; 1 = una pieza (receta, ajustes...); más hondo = campos */
function fusionarValor(base,local,remoto,nivel){
  if(igual(local,remoto))return local;
  if(base!==undefined&&igual(local,base))return remoto;
  if(base!==undefined&&igual(remoto,base))return local;
  if(esObj(local)&&esObj(remoto)){
    const b=esObj(base)?base:{};
    const o={};
    const claves=new Set(Object.keys(local).concat(Object.keys(remoto)));
    claves.forEach(k=>{
      const vb=b[k],vl=local[k],vr=remoto[k];
      let v;
      if(nivel===0&&CLAVES[k]&&(Array.isArray(vl)||Array.isArray(vr))){
        v=fusionarLista(vb,vl,vr,CLAVES[k],k==='ventas'?fusionarVenta:(eb,el,er)=>fusionarValor(eb,el,er,1));
      }else if(vl===undefined){
        v=(vb!==undefined&&igual(vr,vb))?undefined:vr;   /* borrado aquí y sin cambios allá */
      }else if(vr===undefined){
        v=(vb!==undefined&&igual(vl,vb))?undefined:vl;
      }else v=fusionarValor(vb,vl,vr,nivel+1);
      if(v!==undefined)o[k]=v;
    });
    return o;
  }
  return local; /* conflicto en un mismo dato: gana este equipo */
}

function fusionar(base,local,remoto){
  if(remoto==null)return local;
  if(local==null)return remoto;
  return fusionarValor(base==null?undefined:base,local,remoto,0);
}

const API={fusionar,igual,canon};
if(typeof module!=='undefined'&&module.exports)module.exports=API;
else raiz.HFusion=API;
})(typeof window!=='undefined'?window:globalThis);
