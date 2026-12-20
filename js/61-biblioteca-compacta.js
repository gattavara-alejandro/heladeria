/* ---- Bases 50 y 100 como ingredientes ----
   Composición media: neutro 5 g + 15 dextrosa + 15 leche desnatada en polvo (base 50 crema, 35 g/kg);
   5 neutro + 20 dextrosa + 5 glucosa + 20 LPD + 20 grasa (base 100 crema, 70 g/kg);
   2 espesante + 13 dextrosa + 15 glucosa + 5 inulina (base 50 fruta, 35 g/kg). */
(function(){
  const get=id=>BASE_ING.find(i=>i.id===id);
  const GRASA={mgo:100,sol:100,agua:0,kcal:900,price:6,alg:[]};
  const mezcla=(id,n,partes,dosis,neutroG,emulG)=>{
    const tot=partes.reduce((s,p)=>s+p[1],0);const o={id,n,cat:'Estabilizantes',role:'estab',src:'E',alg:[],dosis,
      neutro:neutroG/tot, emul:emulG/tot*100};
    K.forEach(k=>{if(['id','n','cat','role','alg','src'].includes(k))return;o[k]=Math.round(partes.reduce((s,[c,g])=>s+(+(c[k]||0))*g,0)/tot*100)/100;});
    partes.forEach(([c])=>(c.alg||[]).forEach(a=>{if(a&&!o.alg.includes(a))o.alg.push(a);}));
    return o;};
  const nc=get('neutro_cremas'),dx=get('dextrosa'),lp=get('lpd'),gl=get('glucosa_38'),in96=get('inulina96'),gar=get('garrofin');
  if(!nc||!dx||!lp||!gl||!in96||!gar||get('base50_crema'))return;
  BASE_ING.push(
    mezcla('base50_crema','Base 50 crema',[[nc,5],[dx,15],[lp,15]],35,5,5*0.68),
    mezcla('base100_crema','Base 100 crema',[[nc,5],[dx,20],[gl,5],[lp,20],[GRASA,20]],70,5,5*0.68),
    mezcla('base50_fruta','Base 50 fruta',[[gar,2],[dx,13],[gl,15],[in96,5]],35,2,0));
  if(typeof invalidateIngs==='function')invalidateIngs();
  /* emulsionante y neutro reales de la base, no todo su peso */
  const ep=emulPct;emulPct=function(I){return I&&I.emul!=null?I.emul:ep(I);};
  const ge=gramosDeEntrada;gramosDeEntrada=function(I){return I&&I.dosis?I.dosis:ge.apply(this,arguments);};
  if(typeof BIB_ALIAS==='object'){BIB_ALIAS['base 50']='base50_crema';BIB_ALIAS['base 100']='base100_crema';BIB_ALIAS['base 50 frutas']='base50_fruta';BIB_ALIAS['base 50 fruta']='base50_fruta';}
})();

/* ---- Biblioteca: solo lo que sirve para ser mejor heladero ---- */
const LEC_FUERA_TEMA=new Set(['Prefacio e introducción','Helado para todos']);
const LEC_FUERA=new Set(['Cap.58','Otro','×Gorra','+ Gorra','Vainas — Azúcares y edulcorantes','Experiencia personal','Producción de sacarosa','¿Cómo se hace una fibra?','Prebióticos y probióticos','Fibra y calorías','Venta — Neutro y bases','Guardar','Alimentos, aditivos y ayuda tecnológica','Clasificación de alimentos','Clasificación de aditivos','Ayuda tecnológica','Aditivo','Algunas definiciones','¿Qué son las proteínas?','Los aminoácidos','Aminoácidos en los alimentos','Clasificación de proteínas','Composición química de aceites y grasas','Ácidos grasos — Grasas y aceites','Cómo se hace la fruta','Ciclo de vida de la fruta','Variedades de cacao','La planta de cacao','Azúcares — Carbohidratos','Disacáridos','¿Qué tiene que ver el jabón con ello?','El glicerol, la estructura de apoyo','Ácidos grasos — Lípidos','Cómo se fabrica químicamente un emulsionante','Las bases para helado',
 'De helado','Industrial',
 '1','Introducción — 1','Concluyendo','Fantástico viaje en pasteurización','Cómo los ingredientes afectan el exceso','Fantástico viaje en la creación','Viaje fantástico en el escaparate de ventas',
 'Y el equipo','Introducción — Venta','Escaparate y pozos','La producción de frío',
 'Mi primera reacción química','Símbolos químicos','Átomos','Los modelos atómicos','Peso atómico y mol','La estructura del agua','El enlace de hidrógeno','Pero ¿cuántos bonos de hidrógeno se forman?','Agregado de moléculas de agua','Cuán grandes (o pequeños) son las bacterias y los virus','Cómo se hace una bacteria','Información genética: ADN','Membrana de plasma','Pared celular y cápsula','Cómo se hace un virus','El virus mute','Cómo funciona una vacuna',
 'Introducción — Vitrinas y mostradores de pozzetto','Sg 39 de — Helado de crema',
 'Una heladeria','No ahora!','Nombre y logotipo','Uniformes de heladeria','Mueble','La heladeria junto al mar','Alguna sugerencia','Símbolos — Cap.58']);
const LEC_BASES={t:'Base 50 y base 100: qué son y cuándo usarlas',src:'',cita:'',grupo:'Neutro y bases',p:[
 'Una base es un polvo que ya trae el neutro mezclado con azúcar y leche en polvo (y, en la 100, también grasa). Nació para no tener que pesar los 5 g de neutro: pesas más cantidad y un error de báscula pesa menos.',
 'El número es la dosis por litro de leche: base 50 son unos 50 g por litro, que en el kilo de mezcla quedan en 35 g. Base 100 son unos 100 g por litro: 70 g por kilo de mezcla.',
 '• Base 50 crema (35 g/kg): 5 g de neutro + 15 g de dextrosa + 15 g de leche desnatada en polvo.',
 '• Base 100 crema (70 g/kg): 5 g de neutro + 20 g de dextrosa + 5 g de jarabe de glucosa + 20 g de leche desnatada en polvo + 20 g de grasa.',
 '• Base 50 fruta (35 g/kg): 2 g de espesante + 13 g de dextrosa + 15 g de jarabe de glucosa 39 DE + 5 g de inulina. Sin emulsionantes.',
 'Neutro solo (5 g/kg): controlas cada gramo y formulas cada sabor a tu manera. Base 50: pesas más fácil y sigues poniendo tú casi todo el azúcar y la leche en polvo. Base 100: la más cómoda, pero ya trae grasa y muchos sólidos.',
 'Lo que trae la base cuenta en el balance como si lo pusieras tú: 35 g de base 50 son 15 g de dextrosa y 15 g de leche en polvo menos que tienes que poner aparte. Si no los restas, la mezcla queda pesada y dulce.',
 'Una base no es mejor que el neutro: solo te ahorra pesadas. En el formulador están Base 50 crema, Base 100 crema y Base 50 fruta con esta composición, en la casilla del neutro.']};
(function(){const lm=lecModulos;lecModulos=function(){if(window._lecM2)return window._lecM2;window._lecM=null;const M=lm();
  const out=M.map((m,i)=>{if(i===0)return m;let f=m.fichas.filter(x=>!(x.src&&(LEC_FUERA_TEMA.has(x.tema)||LEC_FUERA.has(lecTit(x)))));
    if(f.some(x=>x.grupo==='Neutro y bases')){const k=f.findIndex(x=>x.grupo==='Neutro y bases');f=[...f.slice(0,k),LEC_BASES,...f.slice(k)];}
    return {...m,fichas:f};}).filter((m,i)=>i===0||m.fichas.length);
  window._lecM2=out;window._lecM=out;return out;};})();
(function(){ if(ui.tab==='biblio') render(); })();
