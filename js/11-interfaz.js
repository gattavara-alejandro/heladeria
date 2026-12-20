/* =====================================================================
   INTERFAZ
   ===================================================================== */
/* ui.auto queda SIEMPRE en falso: se retiro el interruptor Auto/Manual
   y ahora el unico que reparte gramos es el boton Formular. Las lineas
   "if(ui.auto)runBalance()" repartidas por el codigo quedan inertes a
   proposito; no se borran para no tocar veinte sitios de una vez. */
let ui={tab:'panel',auto:false,batchKg:1,escOpen:false,aviso:0,swap:null,prev:null,prevS:null,flash:{},changes:[],suggActions:[],recQ:'',recType:'',recTemp:'',recSabor:'',recGroup:'familia',recOpen:null,teoTab:'',solQ:'',solFam:'',prodPre:null,drag:false,ingQ:'',ingCat:'',costSel:'',editIng:null,
  /* La ayuda de la mesa nace cerrada y recuerda si la abriste. */
  leyAbierto:(()=>{try{return !!(S&&S.settings&&S.settings.leyAbierto);}catch(_){return false;}})()};
let cur=null;
/* =====================================================================
   LAS UNIDADES DEL PROGRAMA — una sola regla, dicha en todas partes
   ---------------------------------------------------------------------
   Habia tres magnitudes mezcladas sin decir cual era cual. A partir de
   ahora, y en toda la pantalla:

     COMPOSICION   grasa, solidos lacteos, azucares, solidos totales,
                   agua, lactosa, proteina...   -> % DE LA MASA DEL MIX
                   Es decir, gramos por cada 100 g de mezcla liquida,
                   antes de mantecar y sin contar el aire.
     CANTIDADES    lo que pesas de cada ingrediente
                   -> GRAMOS POR 1000 g DE MEZCLA
     PAC y POD     -> PUNTOS POR KG DE MEZCLA, con la sacarosa como 100.
                   No son porcentajes: son indices.
     AIRE          overrun  -> % DE VOLUMEN sobre la mezcla liquida
     TEMPERATURA   -> grados centigrados de servicio

   La unica excepcion, y va dicha en su propio nombre, es "lactosa sobre
   el agua": ese si es un porcentaje de la fase acuosa, no del mix,
   porque lo que satura es el agua, no la mezcla entera.
   ===================================================================== */
const U_MIX='% del mix', U_PTS='puntos/kg', U_G='g por kilo';
const KNOBS=[
  {k:'fat',n:'Grasa',u:'%',um:U_MIX,min:0,max:20,step:0.1,d:1,hint:'cremosidad y cuerpo'},
  {k:'msnf',n:'Sólidos lácteos (ESLM)',u:'%',um:U_MIX,min:0,max:16,step:0.1,d:1,hint:'textura, overrun; exceso = arenoso'},
  {k:'sugars',n:'Azúcares',u:'%',um:U_MIX,min:8,max:36,step:0.1,d:1,hint:'dulzor, sólidos, antifrío'},
  {k:'solids',n:'Sólidos totales',u:'%',um:U_MIX,min:18,max:52,step:0.1,d:1,hint:'la suma de los de arriba más fibra y cacao'},
  {k:'pac',n:'PAC · poder anticongelante',u:'/kg',um:U_PTS,min:150,max:420,step:1,d:0,hint:'dureza a la temperatura de servicio'},
  {k:'pod',n:'POD · poder edulcorante',u:'/kg',um:U_PTS,min:80,max:320,step:1,d:0,hint:'dulzor percibido (sacarosa = 100)'},
];
const COLORS={water:'#bcd3f5',fat:'#f4c56b',msnf:'#c9b8e8',sugars:'#f29bbd',other:'#9fd3b0'};
/* =====================================================================
   BÁSICOS — criterios de alto nivel
   Cada uno desplaza los objetivos dentro del rango de su perilla, y todos
   admiten modo Manual para fijar el valor exacto que quieras.
   ===================================================================== */
const CRITERIA=[
 {k:'servicio',n:'Temperatura de servicio',s:'Servicio',man:'temp',opts:[
   {v:'soft',l:'Soft',d:'−7 °C · máquina',temp:-7},
   {v:'vitrina',l:'Vitrina',d:'−12 °C · estándar',temp:-12},
   {v:'vitrina_fria',l:'Vitrina fría',d:'−15 °C · local caluroso',temp:-15},
   {v:'takeaway',l:'Tarrina',d:'−18 °C · congelador',temp:-18}]},
 {k:'temporada',n:'Temporada',man:'temporada',opts:[
   {v:'verano',l:'Verano',d:'frío: sabe menos dulce',off:{pod:0.24,fat:-0.18,solids:-0.08,pac:-0.16}},
   {v:'entretiempo',l:'Entretiempo',d:'referencia',off:{}},
   {v:'invierno',l:'Invierno',d:'untuoso y menos dulce',off:{pod:-0.2,fat:0.2,solids:0.1,pac:0.12}}]},
 {k:'base',n:'Base',man:'ing',opts:[
   {v:'leche',l:'Leche entera',d:'crema clásica',ingId:'leche'},
   {v:'semi',l:'Leche semi',d:'más ligera',ingId:'leche_semi'},
   {v:'sinlac',l:'Sin lactosa',d:'evita arenosidad',ingId:'leche_sl'},
   {v:'agua',l:'Agua',d:'sorbete y paleta',ingId:'agua'},
   {v:'vegetal',l:'Vegetal',d:'avellana, avena, soja',ingId:'beb_avellana'}]},
 {k:'clima',n:'Dulzor por región',s:'Dulzor',man:'pod',opts:[
   {v:'nordico',l:'Nórdico',d:'seco, poco dulce',off:{pod:-0.3,sugars:-0.15,pac:0.1}},
   {v:'italiano',l:'Italiano',d:'referencia Corvitto',off:{}},
   {v:'latino',l:'Latino',d:'dulce y goloso',off:{pod:0.3,sugars:0.12}},
   {v:'tropical',l:'Tropical',d:'firme, resiste el calor',off:{pod:0.18,pac:-0.2,solids:0.18}},
   {v:'japones',l:'Japonés',d:'muy sutil, limpio',off:{pod:-0.38,fat:-0.15,sugars:-0.12}}]},
 {k:'cuerpo',n:'Cuerpo y grasa',s:'Cuerpo',man:'fat',opts:[
   {v:'ligero',l:'Ligero',d:'menos grasa, más aire',off:{fat:-0.35,solids:-0.22,msnf:-0.1},overrun:45},
   {v:'equilibrado',l:'Equilibrado',d:'',off:{},overrun:30},
   {v:'cremoso',l:'Cremoso',d:'denso y untuoso',off:{fat:0.3,solids:0.2,msnf:0.1},overrun:22},
   {v:'graso',l:'Alto en grasa',d:'tope del rango',off:{fat:0.45,solids:0.3,msnf:-0.1},overrun:18}]},
 {k:'textura',n:'Textura',man:'pac',opts:[
   {v:'firme',l:'Firme',d:'aguanta el calor',off:{pac:-0.32}},
   {v:'media',l:'Media',d:'',off:{}},
   {v:'fundente',l:'Fundente',d:'se deshace rápido',off:{pac:0.32}},
   {v:'elastica',l:'Elástica',d:'más ESLM, hielo fino',off:{msnf:0.3,solids:0.12,pac:0.08}}]},
];
/* =====================================================================
   TEMPORADA DE VENTA
   ---------------------------------------------------------------------
   Cuándo se vende ese sabor, que no es lo mismo que la 'temporada' de
   los Básicos: aquella decide cuánto dulzor pide la estación, ésta sólo
   dice en qué meses sacas el sabor a la vitrina. Es un campo que eliges
   tú; el programa no lo adivina. Las recetas que vienen sin él se leen
   como 'todo el año'.
   ===================================================================== */
const TEMPORADAS=[
  {k:'todo',    n:'Todo el año', ic:'●'},
  {k:'verano',  n:'Verano',      ic:'☀'},
  {k:'invierno',n:'Invierno',    ic:'❄'},
  {k:'media',   n:'Otoño-primavera', ic:'◐'},
];
const temporadaDe=r=>(r&&r.temporada)||'todo';
const temporadaN=k=>(TEMPORADAS.find(t=>t.k===k)||TEMPORADAS[0]).n;
const temporadaIc=k=>(TEMPORADAS.find(t=>t.k===k)||TEMPORADAS[0]).ic;
/* El sabor de una receta es el ingrediente de sabor que más pesa. Si no
   hay ninguno, es una base y se dice así en vez de inventarle un sabor. */
function saborDe(r){
  const its=(r.items||[]).filter(it=>{const I=ing(it.id);return I&&I.role==='sabor';})
    .sort((a,b)=>b.g-a.g);
  if(its.length) return (ing(its[0].id)||{}).n||'—';
  const inc=(r.items||[]).filter(it=>{const I=ing(it.id);return I&&I.role==='inclusion';}).sort((a,b)=>b.g-a.g);
  if(inc.length) return (ing(inc[0].id)||{}).n||'—';
  return 'Base sin sabor añadido';
}
/* El buscador mira el nombre, las notas y los ingredientes: buscar
   "avellana" tiene que encontrar la receta que la lleva aunque no se
   llame así. */
function recetaCoincide(r,q){
  if(!q) return true;
  if((r.name||'').toLowerCase().includes(q)) return true;
  if((r.notes||'').toLowerCase().includes(q)) return true;
  if(temporadaN(temporadaDe(r)).toLowerCase().includes(q)) return true;
  if(TYPES[r.type]&&TYPES[r.type].n.toLowerCase().includes(q)) return true;
  return (r.items||[]).some(it=>{const I=ing(it.id);return I&&I.n.toLowerCase().includes(q);});
}

const DEFAULT_PROFILE={servicio:'vitrina',temporada:'entretiempo',base:'leche',clima:'italiano',cuerpo:'equilibrado',textura:'media'};

/* =====================================================================
   MÉTODOS DE AUTOR  ·  presets del formulador
   ---------------------------------------------------------------------
   Cada método es un perfil de los Básicos con nombre, firma y motivo.
   Funcionan como los presets de revelado: aplicas el criterio de un
   autor sobre la receta que tengas abierta y ves cómo mueve los ejes.
   'rangos' es lo que ese autor publica, y alimenta la tabla comparativa
   de la Biblioteca. Si un autor no da una cifra, va null: no se rellena
   con la de otro ni se estima.
   ===================================================================== */
const METODOS=[
 {id:'cr_lactea',base:true,autor:'César Romero',obra:'Las bases de la formulación de los helados',anio:2024,
  fuente:'Máster Heladería EPGB',
  n:'Base láctea de vitrina',
  familia:'Crema',
  propone:'Equilibrar la mezcla por agua y sólidos antes que por sabor: el agua entre 55 y 65 %, los azúcares entre 18 y 24 % y los sólidos totales entre 35 y 45 %, con la grasa libre hasta el 12 %.',
  porque:'Parte de que el helado es una emulsión con agua congelada dentro. Si el agua se va del rango no hay sólidos suficientes para fijarla y aparece el cristal de hielo; por eso fija primero el reparto agua/sólidos y deja la grasa como variable de cuerpo, no de estructura.',
  ojo:'Pide además lactosa por debajo del 5 % y entre 3,5 y 3,8 % de proteína láctea para que la emulsión agarre.',
  perfil:{servicio:'vitrina',temporada:'entretiempo',clima:'italiano',cuerpo:'equilibrado',textura:'media'},
  rangos:{agua:[55,65],azucares:[18,24],grasa:[0,12],st:[35,45],lactosa:[0,5],overrun:null},
  extra:{proteina:[3.2,3.8],magros:null}},

 {id:'cr_sorbete',base:true,autor:'César Romero',obra:'Las bases de la formulación de los helados',anio:2024,
  fuente:'Máster Heladería EPGB',
  n:'Sorbete de fruta',
  familia:'Sorbete',
  propone:'Otro equilibrio distinto al de crema: agua entre 60 y 70 %, azúcares entre 25 y 30 % y sólidos totales entre 30 y 45 %.',
  porque:'Sin grasa ni proteína láctea que retengan agua, el único freno al hielo es el azúcar. Por eso el sorbete sube el azúcar casi diez puntos sobre la crema: no es que sea más dulce por gusto, es que el azúcar hace de estructura.',
  ojo:'Tratar un sorbete con los rangos de la crema es el error que él señala como origen de los sorbetes duros y cristalinos.',
  perfil:{servicio:'vitrina',temporada:'entretiempo',clima:'italiano',cuerpo:'ligero',textura:'media'},
  rangos:{agua:[60,70],azucares:[25,30],grasa:null,st:[30,45],lactosa:null,overrun:null}},

 {id:'corvitto_crema',autor:'Angelo Corvitto',obra:'Los secretos del helado, el helado sin secretos',anio:2004,
  fuente:'Grupo Vilbo',
  n:'Crema blanca',
  familia:'Crema',
  propone:'Grasa láctea entre el 6 y el 10 %, con el 8 % como ideal; leche en polvo desnatada hasta un máximo del 10 %; y el punto de dulzor entre el 17 y el 22 %, tomando el 18 % como referencia de su propia fórmula.',
  porque:'Sitúa la grasa en el 8 % porque es el umbral que permite denominar el producto helado de crema según la reglamentación, y deja el dulzor como la variable que cada profesional ajusta al gusto de su entorno: dice expresamente que el porcentaje de dulzor varía según la zona geográfica.',
  ojo:'Cifras leídas de la pág. 146 del libro. Las tablas de composición por ingrediente de la pág. 147 no se pudieron leer del PDF.',
  pag:146,
  escalaPAC:[[-10,241,260],[-11,261,280],[-12,281,300],[-13,301,320],[-14,321,340],[-15,341,360],[-16,361,380],[-17,381,400],[-18,401,420]],
  perfil:{servicio:'vitrina',temporada:'entretiempo',clima:'italiano',cuerpo:'equilibrado',textura:'media'},
  rangos:{agua:null,azucares:[17,22],grasa:[6,10],st:null,lactosa:null,overrun:null}},

 {id:'corvitto_sorbete',autor:'Angelo Corvitto',obra:'Los secretos del helado, el helado sin secretos',anio:2004,
  fuente:'Grupo Vilbo',
  n:'Sorbete de fruta',
  familia:'Sorbete',
  propone:'El agua puede superar el 70 %, contando la que aporta la propia fruta, y los azúcares suben entre 5 y 8 puntos respecto a una crema.',
  porque:'El sorbete no lleva leche en polvo, así que le falta el 5 % de lactosa que en la crema aporta dulzor y poder anticongelante. Para congelar a la misma temperatura y con la misma textura hay que compensar esa ausencia subiendo el azúcar en esa misma proporción. En el sorbete los azúcares son prácticamente la única fuente de sólidos.',
  ojo:'Añade entre 25 y 50 g de zumo de limón por kg de mix, y subir la dosis de neutro en torno a un 25 % según la acidez de la fruta (págs. 186 y 188).',
  pag:186,
  perfil:{servicio:'vitrina',temporada:'entretiempo',clima:'italiano',cuerpo:'ligero',textura:'media'},
  rangos:{agua:[70,null],azucares:[22,30],grasa:null,st:null,lactosa:null,overrun:null}},

 {id:'carp_magro',escala:'carp',autor:'Carpigiani',obra:'El balanceo de las mezclas',
  fuente:'Carpigiani · traducción al español',
  n:'Banda magra (grasa 3-5 %)',
  familia:'Crema',
  propone:'Con la grasa entre el 3 y el 5 %, subir los magros de leche al 12-13 % y el azúcar al 22-24 %, con neutro al 0,5 %.',
  porque:'Su idea es que los sólidos se compensan entre sí. Si baja la grasa, algo tiene que ocupar su sitio para que los sólidos totales sigan en rango, y ese hueco lo llenan los magros y el azúcar. Por eso no da un rango único sino una escala acoplada.',
  perfil:{servicio:'vitrina',temporada:'entretiempo',clima:'italiano',cuerpo:'ligero',textura:'media'},
  rangos:{agua:[58,68],azucares:[22,24],grasa:[3,5],st:[32,42],lactosa:null,overrun:null},
  extra:{magros:[12,13],neutro:'0,5 %'}},

 {id:'carp_equil',escala:'carp',autor:'Carpigiani',obra:'El balanceo de las mezclas',
  fuente:'Carpigiani · traducción al español',
  n:'Banda media (grasa 5-8 %)',
  familia:'Crema',
  propone:'Grasa del 5 al 8 %, magros del 11 al 12 %, azúcares del 18 al 20 % y neutro entre 0,45 y 0,46 %.',
  porque:'Es la banda central de su escala y la más usada en crema de vitrina. Coincide casi exactamente con el rango de dulzor que dan Corvitto y el curso SG, lo que la hace un buen punto de partida neutro.',
  perfil:{servicio:'vitrina',temporada:'entretiempo',clima:'italiano',cuerpo:'equilibrado',textura:'media'},
  rangos:{agua:[58,68],azucares:[18,20],grasa:[5,8],st:[32,42],lactosa:null,overrun:null},
  extra:{magros:[11,12],neutro:'0,45-0,46 %'}},

 {id:'carp_cremoso',escala:'carp',autor:'Carpigiani',obra:'El balanceo de las mezclas',
  fuente:'Carpigiani · traducción al español',
  n:'Banda cremosa (grasa 8-10 %)',
  familia:'Crema',
  propone:'Grasa del 8 al 10 %, magros del 10 al 11 %, azúcares del 17 al 19 % y neutro entre 0,43 y 0,40 %.',
  porque:'Al subir la grasa hay que bajar magros y azúcar en la misma medida, y además se reduce el neutro: con más grasa la mezcla ya tiene cuerpo propio y necesita menos estabilizante.',
  perfil:{servicio:'vitrina',temporada:'entretiempo',clima:'italiano',cuerpo:'cremoso',textura:'media'},
  rangos:{agua:[58,68],azucares:[17,19],grasa:[8,10],st:[32,42],lactosa:null,overrun:null},
  extra:{magros:[10,11],neutro:'0,43-0,40 %'}},

 {id:'carp_graso',escala:'carp',autor:'Carpigiani',obra:'El balanceo de las mezclas',
  fuente:'Carpigiani · traducción al español',
  n:'Banda grasa (grasa 10-12 %)',
  familia:'Crema',
  propone:'Grasa del 10 al 12 %, magros del 8 al 9 %, azúcares del 16 al 18 % y neutro entre 0,38 y 0,35 %.',
  porque:'El extremo graso de su escala. Los magros caen hasta el 8-9 % porque, con tanta grasa, mantenerlos altos dispararía los sólidos totales fuera de rango y traería arenosidad por exceso de lactosa.',
  ojo:'Si la mezcla lleva cacao, el neutro puede bajarse otro 10 %.',
  perfil:{servicio:'vitrina',temporada:'entretiempo',clima:'italiano',cuerpo:'graso',textura:'media'},
  rangos:{agua:[58,68],azucares:[16,18],grasa:[10,12],st:[32,42],lactosa:null,overrun:null},
  extra:{magros:[8,9],neutro:'0,38-0,35 %'}},

 {id:'escalera_restaurante',autor:'Jesús Escalera',obra:'Postres de restaurante',anio:2025,
  fuente:'Máster Heladería EPGB',
  n:'Helado de restaurante',
  familia:'Crema',
  propone:'Bajar el aire a entre 20 y 30 % y asumir un helado más denso, pensado para servirse en quenelle o bola pequeña dentro de un postre compuesto.',
  porque:'Las máquinas de restaurante son pequeñas y airean menos. En vez de pelear contra eso, lo aprovecha: con menos aire el sabor se concentra, y como la ración es pequeña y va acompañada de otros elementos del postre, la textura más densa no molesta. Eso permite además sabores más arriesgados, porque el helado no va solo.',
  ojo:'No se pasteuriza necesariamente, porque se sirve en el momento. Ese atajo vale en restaurante, no en vitrina de heladería.',
  perfil:{servicio:'vitrina',temporada:'entretiempo',clima:'italiano',cuerpo:'cremoso',textura:'media'},
  rangos:{agua:null,azucares:null,grasa:null,st:null,lactosa:null,overrun:[20,30]}},

 {id:'sg_dulzor',autor:'Curso de helados SG',obra:'Dosier curso helados SG',anio:2025,
  fuente:'Dosier del curso',
  n:'Dulzor regional contenido',
  familia:'Crema',
  propone:'Que el punto de dulzor no es una constante sino una costumbre local: documenta que se mueve entre el 17 y el 24 % según la zona, y que en Cataluña se sitúa entre el 17 y el 19 %.',
  porque:'El mismo helado se percibe más o menos dulce según con qué esté acostumbrado el paladar de quien lo come. Fijar el azúcar por tabla y no por mercado da helados correctos sobre el papel que el cliente encuentra empalagosos o sosos.',
  ojo:'Este preset baja el dulzor respecto a la referencia italiana, hacia esa franja del 17-19 %. Si tu público espera un helado más goloso, el propio dosier avala subirlo: la horquilla llega al 24 %.',
  perfil:{servicio:'vitrina',temporada:'entretiempo',clima:'nordico',cuerpo:'equilibrado',textura:'media'},
  rangos:{agua:null,azucares:[17,19],grasa:null,st:null,lactosa:null,overrun:null}},

 {id:'roca_crema',autor:'Albert Roca',obra:'Apuntes del curso de heladería',anio:2025,
  fuente:'Curso de Albert Roca · 17 y 18 de marzo de 2025',
  n:'Base crema a −15 °C',
  familia:'Crema',
  propone:'Formular la crema para servirse a −14 o −15 °C en vez de a −12, con la grasa entre el 6 y el 10 %, los sólidos totales entre el 38 y el 44 %, la lactosa por debajo del 5 % y el aire bajo, entre el 20 y el 30 %.',
  porque:'Su razón es el traspaso. El helado no se come en la mantecadora: pasa por abatimiento, conservación y vitrina antes de llegar a la espátula. Si lo calculas para −12 °C y acaba en una vitrina de vidrio a −15, llega duro. Calculándolo a −15 llega bien a las dos. Y mantiene el aire bajo porque considera el aire un atenuante de sabor: si has formulado buscando la máxima expresión del ingrediente, airearlo es diluirlo.',
  ojo:'Pone un techo que casi nadie publica: hacen falta entre un 8 y un 10 % de agua libre para que el helado sea espatulable. Pasarse de sólidos no da un helado más cremoso, da uno que no se puede espatular. Las cifras salen de un cuaderno manuscrito; antes de formular con una conviene cotejarla con el PDF.',
  perfil:{servicio:'vitrina_fria',temporada:'entretiempo',clima:'italiano',cuerpo:'equilibrado',textura:'media'},
  rangos:{agua:null,azucares:null,grasa:[6,10],st:[38,44],lactosa:[0,5],overrun:[20,30]},
  extra:{proteina:[3,4],neutro:'0,5–0,6',aguaLibre:'8–10',sal:'0,1–0,4'}},

 {id:'roca_sorbete',autor:'Albert Roca',obra:'Apuntes del curso de heladería',anio:2025,
  fuente:'Curso de Albert Roca · 17 y 18 de marzo de 2025',
  n:'Sorbete a −15 °C',
  familia:'Sorbete',
  propone:'Sólidos totales en el 30 %, aire entre el 20 y el 30 %, y la misma temperatura de servicio baja que en su crema: −14 o −15 °C.',
  porque:'Mismo razonamiento que en la crema, y aquí pesa más. El sorbete no tiene grasa ni proteína láctea que amortigüen el cambio de temperatura, así que es el que más sufre en el traspaso a la vitrina. Formularlo para la vitrina real, y no para la nominal, es lo que evita el sorbete que hay que servir a cuchillo.',
  ojo:'Del sorbete da sólo el 30 % de sólidos: no publica un rango de azúcares propio. Lo que el cuaderno recoge sobre azúcares de sorbete, 25 a 30 %, es de la clase de César Romero y está en el preset de Romero, no aquí. En el mix la fibra entra antes que el azúcar, y el neutro se activa a 60-70 °C, no a 70-80.',
  perfil:{servicio:'vitrina_fria',temporada:'entretiempo',clima:'italiano',cuerpo:'ligero',textura:'media'},
  rangos:{agua:null,azucares:null,grasa:null,st:30,lactosa:null,overrun:[20,30]},
  extra:{neutro:'0,5–0,6'}},

 {id:'cappellini_crema',autor:'Paolo Cappellini',obra:'Gelatología',
  fuente:'Gelatología, vols. 1 y 2',
  n:'Crema de helado',
  familia:'Crema',
  propone:'Una horquilla ancha: azúcares del 14 al 24 %, grasas del 3 al 9 % y sólidos de leche magra del 6 al 12 %, con el aire entre el 20 y el 30 %. Dentro de eso señala el 17 a 19 % de azúcar como lo propio de la mezcla artesanal.',
  porque:'No da un punto único porque su libro está construido al revés que los demás: primero el fenómeno físico, después el número. La horquilla ancha es la zona donde la mezcla se comporta; el 17-19 % es donde se ha asentado la costumbre italiana. Separa las dos cosas a propósito, para que sepas cuándo te estás saliendo de la física y cuándo sólo de la costumbre.',
  ojo:'Dos límites suyos. Por encima del 12 % de grasa, si no hay al menos un 12 % de sólidos lácteos magros que lo compensen, aparece buttering: puntos blancos de grasa. Y al contrario de lo que se repite, se puede pasar del 12-13 % de magros sin notar la arenosidad de la lactosa. Tabla 29-1, pág. 149 del PDF; el 17-19 % está en la 77 y el aire en la 83.',
  pag:149,
  perfil:{servicio:'vitrina',temporada:'entretiempo',clima:'italiano',cuerpo:'equilibrado',textura:'media'},
  rangos:{agua:null,azucares:[14,24],grasa:[3,9],st:null,lactosa:null,overrun:[20,30]},
  extra:{magros:[6,12]}},

 {id:'cappellini_sorbete',autor:'Paolo Cappellini',obra:'Gelatología',
  fuente:'Gelatología, vols. 1 y 2',
  n:'Sorbete por grados Brix',
  familia:'Sorbete',
  propone:'Azúcares del 26 al 32 %, y medirlos con refractómetro en vez de calcularlos: en un sorbete los azúcares son casi todos los sólidos, así que 25 °Bx se leen como 25 % de azúcar.',
  porque:'Cuanto más azúcar, más baja puede estar la vitrina sin que el sorbete se endurezca. Pero su aportación real es el aviso sobre la medida: el refractómetro no distingue azúcar de fibra, y las dos tienen efectos opuestos, el azúcar ablanda y la fibra endurece. Por eso el porcentaje correcto depende de la fruta: el 28 % va bien con limón, y con frutos del bosque hay que subir al 32 % o más porque la fibra se come el efecto.',
  ojo:'Pág. 56 del PDF. Si mides Brix en una fruta fibrosa y lo tomas por azúcar, estás formulando con un número que no es el que crees.',
  pag:56,
  perfil:{servicio:'vitrina',temporada:'entretiempo',clima:'italiano',cuerpo:'ligero',textura:'media'},
  rangos:{agua:null,azucares:[26,32],grasa:null,st:null,lactosa:null,overrun:null}},
];

/* Tabla de la pág. 77 de Corvitto, leída del PDF por Alejandro.
   Su regla: PAC = (342 / peso molecular del azúcar) x 100, tomando la
   sacarosa como patrón. Las seis filas cumplen la regla, lo que sirve
   de comprobación cruzada de la lectura. */
const CORVITTO_AZUCARES=[
 {n:'Sacarosa',        pm:342, pac:100},
 {n:'Lactosa',         pm:342, pac:100},
 {n:'Dextrosa',        pm:180, pac:190},
 {n:'Azúcar invertido',pm:180, pac:190},
 {n:'Fructosa',        pm:180, pac:190},
 {n:'Miel',            pm:180, pac:190},
];


/* Tabla de la pág. 147 de Corvitto: composición de los ingredientes de la
   familia crema blanca. El PDF está fotografiado y esa tabla va en cuerpo
   pequeño. Se resolvió ampliando la página a 600 ppp y se contrastó con
   fuentes del oficio: dextrosa POD 70 / PAC 190, invertido POD 130 / PAC 190
   y sacarosa 100/100 coinciden. El campo 'pend' marca celdas sin confirmar;
   a fecha de hoy están todas verificadas y va vacío. */
const CORVITTO_INGREDIENTES=[
 {n:'Leche entera',              mg:3.6, pod:null, lpd:8.4, st:12,  pac:4,   pend:[]},
 {n:'Nata 35 %',                 mg:35,  pod:null, lpd:6,   st:41,  pac:3,   pend:[]},
 {n:'Leche en polvo desnatada',  mg:null,pod:null, lpd:100, st:100, pac:50,  pend:[]},
 {n:'Dextrosa',                  mg:null,pod:70,   lpd:null,st:100, pac:190, pend:[]},
 {n:'Azúcar invertido',          mg:null,pod:130,  lpd:null,st:75,  pac:190, pend:[]},
 {n:'Sacarosa',                  mg:null,pod:100,  lpd:null,st:100, pac:100, pend:[]},
 {n:'Neutro para cremas',        mg:null,pod:null, lpd:null,st:100, pac:null,pend:[]},
];


/* Tabla de azúcares del curso Aromitalia. Se guarda aparte de la de
   Corvitto a propósito: son escalas distintas y no deben mezclarse en una
   misma fórmula. Aromitalia tabula además glucosas por DE y maltodextrina,
   que Corvitto no recoge. */
const AROMITALIA_AZUCARES=[
 {n:'Sacarosa',              pod:100, pac:100, sol:'Buena'},
 {n:'Dextrosa',              pod:75,  pac:180, sol:'Buena'},
 {n:'Glucosa en polvo 42 DE',pod:38,  pac:78,  sol:'Buena'},
 {n:'Glucosa en polvo 38 DE',pod:35,  pac:70,  sol:'Buena'},
 {n:'Glucosa en polvo 30 DE',pod:28,  pac:56,  sol:'Buena'},
 {n:'Maltodextrina 20 DE',   pod:18,  pac:37,  sol:'Buena'},
 {n:'Lactosa',               pod:16,  pac:100, sol:'Mala'},
 {n:'Fructosa',              pod:140, pac:190, sol:'Buena'},
 {n:'Azúcar invertido',      pod:125, pac:190, sol:'Buena'},
];

/* Todos los PDF a los que apuntan las citas viven en la carpeta pdf/.
   Antes estaban repartidos entre biblioteca/ y tres subcarpetas de
   material_nuevo/, carpetas que ya no existen, con espacios y acentos.
   Se juntaron el 23 de noviembre de 2026. Si mueves uno, cámbialo aquí
   y en GELATO_PDF: no hay rutas de PDF en ningún otro sitio. */
const METODO_PDF={
 'Aromitalia':'pdf/aromitalia.pdf',
 'Curso Aromitalia':'pdf/aromitalia.pdf',
 'Carpigiani':'pdf/carpigiani-balanceo.pdf',
 'Angelo Corvitto':'pdf/corvitto.pdf',
 'Jesús Escalera':'pdf/escalera-postres.pdf',
 'Curso de helados SG':'pdf/curso-sg.pdf',
 'Albert Roca':'pdf/albert-roca.pdf',
 'Luis Ribas':'pdf/albert-roca.pdf',
 'Ricard Martínez':'pdf/albert-roca.pdf',
 'Paolo Cappellini':'pdf/gelatologia.pdf'};

/* Un criterio puede quedarse SIN ELEGIR: el desplegable tiene una linea
   en blanco arriba. Sin elegir no significa 'cualquiera', significa la
   referencia de esa familia -la opcion neutra, la que no desplaza nada-,
   que es justo lo que DEFAULT_PROFILE guarda para cada criterio. Antes
   un valor desconocido caia en la opcion del medio de la lista, que en
   cuatro de los seis criterios NO es la neutra. */
function critOpt(k,v){const c=CRITERIA.find(c=>c.k===k);
  return c.opts.find(o=>o.v===v)||c.opts.find(o=>o.v===DEFAULT_PROFILE[k])||c.opts[Math.floor(c.opts.length/2)];}
function manualDefaults(){const c=compute(cur.items);
  return {temp:cur.temp,pod:Math.round(c.pod),fat:Math.round(c.fat*10)/10,ov:S.settings.overrun,pac:Math.round(c.pac),temporada:0,baseId:(cur.items.filter(it=>{const I=ing(it.id);return I&&['liquido','lacteo'].includes(I.role);}).sort((a,b)=>b.g-a.g)[0]||{}).id||'leche'};}
function applyProfile(track=true){
  /* =====================================================================
     SOBRE UNA HOJA EN BLANCO NO SE PIDE NADA
     ---------------------------------------------------------------------
     Un objetivo CON CANDADO Y EN CERO es la peor combinacion posible: le
     dice al balanceador "quiero 0 % de grasa" y a la pantalla "pides 0,0
     · la receta da 17,8". Y era justo lo que salia al elegir familia
     sobre una hoja en blanco, por dos cosas encadenadas:
       - esta funcion echa el candado a las perillas de la familia, y
       - el bloque del final, que relaja las cifras imposibles dejando la
         perilla "en lo que la receta da de verdad", media una receta que
         no existe: ach valia 0 para todo y clavaba los cuatro objetivos
         en cero.
     Desde ahi, cada ingrediente que añadias entraba peleado con sus
     propias perillas: metias leche entera y chocolate -que traen grasa y
     solidos de sobra- y las perillas seguian diciendo cero.
     Mientras no haya un gramo, los objetivos se quedan SUELTOS. Sueltos
     siguen a la receta: añades leche y la perilla de grasa marca lo que
     esa leche trae. En cuanto arrastras una perilla o echas su candado,
     pasa a ser lo que pides, que es cuando la palabra "pides" significa
     algo.
     ===================================================================== */
  const vacia=hojaEnBlanco();
  const pr=cur.profile=Object.assign({},DEFAULT_PROFILE,cur.profile||{});
  cur.manual=Object.assign(manualDefaults(),cur.manual||{});
  const T=TYPES[cur.type];const M=cur.manual;
  // temperatura
  if(pr.servicio==='manual')cur.temp=clamp(M.temp,-30,-2);
  else{const sv=critOpt('servicio',pr.servicio);cur.temp=sv.temp!=null?sv.temp:T.temp;}
  // desplazamientos de los criterios que no están en manual
  const off={};let ov=S.settings.overrun;
  CRITERIA.forEach(c=>{if(pr[c.k]==='manual')return;const o=critOpt(c.k,pr[c.k]);
    Object.entries(o.off||{}).forEach(([k,d])=>off[k]=(off[k]||0)+d);if(o.overrun!=null)ov=o.overrun;});
  if(pr.cuerpo==='manual')ov=clamp(M.ov,0,150);
  else{ const mOv=valorDeRango((METODOS.find(x=>x.id===cur.metodo)||{rangos:{}}).rangos.overrun);
        if(mOv!=null)ov=Math.round(mOv); }
  if(pr.temporada==='manual'){const t=clamp((M.temporada||0)/100,-1,1);
    Object.entries({pod:0.24,fat:-0.18,solids:-0.08,pac:-0.16}).forEach(([k,d])=>off[k]=(off[k]||0)+d*t);}
  KNOBS.forEach(kb=>{const rg=rangeFor(cur.type,kb.k,cur.temp);const p=clamp(0.5+(off[kb.k]||0),0.05,0.95);const t=cur.targets[kb.k];
    if(!vacia&&T.locks.includes(kb.k)){t.lock=true;t.v=Math.round((rg[0]+p*(rg[1]-rg[0]))*(kb.d?10:1))/(kb.d?10:1);}});
  // las cifras publicadas por el autor del preset, si hay uno puesto
  const metasM=metasDeMetodo(METODOS.find(x=>x.id===cur.metodo));
  if(metasM&&!vacia) Object.entries(metasM).forEach(([k,v])=>{const t=cur.targets[k];if(!t)return;t.v=v;t.lock=true;});
  // valores exactos pedidos a mano, que mandan sobre el preset
  if(pr.clima==='manual'){cur.targets.pod.v=clamp(M.pod,80,320);cur.targets.pod.lock=true;}
  if(pr.cuerpo==='manual'){cur.targets.fat.v=clamp(M.fat,0,20);cur.targets.fat.lock=true;}
  if(pr.textura==='manual'){cur.targets.pac.v=clamp(M.pac,150,420);cur.targets.pac.lock=true;}
  S.settings.overrun=ov;save();
  if(ui.auto)runBalance(track);
  /* Una cifra publicada puede ser imposible para ESTA receta: el pistacho
     ya trae 4-5 % de grasa en la pasta y el autor pide 6 para una crema
     blanca; el dulce de leche no lleva leche en polvo y no llega a los
     10 % de magros. La perilla se quedaba pidiendo lo imposible y la
     pantalla decia "no llega" nada mas abrir la plantilla.
     El criterio del autor ha hecho lo que podia: la perilla se queda en
     lo que la receta da de verdad, que es un objetivo alcanzable y que
     cae dentro del rango de su familia. */
  if(ui.auto&&!vacia){
    const c2=compute(cur.items);let soltadas=0;
    KNOBS.forEach(kb=>{const t=cur.targets[kb.k];if(!t||!t.lock)return;
      const tol=(kb.k==='pac'||kb.k==='pod')?2:0.3;
      const ach=c2[kb.k]||0;
      if(Math.abs(ach-t.v)>tol){t.v=Math.round(ach*(kb.d?10:1))/(kb.d?10:1);soltadas++;}});
    // Con objetivos alcanzables, una pasada mas deja la receta fina.
    if(soltadas)runBalance(false);
    ajustarALosLimites();
  }
}
/* =====================================================================
   NO PROPONER UNA RECETA QUE INCUMPLE SUS PROPIAS REGLAS
   ---------------------------------------------------------------------
   El centro del rango no siempre es legal. En una crema, el ESLM va de 8
   a 12 y el programa apuntaba al 10; pero los solidos lacteos son mas de
   medio lactosa, asi que un 10 % de ESLM da un 5,6 % de lactosa y el
   limite de la familia son 5. Resultado: una receta recien creada por el
   propio programa nacia con un aviso en ambar.
   Cuando el objetivo lo ha puesto el programa y rompe un limite duro de
   la familia, se baja esa perilla hasta que entre. Solo con los limites
   que suben y bajan CON su perilla -la lactosa y la proteina con el
   ESLM, la grasa con la grasa- nunca con el agua, que va al reves de los
   solidos.
   ===================================================================== */
const LIM_PERILLA={lactosa:'msnf', lactosa_agua:'msnf', prot:'msnf', eslm:'msnf',
                   grasa:'fat', azucar:'sugars', solidos:'solids'};
function ajustarALosLimites(){
  for(let n=0;n<4;n++){
    const c=compute(cur.items);
    const rotos=familyChecks(cur,c).filter(L=>L.max!=null&&L.v>L.max*1.01&&LIM_PERILLA[L.k]);
    if(!rotos.length)return;
    let movida=false;
    rotos.forEach(L=>{
      const k=LIM_PERILLA[L.k], t=cur.targets[k];
      if(!t||!t.lock||!(L.v>0))return;
      const rg=rangeFor(cur.type,k,cur.temp);
      const nv=Math.max(rg[0],Math.round(t.v*(L.max/L.v)*10)/10);
      if(nv<t.v-0.05){t.v=nv;movida=true;}
    });
    if(!movida)return;
    runBalance(false);
  }
}
/* Detecta la base actual a partir del líquido dominante de la receta */
function baseIngId(){
  const liq=cur.items.filter(it=>{const I=ing(it.id);return I&&['liquido','lacteo'].includes(I.role);}).sort((a,b)=>b.g-a.g)[0];
  return liq?liq.id:null;}
function detectBase(){
  if(cur.profile&&cur.profile.base==='manual')return 'manual';
  const id=baseIngId();if(!id)return (cur.profile&&cur.profile.base)||'leche';
  const map={leche:'leche',leche_semi:'semi',leche_desnatada:'semi',leche_sl:'sinlac',leche_semi_sl:'sinlac',leche_desn_sl:'sinlac',agua:'agua'};
  if(map[id])return map[id];
  if((ing(id)||{}).cat==='Bebidas vegetales')return 'vegetal';
  return 'manual';
}
/* Cambiar la base sustituye el líquido dominante conservando los gramos */
function switchBaseTo(target){
  const liq=cur.items.filter(it=>{const I=ing(it.id);return I&&['liquido','lacteo'].includes(I.role)&&!it.fixed;}).sort((a,b)=>b.g-a.g)[0];
  if(!liq){cur.items.push({id:target,g:500,fixed:false});toast(`Base añadida: ${ing(target).n}.`);return;}
  if(liq.id===target)return;
  const old=ing(liq.id).n;
  const dup=cur.items.find(it=>it.id===target&&it!==liq);
  if(dup){dup.g=Math.round((dup.g+liq.g)*10)/10;cur.items=cur.items.filter(it=>it!==liq);}
  else liq.id=target;
  toast(`Base: ${old} → ${ing(target).n}.`);
}
function switchBase(v){switchBaseTo(critOpt('base',v).ingId);}
/* Lista de líquidos posibles para la base manual */
function baseOptions(){
  return ings().filter(i=>['liquido','lacteo'].includes(i.role)||i.cat==='Bebidas vegetales')
    .sort((a,b)=>a.cat.localeCompare(b.cat)||a.n.localeCompare(b.n));}

function newFromTemplate(tplId){
  const t=TEMPLATES.find(x=>x.id===tplId)||TEMPLATES[0];const T=TYPES[t.type];
  cur={id:null,name:t.n,type:t.type,flavor:'',temporada:'todo',notes:'',temp:T.temp,items:t.items.map(([id,g,f])=>({id,g,fixed:!!f})),targets:{},enVitrina:false};
  /* Las plantillas vienen escritas con cifras redondas (120 g de azucar,
     185 de nata) y por eso suman entre 959 y 1014 g, no mil. En auto el
     balanceador cuadraba el kilo al vuelo y no se notaba; en MANUAL no
     toca nada, asi que la plantilla entraba con 30 g de menos y el aviso
     decia "cargada y balanceada". El sobrante se lo lleva el liquido
     principal, igual que el boton de gramos libres. */
  cuadrarKilo();
  initTargets(cur);cur.profile=Object.assign({},DEFAULT_PROFILE,{servicio:T.temp<=-18?'takeaway':'vitrina'});
  /* UNA PLANTILLA ES UN PRESET, y deja dicho con que cifras entro: se
     marcan en rosa sobre la barra de cada perilla para poder ver, al
     mover una, cuanto te has ido de lo que la plantilla traia. Se guardan
     aqui y no se recalculan despues porque lo que interesa es el punto de
     partida, no la receta de ahora. */
  {const c0=compute(cur.items),vals={};
   PANEL_KNOBS.forEach(kb=>{const v=c0[kb.k];if(isFinite(v))vals[kb.k]=Math.round(v*10)/10;});
   cur.tplRef={id:t.id,n:t.n,vals};}
  /* El criterio base DE SU FAMILIA, no el primero de la lista. Cogiendo
     el primero, un sorbete arrancaba con el criterio de crema de Cesar
     Romero y se le clavaban 21 % de azucares, cuando un sorbete pide
     25-32: la perilla salia en ambar nada mas abrir la plantilla. */
  {const b=metodosDeFamilia(familiaLibro(t.type)).find(x=>x.base);
   if(b){cur.metodo=b.id; Object.assign(cur.profile,b.perfil,{servicio:cur.profile.servicio});}}
  applyProfile(false);
  ui.prev=null;ui.changes=[];
}
/* =====================================================================
   RECETA DESDE CERO
   ---------------------------------------------------------------------
   Una plantilla trae un sabor hecho; esto no. Trae el esqueleto mínimo
   de la familia y nada más: el líquido, los sólidos que hagan falta, tres
   azúcares y el neutro. Ni fruta, ni pasta, ni chocolate.
   Lleva esos ingredientes y no ninguno menos porque el balanceador sólo
   sabe mover lo que ya está en la receta: no inventa ingredientes. Si
   arrancara vacía, ni un preset ni las perillas podrían hacer nada.
   A partir de ahí le aplicas el preset que quieras, mueves las perillas
   y añades el sabor.
   ===================================================================== */
/* =====================================================================
   SIN USO desde el 25 nov 2026. Ni ESQUELETO ni newBlank los llama nadie:
   el formulador arranca en blanco y "Nueva receta" da una hoja en blanco
   (newVacia). Para empezar de una base estan las plantillas, que es de
   donde hay que partir si uno no quiere empezar de cero.
   Se quedan escritos porque documentan de que se componia el esqueleto de
   cada familia y por que llevaba esas cantidades. Si algun dia se vuelven
   a necesitar, estan enteros; si no, se pueden borrar sin tocar nada mas.
   ===================================================================== */
/* [id, gramos de partida, fijo].  Fijo = el balanceador no lo toca. Se
   marcan asi los que no son palanca sino ingrediente de criterio: la
   proteina y la grasa vegetales, que si las dejas sueltas el balanceador
   las dispara para cuadrar numeros y el helado sabe a guisante.
   Los lacteos van sueltos a proposito: la nata es la unica forma de
   llegar al 6-10 % de grasa que pide una crema. */
const ESQUELETO={
  crema:     {base:'leche',        extra:[['nata35',150,0],['lpd',32,0]]},
  chocolate: {base:'leche',        extra:[['nata35',90,0],['lpd',32,0]]},
  frutosecos:{base:'leche',        extra:[['nata35',110,0],['lpd',38,0]]},
  yogur:     {base:'leche',        extra:[['nata35',90,0],['lpd',38,0]]},
  /* La proteina y la fibra subieron de 14 y 22 g: con las de antes, un
     vegano recien creado nacia con 1,40 % de proteina (pide 1,5) y 33,8
     de solidos (pide 34). Con 18 y 30 entra sin avisos. */
  vegano:    {base:'beb_avellana', extra:[['prot_guisante',18,1],['grasa_coco',50,1],['inulina96',30,0]]},
  sorbete:   {base:'agua',         extra:[['inulina96',22,0]]},
  citrico:   {base:'agua',         extra:[['inulina96',24,0]]},
  paleta:    {base:'agua',         extra:[]},
};
function newBlank(type){
  const t=TYPES[type]?type:((cur&&cur.type)||'crema');
  const T=TYPES[t], E=ESQUELETO[t]||ESQUELETO.crema;
  const items=[{id:E.base,g:600,fixed:false}];
  E.extra.forEach(([id,g,fx])=>items.push({id,g,fixed:!!fx}));
  items.push({id:'sacarosa',g:120,fixed:false},{id:'dextrosa',g:45,fixed:false},{id:'glucosa_38',g:22,fixed:false});
  items.push({id:T.stab,g:Math.round((T.stabPct||0.4)*10),fixed:true});
  cur={id:null,name:'Receta nueva',type:t,flavor:'',temporada:'todo',notes:'',temp:T.temp,items,targets:{},enVitrina:false};
  initTargets(cur);
  cur.profile=Object.assign({},DEFAULT_PROFILE,{servicio:T.temp<=-18?'takeaway':'vitrina'});
  const b=metodosDeFamilia(familiaLibro(t)).find(x=>x.base);
  if(b){cur.metodo=b.id; Object.assign(cur.profile,b.perfil,{servicio:cur.profile.servicio});}
  applyProfile(false);
  ui.prev=null;ui.changes=[];
}
/* =====================================================================
   LA HOJA EN BLANCO
   ---------------------------------------------------------------------
   "Nueva receta" daba un esqueleto ya montado: 600 g de base liquida,
   tres azucares, el neutro de la familia, un criterio de autor puesto y
   todo balanceado. Eso no es empezar de cero, es empezar de la receta de
   otro. Ahora da lo que dice: ningun ingrediente, ningun criterio de
   autor, todos los objetivos en cero y SUELTOS -sin candado-, para que el
   balanceador no tire de nada mientras uno va poniendo lo que quiere.
   La familia SI se conserva: no es un preset de la receta, es la regla
   con la que se la mide (sus rangos, sus limites y sus defectos).
   El esqueleto sigue existiendo, en las plantillas.
   ===================================================================== */
function newVacia(type){
  const t=TYPES[type]?type:((cur&&cur.type)||'crema');
  const T=TYPES[t];
  cur={id:null,name:'',type:t,flavor:'',temporada:'todo',notes:'',temp:T.temp,
       items:[],targets:{},metodo:'',enVitrina:false};
  /* Una hoja en blanco nace SIN ingredientes, pero no sin objetivos: los
     de la familia elegida, que es contra lo que se va a formular. */
  objetivosDeFamilia(cur);
  cur.profile=Object.assign({},DEFAULT_PROFILE,{servicio:T.temp<=-18?'takeaway':'vitrina'});
  /* Media limpieza deja restos que luego no se entiende de donde salen:
     la sustitucion a medias y las casillas plegadas son estado de
     pantalla, no de la receta, y hay que soltarlos aqui. */
  ui.swap=null;ui.plegadas=null;
  ui.prev=null;ui.prevS=null;ui.changes=[];
}
/* LOS OBJETIVOS DE LA FAMILIA.
   Elegir "helado de crema" tiene que dejar puestos los numeros a los que
   apunta un helado de crema: el centro del rango de cada parametro, y el
   PAC el que corresponde a la temperatura de servicio elegida. Eso es lo
   que el usuario llama "tu me marcas los limites"; despues el los mueve
   dentro del rango si quiere.
   Antes no pasaba: una receta nueva nacia con TODOS los objetivos a cero
   y sin bloquear, y en cuanto metias ingredientes los objetivos se
   copiaban de la propia receta a medio montar -ESLM "objetivo" 29,9 %
   porque habias echado 200 g de leche en polvo-. Con eso el boton de
   formular no tenia a donde apuntar. */
function objetivosDeFamilia(r){
  KNOBS.forEach(kb=>{
    const rg=rangeFor(r.type,kb.k,r.temp);
    if(!rg||!isFinite(rg[0])||!isFinite(rg[1]))return;
    /* Los solidos totales NO se bloquean: son la SUMA de grasa, solidos
       lacteos, azucares y estabilizante, no una palanca aparte. Para una
       crema los centros de familia son 9 + 10 + 21 = 40, pero el centro
       del rango de solidos es 38,5: bloquearlo metia al balanceador en
       una contradiccion y bajaba la grasa y el ESLM cuatro decimas para
       contentar a los tres a la vez. */
    r.targets[kb.k]={v:Math.round((rg[0]+rg[1])/2*10)/10,lock:kb.k!=='solids'};
  });
  return r.targets;
}
/* Rellena los objetivos que falten -cero o sin numero- con los de la
   familia, y devuelve cuales ha tenido que poner. */
function completarObjetivos(r){
  const puestos=[];
  KNOBS.forEach(kb=>{
    const t=r.targets[kb.k];
    if(t&&t.v>0)return;
    const rg=rangeFor(r.type,kb.k,r.temp);
    if(!rg||!isFinite(rg[0]))return;
    r.targets[kb.k]={v:Math.round((rg[0]+rg[1])/2*10)/10,lock:kb.k!=='solids'};
    puestos.push(kb.n.split(' ')[0].toLowerCase());
  });
  return puestos;
}
function initTargets(r){if(!TYPES[r.type])r.type=Object.keys(TYPES)[0];if(!r.targets||typeof r.targets!=='object')r.targets={};const T=TYPES[r.type];const c=compute(r.items,r.type);
  KNOBS.forEach(kb=>{const rg=rangeFor(r.type,kb.k,r.temp);const lock=T.locks.includes(kb.k);
    const mid=(rg[0]+rg[1])/2;const v=lock?clamp(c[kb.k],rg[0],rg[1]):c[kb.k];
    r.targets[kb.k]={v:Math.round((isFinite(v)?v:mid)*10)/10,lock};});}
/* sinTocar: los indices que el balanceador no puede mover en ESTA pasada.
   Son los ingredientes que la perilla de su familia acaba de mover en
   proporcion, y los de cualquier casilla con la proporcion echada (∝).
   Sin esto el balanceador deshacia en el mismo gesto el reparto que
   acababas de hacer tu: subias los azucares y te cambiaba la dextrosa. */
function runBalance(track=true,sinTocar){
  const before=cur.items.map(it=>({id:it.id,g:it.g}));
  const clavados=[];
  const clavar=i=>{const it=cur.items[i];if(it&&!it.fixed){it.fixed=true;clavados.push(i);}};
  (sinTocar||[]).forEach(clavar);
  PROP_CAJAS.forEach(k=>{if(!propOn(k))return;
    cur.items.forEach((it,i)=>{const I=ing(it.id);if(I&&cajaDeIng(I)===k)clavar(i);});});
  const res=balance(cur.items,cur.targets,1000);
  if(res.ok){cur.items=res.items;}
  clavados.forEach(i=>{if(cur.items[i])cur.items[i].fixed=false;});
  if(track)anotarCambios(before);
  return res;
}
function loadRecipe(id){const r=S.recipes.find(x=>x.id===id);if(!r)return;cur=JSON.parse(JSON.stringify(r));if(!cur.targets||!Object.keys(cur.targets).length)initTargets(cur);if(!cur.profile)cur.profile=Object.assign({},DEFAULT_PROFILE);ui.prev=null;ui.changes=[];go('formulador');}
function saveCurrent(){
  if(!cur.name.trim()){toast('Ponle un nombre a la receta.');return;}
  const c=compute(cur.items);const rec=JSON.parse(JSON.stringify(cur));rec.updatedAt=Date.now();rec.summary={fat:c.fat,msnf:c.msnf,sugars:c.sugars,solids:c.solids,pac:c.pac,pod:c.pod,costKg:c.costKg,kcal:c.kcal};
  if(!rec.id){rec.id=uid();rec.createdAt=Date.now();S.recipes.push(rec);cur.id=rec.id;}else{const i=S.recipes.findIndex(x=>x.id===rec.id);if(i>=0)S.recipes[i]=rec;else S.recipes.push(rec);}
  save();toast('Receta guardada: '+rec.name);refreshAll(null);
}

/* ---------- navegación ---------- */
function go(tab){ui.tab=tab;document.querySelectorAll('#tabs button,#btnAjustes').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));render();window.scrollTo({top:0});}
const COLS=['.col-a','.col-v','.col-b .b-scroll','.col-c'];
function render(){const app=document.getElementById('app');
  // Dónde estaba cada columna antes de repintar: sin esto, añadir un ingrediente
  // devolvía las tres al principio y la pantalla daba un salto.
  const sc=COLS.map(q=>{const e=document.querySelector(q);return e?e.scrollTop:null;});
  document.body.classList.toggle('studio',ui.tab==='formulador');applyTheme();app.className=ui.tab==='formulador'?'':'page';
  switch(ui.tab){case 'panel':app.innerHTML=viewPanel();break;case 'analisis':app.innerHTML=viewAnalisis();break;case 'formulador':app.innerHTML=viewForm();afterForm();break;case 'recetas':app.innerHTML=viewRecetas();break;case 'ingredientes':app.innerHTML=viewIngs();break;case 'produccion':app.innerHTML=viewProd();break;case 'vitrina':app.innerHTML=viewVitrina();break;case 'costos':ui.tab='recetas';app.innerHTML=viewRecetas();break;case 'biblio':app.innerHTML=viewBiblio();break;case 'solucion':app.innerHTML=(typeof viewSolucion==='function'?viewSolucion():'<div class="page-head"><div><h1>Solución</h1></div></div>');break;
    case 'ajustes':app.innerHTML=viewAjustes();break;}
  document.getElementById('brandName').textContent=S.settings.nombre||'Heladería';
  if(ui.tab==='formulador'&&sc.some(v=>v))requestAnimationFrame(()=>COLS.forEach((q,i)=>{
    const e=document.querySelector(q);if(e&&sc[i]!=null)e.scrollTop=sc[i];}));
}

/* =====================================================================
   PANEL
   ===================================================================== */
/* =====================================================================
   PANEL — lectura de tres segundos
   ---------------------------------------------------------------------
   Lo urgente arriba y con color, los cuatro numeros debajo, y un unico
   grafico: lo que ganas por bola en cada sabor de vitrina, con la raya
   de tu objetivo. Si una barra no llega a la raya, ese sabor va justo.
   El detalle de todo esto esta en Analisis; aqui solo el titular.
   ===================================================================== */
function viewPanel(){
  const recs=S.recipes, vit=recs.filter(r=>r.enVitrina), plan=S.prod.filter(p=>p.status==='plan');
  const avgCost=recs.length?recs.reduce((t,r)=>t+recipeCost(r.items),0)/recs.length:0;
  const A=alertas(), urg=A.filter(x=>x.lvl==='bad').length;

  const alertasHTML=A.length
    ? `<div class="alertas">${A.slice(0,6).map(x=>`<div class="al ${x.lvl}">
         <span class="pt"></span><div><b>${esc(x.t)}</b>${esc(x.d)}</div>
         <button class="btn xs sec" data-action="go" data-tab="${x.tab}">Ver</button></div>`).join('')}
       ${A.length>6?`<div class="al mas"><div>y ${A.length-6} aviso${A.length-6>1?'s':''} más</div><button class="btn xs sec" data-action="go" data-tab="analisis">Verlos en Análisis</button></div>`:''}</div>`
    : `<div class="alertas"><div class="al ok"><span class="pt"></span><div><b>Nada urgente</b>Sin producciones vencidas, sin faltantes de stock y ningún sabor de vitrina en pérdidas.</div></div></div>`;

  return `<div class="page-head"><div><h1>${esc(S.settings.nombre)}</h1><p>${urg?`<b style="color:var(--bad,#ef7a6a)">${urg} cosa${urg>1?'s':''} que mirar hoy.</b> `:''}Lo urgente, los cuatro números y qué te deja cada sabor. El porqué de cada cifra está en Análisis.</p></div>
    <div style="display:flex;gap:8px"><button class="btn sec" data-action="go" data-tab="analisis">Ver el análisis</button><button class="btn" data-action="new-recipe">＋ Nueva receta</button></div></div>
  ${alertasHTML}
  <div class="grid g4" style="margin:14px 0">
    <div class="card kpi"><b>${recs.length}</b><span>recetas guardadas</span></div>
    <div class="card kpi"><b>${vit.length}</b><span>sabores en vitrina</span></div>
    <div class="card kpi"><b>${plan.length}</b><span>producciones planificadas</span></div>
    <div class="card kpi"><b>${recs.length?money(avgCost):'—'}</b><span>costo medio por kg de mezcla</span></div>
  </div>
  <div class="card"><h2>Lo que te deja cada bola <span class="h-actions"><button class="btn xs sec" data-action="go" data-tab="analisis">Detalle</button></span></h2>
    ${barrasMargen(vit)}</div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h2>Próximas producciones <span class="h-actions"><button class="btn xs sec" data-action="go" data-tab="produccion">Ver todo</button></span></h2>
      ${plan.length?`<table class="t"><thead><tr><th>Fecha</th><th>Receta</th><th class="num">kg</th><th class="num">Cubetas</th></tr></thead><tbody>${plan.slice().sort((a,b)=>a.date.localeCompare(b.date)).slice(0,6).map(pp=>{const r=S.recipes.find(x=>x.id===pp.recipeId);return `<tr><td class="mono">${pp.date}</td><td>${esc(r?r.name:'(borrada)')}</td><td class="num">${fmt(pp.kg)}</td><td class="num">${fmt(pp.kg/kgPerLitre()/S.settings.tinaL,1)}</td></tr>`;}).join('')}</tbody></table>`:`<div class="empty">Sin producciones planificadas.</div>`}
    </div>
    <div class="card"><h2>Stock bajo <span class="h-actions"><button class="btn xs sec" data-action="go" data-tab="ingredientes">Ingredientes</button></span></h2>
      ${(()=>{const low=lowStock();return low.length?`<table class="t"><thead><tr><th>Ingrediente</th><th class="num">Tienes</th><th class="num">Necesitas</th></tr></thead><tbody>${low.slice(0,6).map(x=>`<tr><td>${esc(x.n)}</td><td class="num${x.stock<=0?' warnv':''}">${fmt(x.stock,2)}</td><td class="num">${fmt(x.need,2)}</td></tr>`).join('')}</tbody></table>`:`<div class="empty">Sin faltantes frente a la producción planificada.</div>`;})()}
    </div>
  </div>`;
}
/* Barras horizontales del margen por bola. La raya vertical es el margen
   que te daría tu food cost objetivo; lo que no llega, se pinta en rojo. */
function barrasMargen(vit){
  if(!vit.length) return `<div class="empty">Marca sabores "en vitrina" desde Recetas y aquí verás, de un vistazo, cuáles te dan dinero.</div>`;
  const st=S.settings;
  const datos=vit.map(r=>({r,e:economiaDe(r)})).filter(x=>x.e.pvp!=null);
  if(!datos.length) return `<div class="empty">Pon el precio de la bola en Ajustes › Formatos de venta y aquí aparecerá lo que ganas con cada sabor.</div>`;
  datos.sort((a,b)=>a.e.margen-b.e.margen);
  const max=Math.max(...datos.map(x=>Math.max(x.e.margen,x.e.bola)))||1;
  const objetivo=datos[0].e.pvp*(1-st.foodCost/100);
  return `<div class="mg-wrap">${datos.map(({r,e})=>{
    const malo=e.margen<=0, justo=!malo&&e.margen<objetivo;
    const w=Math.max(0,e.margen)/max*100;
    return `<div class="mg ${malo?'malo':justo?'justo':''}">
      <span class="nm">${esc(r.name)}</span>
      <span class="br"><i style="width:${w.toFixed(1)}%"></i><u style="left:${(objetivo/max*100).toFixed(1)}%"></u></span>
      <b>${money(e.margen)}</b></div>`;}).join('')}
    <div class="mg-pie">La raya es lo que deberías ganar con tu food cost del ${st.foodCost} %: ${money(objetivo)} por bola. En ámbar, los que no llegan; en rojo, los que pierden dinero.</div>
  </div>`;
}

/* =====================================================================
   ANALISIS — el negocio, con el porqué de cada número del Panel
   ===================================================================== */
function viewAnalisis(){
  const st=S.settings, recs=S.recipes;
  if(!recs.length) return `<div class="page-head"><div><h1>Análisis</h1><p>Todavía no hay recetas que analizar.</p></div></div>
    <div class="empty">Crea una receta en el Formulador y guárdala; aquí verás lo que cuesta, lo que deja y dónde se te va el dinero.</div>`;
  const datos=recs.map(r=>({r,e:economiaDe(r),sin:ingsSinPrecio(r),fr:fueraDeRango(r)}));
  const conPvp=datos.filter(x=>x.e.pvp!=null);
  const A=alertas();

  /* De dónde sale el coste: cuánto pesa cada ingrediente en el total de
     los sabores que tienes a la venta. Se cuenta por kg de mezcla, que es
     la unidad en la que compras. */
  const peso={};
  recs.filter(r=>r.enVitrina).forEach(r=>{
    const m=r.items.reduce((t,it)=>t+it.g,0)||1000;
    r.items.forEach(it=>{const I=ing(it.id);if(!I)return;
      peso[it.id]=(peso[it.id]||0)+it.g/m*1000*(I.price||0)/1000;});
  });
  const top=Object.entries(peso).map(([id,v])=>({n:(ing(id)||{}).n||id,v}))
    .sort((a,b)=>b.v-a.v).slice(0,8);
  const totTop=top.reduce((t,x)=>t+x.v,0)||1;

  const sinPrecio=[...new Set(datos.flatMap(x=>x.sin))];
  const fam={}; recs.forEach(r=>{const k=TYPES[r.type].n.replace(/\s*\(.*\)/,'');fam[k]=(fam[k]||0)+1;});
  const tmp={}; recs.forEach(r=>{const k=temporadaN(temporadaDe(r));tmp[k]=(tmp[k]||0)+1;});

  const cel=(v,mal)=>`<td class="num${mal?' warnv':''}">${v}</td>`;
  return `<div class="page-head"><div><h1>Análisis del negocio</h1><p>El detalle de lo que el Panel enseña en titular: qué sabor te deja dinero, dónde se te va el coste, qué cifras no son de fiar y cómo tienes repartido el catálogo.</p></div>
    <div style="display:flex;gap:8px"><button class="btn sec" data-action="go" data-tab="panel">Volver al Panel</button></div></div>

  <div class="card"><h2>Rentabilidad, de peor a mejor</h2>
    <p class="hint" style="margin:0 0 10px">Coste de la bola de ${st.bolaG} g ya mantecada, con las mermas de Ajustes aplicadas. El PVP sugerido es el que cuadraría tu food cost del ${st.foodCost} %; el real sale de Ajustes › Formatos de venta.</p>
    ${conPvp.length?`<div class="cmp-wrap"><table class="t"><thead><tr><th>Sabor</th><th>Familia</th><th class="num">Mezcla ${S.settings.moneda}/kg</th><th class="num">Bola</th><th class="num">PVP sugerido</th><th class="num">PVP real</th><th class="num">Ganas</th><th class="num">Food cost</th></tr></thead>
      <tbody>${conPvp.slice().sort((a,b)=>a.e.margen-b.e.margen).map(({r,e})=>`<tr>
        <td><b>${esc(r.name)}</b>${r.enVitrina?' <span class="rc-vit">vitrina</span>':''}</td>
        <td class="small muted">${esc(TYPES[r.type].n.replace(/\s*\(.*\)/,''))}</td>
        ${cel(money(e.mezclaKg))}${cel(money(e.bola))}${cel(money(e.pvpSug))}${cel(money(e.pvp))}
        ${cel(money(e.margen),e.margen<=0)}${cel(fmt(e.foodCostReal,0)+' %',e.foodCostReal>st.foodCost)}
      </tr>`).join('')}</tbody></table></div>`
     :`<div class="empty">Ninguna receta tiene precio de venta. Ponlo en Ajustes › Formatos de venta, en el formato de una bola.</div>`}
  </div>

  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h2>Dónde se te va el dinero</h2>
      <p class="hint" style="margin:0 0 10px">Los ingredientes que más pesan en el coste de lo que tienes a la venta, por kg de mezcla.</p>
      ${top.length&&totTop>0?`<div class="mg-wrap">${top.map(x=>`<div class="mg">
         <span class="nm">${esc(x.n)}</span>
         <span class="br"><i style="width:${(x.v/top[0].v*100).toFixed(1)}%"></i></span>
         <b>${money(x.v)}</b></div>`).join('')}</div>`
       :`<div class="empty">Sin sabores en vitrina, o con todos los ingredientes a 0 ${S.settings.moneda}.</div>`}
    </div>
    <div class="card"><h2>Cifras que no son de fiar</h2>
      ${sinPrecio.length?`<p class="hint" style="margin:0 0 10px">Estos ingredientes entran en tus recetas con precio <b>0 ${S.settings.moneda}</b>. Mientras sigan así, todo coste que los incluya sale por debajo de lo real.</p>
        <div class="pill-list">${sinPrecio.slice(0,12).map(n=>`<div class="pill-row"><b>0 ${S.settings.moneda}</b><span>${esc(n)}</span></div>`).join('')}</div>
        ${sinPrecio.length>12?`<p class="small muted" style="margin:8px 0 0">y ${sinPrecio.length-12} más.</p>`:''}
        <p style="margin:10px 0 0"><button class="btn xs" data-action="go" data-tab="ingredientes">Ponerles precio</button></p>`
       :`<div class="empty">Todos los ingredientes que usas tienen precio. Los costes de arriba son reales.</div>`}
    </div>
  </div>

  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h2>Cómo tienes repartido el catálogo</h2>
      <table class="t"><thead><tr><th>Familia</th><th class="num">Recetas</th></tr></thead>
        <tbody>${Object.entries(fam).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<tr><td>${esc(k)}</td><td class="num">${v}</td></tr>`).join('')}</tbody></table>
      <table class="t" style="margin-top:12px"><thead><tr><th>Temporada de venta</th><th class="num">Recetas</th></tr></thead>
        <tbody>${Object.entries(tmp).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<tr><td>${esc(k)}</td><td class="num">${v}</td></tr>`).join('')}</tbody></table>
      <p class="hint" style="margin:10px 0 0">La temporada la marcas tú en Recetas. Si todo sigue en "Todo el año", es que aún no la has repartido.</p>
    </div>
    <div class="card"><h2>Todos los avisos <span class="h-actions"><span class="small muted">${A.length}</span></span></h2>
      ${A.length?`<div class="alertas">${A.map(x=>`<div class="al ${x.lvl}"><span class="pt"></span><div><b>${esc(x.t)}</b>${esc(x.d)}</div><button class="btn xs sec" data-action="go" data-tab="${x.tab}">Ver</button></div>`).join('')}</div>`
       :`<div class="empty">Nada que avisar.</div>`}
    </div>
  </div>`;
}

/* =====================================================================
   LO QUE EL PANEL Y EL ANALISIS MIRAN
   ---------------------------------------------------------------------
   Un solo sitio donde se decide qué es urgente y cuánto gana cada sabor,
   para que el Panel y el Análisis no puedan contar cosas distintas.
   El Panel enseña el titular; el Análisis, el detalle.
   ===================================================================== */
function economiaDe(r){
  const st=S.settings;
  const f1=st.formatos.find(f=>f.bolas===1);
  const kgFin=finishedCost(r);
  const bola=kgFin*st.bolaG/1000;
  const pvpSug=bola/(st.foodCost/100);
  const pvp=f1&&f1.precio?f1.precio:null;
  return {mezclaKg:recipeCost(r.items), litro:kgFin*kgPerLitre(r), bola,
          pvpSug, pvp, margen:pvp!=null?pvp-bola:null,
          foodCostReal:pvp?bola/pvp*100:null};
}
/* Ingredientes que entran en una receta con precio cero: mientras sigan
   así, el coste de esa receta es mentira por defecto. */
function ingsSinPrecio(r){
  return (r.items||[]).filter(it=>{const I=ing(it.id);return I&&it.g>0&&!(I.price>0);})
    .map(it=>(ing(it.id)||{}).n).filter(Boolean);
}
function fueraDeRango(r){
  /* familyChecks necesita la receta entera, no sólo su tipo: algunos
     límites se calculan sobre los ingredientes, no sobre la composición. */
  const c=compute(r.items,r.type);
  return familyChecks(r,c).filter(L=>L.st!=='ok');
}
/* Las alertas, ordenadas por urgencia. 'bad' es hoy, 'warn' es esta
   semana. Cada una sabe a qué pestaña lleva, para poder arreglarla. */
function alertas(){
  const A=[], st=S.settings;
  const hoy=hoyApp();
  const manana=mananaApp();
  S.prod.filter(p=>p.status==='plan'&&p.date<=manana).forEach(p=>{
    const r=S.recipes.find(x=>x.id===p.recipeId);
    A.push({lvl:p.date<=hoy?'bad':'warn',
      t:p.date<hoy?'Producción atrasada':p.date===hoy?'Producción para hoy':'Producción para mañana',
      d:`${fmt(p.kg)} kg de ${r?r.name:'(receta borrada)'}, con fecha ${p.date}.`, tab:'produccion'});
  });
  lowStock().slice(0,6).forEach(x=>A.push({lvl:x.stock<=0?'bad':'warn',
    t:'Falta '+x.n, d:`Tienes ${fmt(x.stock,2)} kg y la producción planificada pide ${fmt(x.need,2)} kg.`, tab:'ingredientes'}));
  S.recipes.filter(r=>r.enVitrina).forEach(r=>{
    const e=economiaDe(r);
    if(e.margen!=null&&e.margen<=0)
      A.push({rid:r.id,lvl:'bad',t:r.name+' no deja nada',d:`La bola te cuesta ${money(e.bola)} y la vendes a ${money(e.pvp)}.`,tab:'analisis'});
    else if(e.foodCostReal!=null&&e.foodCostReal>st.foodCost+8)
      A.push({rid:r.id,lvl:'warn',t:r.name+' va justo',d:`Food cost real ${fmt(e.foodCostReal,0)} %, por encima del ${st.foodCost} % que te marcaste.`,tab:'analisis'});
    const sin=ingsSinPrecio(r);
    if(sin.length) A.push({rid:r.id,lvl:'warn',t:r.name+': el coste no es real',
      d:`${sin.length} ingrediente${sin.length>1?'s':''} a 0 ${S.settings.moneda}: ${sin.slice(0,3).join(', ')}${sin.length>3?'…':''}.`,tab:'ingredientes'});
    const fr=fueraDeRango(r).filter(L=>L.st==='bad');
    if(fr.length) A.push({rid:r.id,lvl:'warn',t:r.name+' fuera de rango',
      d:`${fr.map(L=>L.n.toLowerCase()+' '+L.msg).join('; ')}.`,tab:'recetas'});
  });
  const orden={bad:0,warn:1};
  return A.sort((a,b)=>orden[a.lvl]-orden[b.lvl]);
}
function lowStock(){const need={};S.prod.filter(p=>p.status==='plan').forEach(p=>{const r=S.recipes.find(x=>x.id===p.recipeId);if(!r)return;const m=r.items.reduce((s,it)=>s+it.g,0)||1000;const mf=mermaFactor();r.items.forEach(it=>{need[it.id]=(need[it.id]||0)+it.g/m*p.kg*mf;});});
  return Object.entries(need).map(([id,n])=>({id,n:(ing(id)||{}).n||id,need:n,stock:S.stock[id]||0})).filter(x=>x.stock<x.need).sort((a,b)=>(b.need-b.stock)-(a.need-a.stock));}

/* =====================================================================
   FORMULADOR — mesa de revelado
   Izquierda: familia, sus límites y sus defectos. Centro: lienzo
   organoléptico. Derecha: histograma, PAC/POD, básicos, perillas,
   ingredientes. Cada panel se pliega con un clic y recuerda su estado.
   ===================================================================== */
function panelClosed(id,def){const m=S.settings.panels||{};return m[id]!=null?m[id]:!!def;}
/* Un bloque de texto plegado bajo un grafico: una linea que dice que hay
   dentro y el cuerpo, que se oculta con display:none -no se quita del
   DOM- para que quien lo rellena por id lo siga encontrando. */
function fold(id,rotulo,body){
  const cerrado=panelClosed(id,true);
  return `<div class="txtfold${cerrado?' closed':''}" data-f="${id}">
    <button class="tf-sum" data-action="fold" data-f="${id}"><i>${esc(rotulo)}</i><span class="chev">${cerrado?'▾':'▴'}</span></button>
    <div class="tf-body">${body}</div></div>`;
}
function pnl(id,title,body,def,cls){
  return `<div class="pnl ${cls||''} ${panelClosed(id,def)?'closed':''}" data-p="${id}"><h3>${title}<span class="asa" title="Arrastra para mover este recuadro dentro de su columna">⠿</span><span class="chev">▾</span></h3><div class="body">${body}</div></div>`;}

/* =====================================================================
   RECUADROS QUE SE MUEVEN
   ---------------------------------------------------------------------
   Cada panel lleva un asa (⠿) en su cabecera. Se arrastra y el panel
   cambia de sitio DENTRO de su columna; no salta de una columna a otra,
   porque cada columna tiene su ancho y su proposito. El orden se guarda
   en los ajustes y se vuelve a aplicar al abrir.
   El asa es un tirador aparte y no la cabecera entera: la cabecera ya
   pliega y despliega al pulsarla, y mezclar las dos cosas acaba en
   paneles que se cierran cuando querias moverlos.
   ===================================================================== */
const COLS_PANEL='.col-a,.col-v,.col-c,.col-b>.b-scroll';
const claveCol=col=>col.className.split(' ')[0];
function panelesDe(col){return [...col.children].filter(e=>e.classList&&e.classList.contains('pnl'));}
function guardarOrdenPaneles(){
  S.settings.panelOrder=S.settings.panelOrder||{};
  document.querySelectorAll(COLS_PANEL).forEach(col=>{
    S.settings.panelOrder[claveCol(col)]=panelesDe(col).map(p=>p.dataset.p).filter(Boolean);});
  save();
}
/* Reordena SIN sacar los paneles de los huecos que ya ocupaban. Con
   appendChild los mandaba al final de la columna, y en la columna de los
   graficos hay detras un bloque que no es panel -el pie con Etiqueta y
   Costo-: los paneles acababan por debajo de el y parecia que Etiqueta y
   Costo se hubieran subido solos. */
function colocarEnHuecos(col,orden){
  const actuales=panelesDe(col);if(!actuales.length)return;
  const marcas=actuales.map(p=>{const m=document.createComment('h');col.insertBefore(m,p);return m;});
  actuales.forEach(p=>p.remove());
  orden.forEach((p,i)=>{if(p&&marcas[i])col.insertBefore(p,marcas[i]);});
  marcas.forEach(m=>m.remove());
}
function aplicarOrdenPaneles(){
  const ord=S.settings.panelOrder;if(!ord)return;
  document.querySelectorAll(COLS_PANEL).forEach(col=>{
    const lista=ord[claveCol(col)];if(!lista||!lista.length)return;
    const hay=panelesDe(col);
    const orden=lista.map(id=>hay.find(x=>x.dataset.p===id)).filter(Boolean);
    hay.forEach(p=>{if(!orden.includes(p))orden.push(p);});   // los que no estaban en la lista, al final
    colocarEnHuecos(col,orden);});
}
function montarArrastrePaneles(){
  /* Con eventos de puntero y no con el arrastre nativo del navegador: el
     nativo no llega a las pantallas tactiles. El seguimiento va en la
     VENTANA y no en el asa: si la captura de puntero falla -o el panel
     se mueve bajo el dedo, que es lo que pasa aqui en cuanto cambia de
     sitio-, los pasos intermedios se perdian y el panel no llegaba a
     moverse nunca. */
  if(window._arrPanelesPuesto)return;
  window._arrPanelesPuesto=true;
  let arr=null,col=null;
  const bajoElCursor=(col,y,quien)=>{
    const otros=panelesDe(col).filter(p=>p!==quien);
    return otros.find(p=>{const r=p.getBoundingClientRect();return y<r.top+r.height/2;})||null;
  };
  addEventListener('pointerdown',e=>{
    const asa=e.target.closest&&e.target.closest('.pnl>h3>.asa');if(!asa)return;
    const pan=asa.closest('.pnl'), c=pan&&pan.parentElement;
    if(!pan||!c||!c.matches(COLS_PANEL))return;
    arr=pan;col=c;pan.classList.add('moviendo');
    e.preventDefault();e.stopPropagation();
  },true);
  addEventListener('pointermove',e=>{
    if(!arr)return;
    e.preventDefault();
    const otros=panelesDe(col).filter(p=>p!==arr);
    const tras=bajoElCursor(col,e.clientY,arr);
    if(tras)col.insertBefore(arr,tras);
    else if(otros.length)col.insertBefore(arr,otros[otros.length-1].nextSibling);
    else col.appendChild(arr);
  },true);
  const fin=()=>{if(!arr)return;arr.classList.remove('moviendo');arr=null;col=null;guardarOrdenPaneles();};
  addEventListener('pointerup',fin,true);
  addEventListener('pointercancel',fin,true);
}
/* =====================================================================
   EL FORMULADOR, EN TRES COLUMNAS CON OFICIO
   ---------------------------------------------------------------------
   A  Lo que manda.      Los tres criticos (temperatura, dureza, dulzor)
                         con sus agujas, el perfil sensorial y los avisos.
                         Es la columna que se LEE.
   B  La receta.         De que familia es, de que criterio parte, que
                         lleva y que muevo. Ingredientes y perillas van
                         LADO A LADO, y la lista se queda fija al hacer
                         scroll para poder seguir las dos a la vez.
                         Es la columna que se TOCA.
   C  Como va quedando.  Los limites de la familia, la bola con sus
                         defectos y la curva de congelacion, en ese orden.
                         Es la columna que se MIRA.
   ===================================================================== */
/* =====================================================================
   EL FORMULADOR EN CUATRO COLUMNAS
   ---------------------------------------------------------------------
   A  SETEO      lo primero que se lee: el nombre de la receta y, debajo,
                 de que tipo de helado es. Luego el boton de empezar de
                 cero, el rectangulo de los tipos de seteo (familia,
                 plantilla y criterio de autor), el perfil y los ajustes.
                 Rectangulos pequenos, uno debajo de otro.
   V  CRITICOS   los tres criticos arriba y, debajo, aspecto y diagnostico.
   B  COMPONER   los aros de composicion, fijos arriba y a lo largo, y
                 debajo los ingredientes y el resto: inclusiones, etiqueta
                 y costo. Es la unica columna que rueda.
   C  COMPROBAR  analisis y curva de congelacion.
   ===================================================================== */
function viewForm(){
  if(!cur)newVacia('crema');
  const fam=esc(TYPES[cur.type].n.replace(/\s*\(.*\)/,''));
  return `<div class="std">
    <div class="std-grid">

    <aside class="col-a">
      <div class="cs-top">
        <input class="title" id="rName" value="${esc(cur.name)}" placeholder="Nombre de la receta">
        <div class="cs-tipo" id="headSub"></div>
        <!-- Familia y Plantilla se fueron a Composicion: un preset que fija
             rangos tiene que estar donde se ven los rangos, y asi al
             elegirlo los aros marcan el limite en el mismo gesto.
             Los criterios -temporada, dulzor por region, cuerpo, textura-
             se fueron a Criticos, que es lo que gobiernan: PAC, POD y
             temperatura. Autor se retira: no aportaba. -->
        <!-- SE RETIRAN "AUTO / MANUAL" Y "CORREGIR".
              Corregir llevaba cada parametro al centro del rango de su
              familia, que es exactamente lo que ahora hace elegir la
              familia. Y el interruptor Auto/Manual perdio su razon de
              ser al existir el boton Formular: era ademas el origen de
              varios fallos -en Manual no se movia nada y parecia roto-.
              El programa trabaja siempre en manual: nada cambia de sitio
              hasta que se pulsa Formular. Quedan los dos que si hacen
              algo que nada mas hace. -->
        <div class="cs-bar">
          <button class="btn xs sec" data-action="nueva" title="Hoja en blanco: sin ningún ingrediente. Sólo se conserva la familia.">Nueva</button>
          <button class="btn xs" data-action="save">Guardar</button>
        </div>
      </div>
      ${pnl('aspecto','Aspecto<em id="crystalLbl"></em>',
        `<div class="scoop-wrap" id="scoop"></div>
         <div class="scoop-tags" id="scoopTags"></div>`)}
      ${pnl('perfil','Perfil<em id="matchVal"></em>',`<div class="radar-wrap" id="radar"></div>`)}
      ${pnl('proceso','Proceso<em id="procSub"></em>',`<div id="procBox"></div>`,true)}
    </aside>

    <aside class="col-v">
      <!-- CRITICOS, PANEL COMO LOS DEMAS: se pliega por su cabecera y se
           mueve por su asa. Antes era una cabecera fija de columna y era
           el unico recuadro que no se podia ni plegar ni mover. -->
      <!-- COMPONER (11 dic): lo que se decide primero, en el orden en que
           se decide -familia, plantilla y tus ajustes-, arriba de la
           tercera columna. Composicion queda solo con sus aros. -->
      ${pnl('componer','<span class="pt">Componer</span><em>familia · plantilla · tus ajustes</em>',
        `<div class="cmp-campos comp-campos">
           <label><span title="La regla con la que se mide la receta: fija los rangos que marcan los aros">Familia</span><select id="famSel">${famOptionsHTML()}</select></label>
           <label><span title="Carga una receta entera ya pesada">Plantilla</span><select id="tplSel">${tplOptionsHTML()}</select></label>
           <label class="aj-fila"><span title="Servicio, temporada, dulzor, cuerpo y textura: el botón no los cambia">Ajustes</span><button type="button" class="aj-btn" id="ajBtn" onclick="ajAbrir(event)"><span id="ajResumen">${resumenAjustes()}</span></button></label>
           <div class="aj-pop" id="ajPop">
             <div class="crits ct-pre" data-modo="sel" data-crit="servicio,temporada,clima,cuerpo,textura"></div>
           </div>
         </div>`)}
      ${pnl('criticos','<span class="pt">Críticos</span><em>temperatura · dureza · dulzor</em>',
        `<div class="gauges" id="gauges"></div>`)}
      <!-- AJUSTES, EN SU PROPIO RECUADRO.
           Vivia pegado dentro del marco de Criticos, como si fuera parte
           de los tres numeros que se miran. Son otra cosa: atajos que
           empujan el PAC, el POD y la temperatura. Recuadro aparte.
           Dentro va tambien el ajuste de servicio -Soft, Vitrina,
           Vitrina fria, Tarrina-, que antes repetia abajo la temperatura
           que ya fija la barra TEMP de arriba. -->
      ${pnl('diagnostico','<span class="pt">Diagnóstico</span><em id="suggCount"></em>',
        `<div class="adv" id="sugg"></div>
         <div class="defx" id="defx"></div>`)}
    </aside>

    <section class="col-b">
      <div class="b-top">
        ${pnl('rings','Composición<em>del mix, en % sobre la mezcla</em>',
          `<div class="cmp-set">
             <div class="cmp-accion">
               <button class="formular" data-action="formular"
                 title="Reparte los gramos de los ingredientes que hay en la receta hasta cumplir los objetivos: grasa, sólidos, azúcares, PAC y POD.">⚙ AUTOFORMULAR<em>calcula la mejor receta con estos ingredientes</em></button>
           <!-- LO QUE FALTA PARA EL KILO, DONDE SE MIRA SI LA FORMULA
                ESTA COMPLETA. Vivia pegado al peso del lote, en la mesa;
                pero la pregunta "¿me falta algo?" se hace mirando la
                composicion, no la bascula. Esta aqui y SOLO aqui: dos
                mandos para lo mismo en dos sitios es lo que complica la
                decision. -->
               <div class="cmp-libre"><button class="esc-libre" data-action="libre"></button><em id="cmpLoteT"></em></div>
             </div>
           </div>
           <div class="rings" id="rings"></div>`)}
      </div>
      <div class="b-scroll">
      ${pnl('mesa','<span title="Una casilla por categoría, en el orden en que se piensa un helado.&#10;Unidades: composición en % del mix · ingredientes en g por kilo · PAC y POD en puntos por kg.&#10;En la barra de cada perilla: verde el rango de la familia, violeta su límite duro, azul lo que la receta da, blanco lo que pides y rosa lo que propone el preset cargado.&#10;Pulsa el nombre de una casilla para plegar su lista; el ＋ añade un ingrediente.">Ingredientes</span><em id="famTit2">'+fam+'</em>',
        `<div class="mesa-top">
           <div class="escala" id="escala"></div>
         </div>
         <!-- LA LEYENDA, EN UNA LINEA.
              Antes eran cuatro muestras de color y TRES PARRAFOS de
              instrucciones, a 8,5 px, ocupando sitio encima de la mesa
              cada vez que la abrias. Si una herramienta necesita tres
              parrafos para explicarse, el problema no es que falte texto.
              Lo que de verdad hace falta a la vista es saber que
              significa cada color; lo demas son gestos que se descubren
              probando, y que ya estan en el globo de cada control.
              Queda la clave de color -legible- y el resto detras de un
              boton, para quien lo pida y solo la primera vez. -->
         <div class="mesa-ley">
           <!-- El rotulo AUTO/MANUAL se retira con su interruptor: ya no
                hay dos modos que distinguir. -->
           <span><i class="ly-zn"></i>la familia permite</span>
           <span><i class="ly-ach"></i>la receta da</span>
           <span><i class="ly-pre"></i>el preset propone</span>
           <span><i class="ly-lmk"></i>límite duro</span>
           <button class="ly-mas" data-action="ley-mas" title="Cómo se usan las perillas">${ui.leyAbierto?'× cerrar':'¿cómo se usa?'}</button>
           ${ui.leyAbierto?`<div class="ly-txt">
             <p><b>Para pedir otra cifra:</b> arrastrá el tirador, usá − y +, o escribila en el recuadro. Doble clic en la barra la lleva al centro del rango. Sus ingredientes suben y bajan en proporción.</p>
             <p><b>🔒</b> la receta persigue esa cifra mientras movés lo demás · <b>🔗</b> el reparto entre sus ingredientes no se toca.</p>
           </div>`:''}
         </div>
         <div id="facil"></div>
         <div id="knobs" hidden></div>
         <div class="mesa-pie">
           <div class="chg" id="changes"></div>
           <div class="lote-min">Lote <b id="batchLbl">${fmt(ui.batchKg,1)} kg</b><span id="batchInfo"></span>
             <button class="btn sm pr-hoja" data-action="print-ficha" title="Imprime o guarda en PDF la ficha con la hoja de pesada de este lote">🖨 Hoja de pesada</button></div>
         </div>`,false,'glass')}

      <div class="pie">
        ${pnl('legal','Etiqueta y conformidad<em id="legalName"></em>',`<div id="legalBox"></div>`,true,'glass')}
        ${pnl('extras','Inclusiones y variegatos<em id="extrasTot"></em>',
          `<div class="ing-std" id="extraList"></div>
           <div style="display:flex;gap:6px;margin-top:9px"><select id="addExtra" style="flex:1;min-width:0">${extraOptionsHTML()}</select><button class="btn sec sm" data-action="add-extra">＋</button></div>
           <p class="hint" style="margin-top:7px">Van sobre el helado ya mantecado: no entran en el balance del mix, pero sí en el coste, el peso y la etiqueta.</p>`,true,'glass')}
        ${pnl('costo','Costo',`<div id="cost"></div>`,true,'glass')}
      </div>
      </div>
    </section>

    <!-- LOS DOS GRAFICOS, SIEMPRE ENTEROS.
         De los 1094 px que pedia esta columna los dos SVG son 315; el
         resto eran los textos de debajo (505 px), y por eso el segundo
         grafico quedaba cortado. Los textos pasan a un plegable: el
         dibujo se ve siempre completo y la lectura se abre si la pides.
         Van con display:none y no se quitan del DOM, porque refreshAll
         los rellena por id aunque esten cerrados. -->
    <aside class="col-c">
      ${pnl('analisis','Análisis<em id="viscLbl"></em>',
        `<div id="hardChart"></div>${fold('anatxt','Ventana de servicio y lectura',
          `<div id="ventanaBox"></div><div id="analysis"></div>`)}`)}
      ${pnl('curva','Modos de falla<em>dureza y cuerpo</em>',
        `<div id="chart"></div>${fold('curvatxt','Qué dice la curva',
          `<div id="diagBox"></div><div id="curveRead"></div>`)}`)}
    </aside>

  </div></div>`;
}

function ingOptionsHTML(){const cats={};ings().forEach(i=>{(cats[i.cat]=cats[i.cat]||[]).push(i);});
  return Object.entries(cats).map(([c,arr])=>`<optgroup label="${esc(c)}">${arr.sort((a,b)=>a.n.localeCompare(b.n)).map(i=>`<option value="${i.id}">${esc(i.n)}</option>`).join('')}</optgroup>`).join('');}
/* =====================================================================
   LOS TRES PRESETS DE LA CABECERA
   ---------------------------------------------------------------------
   Familia, plantilla y autor son tres formas de arrancar la misma
   receta: la familia fija los rangos, la plantilla trae una receta
   entera ya pesada y el autor mueve los objetivos a las cifras que ese
   autor publica. Estaban en cuatro plegables distintos de la columna de
   la izquierda, y para elegir uno habia que abrir el plegable, leer una
   lista de botones y cerrarlo. Ahora son tres desplegables en la linea
   del nombre, que es donde se mira al empezar.
   ===================================================================== */
/* Las tres listas van en nombres pelados: sin icono delante y sin la
   coletilla que repetia lo que el nombre ya dice. Lo que no cabe en el
   nombre vive en el tooltip de cada linea, que no ocupa alto.
   La primera linea de las tres es la de "sin elegir". En familia esa
   linea existe por uniformidad pero no se puede dejar puesta: la familia
   es la regla con la que se mide la receta y sin ella no hay rangos. */
/* Vuelve TODO a cero, no solo los ingredientes: tambien los objetivos,
   los criterios, el Brix de cada lote, los ajustes de proceso de la
   receta y el estado del resolvedor. Media limpieza deja restos que
   despues no se entiende de donde salen. */
/* UNA SOLA PUERTA PARA EMPEZAR.
   Habia cuatro: "Nueva receta" en el Panel, "Nueva" en el formulador,
   "Empezar de cero" DENTRO del desplegable de familia, y la plantilla.
   La tercera era lo peor de todas: la primera opcion de un selector que
   pregunta "de que familia es esto" era una ACCION, no una familia.
   Y dejaba la receta en un medio estado -famLibre- en el que los aros no
   marcaban limite pero las perillas si, asi que la pantalla se medi­a
   contra una familia que el desplegable decia no haber elegido.
   Ahora una receta SIEMPRE tiene familia -es la regla con la que se la
   mide, no un preset- y empezar de cero es el boton "Nueva", que ya
   estaba al lado y ya decia lo que hace. */
function empezarDeCero(){
  newVacia(cur&&cur.type);
  render();
  toast('Hoja en blanco: sin ingredientes, sin objetivos y sin preajustes. La familia se mantiene porque es la regla con la que se mide.');
}
function famOptionsHTML(){
  /* Solo familias. La opcion "Empezar de cero" que vivia aqui se fue al
     boton "Nueva", que es donde va una accion. */
  return Object.entries(TYPES).map(([k,t])=>
    `<option value="${k}"${k===cur.type?' selected':''} title="${esc(t.key||'')}">${esc(t.n.replace(/\s*\(.*\)/,''))}</option>`).join('');
}
function tplOptionsHTML(){
  /* Solo las plantillas de la familia elegida. Si has dicho "helado de
     chocolate", ofrecerte un sorbete de limon es ruido: la familia ya
     declaro contra que se mide la receta. */
  const lista=TEMPLATES.filter(t=>t.type===cur.type);
  /* La plantilla cargada se queda MARCADA. Antes el desplegable volvia
     solo a "sin plantilla" en cuanto render() lo rehacia, y no habia
     forma de saber de donde habia salido la receta que tenias delante.
     El dato ya estaba guardado en cur.tplRef; solo faltaba enseñarlo. */
  const act=(cur&&cur.tplRef&&cur.tplRef.id)||'';
  const vacia=lista.length?'— sin plantilla —':'— esta familia no trae plantillas —';
  return `<option value=""${act?'':' selected'}>${vacia}</option>`+
    lista.map(t=>`<option value="${t.id}"${t.id===act?' selected':''}>${esc(t.n)}</option>`).join('');
}
function metodoOptionsHTML(){
  const act=metodoActivo(), fam=familiaLibro(), dela=metodosDeFamilia(fam);
  const base=dela.filter(m=>m.base);
  const vistas=new Set(), alt=[];
  dela.filter(m=>!m.base).forEach(m=>{
    if(m.escala){ if(vistas.has(m.escala))return; vistas.add(m.escala); alt.push({esc:m.escala,m}); }
    else alt.push({m});
  });
  const op=x=>{
    if(x.esc){const E=ESCALAS[x.esc];const dentro=escalaIds(x.esc).includes(act);
      return `<option value="esc:${x.esc}" ${dentro?'selected':''} title="${esc(E.ojo||'')}">${esc(E.autor)}: ${esc(E.n)}</option>`;}
    const m=x.m||x;
    return `<option value="${m.id}" ${act===m.id?'selected':''} title="${esc(m.autor+' — '+m.obra+'. '+(m.propone||''))}">${esc(m.autor)}: ${esc(m.n)}</option>`;
  };
  return `<option value="" ${act?'':'selected'}>— sin autor —</option>`+
    (base.length?`<optgroup label="Base publicada">${base.map(m=>op({m})).join('')}</optgroup>`:'')+
    (alt.length?`<optgroup label="Otros criterios">${alt.map(op).join('')}</optgroup>`:'');
}
/* =====================================================================
   LOS MANDOS DEL PERFIL
   ---------------------------------------------------------------------
   Las seis sensaciones con su bajar y su subir, las seis a la vez. Antes
   solo salia la que acertaras a pulsar en un eje del radar, y en modo
   Manual los botones no hacian nada: avisaban de que cambiaras de modo.
   Pulsar "subir" es pedir el cambio, asi que ahora se hace y se
   recalcula la receta, se este en el modo que se este.
   ===================================================================== */
/* Una linea por sensacion: nombre, cifra contra su referencia, los dos
   botones y debajo la barra. Lo que gobierna cada una se lee en el
   tooltip, que es donde no ocupa alto. */
function perfilMandosHTML(s){
  /* Sin parrafo de ayuda: lo que hacen esta en el titulo del panel y en
     el tooltip de cada fila, y aqui cada linea de texto es una fila de
     las seis que se queda fuera de la pantalla. */
  return SENSES.map(x=>{
     const got=s.got[x.k], tgt=s.tgt[x.k], d=got-tgt;
     const st=Math.abs(d)<10?'ok':Math.abs(d)<26?'warn':'bad';
     return `<div class="pm" data-k="${x.k}" title="${esc(x.n+': '+x.d)}">
       <div class="pm-hd"><b>${esc(x.n)}</b><span class="${st}">${fmt0(got)}<em>/${fmt0(tgt)}</em></span>
         <button data-action="sense" data-k="${x.k}" data-d="-1" title="Bajar ${esc(x.n.toLowerCase())}">−</button>
         <button data-action="sense" data-k="${x.k}" data-d="1" title="Subir ${esc(x.n.toLowerCase())}">+</button></div>
       <div class="pm-bar"><i style="width:${clamp(got,0,100).toFixed(0)}%"></i><s style="left:${clamp(tgt,0,100).toFixed(0)}%"></s></div></div>`;}).join('');
}
function extraOptionsHTML(){const list=ings().filter(i=>i.role==='inclusion').sort((a,b)=>a.n.localeCompare(b.n));
  return list.map(i=>`<option value="${i.id}">${esc(i.n)}</option>`).join('');}
function extraListHTML(){
  const ex=extrasOf(cur);
  if(!ex.length)return '<p class="hint">Sin inclusiones.</p>';
  const m=cur.items.reduce((s,it)=>s+it.g,0)||1000;
  return ex.map((e,i)=>{const I=ing(e.id)||{n:e.id};
    return `<div class="r" data-x="${i}"><div class="n" title="${esc(I.n)}">${esc(I.n)}<small></small></div>
      <input type="number" step="5" min="0" value="${e.g}" data-x="${i}">
      <span class="p">${fmt(e.g/m*100)}%</span>
      <button class="x" data-action="del-extra" data-i="${i}" title="Quitar">×</button></div>`;}).join('');}

/* =====================================================================
   PRESETS DE AUTOR EN EL FORMULADOR
   ---------------------------------------------------------------------
   Un preset hace dos cosas. Primero mueve los Básicos al perfil del
   autor (temperatura de servicio, dulzor por región, cuerpo, textura).
   Segundo, y esto es lo que lo ata de verdad a la receta: las cifras
   que ese autor publica se meten como objetivo de las perillas que
   gobiernan esa familia de helado.
   Sólo se tocan las perillas que la familia ya gobierna. Los sólidos
   totales, por ejemplo, son consecuencia de grasa, lácteos y azúcares
   en una crema, así que fijarlos además sería pedirle al balanceador
   dos cosas a la vez. En sorbete sí se gobiernan, y ahí sí se aplican.
   Lo que escribas a mano en Básicos sigue mandando sobre el preset.
   ===================================================================== */
function metodoActivo(){ return (cur&&cur.metodo)||''; }
/* Las ocho familias del programa, repartidas en las dos de los libros */
const FAM_LIBRO={crema:'Crema',chocolate:'Crema',frutosecos:'Crema',yogur:'Crema',vegano:'Crema',
                 sorbete:'Sorbete',citrico:'Sorbete',paleta:'Sorbete'};
function familiaLibro(type){ return FAM_LIBRO[type||(cur&&cur.type)]||'Crema'; }
function metodosDeFamilia(fam){ return METODOS.filter(m=>m.familia===fam); }
/* --------------------------------------------------------------------
   Escalas acopladas.
   Carpigiani no publica cuatro criterios distintos sino uno solo: una
   escala donde al subir la grasa bajan los magros y el azúcar. Tenerla
   como cuatro botones obligaba a elegir la banda a ojo. Ahora es un
   botón que mira la grasa que ya tiene la receta y entra por la banda
   que le toca. Las cuatro siguen separadas en la tabla comparativa,
   porque ahí lo que se compara es precisamente la escala entera.
   -------------------------------------------------------------------- */
const ESCALAS={carp:{autor:'Carpigiani',n:'Escala por grasa',
  ojo:'Elige banda sola, según la grasa que tenga la receta en ese momento.'}};
function escalaIds(e){ return METODOS.filter(m=>m.escala===e).map(m=>m.id); }
function bandaDeEscala(e,grasa){
  const bs=METODOS.filter(m=>m.escala===e);
  if(!bs.length) return null;
  const dentro=bs.find(m=>{const g=m.rangos&&m.rangos.grasa; return g&&grasa>=g[0]&&grasa<=g[1];});
  if(dentro) return dentro;
  /* fuera de la escala: la banda cuyo centro quede más cerca */
  return bs.slice().sort((a,b)=>Math.abs(valorDeRango(a.rangos.grasa)-grasa)-Math.abs(valorDeRango(b.rangos.grasa)-grasa))[0];
}
/* Rango publicado -> valor objetivo. Acepta [a,b], [a,null], [null,b] o un
   número suelto, para los autores que dan un punto y no una horquilla. */
function valorDeRango(rg){
  if(rg==null) return null;
  if(typeof rg==='number') return rg;
  if(!Array.isArray(rg)) return null;
  const a=rg[0], b=rg[1];
  if(a!=null&&b!=null) return (a+b)/2;
  return a!=null?a:(b!=null?b:null);
}
/* Qué perillas mueve un preset sobre la receta abierta. Devuelve
   {perilla: valor} sólo de las que esa familia de helado gobierna. */
const META_KNOB={grasa:'fat',azucares:'sugars',st:'solids',magros:'msnf'};
/* La grasa que publica un autor para una crema es la de una base blanca.
   En un chocolate la cobertura, en un pistacho la pasta y en un vegano la
   grasa de coco ya traen la suya: pedirles el 6 % del autor obliga al
   balanceador a quitar hasta la ultima gota de nata, y la avellana salia
   con 7,5 % de grasa cuando su propia familia pide del 10 al 14. En esas
   tres familias el preset sigue mandando en todo lo demas -temperatura,
   dulzor, cuerpo, textura y azucares- pero la grasa la manda la familia. */
const GRASA_PROPIA=['chocolate','frutosecos','vegano'];
function metasDeMetodo(m,type){
  if(!m) return null;
  const tipo=type||(cur&&cur.type)||'crema';
  const T=TYPES[tipo]; if(!T) return null;
  const out={};
  Object.entries(META_KNOB).forEach(([campo,k])=>{
    if(!T.locks.includes(k)) return;
    if(k==='fat'&&GRASA_PROPIA.includes(tipo)) return;
    const rg=(m.rangos&&m.rangos[campo]!=null)?m.rangos[campo]:(m.extra&&m.extra[campo]);
    /* Los sólidos totales sólo se fijan si el autor da un punto o una
       horquilla estrecha. Cuando publica algo como 30-45 % no está dando
       un objetivo, está describiendo el sobre donde cae la suma de grasa,
       azúcares y lácteos: tomar su punto medio sería inventar una cifra. */
    if(campo==='st'&&Array.isArray(rg)&&rg[0]!=null&&rg[1]!=null&&(rg[1]-rg[0])>6) return;
    const v=valorDeRango(rg); if(v==null) return;
    const kb=KNOBS.find(x=>x.k===k); if(!kb) return;
    out[k]=Math.round(clamp(v,kb.min,kb.max)*10)/10;
  });
  return Object.keys(out).length?out:null;
}
const META_NOMBRE={fat:'grasa',msnf:'sólidos lácteos',sugars:'azúcares',solids:'sólidos totales'};
function metasTexto(metas){
  if(!metas) return '';
  return Object.entries(metas).map(([k,v])=>(META_NOMBRE[k]||k)+' '+fmt(v,1)+' %').join(' · ');
}
/* Lo que el preset deja fijado, contando la temperatura de servicio y el
   aire, que no son perillas del balanceador pero sí cambian la receta. */
function metodoResumen(m){
  if(!m) return '';
  const partes=[];
  const sv=(m.perfil||{}).servicio;
  if(sv){ const o=critOpt('servicio',sv); if(o&&o.temp!=null) partes.push('servir a '+o.temp+' °C'); }
  const t=metasTexto(metasDeMetodo(m)); if(t) partes.push(t);
  const ov=valorDeRango(m.rangos&&m.rangos.overrun);
  if(ov!=null) partes.push('aire '+Math.round(ov)+' %');
  return partes.join(' · ');
}
function metodosHTML(){
  const act=metodoActivo();
  const fam=familiaLibro();
  const dela=metodosDeFamilia(fam);
  const chip=m=>`<button class="btn xs ${act===m.id?'':'sec'}" data-action="metodo" data-id="${m.id}" title="${esc(m.autor)} — ${esc(m.obra)}">${m.base?'★ ':''}${esc(m.autor.split(' ').slice(-1)[0])}: ${esc(m.n)}</button>`;
  const chipEsc=(e,m0)=>{const E=ESCALAS[e];const dentro=escalaIds(e).includes(act);
    return `<button class="btn xs ${dentro?'':'sec'}" data-action="metodo" data-id="esc:${e}" title="${esc(E.ojo)}">${esc(E.autor)}: ${esc(E.n)}</button>`;};
  const base=dela.filter(m=>m.base);
  const vistas=new Set(), alt=[];
  dela.filter(m=>!m.base).forEach(m=>{
    if(m.escala){ if(vistas.has(m.escala))return; vistas.add(m.escala); alt.push({esc:m.escala,m}); }
    else alt.push({m});
  });
  const pinta=x=>x.esc?chipEsc(x.esc,x.m):chip(x.m);
  const chips=`<p class="small muted" style="margin:0 0 5px">Criterios publicados para <b>${esc(fam.toLowerCase())}</b>, la familia de esta receta. Al cambiar de familia cambian los presets.</p>
    ${base.length?`<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:5px"><span class="small muted" style="min-width:58px">Base</span>${base.map(chip).join('')}</div>`:''}
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span class="small muted" style="min-width:58px">Cambiar a</span>${alt.map(pinta).join('')}</div>`;
  const m=METODOS.find(x=>x.id===act);
  const resumen=metodoResumen(m);
  const det=m?`<div class="card" style="margin-top:9px;padding:10px 12px">
      <div class="small"><b>${esc(m.autor)}</b> · <i>${esc(m.obra)}</i>${m.anio?' ('+m.anio+')':''} · ${esc(m.fuente)}</div>
      <p style="margin:7px 0 4px"><b>Qué propone.</b> ${esc(m.propone)}</p>
      <p style="margin:0 0 4px"><b>Por qué.</b> ${esc(m.porque)}</p>
      ${m.ojo?`<p class="small muted" style="margin:0 0 4px"><b>Ojo:</b> ${esc(m.ojo)}</p>`:''}
      <p class="small" style="margin:0;color:var(--ok,#18c964)">${resumen?`<b>Fija en la receta:</b> ${esc(resumen)}. El resto lo deja como esté.`:'No publica cifras: sólo mueve los Básicos (dulzor, cuerpo y textura).'}</p>
    </div>`:`<p class="hint" style="margin:8px 0 0">Aplica el criterio de un autor sobre la receta abierta. No toca los gramos: mueve los objetivos de los ejes, como un preset de revelado. Puedes seguir ajustando a mano después.</p>`;
  return `${chips}${act?`<div style="margin-top:6px"><button class="btn xs sec" data-action="metodo" data-id="">Volver a la base</button></div>`:''}${det}`;
}
function aplicarMetodo(id){
  const bse=metodosDeFamilia(familiaLibro()).find(x=>x.base);
  if(!id && bse){ id=bse.id; }
  let aviso='';
  if(id&&id.indexOf('esc:')===0){
    const e=id.slice(4), g=compute(cur.items).fat;
    const b=bandaDeEscala(e,g); if(!b)return;
    id=b.id; aviso=' (por tu '+fmt(g,1)+' % de grasa)';
  }
  if(!id){ cur.metodo=''; toast('Preset quitado.'); }
  else{
    const m=METODOS.find(x=>x.id===id); if(!m)return;
    cur.metodo=id;
    cur.profile=Object.assign({},DEFAULT_PROFILE,cur.profile||{},m.perfil);
    const ov=valorDeRango(m.rangos&&m.rangos.overrun);
    if(ov!=null) S.settings.overrun=Math.round(ov);
    applyProfile();
    const res=metodoResumen(m);
    toast(m.autor+': '+m.n+aviso+(res?' — '+res:' aplicado.'));
  }
  save(); render();
}

/* =====================================================================
   LOS CRITERIOS, REPARTIDOS
   ---------------------------------------------------------------------
   Antes los seis vivían juntos en un panel llamado Básicos. Al revisarlo
   se vio que cinco de los seis son atajos sobre mandos que ya tienes a la
   vista: la temperatura la mueve la aguja TEMP, el dulzor la aguja POD,
   la textura la aguja PAC, y cuerpo y temporada mueven perillas que están
   ahí al lado. El único que hace algo que no hace ningún otro mando es
   'base', porque cambia un ingrediente.
   Así que cada uno se fue a vivir con su mando:
     servicio                        con las agujas de Críticos
     base                            con la lista de Ingredientes
     temporada, clima, cuerpo, tex.  en un plegable de atajos, cerrado
   Los atajos no se tiran porque hacen algo que una perilla sola no puede:
   mueven varias a la vez de forma coherente y tienen nombre — "Nórdico:
   seco, poco dulce" enseña algo que un POD de 142 no dice.
   ===================================================================== */
function criteriaHTML(claves,modo){
  const pr=Object.assign({},DEFAULT_PROFILE,cur.profile||{});pr.base=detectBase();cur.profile=pr;
  cur.manual=Object.assign(manualDefaults(),cur.manual||{});
  const lista=claves&&claves.length?CRITERIA.filter(c=>claves.includes(c.k)):CRITERIA;
  /* LOS CUATRO ATAJOS, PLEGADOS EN UNA LÍNEA.
     Temporada, dulzor, cuerpo y textura ocupaban 102 px con el nombre
     encima de cada lista: cuatro rótulos y cuatro listas para algo que
     casi nunca se toca, justo debajo de Críticos, que es lo que sí se
     mira. Ahora son UNA línea que dice en qué están -"Entretiempo ·
     Italiano · Equilibrado · Media"- y se despliega al pulsarla. No se
     achica ninguna letra: se esconde lo que no estás usando. */
  if(modo==='sel'){
    /* SIN LINEA DE RESUMEN. Ajustes ya es un panel con su cabecera y su
       galon: la linea "AJUSTES · Vitrina · Entretiempo..." repetia el
       titulo y se comia un renglon entero para plegar algo que el panel
       ya pliega. El resumen se pone en el subtitulo de la cabecera, que
       estaba vacio, y aqui van directamente las listas. */
    const resumen=lista.map(c=>{const v=pr[c.k];
      if(v==='manual')return 'Manual';
      const o=c.opts.find(x=>x.v===v);return o?o.l:'—';}).join(' · ');
    const em=document.querySelector('.pnl[data-p="ajustes"]>h3>em');
    if(em)em.textContent=resumen;
    return `<div class="ctp-body">${lista.map(critoSelHTML).join('')}</div>`;
  }
  const open=S.settings.basics||{};
  return lista.map(c=>{const man=pr[c.k]==='manual';
    let sel=man?'Manual':critOpt(c.k,pr[c.k]).l;
    if(man&&c.k==='temporada'){const t=Math.round(cur.manual.temporada||0);
      sel=t===0?'Neutro':`${t>0?'Verano':'Invierno'} ${Math.abs(t)} %`;}
    const closed=open[c.k]!=null?open[c.k]:true;
    return `<div class="bx ${closed?'closed':''}" data-b="${c.k}">
      <h4 data-action="bx"><span class="bn">${c.n}</span><span class="cur ${man?'man':''}">${esc(sel)}</span><span class="chev">▾</span></h4>
      <div class="bbody"><div class="chips">
        ${c.opts.map(o=>`<button class="${pr[c.k]===o.v?'on':''}" data-action="crit" data-k="${c.k}" data-v="${o.v}" title="${esc(o.d||'')}">${o.l}${o.d?`<small>${o.d}</small>`:''}</button>`).join('')}
        <button class="man ${man?'on':''}" data-action="crit" data-k="${c.k}" data-v="manual" title="Ajustarlo libremente">Manual</button>
      </div>${man?manCtrlHTML(c):''}</div></div>`;}).join('');}
/* =====================================================================
   UN CRITERIO, UNA LISTA DESPLEGABLE
   ---------------------------------------------------------------------
   En la columna del seteo los criterios ya no son un plegable con una
   parrilla de botones dentro: son el MISMO desplegable que familia,
   plantilla y autor, con el nombre en su pista y la lista al lado. Para
   cambiar uno se abre la lista y se elige; no hay que abrir un plegable,
   leer seis botones y volver a cerrarlo.
   La lista va en nombres pelados, sin icono y sin la coletilla que
   explicaba cada opcion: lo que hace cada una se lee al posarse encima.
   Arriba de todo, SIEMPRE, la linea en blanco: dejar un criterio sin
   elegir es una respuesta valida y quiere decir "la referencia de esta
   familia, sin desplazar nada".
   ===================================================================== */
function critoSelHTML(c){
  const pr=cur.profile, v=pr[c.k], man=v==='manual';
  const puesto=c.opts.some(o=>o.v===v)||man;
  /* La fila y su ficha de Manual van envueltas juntas: son UNA casilla de
     la rejilla de dos. Sueltas, la ficha ocupaba las dos columnas y
     dejaba vacio el medio hueco de al lado de su propia fila. */
  return `<div class="cs-cri">`
    +`<label><span title="${esc(c.n)}">${esc(c.s||c.n)}</span>`
    +`<select data-crit-sel="${c.k}">`
    +`<option value="" ${puesto?'':'selected'}>— sin elegir —</option>`
    +c.opts.map(o=>`<option value="${o.v}" ${v===o.v?'selected':''} title="${esc(o.d||'')}">${esc(o.l)}</option>`).join('')
    +`<option value="manual" ${man?'selected':''}>Manual</option>`
    +`</select></label>`
    +(man?manCtrlHTML(c):'')
    +`</div>`;
}
/* Hay tres contenedores de criterios repartidos por la pantalla. Este es
   el único sitio que los repinta, para que no puedan descuadrarse.
   El de la columna del seteo pide la forma de lista desplegable; los
   otros dos siguen con sus botones. */
function pintarCriterios(){
  document.querySelectorAll('.crits').forEach(el=>{
    el.innerHTML=criteriaHTML((el.dataset.crit||'').split(',').filter(Boolean),el.dataset.modo);
    el.dataset.base=detectBase();
  });
}
function manCtrlHTML(c){const M=cur.manual;
  const num=(k,v,step,unit,lbl,min,max)=>`<label class="mi"><input type="number" data-man="${k}" value="${v}" step="${step}" min="${min}" max="${max}"><span>${unit}</span><em>${lbl}</em></label>`;
  switch(c.man){
    case 'ing':return `<div class="manbox"><label class="mi wide"><select data-man="baseId">${baseOptions().map(i=>`<option value="${i.id}" ${i.id===M.baseId?'selected':''}>${esc(i.n)}</option>`).join('')}</select><em>líquido base exacto</em></label></div>`;
    case 'temp':return `<div class="manbox">${num('temp',M.temp,0.5,'°C','temperatura de servicio',-30,-2)}</div>`;
    case 'pod':return `<div class="manbox">${num('pod',M.pod,1,'POD','dulzor objetivo',80,320)}</div>`;
    case 'fat':return `<div class="manbox">${num('fat',M.fat,0.1,'%','grasa objetivo',0,20)}${num('ov',M.ov,1,'%','aire (overrun)',0,150)}</div>`;
    case 'pac':return `<div class="manbox">${num('pac',M.pac,1,'PAC','dureza objetivo',150,420)}</div>`;
    /* En media columna no cabe un parrafo: lo que hace la barra se lee al
       posarse encima, y debajo solo quedan los dos extremos y la cifra. */
    case 'temporada':return `<div class="manbox tempo" title="Derecha, verano: más dulzor y menos grasa. Izquierda, invierno: más untuoso y menos dulce."><input type="range" data-man="temporada" min="-100" max="100" step="5" value="${M.temporada||0}">
      <div class="tempo-sc"><span>invierno</span><b>${(M.temporada||0)>0?'+':''}${Math.round(M.temporada||0)}</b><span>verano</span></div></div>`;
    default:return '';}
}
function limitsHTML(cur,c){
  return familyChecks(cur,c).map(L=>{
    const lo=L.min!=null?L.min:0, hi=L.max!=null?L.max:L.min*2.2;
    const span=Math.max(hi*1.35,L.v*1.1,0.001);
    const p=v=>clamp(v/span*100,0,100);
    return `<div class="row ${L.st}" data-action="lim" data-k="${L.k}"><div class="top"><b>${esc(L.n)}</b><span>${esc(L.msg)}</span></div>
      <div class="bar"><i style="left:${p(lo)}%;width:${Math.max(p(hi)-p(lo),2)}%"></i><u style="left:${p(L.v)}%"></u></div>
      <div class="why">${esc(L.why)}</div></div>`;}).join('');
}
/* Los defectos de la familia, puestos encima de la bola y mirados contra
   la receta que hay abierta. Un defecto con predicado se enciende cuando
   los numeros de hoy lo hacen probable; uno sin predicado es de proceso y
   se queda apagado, porque depende de como trabajes, no de la formula. */
function defectosEstado(c){
  const T=TYPES[cur.type];
  const ov=S.settings.overrun, rg=pacRangeFor(cur.type,cur.temp);
  return (T.issues||[]).map(i=>{
    let riesgo=false;
    if(i.r){ try{ riesgo=!!i.r(c,ov,cur.temp,rg); }catch(_){ riesgo=false; } }
    return {...i, riesgo, proceso:!i.r};
  });
}
/* Por defecto solo se enseñan los defectos que la receta de hoy está
   cocinando de verdad. Los demás son una lista de referencia que ocupaba
   media columna para no decir nada, así que van detrás de un "+N" y se
   despliegan si los pides. */
function defectosHTML(c){
  const lista=defectosEstado(c);
  const n=lista.filter(x=>x.riesgo).length;
  const todos=!!ui.defxAll;
  const orden=lista.slice().sort((a,b)=>(b.riesgo?1:0)-(a.riesgo?1:0)||(a.proceso?1:0)-(b.proceso?1:0));
  const ver=todos?orden:orden.filter(x=>x.riesgo);
  const ocultos=orden.length-ver.length;
  const cab=`<div class="hd"><span>Defectos típicos</span>
     <b class="${n?'hay':''}">${n?n+' en riesgo':'ninguno en riesgo'}</b></div>`;
  const fichas=ver.map(i=>`<details class="${i.riesgo?'riesgo':''}${i.proceso?' proceso':''}" title="${i.proceso?'Depende del proceso, no de los números':''}">
      <summary>${esc(i.n)}</summary>
      <div class="d"><b>Se nota así</b>${esc(i.s)}<b>Causa</b>${esc(i.c)}<b>Corrección</b>${esc(i.f)}
      ${i.proceso?'<b>Ojo</b>Esto no se ve en los números: depende de cómo trabajes el mix.':''}</div></details>`).join('');
  const mas=ocultos?`<button class="defx-mas" data-action="defx-all">+${ocultos} que hoy no corres</button>`
          :(todos&&orden.length?`<button class="defx-mas" data-action="defx-all">ver solo los de riesgo</button>`:'');
  return cab+fichas+mas;
}
/* ---------------------------------------------------------------------
   DIBUJOS DEL LIENZO
   --------------------------------------------------------------------- */
/* =====================================================================
   EN QUE PUNTO ESTA LA BOLA
   ---------------------------------------------------------------------
   Devuelve dos numeros de 0 a 1 que son los que mueven el dibujo:
     melt     cuanto se derrite. Tres causas que no se suman, manda la
              peor: PAC por encima de su banda (antihielo de mas), poco
              hielo a la temperatura a la que se sirve, o vitrina mas
              templada de lo que pide la familia.
     perfect  cuanto se luce. Solo cuenta si NO hay nada roto -ningun
              limite de la familia fuera y los tres criticos en su
              sitio-; entonces lo decide el cristal fino y el hielo al
              servir dentro del rango.
   Son excluyentes a proposito: si se derrite no se luce.
   ===================================================================== */
function scoopGrade(cur,c){
  const T=TYPES[cur.type];
  const stTri=r=>statusFor(r.v,r.rg,r.soft?0.75:0.08);
  const R=triRows(cur,c);
  const triMal=R.filter(r=>stTri(r)!=='ok');
  const lims=familyChecks(cur,c);
  const limMal=lims.filter(L=>L.st!=='ok');
  const xtal=crystalSize(cur,c);
  const fzR=T.fz||[68,76];
  const fz=c.frozenAt(cur.temp)*100;
  const pacR=pacRangeFor(cur.type,cur.temp);
  const vacia=!(c.mass>0);
  const melt=vacia?0:clamp(Math.max(
    (c.pac-pacR[1])/55,          // antihielo de mas
    (fzR[0]-fz)/15,              // poco hielo a la temperatura de servir
    (cur.temp-(T.temp+2))/3.5    // vitrina templada
  ),0,1);
  /* "Formulacion correcta" no es una nota que me invente aqui: es
     exactamente lo que ya dicen los otros dos carteles de esta columna
     -ningun limite de la familia roto y los tres criticos en su rango-.
     Si la bola dijera otra cosa, serian dos verdades en la misma
     pantalla. El cristal fino y el hielo al servir no deciden, solo
     suben el brillo. */
  const limpia=!vacia&&!limMal.length&&!triMal.length;
  const fino=clamp((30-xtal)/10,0,1);
  const hielo=statusFor(fz,fzR,0.25)==='ok'?1:0;
  const perfect=(limpia&&melt<.3)?clamp(.55+fino*.3+hielo*.15,0,1):0;
  return {melt,perfect,xtal,fz,vacia,
          modo:melt>.35?'melt':(perfect?'perfect':'ok')};
}
function scoopSVG(cur,c){
  const [c1,c2]=mixColor(cur);
  const g=scoopGrade(cur,c);
  const {melt,perfect:perf,xtal}=g;
  const esPerf=g.modo==='perfect', esMelt=g.modo==='melt';
  const ov=S.settings.overrun;
  const gloss=clamp(c.fat/14,0,1);                    // brillo graso
  const lift=clamp((ov-18)/70,0,1);                   // esponjosidad
  /* La geometria es el estado: derretida se ensancha, se aplasta y baja;
     perfecta se estrecha, se levanta y saca copete. */
  const rx=50+lift*8+melt*8+perf*1.5;
  const ry=(50+lift*8)*(1-lift*.06)*(1-melt*.28)+perf*3;
  const cy=100-lift*6-perf*3+melt*9;
  const dot=clamp(xtal/30,.3,2.6), dotOp=clamp((xtal-20)/55,.05,.55);
  const n=(v)=>(+v).toFixed(1);
  /* El faldon: tres bultos que asoman por debajo de la bola. Es mas
     honesto que una sola curva, porque el helado derretido no cae
     parejo, y es mucho mas dificil de romper que un path a mano. */
  const faldon=melt>.15?[
    [130-rx*.52, cy+ry*.60, rx*.31,  6+melt*13],
    [130+rx*.10, cy+ry*.76, rx*.35,  7+melt*17],
    [130+rx*.60, cy+ry*.52, rx*.27,  5+melt*11],
  ].map(([x,y,a,b])=>`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(a)}" ry="${n(b)}" fill="url(#gScoop)" opacity="${n(.55+melt*.45)}"/>`).join(''):'';
  /* El copete, solo cuando esta perfecta: el pico que deja la espatula al
     levantar. Centrado y simetrico, que descentrado parecia un bulto. */
  const copete=esPerf?`<path d="M${n(130-20)} ${n(cy-ry+6)}
      C${n(130-20)} ${n(cy-ry-9)} ${n(130-11)} ${n(cy-ry-19)} ${n(130+2)} ${n(cy-ry-24)}
      C${n(130+11)} ${n(cy-ry-17)} ${n(130+19)} ${n(cy-ry-7)} ${n(130+19)} ${n(cy-ry+6)} Z"
      fill="url(#gScoop)"/>`:'';
  /* El goteo va en DOS piezas, y esto importa: el chorreon se queda
     quieto -asi la bola derretida se lee tambien en una captura, sin
     esperar a que la animacion pase por el fotograma bueno- y solo la
     gota que se suelta de su punta se mueve. Una capsula: lados rectos y
     fondo redondo, que un path de curvas a mano se rompia en cuanto la
     bola cambiaba de tamano. */
  const capsula=(x,y,w,len)=>`M${n(x-w)} ${n(y)} L${n(x-w)} ${n(y+len-w)} A${n(w)} ${n(w)} 0 0 0 ${n(x+w)} ${n(y+len-w)} L${n(x+w)} ${n(y)} Z`;
  const CHORROS=[[101,133,5.2,26+melt*18],[160,136,4.3,19+melt*15],[137,139,3.5,13+melt*11]];
  const cuantos=melt>.62?3:2;
  const chorros=esMelt?CHORROS.slice(0,cuantos).map(([x,y,w,l])=>
    `<path d="${capsula(x,y,w,l)}" fill="${c2}" opacity=".95"/>`).join(''):'';
  const gotas=esMelt?CHORROS.slice(0,cuantos).map(([x,y,w,l],i)=>
    `<ellipse class="sc-gota ${['','g2','g3'][i]}" cx="${n(x)}" cy="${n(y+l+w*1.6)}" rx="${n(w*.85)}" ry="${n(w*1.1)}" fill="${c2}"/>`).join(''):'';
  /* El charco al pie del vaso: lo que ya se ha ido. */
  const charco=esMelt&&melt>.45?`<ellipse class="sc-charco" cx="130" cy="197" rx="${n(44+melt*22)}" ry="${n(5+melt*4)}" fill="${c2}" opacity="${n(.3+melt*.35)}"/>`:'';
  /* Las chispas: cuatro puntas, no estrellas de cinco, que a 92 px una
     estrella de cinco puntas es una mancha. */
  const chispa=(x,y,s)=>`M${n(x)} ${n(y-s)} Q${n(x+s*.22)} ${n(y-s*.22)} ${n(x+s)} ${n(y)} Q${n(x+s*.22)} ${n(y+s*.22)} ${n(x)} ${n(y+s)} Q${n(x-s*.22)} ${n(y+s*.22)} ${n(x-s)} ${n(y)} Q${n(x-s*.22)} ${n(y-s*.22)} ${n(x)} ${n(y-s)} Z`;
  const chispas=esPerf?[
    ['',  130+rx*.86, cy-ry*.52, 9],
    ['c2',130-rx*.92, cy-ry*.18, 7],
    ['c3',130+rx*.26, cy-ry-18,  8],
  ].map(([k,x,y,s])=>`<path class="sc-chispa ${k}" d="${chispa(x,y,s)}" fill="#fff8e2"/>`).join(''):'';
  const lectura=g.vacia?'Sin receta todavía'
    :esMelt?(melt>.62?'Se derrite: la bola no aguanta en la vitrina':'Blanda: empieza a ceder en la vitrina')
    :esPerf?'En su punto: firme y brillante'
    :'Correcta, sin lucirse';
  return `<svg class="scoop st-${g.modo}" viewBox="0 0 260 216" role="img" aria-label="Aspecto estimado del helado: ${esc(lectura.toLowerCase())}">
  <title>${esc(lectura)}</title>
  <defs>
    <radialGradient id="gScoop" cx="36%" cy="28%" r="78%"><stop offset="0" stop-color="${c1}"/><stop offset="62%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></radialGradient>
    <pattern id="pX" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(18)">
      <circle cx="3" cy="3" r="${dot}" fill="var(--st2)" opacity="${dotOp}"/><circle cx="8.5" cy="7.5" r="${dot*.8}" fill="var(--st2)" opacity="${dotOp*.75}"/>
      <circle cx="1.5" cy="9" r="${dot*.6}" fill="#000" opacity="${dotOp*.35}"/></pattern>
    <linearGradient id="gLuz" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="50%" stop-color="#fff" stop-opacity=".8"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <radialGradient id="gSombra" cx="50%" cy="104%" r="76%"><stop offset="42%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".24"/></radialGradient>
    <radialGradient id="gGloss" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="var(--st2)" stop-opacity="${.55*gloss+.12+perf*.22}"/><stop offset="100%" stop-color="var(--st2)" stop-opacity="0"/></radialGradient>
    <linearGradient id="gCup" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4a54"/><stop offset="100%" stop-color="#2a2a31"/></linearGradient>
    <filter id="fSoft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${n(.4+melt*1.3)}"/></filter>
  </defs>
  <ellipse cx="130" cy="196" rx="74" ry="10" fill="#000" opacity=".45"/>
  ${charco}
  <path d="M78 141 L182 141 L170 192 Q130 200 90 192 Z" fill="url(#gCup)"/>
  <ellipse cx="130" cy="141" rx="52" ry="11" fill="#5f5f6c"/>
  <ellipse cx="130" cy="141" rx="46" ry="8" fill="#232329"/>
  <path d="M86 160 L174 160" stroke="#6a6a78" stroke-opacity=".35" stroke-width="1.5"/>
  ${chorros}
  <g class="sc-cuerpo" filter="${melt>.45?'url(#fSoft)':'none'}">
    ${faldon}${copete}
    <ellipse cx="130" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#gScoop)"/>
    <ellipse cx="130" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#pX)"/>
    <ellipse cx="130" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#gSombra)"/>
    <ellipse cx="${n(130-rx*.32)}" cy="${n(cy-ry*.38)}" rx="${n(rx*.46)}" ry="${n(ry*.3)}" fill="url(#gGloss)"/>
    <path d="M${n(130-rx*.72)} ${n(cy-ry*.2)} q${n(rx*.3)} ${n(-ry*.55)} ${n(rx*.78)} ${n(-ry*.42)}" fill="none" stroke="var(--st2)" stroke-opacity="${n(.18+gloss*.3+perf*.25)}" stroke-width="${n(2.4+perf*1.4)}" stroke-linecap="round"/>
    ${esPerf?`<g class="sc-brillo"><ellipse cx="${n(130-rx*.14)}" cy="${n(cy-ry*.44)}" rx="${n(rx*.40)}" ry="${n(rx*.085)}" fill="url(#gLuz)" transform="rotate(-18 ${n(130-rx*.14)} ${n(cy-ry*.44)})"/></g>`:''}
  </g>
  ${gotas}${chispas}
  </svg>`;
}
function scoopTags(cur,c,s){
  const xtal=crystalSize(cur,c);const T=TYPES[cur.type];const fzR=T.fz||[68,76];const fz=c.frozenAt(cur.temp)*100;
  const t=[];
  /* Lo primero, lo que dice la bola. El dibujo se mueve, pero el estado
     tambien tiene que poder leerse: no todo el mundo mira un dibujo. */
  const g=scoopGrade(cur,c);
  if(!g.vacia){
    if(g.modo==='melt')t.push([g.melt>.62?'bad':'warn',g.melt>.62?'Se derrite':'Blanda en vitrina']);
    else if(g.modo==='perfect')t.push(['good','En su punto']);
  }
  t.push(xtal<28?['good','Cristal fino']:xtal<40?['warn','Cristal perceptible']:['bad','Cristal grueso']);
  const rc=s.got.cremosidad-s.tgt.cremosidad;
  t.push(rc>8?['good','Muy cremoso']:rc>-14?['','Cremosidad en su punto']:['warn','Poco cremoso']);
  const rel=s.got.intensidad-s.tgt.intensidad;
  t.push(rel>8?['good','Sabor intenso']:rel>-18?['','Sabor en su punto']:['warn','Sabor plano']);
  return t.map(([k,n])=>`<span class="stag ${k}">${n}</span>`).join('');
}
/* El hexagono con los mandos puestos encima. Antes habia dos graficos
   para lo mismo: la telaraña, y debajo una lista de seis renglones con
   sus botones. Ahora cada punta del hexagono lleva su nombre, su cifra y
   su - y su +, que es donde se miran. */
function radarSVG(s){
  const W=320,H=268,cx=160,cy=120,R=80;
  const n=SENSES.length;const ang=i=>-Math.PI/2+i*2*Math.PI/n;
  const pt=(i,v)=>[cx+Math.cos(ang(i))*R*v/100, cy+Math.sin(ang(i))*R*v/100];
  const poly=o=>SENSES.map((x,i)=>pt(i,o[x.k]).map(v=>v.toFixed(1)).join(',')).join(' ');
  const grid=[25,50,75,100].map(g=>`<polygon points="${SENSES.map((x,i)=>pt(i,g).map(v=>v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="var(--s3)" stroke-width="1"/>`).join('');
  const axes=SENSES.map((x,i)=>{const[px,py]=pt(i,100);return `<line x1="${cx}" y1="${cy}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="var(--s3)"/>`;}).join('');
  const labels=SENSES.map((x,i)=>{
    const[px,py]=pt(i,138);
    const an=px<cx-12?'end':px>cx+12?'start':'middle';
    const x0=an==='middle'?px-29:an==='start'?px:px-58;   // la fila de mandos mide 58
    const yn=py+1, yr=py+15;
    const dif=s.got[x.k]-s.tgt[x.k];
    const st=Math.abs(dif)<10?'ok':Math.abs(dif)<26?'warn':'bad';
    const bot=(dx,d,sig,ayuda)=>`<g class="rd-b" data-action="sense" data-k="${x.k}" data-d="${d}">
        <title>${esc(ayuda)}</title>
        <rect x="${(x0+dx).toFixed(1)}" y="${(yr-11).toFixed(1)}" width="15" height="15" rx="4"/>
        <text x="${(x0+dx+7.5).toFixed(1)}" y="${(yr+0.5).toFixed(1)}" text-anchor="middle">${sig}</text></g>`;
    return `<g class="ax"><title>${esc(x.n+': '+x.d+'. Referencia de la familia: '+fmt0(s.tgt[x.k])+'.')}</title>
      <text class="rd-n" x="${px.toFixed(1)}" y="${yn.toFixed(1)}" text-anchor="${an}">${esc(x.n.toUpperCase())}</text>
      ${bot(0,-1,'−','Bajar '+x.n.toLowerCase())}
      <text class="rd-v ${st}" x="${(x0+29).toFixed(1)}" y="${(yr+0.5).toFixed(1)}" text-anchor="middle">${fmt0(s.got[x.k])}</text>
      ${bot(43,1,'+','Subir '+x.n.toLowerCase())}
    </g>`;}).join('');
  const dots=SENSES.map((x,i)=>{const[px,py]=pt(i,s.got[x.k]);return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.2" fill="var(--st2)"/>`;}).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Perfil organoléptico">
    <defs><linearGradient id="gRad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c81f6b"/><stop offset="1" stop-color="#18c964"/></linearGradient></defs>
    ${grid}${axes}
    <polygon points="${poly(s.tgt)}" fill="#18c964" fill-opacity=".16" stroke="#18c964" stroke-opacity=".45" stroke-width="1.5" stroke-dasharray="4 3"/>
    <polygon points="${poly(s.got)}" fill="url(#gRad)" fill-opacity=".22" stroke="url(#gRad)" stroke-width="2.5" stroke-linejoin="round"/>
    ${dots}${labels}</svg>`;
}
function thermalSensitivity(c,T){return (c.frozenAt(T-0.5)-c.frozenAt(T+0.5))*100;}  // puntos de agua congelada por grado
/* =====================================================================
   CAPA 3 · EL PANEL DE PROCESO
   ---------------------------------------------------------------------
   Lo que faltaba para que el formulador sirva en produccion y no solo en
   papel. Va plegado: se toca una vez por receta, no en cada gramo. Y lo
   primero que muestra es el chequeo unico de temperatura, que sustituye
   los cinco avisos sueltos de garrofin, carragenina, yema, cacao y
   proteasas por una sola pregunta.
   ===================================================================== */
function procBoxHTML(cur,c){
  const P=procesoDe(cur), ct=chequeoTemp(cur,c), O=S.settings.obrador||{};
  const madMin=madMinima(cur.type);
  const num=(k,v,st,u,lbl,mn,mx)=>`<label class="pf"><span>${esc(lbl)}</span>
    <input type="number" data-proc="${k}" value="${v}" step="${st}" min="${mn}" max="${mx}"><em>${esc(u)}</em></label>`;
  const lineas=ct.lista.map(o=>{
    const cls=o.over?'over':o.ok?'yes':'no';
    const et=o.over?'se corta':o.ok?'activo':'inerte';
    return `<div class="tq ${cls}"><s>${esc(o.n)}</s><u>${o.t}${o.max?'-'+o.max:'+'}°</u><em>${et}</em></div>`;
  }).join('');
  const malas=ct.fallan.length, pasadas=ct.pasados.length;
  const grave=ct.fallan.some(f=>f.grave);
  const resumen=pasadas?{c:'bad',t:'Pasaste el techo de la yema: por encima de 85 °C se corta.'}
    :grave?{c:'bad',t:'Hay fruta con proteasa y lácteo sin llegar a 78 °C: el helado se vuelve amargo y líquido en horas.'}
    :malas?{c:'warn',t:`${malas} ingrediente${malas>1?'s quedan inertes':' queda inerte'}: está en la receta y no hace nada.`}
    :{c:'ok',t:'Todos los ingredientes alcanzan su temperatura.'};
  return `<div class="proc">
    <div class="pgrp"><div class="pgt">Pasteurización</div>
      ${num('tPast',P.tPast,1,'°C','Temperatura',55,95)}
      ${lineas?`<div class="tqs">${lineas}</div>`:'<p class="pnada">Ningún ingrediente de esta receta depende de la temperatura.</p>'}
      <div class="pver ${resumen.c}">${esc(resumen.t)} <a data-action="teoria" data-sec="s-ley4">por qué →</a></div>
    </div>
    <div class="pgrp"><div class="pgt">Maduración</div>
      ${num('madH',P.madH,0.5,'h','Reposo',0,48)}
      ${num('madT',P.madT,0.5,'°C','Temperatura',0,12)}
      ${P.madH<madMin?`<div class="pver warn">Esta familia pide <b>${madMin} h</b>: sin maduración la grasa no cristaliza y no hay coalescencia parcial — y eso no se arregla con números. <a data-action="teoria" data-sec="s-ley4">por qué →</a></div>`:''}
      ${P.madT>6?`<div class="pver bad">A ${fmt(P.madT,1)} °C la grasa no cristaliza bien <b>y crecen bacterias</b>. Madurar 12 h a 10 °C es peor que no madurar.</div>`:''}
    </div>
    <div class="pgrp"><div class="pgt">Mantecado</div>
      ${num('mantMin',P.mantMin,1,'min','Duración',3,40)}
      ${num('tSalida',P.tSalida,0.5,'°C','Sale a',-12,-2)}
      ${num('carga',P.carga,5,'%','Carga de cuba',10,100)}
      ${(P.carga<40||P.carga>85)?`<div class="pver warn">Fuera del 40-85 % de la cuba cambian el overrun y el tiempo, y con ellos el cristal.</div>`:''}
    </div>
    <div class="pgrp"><div class="pgt">Homogeneización</div>
      <label class="pf"><span>Equipo</span>
        <select data-proc="homog">
          <option value="si" ${P.homog==='si'?'selected':''}>Homogeneizador</option>
          <option value="turmix" ${P.homog==='turmix'?'selected':''}>Turmix en caliente</option>
          <option value="no" ${P.homog==='no'?'selected':''}>Ninguna</option>
        </select></label>
      ${P.homog==='no'&&c.fat>4?`<div class="pver warn">Sin homogeneizar, la grasa se separa en la maduración y los glóbulos son grandes. Compensar con más emulsionante y SLNG, y <b>remover antes de mantecar</b>.</div>`:''}
      ${P.homog==='si'&&c.emul<0.08&&c.fat>5?`<div class="pver warn">Homogeneizar <b>sin emulsionante</b> deja la emulsión demasiado estable: la grasa no coalesce y no hay estructura. Son tres piezas: homogeneización + emulsionante + maduración. <a data-action="teoria" data-sec="s-ley4">por qué →</a></div>`:''}
    </div>
    <p class="pobr">Abatidor ${O.abatidor?'sí':'no'} · ${O.minAbat} min a −18 · cuchillas ${esc(O.cuchillas)} · cuba ${O.cubaL} L · vitrina ${fmt0(O.tVitrina)} °C
      <a data-action="tab" data-t="ajustes">cambiar en Ajustes →</a></p>
  </div>`;
}

/* =====================================================================
   LA VENTANA, LEIDA EN GRADOS
   ---------------------------------------------------------------------
   El dato que faltaba. La banda verde ya estaba dibujada; lo que nadie
   leia es donde la cruza la curva y cuanto mide ese tramo. Y al lado, lo
   unico que importa de verdad en una heladeria: si esa ventana incluye
   LA temperatura de la vitrina, que es una sola para los veinte sabores.
   ===================================================================== */
function ventanaHTML(c){
  const v=ventanaDe(c);
  const tv=(S.settings.obrador||{}).tVitrina;
  if(!v)return `<div class="vent bad"><div class="vt"><b>Sin ventana</b><em>no entra nunca en la banda servible</em></div>
    <p>Con estos números está duro en todo el rango o blando en todo el rango. Mové el PAC.</p></div>`;
  const q=ventanaCalidad(v.ancho);
  const entra=tv!=null&&tv>=v.frio&&tv<=v.tibio;
  const dv=tv!=null?hardnessAt(c,tv):null;
  return `<div class="vent ${q}">
    <div class="vt"><b>Ventana ${fmt(v.ancho,1)} °C</b><em>servible de ${fmt0(v.frio)} a ${fmt0(v.tibio)} °C</em></div>
    ${tv!=null?`<div class="vv ${entra?'ok':'no'}" data-action="ir-vitrina" title="Ver la carta entera contra esta temperatura">
      <s>${entra?'✓':'✕'}</s><span>Vitrina ${fmt0(tv)} °C</span><u>${entra?'dureza '+fmt0(dv):'fuera de rango'}</u></div>`:''}
    <p>${q==='bad'?'Inoperable en vitrina real: la puerta abierta o un día de calor la sacan de rango.'
      :q==='warn'?'Funciona, pero sin margen. Grasa, proteína o fibra la ensanchan sin tocar el PAC.'
      :'Perdona las variaciones de la vitrina.'}${entra?'':tv!=null?` <b>Esta receta pide ${fmt0(v.centro)} °C</b>, no ${fmt0(tv)}.`:''}
      <a data-action="teoria" data-sec="s-ley2">por qué →</a></p>
  </div>`;
}
/* El diagnostico diferencial: el cuadrante y su correccion, mas el
   cristal potencial frente al real -que es donde se separa "la receta
   esta mal" de "la hicimos mal"-. */
function diagHTML(cur,c){
  const q=cuadranteDe(c,cur.temp), cr=crystalReal(cur,c);
  const dif=cr.real-cr.pot;
  const cls=cr.real>50?'bad':cr.real>40?'warn':'ok';
  return `<div class="diag">
    <div class="dq ${q.cls}"><b>${esc(q.n)}</b><em>${esc(q.s)}</em>
      ${q.f?`<i>${esc(q.f)}</i>`:''}<a data-action="teoria" data-sec="${q.teo}">por qué →</a></div>
    <div class="dcris ${cls}">
      <span>Cristal</span>
      <b>${fmt0(cr.pot)}</b><em>potencial</em>
      <s>→</s>
      <b class="r">${fmt0(cr.real)}</b><em>estimado real</em>
      <u>µm</u>
    </div>
    ${dif>2?`<p class="dcau">+${fmt0(dif)} µm los pone el proceso: ${esc(cr.causas.join(' · '))}.
      <a data-action="teoria" data-sec="s-ley3">por qué →</a></p>`
     :`<p class="dcau">El proceso declarado casi no castiga la fórmula.</p>`}
  </div>`;
}
function curveReadHTML(cur,c){
  const T=TYPES[cur.type];const fzR=T.fz||[68,76];
  const fz=c.frozenAt(cur.temp)*100, fz18=c.frozenAt(-18)*100;
  const sens=thermalSensitivity(c,cur.temp);
  const st=sens<2.2?'good':sens<3.8?'warn':'bad';
  const txt=sens<2.2?'Estable':sens<3.8?'Sensible':'Muy sensible';
  const fzSt=statusFor(fz,fzR,0.25);
  const fila=(n,val,uni,nota,cls)=>`<div class="anr"><span>${esc(n)}</span><b class="${cls||''}">${val}</b><i>${[uni,nota].filter(Boolean).join(' · ')}</i></div>`;
  return `<div class="an-list curve-read">
    ${fila('Hielo al servir',fmt0(fz),'%','ideal '+fzR[0]+'–'+fzR[1],fzSt)}
    ${fila('Hielo a −18 °C',fmt0(fz18),'%','en congelador',fz18>88?'warn':'')}
    ${fila('Sensibilidad',fmt(sens,1),'%','por grado · '+txt.toLowerCase(),st)}
  </div>`;
}
/* =====================================================================
   MANDO ÚNICO — los tres puntos críticos en un bloque compacto
   Tres barras en un mismo marco: temperatura, PAC y POD. Verde = rango de
   la familia, aguja blanca = tu valor, cifra a la derecha. Se arrastran.
   ===================================================================== */
/* El bloque crecio para que TEMP/PAC/POD y sus subtitulos se lean: la
   letra paso de 10 a 13 px y el subtitulo de 7 a 9,5, asi que hizo falta
   mas margen a la izquierda (LX) y mas alto por fila. */
const TRI={W:360,H:108,LX:92,RX:286,rows:[{k:'temp',y:4},{k:'pac',y:38},{k:'pod',y:72}],rh:22};
function triRows(cur,c){
  const Ty=TYPES[cur.type];
  return [
    /* LA TEMPERATURA NO SE JUZGA: SE ELIGE.
       Salia en amarillo en cuanto te apartabas dos grados de la de la
       familia -a -15 en una crema, por ejemplo-, como si fuera un error.
       No lo es: la vitrina la decide el heladero, y lo que el programa
       tiene que hacer es ajustar el PAC a esa temperatura, que es lo que
       ya hace onTemp(). La franja verde sigue marcando la referencia de
       la familia, pero es informacion, no un suspenso. */
    {k:'temp',n:'TEMP',sub:'servicio · °C',v:cur.temp,tgt:cur.temp,rg:[Ty.temp-2,Ty.temp+2],min:-20,max:-6,dec:1,u:'°C',soft:true,libre:true},
    {k:'pac', n:'PAC', sub:'dureza · pts/kg',  v:c.pac, tgt:cur.targets.pac.lock?cur.targets.pac.v:c.pac, rg:pacRangeFor(cur.type,cur.temp),min:150,max:420,dec:0,u:'dureza'},
    {k:'pod', n:'POD', sub:'dulzor · pts/kg',  v:c.pod, tgt:cur.targets.pod.lock?cur.targets.pod.v:c.pod, rg:Ty.pod,min:80,max:320,dec:0,u:'dulzor'},
  ];
}
/* Los tres criticos, en HTML y no en SVG.
   Estaban dibujados dentro de un SVG con viewBox, asi que el navegador
   escalaba TODO al ancho de la columna: subir la letra de 10 a 13 px no
   servia de nada, porque al estrecharse la columna se escalaba de vuelta
   y acababa igual de pequena (8,8 px reales). En HTML el tamano de letra
   es el que pones, y solo la barra se estira. */
function triHTML(cur,c){
  const R=triRows(cur,c);
  const T=R.find(r=>r.k==='temp'), barras=R.filter(r=>r.k!=='temp');
  /* LA TEMPERATURA, EN CIFRA GRANDE Y NO EN BARRA.
     Es el primer dato que se fija y el que manda sobre el PAC: merece
     leerse de un vistazo y escribirse con el teclado o con las flechas,
     no acertarse arrastrando una barra de 2 px por grado. Debajo, el
     PAC y el POD, que SI son resultado y se leen como barra. */
  const ref=`${fmt(T.rg[0],0)} a ${fmt(T.rg[1],0)} en ${esc(TYPES[cur.type].n.toLowerCase())}`;
  const caja=`<div class="temp-box">
    <span class="tb-lab">Temperatura de servicio</span>
    <!-- SOLO FLECHAS. Habia dos botones - y + MAS las flechas que el
         navegador pone en un campo numerico: tres mandos para lo mismo.
         Se quitan los botones, se esconde la flecha nativa -diminuta y
         no se puede agrandar- y queda una sola pareja, grande.
         El valor va con punto decimal y no con fmt(): fmt devuelve
         "-12,0" con coma y un campo numerico con coma se queda VACIO. -->
    <div class="tb-ctl">
      <input type="number" id="tempNum" value="${(+cur.temp).toFixed(1)}" step="0.5" min="-20" max="-6"
             inputmode="decimal" aria-label="Temperatura de servicio en grados">
      <span class="tb-u">°C</span>
      <span class="tb-flechas">
        <button class="tb-flecha" data-action="temp-paso" data-d="0.5" title="Medio grado más templado">▲</button>
        <button class="tb-flecha" data-action="temp-paso" data-d="-0.5" title="Medio grado más frío">▼</button>
      </span>
    </div>
    <em class="tb-ref">referencia de la familia: ${ref}</em>
  </div>`;
  const filas=barras.map(r=>{
    const st=statusFor(r.v,r.rg,0.08);
    const p=v=>clamp((clamp(v,r.min,r.max)-r.min)/(r.max-r.min)*100,0,100);
    const g0=p(r.rg[0]), g1=p(r.rg[1]), vx=p(r.v);
    const lejos=Math.abs(r.tgt-r.v)>2;
    return `<div class="tri-row ${st}" data-k="${r.k}">
      <div class="tr-lab"><b>${r.n}</b><i>${esc(r.sub)}</i></div>
      <div class="tr-low"><div class="tr-bar" data-k="${r.k}" title="Arrastra para mover ${r.n}">
        <span class="zn" style="left:${g0.toFixed(1)}%;width:${Math.max(g1-g0,1.5).toFixed(1)}%"></span>
        <span class="fill" style="width:${vx.toFixed(1)}%"></span>
        <span class="ag" style="left:${vx.toFixed(1)}%"></span>
        ${lejos?`<span class="meta" style="left:${p(r.tgt).toFixed(1)}%" title="Lo que pides: ${fmt(r.tgt,r.dec)}"></span>`:''}
      </div>
      <div class="tr-val">${fmt(r.v,r.dec)}<i class="tr-pin sp"></i></div></div>
    </div>`;}).join('');
  return `<div class="tri">${caja}${filas}</div>`;
}
/* El pie de Criticos.
   Antes era un parrafo corrido que ocupaba tres lineas para decir lo
   mismo. Ahora el titular cabe en una: que parametros se han ido, con su
   nombre destacado. El porque y el como se arregla van plegados debajo,
   y solo se abren si los pides. */
function triFootHTML(cur,c){
  const R=triRows(cur,c);
  const fuera=R.filter(r=>!r.libre&&statusFor(r.v,r.rg,r.soft?0.75:0.08)!=='ok');
  const grave=fuera.some(r=>statusFor(r.v,r.rg,r.soft?0.75:0.08)==='bad');
  const rango=r=>`${fmt(r.rg[0],r.dec)}${r.rg[0]<0?' a ':'–'}${fmt(r.rg[1],r.dec)}`;

  /* Estar en rango y ser alcanzable no es lo mismo: puedes pedir un POD
     de 191 que cae dentro de la familia y que tus azucares no dan. Si eso
     pasa, el titular tiene que decirlo, porque antes ponia "los tres en el
     rango" mientras el detalle decia "fuera de alcance". */
  /* "Fuera de alcance" es pedir algo que la receta no da. Pedir el centro
     exacto de la banda y quedarse a ocho puntos, con el valor DENTRO de
     la banda, no es un defecto: con un PAC de 283 en una banda 281-300 el
     pie gritaba "lo pides y la receta no llega" sobre una receta correcta.
     Solo se avisa si el valor se sale de la banda de su familia. */
  const lejos=R.filter(r=>r.k!=='temp'&&Math.abs(r.tgt-r.v)>4&&(r.v<r.rg[0]||r.v>r.rg[1]));
  const titular=fuera.length
    ? fuera.map(r=>`<b>${esc(r.n)}</b>`).join(' y ')+' fuera de la meta'
    : lejos.length
      ? lejos.map(r=>`<b>${esc(r.n)}</b>`).join(' y ')+' fuera de alcance: lo pides y la receta no llega'
      : `<b>los tres</b> en el rango de ${esc(TYPES[cur.type].n.toLowerCase())}`;

  const detalle=fuera.map(r=>r.soft
    ? `<b>${esc(r.n)}</b> ${r.v<r.rg[0]?'más fría':'más templada'} de lo habitual · pide <b>${rango(r)}</b>`
    : `<b>${esc(r.n)}</b> ${r.v<r.rg[0]?'por debajo':'por encima'} de la meta · pide <b>${rango(r)}</b>`);

  /* Si pides un PAC o un POD que los ingredientes no dan, hay que decirlo
     y decir con que se consigue: es la diferencia entre una barra rota y
     una barra honesta. */
  lejos.forEach(r=>{
    const sube=r.tgt>r.v;
    const con=r.k==='pod'
      ? (sube?'añade <b>fructosa</b> o <b>azúcar invertido</b>':'cambia azúcar por <b>glucosa DE 38</b> o <b>maltodextrina</b>')
      : (sube?'añade <b>dextrosa</b> o <b>azúcar invertido</b>':'cambia dextrosa por <b>sacarosa</b> o <b>glucosa DE 38</b>');
    detalle.push(`<b>${esc(r.n)} fuera de alcance</b> · pides ${fmt0(r.tgt)} y la receta llega a ${fmt0(r.v)} — ${con}`);
  });

  const abierto=!panelClosed('trifoot',true);
  /* Sobre una hoja en blanco los tres criticos valen cero y el pie decia
     "PAC y POD fuera de la meta" antes de que hubiera receta alguna. */
  if(hojaEnBlanco())return `<div class="tri-foot"><span class="dot"></span>
      <span class="tf-tit">temperatura, dureza y dulzor se calculan en cuanto haya ingredientes</span></div>`;
  return `<div class="tri-foot${grave?' bad':(fuera.length||lejos.length)?' warn':''}">
      <span class="dot ${fuera.length||lejos.length?(grave?'bad':'warn'):'ok'}"></span>
      <span class="tf-tit">${titular}</span>
      ${detalle.length?`<button class="tf-mas" data-action="trifoot" title="Ver el detalle">${abierto?'▴':'▾'}</button>`:''}
    </div>
    ${detalle.length&&abierto?`<div class="tri-det">${detalle.map(d=>`<p>${d}</p>`).join('')}
      <p class="tf-pie">Arrastra las barras para moverlas.</p></div>`:''}`;
}
function freezeChart(c){
  const T=TYPES[cur.type];const fzR=(T.fz||[68,76]).map(v=>v/100);
  const W=400,H=215,L=40,R=14,Tp=26,B=28;   // idem: mas bajo para que quepa debajo del analisis
  const tMin=-22,tMax=0;
  const x=t=>L+(t-tMin)/(tMax-tMin)*(W-L-R);const y=f=>Tp+(1-f)*(H-Tp-B);
  const pts=[];for(let t=tMin;t<=-0.25;t+=0.25)pts.push([t,c.frozenAt(t)]);
  const line=pts.map(([t,f],i)=>(i?'L':'M')+x(t).toFixed(1)+','+y(f).toFixed(1)).join('');
  const area=line+`L${x(-0.25).toFixed(1)},${y(0)}L${x(tMin).toFixed(1)},${y(0)}Z`;
  const fz=c.frozenAt(cur.temp);
  const st=statusFor(fz*100,T.fz||[68,76],0.25);
  const col=st==='ok'?'#18c964':st==='warn'?'#ffad14':'#ef7a6a';
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Curva de congelación">
   <defs><linearGradient id="gA2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fb4ff" stop-opacity=".26"/><stop offset="1" stop-color="#8fb4ff" stop-opacity=".02"/></linearGradient></defs>
   <rect x="${L}" y="${y(fzR[1]).toFixed(1)}" width="${W-L-R}" height="${(y(fzR[0])-y(fzR[1])).toFixed(1)}" fill="#18c964" opacity=".13"/>
   ${[0,.5,1].map(f=>`<line x1="${L}" x2="${W-R}" y1="${y(f).toFixed(1)}" y2="${y(f).toFixed(1)}" stroke="#2a2a30"/><text x="${L-7}" y="${(y(f)+4).toFixed(1)}" font-size="10" text-anchor="end" fill="var(--st4)">${Math.round(f*100)}%</text>`).join('')}
   <path d="${area}" fill="url(#gA2)"/><path d="${line}" fill="none" stroke="#8fb4ff" stroke-width="2.6" stroke-linecap="round"/>
   ${[-20,-15,-10,-5].map(t=>`<text x="${x(t).toFixed(1)}" y="${H-B+17}" font-size="10" text-anchor="middle" fill="var(--st4)">${t}°</text>`).join('')}
   <line x1="${L}" x2="${W-R}" y1="${H-B}" y2="${H-B}" stroke="var(--s3)"/>
   <line x1="${x(cur.temp).toFixed(1)}" x2="${x(cur.temp).toFixed(1)}" y1="${Tp}" y2="${H-B}" stroke="var(--st2)" stroke-width="1.6" opacity=".7"/>
   <circle cx="${x(cur.temp).toFixed(1)}" cy="${y(fz).toFixed(1)}" r="6" fill="${col}" stroke="var(--s1)" stroke-width="2"/>
   <text x="${clamp(x(cur.temp),L+40,W-R-40).toFixed(1)}" y="${Tp-9}" font-size="12" font-weight="800" fill="${col}" text-anchor="middle">${fmt0(fz*100)} % de hielo</text>
   </svg>`;
}

/* ---------------------------------------------------------------------
   AJUSTE POR EJE ORGANOLÉPTICO
   Cada atributo se empuja moviendo las perillas que de verdad lo gobiernan,
   y se dice cuáles se han movido. Nada ocurre por arte de magia.
   --------------------------------------------------------------------- */
const SENSE_LEVERS={
  cremosidad:{gov:'la grasa, los sólidos y el estabilizante',knobs:[['fat',0.8],['solids',1.2]]},
  dulzor:{gov:'el POD, es decir qué azúcares usas',knobs:[['pod',12]]},
  firmeza:{gov:'el PAC frente a la temperatura de servicio',knobs:[['pac',-18]]},
  fundente:{gov:'el PAC y la grasa que lubrica',knobs:[['pac',18]]},
  cuerpo:{gov:'los sólidos totales y el aire',knobs:[['solids',1.4]]},
  intensidad:{gov:'cuánto ingrediente de sabor lleva',knobs:[],flavour:true,alt:[['msnf',1.2]],altGov:'el nivel de sólidos lácteos, que es lo único que da sabor mientras la receta no lleve ningún ingrediente aromático'},
};
function saborDominante(){
  // El que más sabor aporta, no el que más pesa: 3 g de vainilla mandan sobre 30 g de yema.
  let best=null,bs=-1,fall=null,fp=-1;
  cur.items.forEach(it=>{const I=ing(it.id);if(!I||I.role!=='sabor')return;
    const pw=flavourPower(I);
    if(pw>fp){fp=pw;fall=it;}
    const sc=it.g*pw;
    if(sc>bs){bs=sc;best=it;}});
  return (best&&bs>0)?best:fall;
}
function senseBoxHTML(k,s){
  const S_=SENSES.find(x=>x.k===k);if(!S_)return '';
  const L=SENSE_LEVERS[k];const got=s.got[k],tgt=s.tgt[k];const dif=got-tgt;
  const nota=Math.abs(dif)<10?'está en lo típico de esta familia':dif>0?`${fmt0(dif)} puntos por encima de lo típico`:`${fmt0(-dif)} puntos por debajo de lo típico`;
  const falta=L.flavour&&!saborDominante();
  const gov=falta?(L.altGov||L.gov):L.gov;
  return `<div class="sense-box" data-k="${k}">
    <div class="sh"><b>${S_.n}</b><span>${fmt0(got)} · referencia ${fmt0(tgt)}</span></div>
    <p>Lo gobierna ${gov}. Ahora ${nota}.${falta?' Para ir más lejos, añade un ingrediente de sabor a la receta.':''}</p>
    <div class="sb">
      <button data-action="sense" data-k="${k}" data-d="-1">− Bajar</button>
      <button data-action="sense" data-k="${k}" data-d="1">+ Subir</button>
      <button class="x" data-action="sense-close">cerrar</button></div></div>`;
}
function applySense(k,dir){
  const L=SENSE_LEVERS[k];if(!L)return;const movidos=[];
  const it=L.flavour?saborDominante():null;
  // Si la palanca es de sabor pero la receta no lleva ninguno (un fior di latte),
  // se usa la palanca de repuesto en vez de no hacer nada.
  const knobs=(L.flavour&&!it)?(L.alt||[]):L.knobs;
  knobs.forEach(([kk,step])=>{
    const kb=KNOBS.find(x=>x.k===kk);const t=cur.targets[kk];
    t.lock=true;t.v=Math.round(clamp(t.v+step*dir,kb.min,kb.max)*(kb.d?10:1))/(kb.d?10:1);
    movidos.push(`${kb.n.split(' · ')[0]} → ${fmt(t.v,kb.d)}`);
  });
  if(it){
    const I=ing(it.id);const m=compute(cur.items).mass||1000;
    // Paso calculado para mover la intensidad unos 6 puntos, sea cual sea la potencia
    // del ingrediente: poca vainilla, bastante zumo de limón.
    const paso=clamp(6*m/100/Math.max(1,flavourPower(I)),0.5,Math.max(12,it.g*0.6));
    let d=Math.round(paso*10)/10*dir;
    if(it.g+d<0)d=-it.g;
    if(Math.abs(d)<0.1){toast(`${I.n} ya está al mínimo.`);return;}
    addG(cur,it.id,d,null);
    movidos.push(`${I.n} ${d>0?'+':''}${fmt(d,1)} g`);
  }
  if(!movidos.length){toast('No hay ninguna palanca disponible para esto.');return;}
  /* Pulsar subir o bajar es pedir el cambio, asi que la receta se
     recalcula aunque estes en Manual: antes el boton solo avisaba de que
     cambiaras de modo, y no hacia nada. */
  runBalance();
  toast(movidos.join(' · ')+(ui.auto?'':' · balanceado para esta vez'));
}

/* =====================================================================
   CAPA 2 · UN SOLO GRAFICO EN LUGAR DE DOS
   ---------------------------------------------------------------------
   La columna llevaba dos graficos que eran el mismo grafico dos veces:
   mismo eje X (-24 a -2), misma geometria, uno encima del otro peleando
   por el alto. Ahora van en uno: la dureza manda (linea gruesa) y el
   hielo acompana (linea fina). Lo que se gana en alto se lo lleva lo que
   de verdad faltaba: LA VENTANA, leida en grados.
   ===================================================================== */
function dualChartSVG(c,tSel){
  const W=400,H=196,L=34,R=30,Tp=30,B=26;
  const tMin=-24,tMax=-2;
  const x=t=>L+(t-tMin)/(tMax-tMin)*(W-L-R);
  const y=v=>Tp+(1-v/100)*(H-Tp-B);
  let dur='',hie='';
  for(let t=tMin;t<=tMax;t+=0.25){
    dur+=(dur?'L':'M')+x(t).toFixed(1)+','+y(hardnessAt(c,t)).toFixed(1);
    hie+=(hie?'L':'M')+x(t).toFixed(1)+','+y(c.frozenAt(t)*100).toFixed(1);
  }
  const v=ventanaDe(c);
  const hv=hardnessAt(c,tSel);
  const col=hv<HARD_LO?'#8fb4ff':hv<=HARD_HI?'#18c964':hv<75?'#ffad14':'#ef7a6a';
  const band=`<rect x="${L}" y="${y(HARD_HI).toFixed(1)}" width="${W-L-R}" height="${(y(HARD_LO)-y(HARD_HI)).toFixed(1)}" fill="#18c964" opacity=".12"/>`
    +`<text x="${L+5}" y="${(y(HARD_HI)-4).toFixed(1)}" font-size="8.5" font-weight="800" fill="#18c964">ESPATULABLE</text>`;
  let vz='';
  if(v){
    const a=x(v.frio),b=x(v.tibio);
    vz=`<rect x="${a.toFixed(1)}" y="${Tp}" width="${(b-a).toFixed(1)}" height="${H-Tp-B}" fill="#ef7aa6" opacity=".09"/>`
      +`<line x1="${a.toFixed(1)}" x2="${a.toFixed(1)}" y1="${Tp}" y2="${H-B}" stroke="#ef7aa6" stroke-width="1" stroke-dasharray="3 3"/>`
      +`<line x1="${b.toFixed(1)}" x2="${b.toFixed(1)}" y1="${Tp}" y2="${H-B}" stroke="#ef7aa6" stroke-width="1" stroke-dasharray="3 3"/>`
      +`<text x="${((a+b)/2).toFixed(1)}" y="${Tp-17}" font-size="10" font-weight="800" fill="#ef7aa6" text-anchor="middle">ventana ${fmt(v.ancho,1)} °C</text>`;
  }
  const gr=[0,50,100].map(n=>`<line x1="${L}" x2="${W-R}" y1="${y(n).toFixed(1)}" y2="${y(n).toFixed(1)}" stroke="var(--s3)"/>`
    +`<text x="${L-5}" y="${(y(n)+3.5).toFixed(1)}" font-size="8.5" text-anchor="end" fill="var(--st4)">${n}</text>`).join('');
  const ax=[-20,-16,-12,-8,-4].map(t=>`<text x="${x(t).toFixed(1)}" y="${H-B+14}" font-size="9" text-anchor="middle" fill="var(--st4)">${t}°</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Dureza y hielo según la temperatura">
    ${gr}${band}${vz}
    <path d="${hie}" fill="none" stroke="#7fa6e8" stroke-width="1.3" stroke-dasharray="4 3" opacity=".8"/>
    <path d="${dur}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/>
    <line x1="${x(tSel).toFixed(1)}" x2="${x(tSel).toFixed(1)}" y1="${Tp}" y2="${H-B}" stroke="var(--st2)" stroke-width="1.3" opacity=".65"/>
    <circle cx="${x(tSel).toFixed(1)}" cy="${y(hv).toFixed(1)}" r="4.5" fill="${col}" stroke="var(--s1)" stroke-width="2"/>
    <line x1="${L}" x2="${W-R}" y1="${H-B}" y2="${H-B}" stroke="var(--s4)"/>${ax}
    <text x="${L}" y="${Tp-6}" font-size="9" font-weight="800" fill="${col}">dureza ${fmt0(hv)}</text>
    <text x="${W-R}" y="${Tp-6}" font-size="9" fill="#7fa6e8" text-anchor="end">hielo ${fmt0(c.frozenAt(tSel)*100)} %</text>
  </svg>`;
}

/* =====================================================================
   EL MAPA DE LOS CUATRO MODOS DE FALLA
   ---------------------------------------------------------------------
   La dureza es UN eje y las fallas son CUATRO. Un helado gomoso puede
   marcar dureza 45 -verde, "buena espatulabilidad"- y ser inservible;
   un pastoso igual. Con el segundo eje -cuerpo / elasticidad- los cuatro
   se separan, y la correccion de cada uno es la contraria de la del de
   al lado. El eje vertical es un MODELO PROPUESTO: queda por calibrar.
   ===================================================================== */
function mapa2DSVG(c,tSel){
  const W=400,H=216,P=30,Pb=24;
  const px=v=>P+v/100*(W-P-10), py=v=>H-Pb-v/100*(H-Pb-16);
  const dur=clamp(hardnessAt(c,tSel),0,100), cue=cuerpoDe(c);
  const YQ=62;
  const z=(x0,y0,x1,y1,col,lab)=>`<rect x="${px(x0).toFixed(1)}" y="${py(y1).toFixed(1)}" width="${(px(x1)-px(x0)).toFixed(1)}" height="${(py(y0)-py(y1)).toFixed(1)}" fill="${col}" opacity=".10"/>`
    +`<text x="${((px(x0)+px(x1))/2).toFixed(1)}" y="${((py(y0)+py(y1))/2+3).toFixed(1)}" font-size="9" font-weight="800" fill="${col}" text-anchor="middle">${lab}</text>`;
  const zonas=z(0,0,HARD_LO,YQ,'#ff4a36','BLANDO')+z(HARD_HI,0,100,YQ,'#8fa8ff','DURO')
    +z(0,YQ,HARD_HI,100,'#ffad14','PASTOSO')+z(HARD_HI,YQ,100,100,'#ef7aa6','GOMOSO')
    +`<rect x="${px(HARD_LO).toFixed(1)}" y="${py(YQ).toFixed(1)}" width="${(px(HARD_HI)-px(HARD_LO)).toFixed(1)}" height="${(py(18)-py(YQ)).toFixed(1)}" fill="#18c964" opacity=".16"/>`
    +`<text x="${((px(HARD_LO)+px(HARD_HI))/2).toFixed(1)}" y="${((py(18)+py(YQ))/2+3).toFixed(1)}" font-size="9.5" font-weight="800" fill="#18c964" text-anchor="middle">BIEN</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Mapa de los cuatro modos de falla">
    ${zonas}
    <line x1="${P}" y1="${H-Pb}" x2="${W-10}" y2="${H-Pb}" stroke="var(--s4)"/>
    <line x1="${P}" y1="${H-Pb}" x2="${P}" y2="12" stroke="var(--s4)"/>
    <text x="${((W+P)/2).toFixed(1)}" y="${H-Pb+16}" font-size="8.5" font-weight="700" fill="var(--st4)" text-anchor="middle">DUREZA →</text>
    <text x="11" y="${((H-Pb)/2).toFixed(1)}" font-size="8.5" font-weight="700" fill="var(--st4)" text-anchor="middle" transform="rotate(-90 11 ${((H-Pb)/2).toFixed(1)})">CUERPO →</text>
    <circle cx="${px(dur).toFixed(1)}" cy="${py(cue).toFixed(1)}" r="7" fill="var(--st1)" stroke="var(--s1)" stroke-width="2.5"/>
    <circle cx="${px(dur).toFixed(1)}" cy="${py(cue).toFixed(1)}" r="12" fill="none" stroke="var(--st1)" stroke-width="1" opacity=".35"/>
  </svg>`;
}
/* El cuadrante en el que cae la receta, con su correccion. */
function cuadranteDe(c,T){
  const d=hardnessAt(c,T), y=cuerpoDe(c), alto=y>62;
  if(alto&&d>HARD_HI)return {k:'gomoso',n:'Gomoso',s:'entra pero rebota',f:'Bajar el neutro',cls:'bad',teo:'s-neutro'};
  if(alto)            return {k:'pastoso',n:'Pastoso',s:'se pega a la espátula',f:'Bajar los sólidos totales',cls:'bad',teo:'s-que'};
  if(d>HARD_HI)       return {k:'duro',n:'Duro',s:'la espátula no entra',f:'Subir PAC: dextrosa o invertido',cls:'bad',teo:'s-ley1'};
  if(d<HARD_LO)       return {k:'blando',n:'Blando',s:'no sostiene forma',f:'Bajar PAC — mirá antes el PAC por origen',cls:'bad',teo:'s-diag'};
  return {k:'ok',n:'En zona buena',s:'dureza y cuerpo en rango',f:'',cls:'ok',teo:'s-ley2'};
}

/* Curva de dureza: cuánta fuerza pide la pala a cada temperatura */
function hardnessChart(c){
  const T=TYPES[cur.type];
  const W=400,H=180,L=40,R=14,Tp=22,B=26;   // mas bajo: los dos graficos de la columna tienen que caber juntos en pantalla
  const tMin=-22,tMax=0;
  const x=t=>L+(t-tMin)/(tMax-tMin)*(W-L-R);const y=v=>Tp+(1-v/100)*(H-Tp-B);
  const pts=[];for(let t=tMin;t<=-0.25;t+=0.25)pts.push([t,hardnessAt(c,t)]);
  const line=pts.map(([t,v],i)=>(i?'L':'M')+x(t).toFixed(1)+','+y(v).toFixed(1)).join('');
  const area=line+`L${x(-0.25).toFixed(1)},${y(0)}L${x(tMin).toFixed(1)},${y(0)}Z`;
  const hv=hardnessAt(c,cur.temp);
  const col=hv<30?'#8fb4ff':hv<58?'#18c964':hv<75?'#ffad14':'#ef7a6a';
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Curva de dureza">
   <defs><linearGradient id="gHd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".3"/><stop offset="1" stop-color="${col}" stop-opacity=".02"/></linearGradient></defs>
   <rect x="${L}" y="${y(58).toFixed(1)}" width="${W-L-R}" height="${(y(30)-y(58)).toFixed(1)}" fill="#18c964" opacity=".12"/>
   <text x="${L+6}" y="${(y(58)-5).toFixed(1)}" font-size="9.5" font-weight="800" fill="#18c964">ESPATULABLE</text>
   ${[0,50,100].map(v=>`<line x1="${L}" x2="${W-R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="#2a2a30"/><text x="${L-7}" y="${(y(v)+4).toFixed(1)}" font-size="10" text-anchor="end" fill="var(--st4)">${v}</text>`).join('')}
   <path d="${area}" fill="url(#gHd)"/><path d="${line}" fill="none" stroke="${col}" stroke-width="2.6" stroke-linecap="round"/>
   ${[-20,-15,-10,-5].map(t=>`<text x="${x(t).toFixed(1)}" y="${H-B+16}" font-size="10" text-anchor="middle" fill="var(--st4)">${t}°</text>`).join('')}
   <line x1="${L}" x2="${W-R}" y1="${H-B}" y2="${H-B}" stroke="var(--s3)"/>
   <line x1="${x(cur.temp).toFixed(1)}" x2="${x(cur.temp).toFixed(1)}" y1="${Tp}" y2="${H-B}" stroke="var(--st2)" stroke-width="1.5" opacity=".7"/>
   <circle cx="${x(cur.temp).toFixed(1)}" cy="${y(hv).toFixed(1)}" r="5.5" fill="${col}" stroke="var(--s1)" stroke-width="2"/>
   <text x="${clamp(x(cur.temp),L+42,W-R-42).toFixed(1)}" y="${Tp-7}" font-size="11.5" font-weight="800" fill="${col}" text-anchor="middle">dureza ${fmt0(hv)} / 100</text>
   </svg>`;
}
/* Las lecturas del analisis. Eran ocho tarjetas de dos en fondo, con la
   etiqueta en mayusculas partida en dos lineas y la cifra pegada al
   texto ("Agua congelada423g · 67 %"). En una columna de 300 px no hay
   sitio para tarjetas: se leen mucho mejor como ocho lineas, nombre a la
   izquierda y cifra con su unidad a la derecha, todas alineadas. */
/* Las lecturas del analisis, agrupadas por lo que de verdad se mira
   junto, en vez de ocho lineas sueltas:
     1. EL AGUA, en una sola barra. Las tres cifras son la misma cosa
        partida en dos: del total, cuanta esta congelada y cuanta sigue
        libre. Verlas en tres renglones obligaba a sumar de cabeza.
     2. VISCOSIDAD Y DUREZA, juntas: la primera es como esta el mix
        antes de mantecar y la segunda como queda en la vitrina.
     3. LOS TRES LIMITES de composicion, en tres recuadros pequenos.
   ===================================================================== */
function analysisHTML(cur,c){
  const aguaG=c.water*10, fr=c.frozenAt(cur.temp), hieloG=aguaG*fr, libreG=aguaG-hieloG;
  const v=viscosity(c), hv=hardnessAt(c,cur.temp);
  const pal=hv<30?'demasiado blando':hv<58?'buena espatulabilidad':hv<75?'espatulabilidad justa':'difícil de espatular';
  const lact=c.lactose/Math.max(c.water,1)*100;
  const caja=(n,val,uni,nota,cls)=>`<div class="t3${cls?' '+cls:''}"><span>${esc(n)}</span>
     <b>${val}<em>${esc(uni)}</em></b><i>${esc(nota)}</i></div>`;
  return `<div class="an2">
    <div class="agua">
      <div class="ag-hd"><span>Agua</span><b>${fmt0(aguaG)}</b><em>g por kilo de mezcla</em></div>
      <div class="ag-bar" title="De ${fmt0(aguaG)} g de agua, ${fmt0(hieloG)} están congelados a ${fmt(cur.temp,1)} °C">
        <i style="width:${clamp(fr*100,0,100).toFixed(1)}%"></i></div>
      <div class="ag-pie"><em><s class="c1"></s>Congelada <b>${fmt0(hieloG)} g</b> · ${fmt0(fr*100)} %</em>
        <em title="El agua que no llega a congelarse es la que da la cremosidad"><s class="c2"></s>Libre <b>${fmt0(libreG)} g</b> · cremosidad</em></div>
    </div>
    <div class="par2">
      <div class="p2"><span>Viscosidad del mix</span><b>${fmt0(v)}</b><i>${esc(viscosityLabel(v).toLowerCase())} · antes de mantecar</i></div>
      <div class="p2"><span>Dureza al servir</span><b>${fmt0(hv)}</b><i>${esc(pal)}</i></div>
    </div>
    <div class="tres">
      ${caja('Grasa estructural',fmt(c.fatStruct),'%','de '+fmt(c.fat)+' % total',c.fat-c.fatStruct>2.5?'ojo':'')}
      ${caja('Proteína láctea',fmt(c.milkProt),'%','total '+fmt(c.prot)+' %')}
      ${caja('Lactosa / agua',fmt(lact),'%','satura al 11 %',lact>11?'mal':lact>9?'ojo':'')}
    </div>
    ${pacOrigenHTML(c)}
    ${percepcionHTML(c)}
  </div>`;
}
/* =====================================================================
   EL PAC, DESGLOSADO POR ORIGEN
   ---------------------------------------------------------------------
   Un numero unico de PAC esconde quien lo puso. Un helado con licor que
   no cuaja se diagnostica como "PAC alto, baja azucar": el heladero baja
   azucar, pierde dulzor y el helado SIGUE sin cuajar, porque el PAC no
   lo puso el azucar. El alcohol no es azucar y no se corrige con azucar.
   ===================================================================== */
const PAC_SRC=[['azucares','Azúcares','#f29bbd'],['lactosa','Lactosa','#c9b8e8'],
  ['minerales','Sales lácteas','#9fd3b0'],['alcohol','Alcohol','#ff4a36'],
  ['polioles','Polioles','#ffad14'],['otros','Otros','#7fa6e8']];
function pacOrigenHTML(c){
  const S0=c.pacSrc||{}; const tot=PAC_SRC.reduce((a,[k])=>a+(S0[k]||0),0);
  if(tot<=0)return '';
  const vis=PAC_SRC.filter(([k])=>(S0[k]||0)/tot>0.012);
  const alerta=(S0.alcohol||0)/tot>0.12;
  return `<div class="pacorg${alerta?' ojo':''}">
    <div class="po-hd"><span>PAC por origen</span><b>${fmt0(tot)}</b><em>puntos/kg</em></div>
    <div class="po-bar">${vis.map(([k,,col])=>`<i style="width:${((S0[k]||0)/tot*100).toFixed(1)}%;background:${col}" title="${k}"></i>`).join('')}</div>
    <div class="po-key">${vis.map(([k,n,col])=>`<em><s style="background:${col}"></s>${n} <b>${fmt0(S0[k]||0)}</b></em>`).join('')}</div>
    ${alerta?`<p>El <b>${fmt0((S0.alcohol||0)/tot*100)} %</b> del PAC lo pone el alcohol
      (${fmt(c.ethanol,1)} % de etanol). Bajar azúcar no lo va a arreglar.
      <a data-action="teoria" data-sec="s-ley1">por qué →</a></p>`:''}
  </div>`;
}
/* El POD calculado no es el dulzor que se siente: la grasa enmascara y
   el aire aisla del frio. Solo se muestra cuando la diferencia importa. */
function percepcionHTML(c){
  const ov=S.settings.overrun, pe=podPercibido(c,ov), d=pe-c.pod;
  if(Math.abs(d)<6)return '';
  return `<div class="perc"><span>Dulzor percibido</span><b>${fmt0(pe)}</b>
    <em>calculado ${fmt0(c.pod)} · ${d<0?'la grasa enmascara':'el aire lo realza'}</em>
    <a data-action="teoria" data-sec="s-diag">por qué →</a></div>`;
}
function legalHTML(cur,c){
  const L=legalName(cur,c);const G=guarantees(cur.items);const n=nutrition(cur.items);
  const row=(l,v,u,b)=>`<tr><td${b?' style="font-weight:700"':''}>${l}</td><td class="num">${fmt(v,v<1?2:1)} ${u}</td></tr>`;
  return `<div class="legal-box">
    <div class="lg-name"><b>${esc(L.name)}</b><span>${esc(L.why)}</span></div>
    <div class="lg-tags">${G.map(g=>`<span class="gtag ${g.ok?'on':''}" title="${esc(g.why)}">${g.ok?'✓':'✕'} ${g.n}</span>`).join('')}</div>
    <p class="hint" style="margin:8px 0 10px">* Halal y kosher dependen además de la certificación del obrador y de los proveedores.</p>
    <table class="t nut"><thead><tr><th>Por 100 g de mezcla</th><th class="num">Cantidad</th></tr></thead><tbody>
      <tr><td style="font-weight:700">Valor energético</td><td class="num">${fmt0(n.kj)} kJ / ${fmt0(n.kcal)} kcal</td></tr>
      ${row('Grasas',n.fat,'g',1)}${row('&nbsp;&nbsp;de las cuales saturadas',n.sat,'g')}
      ${row('Hidratos de carbono',n.carb,'g',1)}${row('&nbsp;&nbsp;de los cuales azúcares',n.sugar,'g')}
      ${n.fib>0.5?row('Fibra alimentaria',n.fib,'g'):''}
      ${row('Proteínas',n.prot,'g',1)}${row('Sal',n.salt,'g',1)}
    </tbody></table>
    <p class="hint" style="margin-top:8px">Calculado sobre la mezcla. Con ${S.settings.overrun} % de aire, por 100 ml de helado servido multiplica por ${fmt(kgPerLitre(cur)/10,3)}.</p>
  </div>`;
}
/* ---------------------------------------------------------------------
   PERILLAS E INGREDIENTES
   --------------------------------------------------------------------- */
const PANEL_KNOBS=KNOBS.filter(k=>!['pac','pod'].includes(k.k));
/* Cada perilla se abre en las sub-perillas de los ingredientes que la forman:
   los azúcares dan sacarosa, dextrosa y glucosa; la grasa da nata, yema y pastas.
   Mover una sub-perilla es mover los gramos de ese ingrediente. */
const KNOB_PARTS={
  neutro:{cap:'Estabilizante y emulgente. Deslizador en gramos por kilo; la cifra de la derecha, lo que pone en el mix, en %.', f:I=>(I.role==='estab'?100:0)},
  water :{cap:'Los líquidos de la receta: agua, leche o bebida vegetal. La cifra es lo que PESAN sobre el lote. El agua total de la mezcla —que incluye la que traen la nata, la fruta o el yogur— se lee en Composición, y es mayor. Deslizador en gramos por kilo.', peso:true, f:I=>(I.agua||0),
           orden:['Otros','Lácteos','Bebidas vegetales','Fruta','Huevo','Azúcares','Alcohol','Grasas','Chocolate y cacao','Frutos secos','Fibras y sólidos','Estabilizantes']},
  fat   :{cap:'Los que aportan grasa. El deslizador son gramos por kilo de mezcla; la cifra de la derecha, lo que ese ingrediente pone en el total de grasa, en % del mix.', f:I=>(I.mgl||0)+(I.mgc||0)+(I.mgo||0)},
  msnf  :{cap:'Los que aportan sólidos lácteos (caseína, séricas y lactosa). Deslizador en gramos por kilo; cifra de la derecha en % del mix.', f:I=>(I.cas||0)+(I.ser||0)+(I.lac||0)},
  sugars:{cap:'El reparto de azúcares: aquí se gobiernan de verdad el POD y el PAC. Deslizador en gramos por kilo; cifra de la derecha en % del mix.', f:I=>(I.azu||0)+(I.pol||0)},
  solids:{cap:'Todo lo que aporta materia seca, ordenado por lo que pone. Deslizador en gramos por kilo; cifra en % del mix.', f:I=>(I.sol||0)},
  fibra :{cap:'Inulina, maltodextrina, fibra de cítricos. Deslizador en gramos por kilo; cifra en % del mix.', f:I=>(I.role==='fibra'?(I.sol||0):0)},
  /* Aqui no hay aportes de fuera: "mas ingredientes" no es una categoria
     de la composicion, es el cajon de lo que no cae en ninguna. Con un
     f:100 para todos, la casilla listaba la receta entera en gris. */
  otros :{cap:'Lo que no encaja en las casillas de arriba. Deslizador en gramos por kilo; cifra en % del mix.', f:I=>(cajaDeIng(I)==='otros'?100:0)},
  sabor :{cap:'Lo que le da nombre al helado: fruta, chocolate, pasta de fruto seco, dulce de leche, yogur, café, una especia. Deslizador en gramos por kilo; cifra en % del mix.', f:I=>(I.role==='sabor'?100:0),
           orden:['Fruta','Chocolate y cacao','Frutos secos','Lácteos','Otros','Huevo','Azúcares','Alcohol','Bebidas vegetales','Grasas','Fibras y sólidos','Estabilizantes']},
};
/* =====================================================================
   LAS CASILLAS QUE NO GOBIERNA EL BALANCEADOR
   ---------------------------------------------------------------------
   Cuatro cosas se usan todo el rato y no tenian donde vivir, porque no
   son una perilla del balanceador:
     el NEUTRO, que es la primera decision que se toma y va aparte;
     el LIQUIDO, que es el 60-70 % de la receta y solo salia como una
       porcion del aro de composicion;
     las FIBRAS, que cuentan en los solidos totales pero no son ni
       grasa, ni azucar, ni lacteo, asi que hasta ahora no se veian;
     la FRUTA, que entra por tres puertas a la vez -agua, azucar y
       fibra- y por eso al anadirla se mueve tambien la base.
   Informan con su cifra, ensenan sus ingredientes y dejan anadir mas.
   No tienen perilla porque nada las gobierna de una sola pieza: el
   liquido es la consecuencia de todo lo demas.
   ===================================================================== */
/* =====================================================================
   UN INGREDIENTE, UN SITIO
   ---------------------------------------------------------------------
   La leche salia en Liquido, en Grasa, en Solidos lacteos y en Solidos
   totales, porque de verdad aporta a las cuatro. Era cierto y era
   ilegible: la misma linea repetida cuatro veces, y al quitarla de una
   casilla parecia que no pasaba nada porque seguia viendose en las otras
   tres.
   Ahora cada ingrediente vive en la casilla de lo que ES -la leche en
   Liquido, la nata en Grasa, la leche en polvo en Solidos lacteos- y
   aparece UNA sola vez, como en la hoja de pesada. La cifra de cada
   casilla sigue siendo el total de verdad de la receta, que cuenta lo
   que aportan todos: por eso la grasa puede marcar 12 % aunque en su
   casilla solo este la nata.
   Los SOLIDOS TOTALES se quedan sin lista, y es lo correcto: son la suma
   de los demas, no un sitio donde viva nada.
   ===================================================================== */
function cajaDeIng(I){
  if(!I)return 'otros';
  switch(I.role){
    case 'sabor':    return 'sabor';
    case 'estab':    return 'neutro';
    case 'fibra':    return 'fibra';
    case 'azucar':   return 'sugars';
    case 'grasa':    return 'fat';
    case 'liquido':  return 'water';
    case 'proteina': return I.cat==='Lácteos'?'msnf':'otros';
    case 'lacteo':{
      const g=(I.mgl||0)+(I.mgc||0)+(I.mgo||0);
      /* Liquido con grasa va a Grasa (la nata se pone por la grasa);
         liquido sin ella, a Liquido (la leche); y el polvo, a solidos. */
      return (I.agua||0)>=50 ? (g>=20?'fat':'water') : 'msnf';
    }
  }
  return 'otros';
}
const CAJAS_INFO={
  neutro:{n:'Neutro',um:'% del mix',
    corta:'Decide el cuerpo y el tamaño del cristal. 3 a 5 g por kilo.',
    nota:'Estabilizante y emulgente: es lo que decide el cuerpo y el tamaño del cristal. Va primero porque se elige antes que nada. En crema, 3 a 5 g por kilo; en sorbete, algo más.'},
  /* OJO: esta casilla pesa LIQUIDOS, no mide el agua del mix.
     Decia 63,4 % mientras sus dos ingredientes pesaban 600 g -el 60 %-,
     porque el rotulo traia el agua TOTAL de la mezcla, que incluye la
     que viene dentro de la nata, de la fruta o del yogur. Dos numeros en
     la misma casilla midiendo cosas distintas.
     El agua total de la mezcla sigue donde siempre: en Composicion
     ("Agua") y en Analisis ("AGUA ... g por kilo"). Aqui se pesa lo que
     se echa, que es lo que mueve la barra. */
  water :{n:'Líquido',um:'% del mix',barra:true,
    corta:'Lo que pesan tus líquidos. El agua total del mix está en Composición.',
    nota:'Agua, leche o bebida vegetal: lo que diluye todo lo demás. La cifra es lo que PESAN estos ingredientes sobre el lote, no el agua total de la mezcla —esa la ves en Composición, y es mayor porque la nata, la fruta o el yogur también traen agua—.'},
  fibra :{n:'Fibras',um:'% del mix',
    corta:'Cuentan en los sólidos totales: cuerpo sin dulzor ni grasa.',
    nota:'Cuentan dentro de los sólidos totales y dan cuerpo sin dulzor y sin grasa. Es la casilla a la que ir cuando faltan sólidos y el azúcar ya está en su tope.'},
  otros :{n:'Más ingredientes',um:'% del mix',
    corta:'Sal, alcoholes, proteína vegetal: lo que no encaja arriba.',
    nota:'Lo que no cae en ninguna de las casillas de arriba: la sal, los alcoholes, la proteína vegetal. Entra en la receta y cuenta en el balance igual que los demás.'},
  sabor :{n:'Sabor',um:'% del mix',
    corta:'Lo que le da nombre. Se elige primero.',
    nota:'Fruta, chocolate, pasta de fruto seco, dulce de leche, yogur, café, especias. Es la primera decisión y la que condiciona todo lo demás: un puré trae agua, azúcar y fibra; una pasta de avellana trae grasa; una cobertura trae grasa y azúcar. Por eso va en cabeza y el resto se monta a su alrededor.'},
};
/* El orden de las casillas es el orden en que se piensa un helado. Primero
   EL SABOR, que es la decision de la que cuelga todo lo demas: el helado
   es de avellana o de frambuesa antes que ninguna otra cosa, y lo que ese
   ingrediente trae -agua, azucar, grasa, fibra- condiciona el resto de la
   formula. Despues el neutro, el liquido que lo lleva, las tres familias
   que gobiernan las perillas, su suma y lo que se cuela por los lados. */
const MESA_ORDEN=['sabor','neutro','water','fat','msnf','sugars','solids','fibra','otros'];
/* =====================================================================
   LA ESCALA DE TRABAJO
   ---------------------------------------------------------------------
   La receta se guarda siempre por 1000 g de mezcla: asi se compara con
   los rangos y asi la entiende el balanceador. Pero pesar es otra cosa:
   si vas a hacer 5 kg quieres ver los gramos de 5 kg. Los gramos se
   ENSENAN multiplicados por el lote y, al escribirlos, se dividen de
   vuelta. Los porcentajes no cambian: un 10 % de grasa lo es en un kilo
   y en veinte.
   ===================================================================== */
function escalaLote(){ return Math.max(0.1, ui.batchKg||1); }
const gVista=g=>g*escalaLote();
const gReal =g=>g/escalaLote();

/* Los ingredientes que se pueden anadir A ESTA categoria: exactamente
   los que aportan algo a ella, con la misma funcion que decide quien
   sale en su lista. Agrupados por naturaleza, asi que la fruta tiene su
   propio casillero y aparece donde de verdad cuenta: en azucares,
   porque es azucar y agua, y en solidos totales. Un mismo ingrediente
   sale en varias categorias porque de verdad mueve varias perillas. */
/* Para ANADIR no sirve el mismo umbral que para listar. La sacarosa
   lleva un 0,2 % de agua y la leche en polvo un 0,3 % de grasa: si la
   lista de anadir se hace con "aporta algo", el casillero del liquido
   acaba ofreciendo azucares y estabilizantes y deja de ser el casillero
   del liquido. Para anadir hace falta que el ingrediente aporte DE
   VERDAD a esa categoria: un 1 % del ingrediente, y en el liquido un
   50 %, que es lo que distingue un liquido de algo que lleva agua. */
/* Lo que cada familia espera en la casilla de Sabor. Abrir la lista de un
   helado de frutos secos por "Aguacate (pulpa)" es abrirla por donde no
   es: la pasta de avellana estaba cuatro grupos mas abajo. */
const SABOR_FAM={chocolate:'Chocolate y cacao',frutosecos:'Frutos secos',vegano:'Frutos secos',
                 sorbete:'Fruta',citrico:'Fruta',paleta:'Fruta',yogur:'Lácteos'};
function ingOptionsDe(k){
  const P=KNOB_PARTS[k];if(!P)return '';
  const dentro=new Set(cur.items.map(i=>i.id));
  const aptos=ings().filter(I=>I.role!=='inclusion'&&!dentro.has(I.id)&&cajaDeIng(I)===k);
  if(!aptos.length)return '';
  const cats={};aptos.forEach(I=>{(cats[I.cat]=cats[I.cat]||[]).push(I);});
  /* Cada casilla puede ordenar sus grupos a su manera: en la del sabor lo
     primero que se busca es la fruta, el chocolate y el fruto seco, no
     los azucares. */
  let orden=P.orden||['Azúcares','Lácteos','Grasas','Chocolate y cacao','Frutos secos','Fruta',
               'Fibras y sólidos','Bebidas vegetales','Huevo','Estabilizantes','Alcohol','Otros'];
  if(k==='sabor'){const pref=SABOR_FAM[cur.type];
    if(pref)orden=[pref].concat(orden.filter(x=>x!==pref));}
  const pos=c=>{const i=orden.indexOf(c);return i<0?99:i;};
  return Object.entries(cats).sort((a,b)=>pos(a[0])-pos(b[0]))
    .map(([c,arr])=>`<optgroup label="${esc(c)}">${arr.sort((a,b)=>a.n.localeCompare(b.n))
      .map(I=>`<option value="${I.id}" title="${esc(aporteTexto(I))}">${esc(I.n)}</option>`).join('')}</optgroup>`).join('');
}
/* Cambiar el que ya esta por otro: se queda con sus gramos y con su
   chinche. Antes habia que quitarlo, buscar el nuevo, anadirlo y volver a
   escribir los gramos, y por el camino el balanceador se movia dos veces. */
function cambiarIngrediente(i,id){
  const it=cur.items[i];
  const cerrar=()=>{ui.swap=null;const h=document.getElementById('knobs');if(h)h.dataset.sig='';refreshAll('ing');};
  if(!it){cerrar();return;}
  if(id===it.id){cerrar();return;}
  if(cur.items.some((o,j)=>j!==i&&o.id===id)){toast('Ese ingrediente ya está en la receta.');cerrar();return;}
  const antes=ing(it.id), ahora=ing(id);
  if(!ahora){cerrar();return;}
  it.id=id;
  const g0=it.g;
  if(ui.auto)runBalance();
  cerrar();
  toast(`${antes?antes.n:'—'} → ${ahora.n}`+(ui.auto&&Math.abs(it.g-g0)>0.5
    ? `: entra con sus ${fmt0(gVista(g0))} g y el balance lo deja en ${fmt0(gVista(it.g))} g.`
    : `, con los mismos ${fmt0(gVista(it.g))} g.`));
}
/* Si la familia pide un MINIMO de lo que acabas de añadir, entra con lo
   que la familia pide y no con los 50 g de siempre. Un helado de frutos
   secos necesita un 7 % de pasta: al añadirla con 50 g la receta se
   quedaba con el aviso rojo puesto y la cuenta la tenias que hacer tu.
   Se averigua sin saber nada del ingrediente: se sube un poco y se mira
   si el limite que falta sube con el. */
function entrarConLoQuePideLaFamilia(it){
  for(let n=0;n<5;n++){
    const c=compute(cur.items);
    const falta=familyChecks(cur,c).filter(L=>L.min!=null&&L.v<L.min*0.995);
    if(!falta.length)return;
    const g0=it.g;
    it.g=g0+10;
    const c2=compute(cur.items), tras=familyChecks(cur,c2);
    it.g=g0;
    const sube=falta.find(L=>{const L2=tras.find(x=>x.k===L.k);return L2&&L2.v>L.v+0.01;});
    if(!sube)return;
    const factor=clamp(sube.min/Math.max(sube.v,0.01),1.02,3);
    const nuevo=Math.round(Math.min(g0*factor,500)*10)/10;   // un sorbete pide 400-450 g de pure
    if(nuevo<=g0+0.5)return;
    it.g=nuevo;
  }
}
/* Un helado se piensa al reves de como estaba montado el formulario:
   primero decides que vas a hacer -pistacho- y de ahi sale la familia.
   Si lo que acabas de añadir define una familia distinta de la que hay
   puesta, se propone el cambio.
   Solo cuando no hay duda. Una pasta de fruto seco, una cobertura o un
   yogur definen su familia; una fruta NO, porque una fresa puede ser un
   sorbete o una crema de fresa y las dos son correctas. Y en un vegano
   no se propone nada: estar en vegano es una decision tomada. */
function familiaDelSabor(I){
  if(!I||I.role!=='sabor')return '';
  if(I.cat==='Chocolate y cacao')return 'chocolate';
  if(I.cat==='Frutos secos')return 'frutosecos';
  if(I.cat==='Lácteos'&&/yogur|queso|mascarpone/i.test(I.n))return 'yogur';
  return '';
}
function proponerFamilia(I){
  if(cur.type==='vegano')return;
  const f=familiaDelSabor(I);
  if(!f||f===cur.type)return;
  /* Solo dentro del mismo mundo. Pasar de un sorbete -que es agua y
     fruta- a una familia lactea no es "la misma receta juzgada con otras
     reglas": es otra receta. Una pasta de avellana en un sorbete es un
     sorbete de avellana, y es legitimo. */
  if(FAM_LIBRO[cur.type]!==FAM_LIBRO[f])return;
  const T=TYPES[f], A=TYPES[cur.type];
  if(confirm(`${I.n} es lo que define un ${T.n.toLowerCase()}, y esta receta está como ${A.n.toLowerCase()}.\n\n`
    +`¿Cambio la familia a «${T.n}»?\n\n`
    +`Aceptar: cambian los rangos y los límites con los que se juzga la receta. Los ingredientes se quedan como están.\n`
    +`Cancelar: sigue siendo ${A.n.toLowerCase()}.`)){
    setFamily(f);
    /* La familia nueva puede pedir mas de lo que entro: cuando se añadio
       el pistacho la receta era una crema, y una crema no pide pasta
       ninguna. Al cambiar de familia hay que volver a mirarlo. */
    const it=cur.items.find(x=>x.id===I.id);
    if(it){const g0=it.g;
      entrarConLoQuePideLaFamilia(it);
      if(it.g>g0+0.5){
        if(ui.auto)runBalance();
        refreshAll('ing');
        toast(`${I.n} sube a ${fmt0(gVista(it.g))} g, que es lo que pide un ${TYPES[f].n.toLowerCase()}.`);}}
  }
}
/* =====================================================================
   UN INGREDIENTE NUEVO ENTRA PESANDO ALGO
   ---------------------------------------------------------------------
   EL FALLO. Los ingredientes "ajustables" -azucares, lacteos, liquidos y
   fibras- entraban con CERO gramos, confiando en que el balanceador les
   diera cuerpo. Y el balanceador no se lo daba: lleva un termino de
   regularizacion que lo frena para que no cambie la receta mas de lo
   necesario, asi que si los objetivos ya se cumplian con los azucares
   que habia, al nuevo lo dejaba en 0,1 g. Elegias un azucar en la lista,
   aparecia su renglon, y la receta seguia exactamente igual. "No puedo
   agregar azucares", y era verdad.

   COMO ENTRA AHORA. Si la casilla tiene perilla y ya tiene inquilinos
   -grasa, solidos lacteos, azucares-, el nuevo entra con una parte de lo
   que esa casilla ya pesa y SE LA QUITA A SUS COMPANEROS, en proporcion:
   la casilla sigue marcando la misma cifra y no se mueve nada fuera de
   ella. Que es justo lo que uno quiere decir cuando dice "quiero meter
   un tercer azucar": no que el helado tenga mas azucar, sino que ese
   azucar sea de otra clase.
   El PAC y el POD SI cambian, claro: para eso se mete otro azucar.

   Si la casilla esta vacia, o no tiene perilla (el liquido, el sabor, el
   neutro), entra con una cantidad de oficio y se balancea como siempre.
   ===================================================================== */
function gramosDeEntrada(I){
  if(I.role==='estab')  return Math.max(3,Math.round((TYPES[cur.type].stabPct||0.4)*10));
  if(I.role==='azucar') return 60;
  if(I.role==='liquido'||I.role==='lacteo') return 200;
  if(I.role==='fibra')  return 20;
  return 50;
}
/* =====================================================================
   QUIEN CEDE LOS GRAMOS CUANDO ALGO CRECE EN MANUAL
   ---------------------------------------------------------------------
   En Auto el balanceador cuadra el kilo solo. En Manual no se
   reequilibra nada, pero el kilo sigue siendo el kilo: lo que entra
   tiene que salir de algun sitio. Primero el hueco que quede y despues
   los ingredientes sueltos, el liquido principal por delante y luego
   los mas gordos. Devuelve lo que NO se pudo reunir.
   ===================================================================== */
function cederGramos(falta,excluir){
  const fuera=(excluir instanceof Set)?excluir:new Set([excluir]);
  const hueco=Math.max(0,1000-cur.items.reduce((a,x)=>a+(x.g||0),0));
  let queda=Math.max(0,falta-hueco);
  const cand=cur.items.map((x,j)=>({x,j,I:ing(x.id)}))
    .filter(y=>y.I&&!fuera.has(y.j)&&!y.x.fixed&&y.x.g>0);
  const liq=cand.filter(y=>['liquido','lacteo'].includes(y.I.role)).sort((a,b)=>b.x.g-a.x.g);
  const resto=cand.filter(y=>!liq.includes(y)).sort((a,b)=>b.x.g-a.x.g);
  const cedieron=[];
  for(const y of liq.concat(resto)){
    if(queda<=0.05)break;
    const quita=Math.min(queda,y.x.g);
    y.x.g=Math.round((y.x.g-quita)*10)/10; queda-=quita;
    if(quita>0.05)cedieron.push(`${y.I.n} −${fmt0(gVista(quita))} g`);
  }
  return {falta:queda,cedieron};
}
function anadirIngrediente(id){
  const I=ing(id);if(!I)return;
  if(cur.items.some(it=>it.id===id)){toast('Ya está en la receta.');return;}
  const k=cajaDeIng(I);
  /* AÑADIR UN INGREDIENTE SOLO LO AÑADE.
     Antes, al meter un tercer azucar, el programa le quitaba gramos a
     los otros dos EN PROPORCION para que la casilla siguiera marcando el
     mismo %, y ademas reajustaba el reparto para recuperar el PAC. Era
     deliberado, pero se veia como que la receta se movia sola sin haber
     tocado nada. Ahora el ingrediente entra y punto: los gramos salen
     del liquido, que es quien cierra el kilo, y nada mas se mueve. El
     equilibrio se hace cuando USTED lo pide, con el boton Formular. */
  /* CASILLA VACIA O SIN PERILLA: entra con lo de oficio y se balancea. */
  const fijo=!ADJ_ROLES.includes(I.role);
  const it={id,g:gramosDeEntrada(I),fixed:fijo};
  cur.items.push(it);
  const g0=it.g;
  if(fijo&&I.role!=='estab')entrarConLoQuePideLaFamilia(it);
  /* NI AL ENTRAR SE PUEDE PASAR DEL LOTE.
     Los sabores entran CLAVADOS, y el balanceador no puede bajar lo que
     esta clavado: añadiendo frutas una detras de otra, en Auto, la masa
     fija se comia el kilo y el lote subia a 1.159, 1.193, 1.225... sin
     que nada lo dijera. El tope es el mismo que el de su deslizador: el
     lote menos lo que ya esta clavado en los demas. */
  const topeEntrada=topeDeIngrediente(cur.items.length-1);
  let recortado=false;
  if(it.g>topeEntrada+0.05){it.g=Math.max(0,Math.round(topeEntrada*10)/10);recortado=true;}
  /* En MANUAL nadie cuadra el kilo por su cuenta: los gramos del
     ingrediente nuevo salen del hueco que quede y de los sueltos. Sin
     esto, ir añadiendo en manual dejaba el lote en 5.512 g sin decirlo
     -lo saco el barrido de botones del 4 dic 2026-. */
  let ced=null;
  if(!ui.auto){
    ced=cederGramos(it.g,cur.items.length-1);
    if(ced.falta>0.05){
      it.g=Math.max(0,Math.round((it.g-ced.falta)*10)/10);
      ced.tope=true;
    }
  }
  if(ui.auto)runBalance();refreshAll('ing');
  const subido=it.g>g0+0.5;
  toast(`${I.n}: ${fmt0(gVista(it.g))} g`
    +(subido?', que es lo que pide esta familia.':fijo?' como ingrediente fijo.':' como ajustable.')
    +((recortado||(ced&&ced.tope))?` El lote ya estaba lleno y el resto está clavado 📌: entra con lo que cabía.`
      :(ced&&ced.cedieron.length?` ${ced.cedieron.slice(0,2).join(' · ')}${ced.cedieron.length>2?' …':''}.`:'')));
  proponerFamilia(I);
}
function knobParts(k,c){
  const P=KNOB_PARTS[k];if(!P)return [];
  const m=c.mass||1000;
  /* Dos clases de fila. Las PROPIAS: los ingredientes que viven en esta
     casilla, con su deslizador y sus botones. Y las de fuera, APAGADAS:
     la leche aporta grasa, pero la leche se mueve en Liquido, asi que en
     Grasa aparece en gris, sin mandos y diciendo donde se toca.
     Asi no se pierde de donde sale cada cifra y a la vez se ve de un
     golpe desde donde se puede mover cada cosa. Las de fuera solo salen
     si aportan algo que se note: por debajo del 0,5 % serian ruido. */
  return cur.items.map((it,i)=>({i,it,I:ing(it.id)}))
    .filter(x=>x.I)
    /* Una casilla de PESO -el liquido- mide lo que pesan sus
       ingredientes sobre el lote, no lo que aportan. Y no lleva filas
       "tambien": aqui un ingrediente esta en la casilla o no esta, y
       preguntar cuanto peso aporta la nata al liquido no significa
       nada. El agua que trae la nata se lee en Composicion. */
    .map(x=>Object.assign(x,{pts:P.peso?(x.it.g/m*100):(x.it.g*P.f(x.I)/100/m*100), propia:cajaDeIng(x.I)===k}))
    .filter(x=>P.peso?x.propia:(x.propia||x.pts>=0.5))
    .sort((a,b)=>(b.propia?1:0)-(a.propia?1:0)||b.pts-a.pts||b.it.g-a.it.g);
}
/* Los ingredientes que se pueden poner EN LUGAR del que hay: los mismos
   que se podrian anadir a esta casilla, mas el que esta puesto. Cambiar
   no es quitar y volver a anadir: los gramos y el chinche se quedan. */
function ingSwapOptions(k,actual){
  const P=KNOB_PARTS[k];const min=P?(P.min||1):0;
  const dentro=new Set(cur.items.map(i=>i.id));
  const aptos=ings().filter(I=>I.role!=='inclusion'&&
    (I.id===actual||(!dentro.has(I.id)&&(!P||P.todos||P.f(I)>=min))));
  const cats={};aptos.forEach(I=>{(cats[I.cat]=cats[I.cat]||[]).push(I);});
  const orden=['Azúcares','Lácteos','Grasas','Chocolate y cacao','Frutos secos','Fruta',
               'Fibras y sólidos','Bebidas vegetales','Huevo','Estabilizantes','Alcohol','Otros'];
  const pos=c2=>{const i=orden.indexOf(c2);return i<0?99:i;};
  return Object.entries(cats).sort((a,b)=>pos(a[0])-pos(b[0]))
    .map(([c2,arr])=>`<optgroup label="${esc(c2)}">${arr.sort((a,b)=>a.n.localeCompare(b.n))
      .map(I=>`<option value="${I.id}" ${I.id===actual?'selected':''} title="${esc(aporteTexto(I))}">${esc(I.n)}</option>`).join('')}</optgroup>`).join('');
}
/* =====================================================================
   QUE APORTA CADA INGREDIENTE
   ---------------------------------------------------------------------
   Para formular bien hay que saber que trae cada cosa, y no solo lo que
   trae a la casilla donde esta: una cobertura del 70 % pone grasa,
   azucar y cacao magro a la vez, y las tres cuentan.
   Esta ficha sale al poner el raton encima del nombre de un ingrediente
   -en la receta y en las listas de añadir y de cambiar- con todo lo que
   aporta por cada 100 g. La tabla entera, con buscador, sigue estando en
   la pestaña Ingredientes.
   ===================================================================== */
function aporteTexto(I){
  if(!I)return '';
  const l=[I.n+' · por cada 100 g'];
  const gl=I.mgl||0, gc=I.mgc||0, go=I.mgo||0, g=gl+gc+go;
  if(g>0.05){const de=[gl>0.05?'láctea '+fmt(gl,1):'',gc>0.05?'de cacao '+fmt(gc,1):'',go>0.05?'vegetal '+fmt(go,1):''].filter(Boolean);
    l.push('Grasa '+fmt(g,1)+' %'+(de.length>1?' ('+de.join(' · ')+')':''));}
  const msnf=(I.cas||0)+(I.ser||0)+(I.lac||0);
  if(msnf>0.05)l.push('Sólidos lácteos '+fmt(msnf,1)+' % · de ellos lactosa '+fmt(I.lac||0,1));
  if((I.pro||0)>0.05)l.push('Proteína no láctea '+fmt(I.pro,1)+' %');
  const az=(I.azu||0)+(I.pol||0);
  if(az>0.05)l.push('Azúcares '+fmt(az,1)+' %'+((I.pol||0)>0.05?' (polialcoholes '+fmt(I.pol,1)+')':''));
  if((I.cac||0)>0.05)l.push('Cacao magro '+fmt(I.cac,1)+' %');
  if((I.gel||0)>0.05)l.push('Gelificante '+fmt(I.gel,1)+' %');
  l.push('Sólidos totales '+fmt(I.sol||0,1)+' % · agua '+fmt(I.agua||0,1)+' %');
  l.push('PAC '+fmt(I.pac||0,0)+' · POD '+fmt(I.pod||0,0));
  if(I.price)l.push(money(I.price)+'/kg');
  return l.join('\n');
}
/* El nombre de la casilla donde SI se mueve un ingrediente. */
function nombreCaja(k){
  if(CAJAS_INFO[k])return CAJAS_INFO[k].n;
  const kb=KNOBS.find(x=>x.k===k);
  return kb?kb.n.split(' · ')[0].replace(/\s*\(.*\)/,''):k;
}
/* Una fila apagada: lo que aporta y donde se toca. Sin mandos, en gris,
   para que se vea de un golpe que desde aqui no se mueve. */
function filaApagada(x,k){
  const donde=nombreCaja(cajaDeIng(x.I));
  return `<div class="subk eco" data-si="${x.i}" title="${esc(aporteTexto(x.I))}&#10;&#10;Se mueve en la casilla «${esc(donde)}»">
    <span>${esc(x.I.n)} <i>en ${esc(donde)}</i></span><u></u><b>${fmt(x.pts)}<em> %</em></b></div>`;
}
/* =====================================================================
   LA CUOTA: QUE PARTE DE SU CASILLA PONE CADA INGREDIENTE
   ---------------------------------------------------------------------
   La barra de un ingrediente iba de 0 al LOTE ENTERO. Para la leche, que
   ocupa dos tercios del kilo, esta bien; para los azucares es inservible:
   los tres viven en el primer quinto de la barra, pegados unos a otros, y
   para mover la sacarosa cuatro gramos hay que apuntar a un pixel.
   En las casillas que tienen perilla -grasa, solidos lacteos, azucares-
   la barra pasa a ser la CUOTA: la barra entera es el 100 % de lo que esa
   casilla pesa, y las barras de sus ingredientes suman 100. Asi se trabaja
   una mezcla de azucares: diciendo "mas sacarosa y menos dextrosa", no
   contando gramos sobre mil. Los gramos siguen en su recuadro, que es lo
   que se lleva uno a la bascula.
   Se mide en gramos de ingrediente y no en lo que aportan, porque es lo
   que se pesa y lo que se mueve.
   ===================================================================== */
function cajaFilas(k){
  const P=KNOB_PARTS[k];if(!P)return [];
  return cur.items.map((it,i)=>({it,i,I:ing(it.id)}))
    .filter(x=>x.I&&cajaDeIng(x.I)===k&&P.f(x.I)>0);
}
function cuotaDe(k,i){
  const f=cajaFilas(k), t=f.reduce((a,x)=>a+x.it.g,0);
  if(!(t>0))return 0;
  const yo=f.find(x=>x.i===i);
  return yo?yo.it.g/t*100:0;
}
/* Mover la barra de un ingrediente de una casilla con perilla no cambia
   cuanto pesa la casilla: cambia QUIEN pone esa parte. Lo que le das a
   uno se lo quitas a los demas, en la proporcion que ya tenian, y al
   final la casilla se devuelve a su cifra exacta -un azucar no aporta lo
   mismo por gramo que otro-. Los fijados con el chinche no entran en el
   reparto: para eso esta el chinche. */
function onCuota(k,i,pct){
  const filas=cajaFilas(k);
  const yo=filas.find(x=>x.i===i); if(!yo)return;
  if(yo.it.fixed){toast(`${ing(yo.it.id).n} est\u00e1 fijado \ud83d\udccc: su\u00e9ltalo para repartirlo.`);return;}
  const otros=filas.filter(x=>x!==yo&&!x.it.fixed);
  if(!otros.length){toast('No hay con qui\u00e9n repartir: los dem\u00e1s de esta casilla est\u00e1n fijados \ud83d\udccc.');return;}
  const tot=filas.reduce((a,x)=>a+x.it.g,0); if(!(tot>0))return;
  const clavado=filas.filter(x=>x!==yo&&x.it.fixed).reduce((a,x)=>a+x.it.g,0);
  const v0=compute(cur.items)[k];
  pct=clamp(pct,0,(tot-clavado)/tot*100);
  const mio=tot*pct/100, resto=Math.max(0,tot-clavado-mio);
  const sumaOtros=otros.reduce((a,x)=>a+x.it.g,0)||1;
  yo.it.g=Math.round(mio*10)/10;
  otros.forEach(x=>{x.it.g=Math.round(x.it.g/sumaOtros*resto*10)/10;});
  moverEnProporcion(k,v0);
  refreshAll('cuota');
}
function subKnobHTML(k,c){
  const rows=knobParts(k,c);
  /* NADA DE TEXTO EN PANTALLA. Una casilla vacia ya se ve vacia, y lo que
     es y para que sirve lo dice el tooltip de su nombre. Eran ocho o nueve
     renglones de explicacion repetidos por toda la columna. */
  if(!rows.length)return '';
  if(!rows.some(x=>x.propia)&&k==='solids')
    return rows.map(x=>filaApagada(x,k)).join('');
  /* ROTULO DE COLUMNA, UNA VEZ POR CASILLA.
     En grasa, solidos lacteos y azucares conviven dos cifras por fila:
     la CUOTA -lo que ese ingrediente pone de la casilla, y las de una
     casilla suman 100- y los GRAMOS. Esa distincion no se descubre
     probando, asi que habia un parrafo en la leyenda explicandola. Un
     rotulo encima de sus columnas dice lo mismo sin ocupar un parrafo, y
     lo dice donde hace falta en vez de a tres palmos de distancia. */
  const cabe=PROP_CAJAS.includes(k)&&rows.some(x=>x.propia)
    ? `<div class="subk-cab"><s>ingrediente</s>
         <b title="Lo que este ingrediente pone de la casilla. Las cuotas de una casilla suman 100 %: lo que le quites a uno se lo reparten los demás, y la casilla sigue pesando lo mismo.">cuota</b>
         <u title="Lo que pesa de verdad, en gramos por kilo de mezcla.">gramos</u></div>` : '';
  /* El boton va al PIE de la lista, no en la cabecera: se usa DESPUES de
     elegir los azucares y de anclar los que quieras dejar quietos. En la
     cabecera no cabia -dejaba el nombre de la casilla en cero pixeles y
     sin el no se podian plegar los ingredientes-. */
  const pie=k==='sugars'&&rows.some(x=>x.propia)
    ? `<button class="slv" data-action="resolver-az" title="Reparte los azúcares para cumplir EXACTAMENTE los tres objetivos —azúcares, PAC y POD— tocando solo los azúcares y el líquido que cuadra el kilo.&#10;&#10;Lee los objetivos de las tres perillas y deja quietos los azúcares que tengan 📌.">∑ Sólo los azúcares<em>reparte azúcares, PAC y POD sin tocar nada más</em></button>` : '';
  let primeraFuera=true;
  return cabe+rows.map(x=>{
    if(!x.propia){const cab=primeraFuera?`<div class="eco-hd" title="Estos ingredientes viven en otra casilla, pero también aportan a ésta">también</div>`:'';primeraFuera=false;return cab+filaApagada(x,k);}
    const gv=gVista(x.it.g);
    const peq=gv<20;
    /* LA BARRA LLEGA AL LOTE ENTERO. Antes el tope era dos o tres veces lo
       que el ingrediente pesaba en ese momento, asi que no habia forma de
       llevar uno solo a llenar el kilo: la barra se acababa antes. Ahora
       cada barra va de 0 al lote completo, que es lo que de verdad dice:
       cuanto de la receta ocupa este ingrediente. Si pones un kilo de
       arandanos, llenan el kilo y no cabe nada mas, que es justo lo que
       tiene que pasar. Para las cantidades finas -4 g de neutro- esta la
       casilla de los gramos, que por eso se agranda. */
    /* La barra llega hasta donde el ingrediente PUEDE llegar: el lote
       menos lo que haya clavado en los demas. Un control que te deja
       pedir lo imposible es un control que miente. */
    const tope=Math.max(10,Math.round(gVista(topeDeIngrediente(x.i))));
    const paso=peq?0.1:1, dec=peq?1:0;
    /* Para cambiar un ingrediente se pulsa su nombre y sale la lista.
       No hace falta un boton al lado: el nombre ES el boton. */
    if(ui.swap&&ui.swap.k===k&&ui.swap.i===x.i)
      return `<div class="subk swapping" data-si="${x.i}">
        <div class="sk-cambio"><span>Cambiar ${esc(x.I.n)} por…</span><b>${fmt0(gv)} g se quedan</b></div>
        <div class="sk-tk fila"><select class="sw-sel" data-swap="${x.i}" data-k="${k}">${ingSwapOptions(k,x.it.id)}</select>
          <button class="mn" data-action="swap-cancel" title="Dejarlo como está">×</button></div></div>`;
    /* Las dos cifras -los gramos y el % que aporta- en dos columnas de
       ancho fijo, para que caigan una debajo de otra a lo largo de toda
       la lista. Debajo, la barra sola y fina: es para agarrarla, no para
       leerla. */
    /* LA FILA, COMO EN UN REVELADOR DE FOTOGRAFIA
       nombre a la izquierda y la cifra a la derecha del todo, en la misma
       linea; debajo, la barra sola y a lo ancho. El chinche y el menos
       salen del flujo: no ocupan nada hasta que el raton entra en la fila.
           Leche entera                     58,6 %   [ 666 ] g
           ─────────────○────────────────────────── */
    /* EL CHINCHE Y LA x VIVEN EN LA FILA, no encima de ella. Estaban
       fuera del flujo, pegados al borde y transparentes hasta que el
       raton entraba: entonces aparecian ENCIMA de la casilla de los
       gramos y tapaban justo la cifra que ibas a leer. Ahora tienen su
       columna, siempre la misma, y lo que cambia no es que esten o no
       sino cuanto se ven: apagados mientras no hacen falta.
       LA BARRA DE UNA CASILLA CON PERILLA es la CUOTA del ingrediente
       dentro de ella: la barra entera es el 100 % del azucar de la
       receta, no el kilo. Los gramos siguen en su recuadro. */
    const esMezcla=PROP_CAJAS.includes(k);
    const parte=esMezcla?cuotaDe(k,x.i):0;
    /* data-sid es la identidad; data-si queda solo para el CSS y los
       selectores que ya existian. Un indice se corre en cuanto se borra
       un ingrediente de CUALQUIER casilla, y entonces la perilla rotulada
       "sacarosa" pasa a mover la dextrosa. */
    return `<div class="subk ${x.it.fixed?'fix':''}" data-si="${x.i}" data-sid="${esc(x.it.id)}">
      <div class="sk-hd">
        <button class="sk-nm" data-action="swap-ing" data-i="${x.i}" data-id="${esc(x.it.id)}" data-k="${k}" title="${esc(aporteTexto(x.I))}&#10;&#10;Pulsa el nombre para cambiarlo por otro ingrediente">${esc(x.I.n)}</button>
        <b title="${esMezcla?`${fmt(parte,1)} % de ${esc(nombreCaja(k).toLowerCase())} de la receta · pone ${fmt(x.pts)} % sobre la mezcla`:'Lo que pone en esta casilla, en % sobre la mezcla'}">${fmt(esMezcla?parte:x.pts)}<em> %</em></b>
        <u class="sk-g"><input class="num" type="number" data-sub="${x.i}" data-sid="${esc(x.it.id)}" min="0" step="${paso}" value="${fmtIn(gv,dec)}"><em class="ug">g</em></u>
        ${esFruta(x.I)?`<u class="sk-bx${x.it.brix!=null?' on':''}" title="°Brix medidos en ESTE lote de fruta con el refractómetro.&#10;De tabla: ${fmt(brixBase(ing(x.it.id)),1)} °Bx.&#10;Dos frutos de la misma variedad pueden traer 8 o 16: el doble de azúcar, y con PAC 190 el PAC de la receta se mueve solo.&#10;Vacío = usar el valor de tabla."><input class="num" type="number" data-brix="${esc(x.it.id)}" min="0" max="40" step="0.5" value="${x.it.brix!=null?fmtIn(x.it.brix,1):''}" placeholder="${fmt0(brixBase(ing(x.it.id)))}"><em class="ug">°Bx</em></u>`:''}</div>
      <div class="sk-tk">${esMezcla
        ? `<input type="range" data-share="${x.i}" data-sid="${esc(x.it.id)}" data-k="${k}" min="0" max="100" step="0.1" value="${fmtIn(parte,1)}" title="${esc(x.I.n)}: ${fmt(parte,1)} % de ${esc(nombreCaja(k).toLowerCase())}. La barra entera es el 100 %; lo que le quites se lo reparten los demás y la casilla sigue pesando lo mismo.">`
        : `<input type="range" data-sub="${x.i}" data-sid="${esc(x.it.id)}" min="0" max="${tope}" step="${paso}" value="${fmtIn(gv,dec)}" title="${esc(x.I.n)}: ${fmt0(gv)} g. La barra entera es el lote.">`}
        <span class="sk-acts">
          <button class="pin2 ${x.it.fixed?'on':''}" data-action="pin" data-i="${x.i}" data-id="${esc(x.it.id)}" title="${x.it.fixed?'Fijado: ni el balanceador ni el reparto lo tocan. Pulsa para soltarlo.':'Suelto: el balanceador y el reparto pueden moverlo. Pulsa para fijarlo.'}">📌</button>
          <button class="mn" data-action="del-ing" data-i="${x.i}" data-id="${esc(x.it.id)}" title="Quitar ${esc(x.I.n)} de la receta">×</button></span></div></div>`;}).join('')+pie;
}
/* =====================================================================
   LA MESA — limites, perilla e ingredientes en un solo grafico
   ---------------------------------------------------------------------
   Estaban en tres paneles distintos y en dos columnas: los limites de la
   familia en una, la perilla en otra y los gramos en una tercera. Eran la
   misma conversacion partida en tres.
   Ahora cada categoria es un bloque: arriba lo que la familia permite,
   en violeta porque es un limite y no un mando; debajo la perilla que
   gobierna el total; y debajo los ingredientes que lo forman, cada uno
   con su deslizador y con cuanto aporta A ESA categoria.
   Un ingrediente sale en todas las categorias a las que aporta: la leche
   entera esta en grasa, en solidos lacteos y en solidos totales, porque
   de verdad aporta a las tres. Por eso la lista plana de abajo sigue
   existiendo: es la unica donde cada ingrediente sale una sola vez, y es
   la que te llevas a pesar.
   ===================================================================== */
/* A que categoria pertenece cada limite de familia. Los que no son el
   total de una categoria sino un tope de una parte (lactosa, proteina,
   cacao magro, pasta, zumo, fruta) van igualmente con su categoria, pero
   marcados como sub-limite: no hay perilla que los mueva directamente. */
const LIM_EN={grasa:'fat', pasta:'fat',
              eslm:'msnf', lactosa:'msnf', lactosa_agua:'msnf', prot:'msnf',
              azucar:'sugars', solidos_p:'sugars',
              solidos:'solids', agua:'solids', torta:'solids', fruta:'solids',
              zumo:'solids', fibra:'solids'};
/* LIM_TOTAL se define ahora arriba, junto a familyChecks: un limite que es
   el TOTAL de su categoria se dibuja pegado a la perilla Y se mide contra
   el rango de la familia. Los demas son topes de una parte y van aparte,
   en su propia linea. */
/* Lo que una casilla sin perilla ensena como cifra: la suma de lo que
   sus ingredientes ponen en el mix, en % — la misma cuenta que hace cada
   sub-perilla para su linea. */
function valorCaja(k,c){
  const I0=CAJAS_INFO[k];if(I0&&I0.val)return I0.val(c);
  /* Lo que ponen LOS SUYOS, no todos: con "todos", la casilla de "mas
     ingredientes" marcaba 100 % del mix, que es la receta entera. */
  return knobParts(k,c).reduce((t,x)=>x.propia?t+x.pts:t,0);
}
function mesaCats(c){
  const T=TYPES[cur.type], checks=familyChecks(cur,c);
  const out=[];
  MESA_ORDEN.forEach(k=>{
    const kb=PANEL_KNOBS.find(x=>x.k===k);
    if(kb){
      const lims=checks.filter(L=>LIM_EN[L.k]===k);
      const total=lims.find(L=>LIM_TOTAL[L.k]===k)||null;
      const subs=lims.filter(L=>L!==total);
      const gobierna=T.locks.includes(k);
      const valor=c[k]||0;
      if(gobierna||total||subs.length||valor>=0.5||knobParts(k,c).some(x=>x.propia))out.push({k,kb,total,subs,gobierna,valor});
      return;
    }
    const I=CAJAS_INFO[k];if(!I)return;
    out.push({k,info:I,subs:[],valor:valorCaja(k,c)});
  });
  return out;
}
/* La firma dice QUE casillas hay, con que limites y QUE INGREDIENTES
   lleva la receta; no sus cifras, que si cambiara con cada gramo la mesa
   se reconstruiria bajo el raton.
   Lo de los ingredientes no estaba y era un fallo de los gordos: los
   selectores de "añadir" de cada casilla excluyen lo que ya esta en la
   receta, asi que al quitar la sacarosa el selector seguia siendo el de
   antes -sin sacarosa- y no habia forma de volver a ponerla. Quitabas
   algo y no podias devolverlo. */
function mesaSig(c){
  return cur.items.map(i=>i.id).join()+'|'
    +mesaCats(c).map(x=>x.k+':'+(x.total?x.total.k:'')+':'+x.subs.map(L=>L.k).join('+')).join('|');
}
/* La barra de un limite. Es la misma lectura que antes pero en violeta,
   para que no se confunda con la zona verde de la perilla: una dice lo
   que la familia permite, la otra lo que tu has pedido. */
/* Las dos marcas violetas del limite duro, sobre la barra que ya estaba.
   Antes el limite era una barra entera encima de la perilla: dos graficos
   para decir una cosa. */
function limMarcasHTML(L,kb){
  if(!L)return '';
  const p=v=>clamp((v-kb.min)/(kb.max-kb.min)*100,0,100);
  let m='';
  if(L.min!=null)m+=`<s class="lmk" style="left:${p(L.min)}%"></s>`;
  if(L.max!=null)m+=`<s class="lmk" style="left:${p(L.max)}%"></s>`;
  return m;
}
function limBarHTML(L,clase){
  const lo=L.min!=null?L.min:0, hi=L.max!=null?L.max:L.min*2.2;
  const span=Math.max(hi*1.35,L.v*1.1,0.001);
  const p=v=>clamp(v/span*100,0,100);
  return `<div class="limf ${L.st} ${clase||''}" data-action="lim" data-k="${L.k}" title="${esc(L.why)}">
    <div class="lf-top"><b>${esc(L.n)}</b><span>${esc(L.msg)}</span></div>
    <div class="lf-bar"><i style="left:${p(lo)}%;width:${Math.max(p(hi)-p(lo),2)}%"></i><u style="left:${p(L.v)}%"></u></div>
    <div class="lf-why">${esc(L.why)}</div></div>`;
}
function mesaHTML(c){
  c=c||compute(cur.items);
  const cajas=mesaCats(c);
  const caja=x=>{
    /* El selector de anadir estaba siempre desplegado y eran 35 px en
       cada una de las nueve casillas, casi la altura de una pantalla
       entre todas, para una cosa que se usa de vez en cuando. Ahora es
       un + en la cabecera de la casilla y el selector sale al pulsarlo. */
    /* Dos botones y no cinco: un + al final de la lista para sumar un
       ingrediente y un − en cada fila para restarlo. Plegar la lista se
       hace pulsando el nombre de la casilla, y cambiar un ingrediente,
       pulsando el suyo. */
    /* UN SOLO GESTO PARA ANADIR. Eran tres cosas para una: un +, un
       desplegable y un boton "anadir". Ahora el + abre el desplegable y
       elegir en el desplegable YA lo anade. Dos elementos, y solo uno a la
       vista mientras no lo uses. */
    const ops=ingOptionsDe(x.k);
    /* EL ＋ ES LA LISTA. Eran dos gestos y tres elementos para una sola
       cosa: un boton ＋ que desplegaba un desplegable que a su vez habia
       que abrir para elegir. Ahora el ＋ ES el desplegable: lo pulsas, se
       abre la lista de lo que cabe en esta casilla, eliges y ya esta. */
    const add=ops?`<select class="add-sel" data-addcat="${x.k}" title="Añadir un ingrediente a esta casilla"><option value="">＋ añadir</option>${ops}</select>`:'';
    const mas='', ver='';
    /* La base liquida vivia en un plegable de la columna de la izquierda
       y decia lo mismo que esta casilla con otras palabras: dos sistemas
       para una sola cosa. Ahora el selector de base esta DENTRO de la
       casilla del liquido, justo encima de los litros que lo forman. */
    /* La explicacion de la casilla vive en el tooltip de su NOMBRE: se lee
       poniendo el cursor encima, sin ocupar dos renglones de pantalla en
       cada una de las nueve casillas. */
    if(x.info)return `<div class="cat info${x.info.aparte?' aparte':''}" data-cat="${x.k}">
      <div class="cat-hd"><button class="cat-t" data-action="ver-subs" data-k="${x.k}" title="${esc(x.info.n)} — ${esc(x.info.nota)}&#10;&#10;Pulsa para ${subOpen(x.k)?'plegar':'ver'} sus ingredientes">${esc(x.info.n)}</button><i>${esc(x.info.um)}</i><u class="cat-val"><b data-val="${x.k}">${fmt(x.valor)}</b><em class="ug">%</em></u></div>
      <!-- El recuadro de "Base" salia solo aqui y convertia a Liquido en la
           unica casilla con forma propia. La base se elige cambiando el
           ingrediente de la lista, igual que en todas las demas: un
           segundo mando para lo mismo, y solo en una. -->
      ${x.info.barra?cajaBarraHTML(x.k):''}
      <div class="subk-wrap" id="sub-${x.k}"></div>${add}${x.k==='otros'?`<a href="#" data-action="ing-new" class="mp-new">dar de alta un ingrediente nuevo</a>`:''}</div>`;
    return `<div class="cat${x.gobierna?'':' nogob'}${x.total?' '+x.total.st:''}" data-cat="${x.k}">
      ${knobHTML(x.kb,x.total)}
      ${x.subs.length?`<div class="cat-subs">${x.subs.map(L=>limBarHTML(L)).join('')}</div>`:''}
      ${add}</div>`;
  };
  /* El aire no es una perilla del balanceador, pero es una casilla mas de
     la mesa y se lee con las demas: estaba suelto debajo, al ancho de la
     columna y del doble de alto que el resto. */
  /* El aire ya no esta en la mesa. No lo decide la formula sino la
     mantecadora y lo que la mezcla es capaz de retener, no se fija sino
     que se MIDE pesando un litro de helado, y el balanceador no puede
     moverlo moviendo gramos. Su sitio es Ajustes, con la densidad, la
     cubeta y el peso de bola, que son los otros datos de la casa y no de
     la receta. Desde el formulador se sigue pudiendo tocar en el atajo
     "Cuerpo y grasa", eligiendo Manual. */
  return `<div class="mesa-grid">${cajas.map(caja).join('')}</div>`;
}
/* Los limites se recalculan con cada cambio; las perillas y las
   sub-perillas se refrescan por su cuenta con sus ids de siempre. */
function refreshMesa(c){
  const host=document.getElementById('knobs');if(!host)return;
  const sig=mesaSig(c);
  /* Si la mesa se acaba de reconstruir, sus listas de ingredientes nacen
     vacias: hay que seguir y rellenarlas, no volverse. */
  if(host.dataset.sig!==sig){host.innerHTML=mesaHTML(c);host.dataset.sig=sig;bindKnobs();
    /* La casilla del liquido lleva dentro el selector de base, y la mesa
       se acaba de rehacer: hay que volver a pintarlo. */
    pintarCriterios();}
  mesaCats(c).forEach(x=>{
    const cat=host.querySelector(`.cat[data-cat="${x.k}"]`);if(!cat)return;
    if(x.info){
      const u=cat.querySelector('[data-val]');if(u)u.textContent=fmt(x.valor);
      /* La barra de la casilla, al dia: su cifra son los gramos que
         suman sus ingredientes y su tope, lo que queda del lote. Al que
         se esta arrastrando no se le toca. */
      const bar=cat.querySelector('.cat-bar');
      if(bar){const g0=Math.round(gVista(filasDeCaja(x.k).reduce((a,y)=>a+(y.it.g||0),0)));
        const tope=Math.max(10,Math.round(gVista(topeDeCaja(x.k))));
        bar.querySelectorAll('input').forEach(inp=>{
          if(document.activeElement===inp||arrastrando(inp))return;
          if(inp.type==='range'&&+inp.max!==tope)inp.max=tope;
          if(+inp.value!==g0)inp.value=g0;});}
      refreshSub(x.k,c,null);
      return;
    }
    refreshSub(x.k,c,null);
    cat.className='cat'+(x.gobierna?'':' nogob')+(x.total?' '+x.total.st:'');
    cat.querySelectorAll('.cat-subs .limf').forEach((el,i)=>{const L=x.subs[i];if(!L)return;
      el.className='limf '+L.st;
      el.querySelector('.lf-top span').textContent=L.msg;
      const lo=L.min!=null?L.min:0, hi=L.max!=null?L.max:L.min*2.2;
      const span=Math.max(hi*1.35,L.v*1.1,0.001), p=v=>clamp(v/span*100,0,100);
      const i2=el.querySelector('.lf-bar i'), u=el.querySelector('.lf-bar u');
      i2.style.left=p(lo)+'%';i2.style.width=Math.max(p(hi)-p(lo),2)+'%';u.style.left=p(L.v)+'%';});
  });
}
/* En la mesa los ingredientes de cada categoria estan siempre a la vista:
   son la mitad del grafico, no un detalle que haya que ir a buscar. */
/* Los solidos totales son la SUMA de las otras casillas: su lista repite
   todos los ingredientes que ya estan arriba, y son 300 px. Nace plegada.
   Las demas nacen abiertas, y cualquiera se puede plegar con su flecha
   para dejar en pantalla solo las que estas tocando. */
function plegadas(){ return ui.plegadas||(ui.plegadas={solids:1}); }
function subOpen(k){ return !plegadas()[k]; }
function refreshSub(k,c,src){
  const el=document.getElementById('sub-'+k);if(!el)return;
  if(!subOpen(k)){if(el.dataset.sig){el.innerHTML='';el.dataset.sig='';}return;}
  const rows=knobParts(k,c);
  // La firma mira solo QUÉ ingredientes hay, no su orden ni si están fijados: si
  // cambiara con cada gramo, la fila se reconstruiría bajo el ratón y el arrastre
  // se rompería a la primera.
  // Y lleva la receta ENTERA, no solo los ingredientes de esta casilla, porque
  // data-si es un índice de cur.items: al borrar un ingrediente de otra casilla
  // los índices de ésta se corren y su deslizador acabaría moviendo el
  // ingrediente de al lado. Los gramos no cambian el orden de cur.items, así que
  // la firma sigue sin moverse mientras arrastras.
  const sig=cur.items.map(x=>x.id).join()+'|'+rows.map(x=>x.it.id).sort().join()+'|'+escalaLote();
  const tocando=el.contains(document.activeElement);
  if(el.dataset.sig!==sig&&!tocando){el.innerHTML=subKnobHTML(k,c);el.dataset.sig=sig;return;}
  // Mismo reparto: solo se actualizan las cifras, sin tocar lo que se está moviendo.
  rows.forEach(x=>{
    const row=el.querySelector(`.subk[data-si="${x.i}"]`);if(!row)return;
    /* Las filas apagadas tambien se refrescan: su aporte cambia cuando
       mueves el ingrediente en la casilla donde si vive. */
    if(!x.propia){const b=row.querySelector('b');if(b)b.innerHTML=fmt(x.pts)+'<em> %</em>';return;}
    row.classList.toggle('fix',!!x.it.fixed);
    /* En una casilla con perilla la cifra de la izquierda es la CUOTA
       -lo que este pone de los azucares de la receta-, y es la que mueve
       su barra. En las demas sigue siendo lo que pone sobre la mezcla. */
    const esMezcla=PROP_CAJAS.includes(k);
    const parte=esMezcla?cuotaDe(k,x.i):0;
    row.querySelector('b').innerHTML=fmt(esMezcla?parte:x.pts)+'<em> %</em>';
    const pin=row.querySelector('.pin2');if(pin)pin.classList.toggle('on',!!x.it.fixed);
    const gv=gVista(x.it.g);
    const dec=gv<20?1:0;
    /* El campo de Brix se marca cuando el lote trae un valor propio: de un
       vistazo se ve que esa fruta NO esta usando la composicion de tabla. */
    const bx=row.querySelector('.sk-bx');
    if(bx)bx.classList.toggle('on',x.it.brix!=null);
    row.querySelectorAll('input').forEach(inp=>{
      if(document.activeElement===inp||arrastrando(inp))return;   // el que se está moviendo no se toca
      if(inp.dataset.brix!=null){inp.value=x.it.brix!=null?fmtIn(x.it.brix,1):'';return;}
      if(inp.dataset.share!=null){inp.value=fmtIn(parte,1);return;}
      /* El tope es lo que queda del lote tras los clavados: cambia al
         clavar o soltar un 📌, no solo al cambiar el lote. */
      if(inp.type==='range'){const tope=Math.max(10,Math.round(gVista(topeDeIngrediente(x.i))));
        if(+inp.max!==tope)inp.max=tope;}
      inp.value=fmtIn(gv,dec);});
  });
}
const fmtIn=(v,d)=>Number(v).toFixed(d);
/* =====================================================================
   LAS FAMILIAS SE MUEVEN EN PROPORCION
   ---------------------------------------------------------------------
   Si eliges tres azucares y te gusta trabajarlos en una proporcion -mas
   sacarosa que dextrosa, un poco de glucosa-, al subir la perilla de los
   azucares los tres tienen que subir a la vez y guardando esa
   proporcion. No lo hacia: la perilla solo movia un OBJETIVO y era el
   balanceador el que decidia cuanta dextrosa querias, asi que el reparto
   que acababas de hacer a mano se deshacia en el mismo gesto.
   Ahora mover la perilla de una familia escala EN BLOQUE los gramos de
   los ingredientes que viven en su casilla -el mismo factor para todos,
   asi que la proporcion no se mueve- y solo despues se balancea el resto
   -el liquido, la nata, el polvo- para que el kilo siga siendo un kilo.
   Las perillas de PAC, POD y solidos totales no tienen casilla propia
   -los solidos son la SUMA de las otras-, asi que ahi sigue mandando el
   reparto de siempre.
   Con el boton 🔗 echado, la proporcion se guarda tambien cuando mueves
   OTRA perilla: el balanceador trata esa casilla como si estuviera toda
   con el chinche puesto.
   ===================================================================== */
const PROP_CAJAS=['fat','msnf','sugars'];
function propOn(k){ return !!(cur&&cur.prop&&cur.prop[k]); }
function propBotonHTML(kb){
  if(!PROP_CAJAS.includes(kb.k))return '';
  const on=propOn(kb.k);
  return `<button class="pr ${on?'on':''}" data-action="prop" data-k="${kb.k}" title="${on
    ?'Proporción echada: los ingredientes de esta casilla suben y bajan siempre a la vez, guardando el reparto que tienen ahora, y el balanceador no los toca. Pulsa para soltarla.'
    :'Mover esta perilla ya mueve sus ingredientes en proporción. Pulsa para que el reparto se guarde también cuando muevas otras perillas.'}">🔗</button>`;
}
/* Los ingredientes que la perilla de esta familia mueve: los que viven
   en su casilla, los que de verdad aportan a ella y los que no estan
   clavados con el chinche. */
function propIdx(k){
  const P=KNOB_PARTS[k];if(!P)return [];
  return cur.items.map((it,i)=>({it,i,I:ing(it.id)}))
    .filter(x=>x.I&&cajaDeIng(x.I)===k&&P.f(x.I)>0&&x.it.g>0&&!x.it.fixed);
}
/* Escala sus gramos por un mismo factor hasta que la casilla da lo que
   le pides, y cuadra el kilo con el liquido principal.
   Lo del kilo no es un detalle: la composicion es siempre un % SOBRE EL
   KILO, asi que subir el azucar sube tambien la masa y la cifra no caia
   donde la pedias -pedias 24 y daba 23,7-. Al quitarle al liquido lo que
   se le pone al azucar, el kilo no se mueve y la cifra sale exacta.
   Por biseccion y no por regla de tres porque el liquido tambien aporta
   a la casilla -la leche pone grasa y pone lacteos-, asi que la cuenta no
   es lineal.
   El factor no baja de 0,02: si llegara a cero los gramos se perderian y
   la fila se saldria del reparto -propIdx pide g>0-, asi que al querer
   volver a subir la perilla ya no habria nada que escalar. */
function moverEnProporcion(k,objetivo){
  const rows=propIdx(k);if(!rows.length)return null;
  const base=rows.map(x=>x.it.g), suma0=base.reduce((a,g)=>a+g,0);
  const veto=new Set(rows.map(x=>x.i));
  const cand=cur.items.map((it,i)=>({it,i,I:ing(it.id)}))
    .filter(x=>x.I&&!x.it.fixed&&!veto.has(x.i));
  const liq=cand.filter(x=>['liquido','lacteo'].includes(x.I.role)).sort((a,b)=>b.it.g-a.it.g)[0]
    ||cand.sort((a,b)=>b.it.g-a.it.g)[0];
  const masa0=cur.items.reduce((a,it)=>a+(it.g||0),0);
  const resto=masa0-suma0-(liq?liq.it.g:0);
  const pon=f=>{
    rows.forEach((x,j)=>{x.it.g=base[j]*f;});
    if(liq)liq.it.g=Math.max(0,1000-resto-suma0*f);
    return compute(cur.items)[k];
  };
  /* =====================================================================
     EL KILO MANDA SOBRE LA CIFRA PEDIDA
     ---------------------------------------------------------------------
     pon() clavaba el liquido en cero con un Math.max y seguia agrandando
     la casilla: la busqueda alcanzaba la cifra pedida, si, pero a costa
     de sacar el lote del kilo sin decirlo. Caso real: la plantilla de
     yogur lleva 430 g de yogur griego clavados; al pedirle 20 % de grasa
     la leche se iba a cero, la nata seguia subiendo y el lote acababa en
     1153 g -1257 g antes de cuadrar las plantillas-, con lo que todos los
     "g por kg" de la hoja de pesada quedaban renormalizados en silencio.
     fMax es el punto en el que el liquido que compensa llega justo a
     cero: mas alla de ahi la casilla NO puede crecer. Si la cifra pedida
     cae por encima, se para ahi y la pantalla lo dice con las palabras
     que ya tenia: "lo pides y la receta no llega".
     ===================================================================== */
  const fMax=suma0>0?Math.max(0.02,(1000-resto)/suma0):1;
  let lo=0.02,hi=1;
  if(pon(1)<objetivo){while(hi<64&&pon(hi)<objetivo)hi*=2;lo=hi/2;}
  for(let n=0;n<24;n++){const mid=(lo+hi)/2;if(pon(mid)<objetivo)lo=mid;else hi=mid;}
  const f=Math.min(Math.max(0.02,(lo+hi)/2),fMax);
  pon(f);
  rows.forEach((x,j)=>{x.it.g=Math.round(base[j]*f*10)/10;});
  if(liq)liq.it.g=Math.round(liq.it.g*10)/10;
  return rows.map(x=>x.i);
}
/* El renglon de "qué se ha movido" del pie de la mesa. Estaba dentro de
   runBalance y ahora hacen falta dos pasadas del balanceador por gesto,
   asi que se apunta una sola vez contra la receta de antes del gesto. */
function anotarCambios(before){
  ui.changes=cur.items.map(it=>{const b=before.find(x=>x.id===it.id);const d=it.g-(b?b.g:0);
    return {id:it.id,d};}).filter(x=>Math.abs(x.d)>=0.5);
}
/* =====================================================================
   DE DONDE SALE EL NUMERO: LO QUE PROPONE EL PRESET
   ---------------------------------------------------------------------
   Dos cosas distintas se llaman preset en esta pantalla, y las dos dejan
   su marca en rosa sobre la barra de la perilla:
     el CRITERIO DE AUTOR publica una horquilla -Corvitto da la grasa
       entre el 6 y el 10 %- y se dibuja como una banda con sus dos topes;
     la PLANTILLA es una receta ya pesada y no publica horquilla ninguna,
       asi que lo que se marca es la cifra con la que entro.
   Asi, al mover la perilla, se ve de un golpe si te estas yendo de lo
   que el preset proponia y cuanto.
   ===================================================================== */
const PRESET_CAMPO={fat:'grasa',msnf:'magros',sugars:'azucares',solids:'st'};
function presetBanda(k){
  const m=METODOS.find(x=>x.id===metodoActivo());if(!m)return null;
  const campo=PRESET_CAMPO[k];if(!campo)return null;
  const rg=(m.rangos&&m.rangos[campo]!=null)?m.rangos[campo]:(m.extra&&m.extra[campo]);
  if(rg==null)return null;
  if(typeof rg==='number')return {v:rg,autor:m.autor,n:m.n};
  if(!Array.isArray(rg)||(rg[0]==null&&rg[1]==null))return null;
  return {lo:rg[0],hi:rg[1],autor:m.autor,n:m.n};
}
/* Lo que el preset deja escrito en la barra, en texto, para el tooltip. */
function presetTexto(kb){
  const out=[];
  const B=presetBanda(kb.k);
  if(B){
    const cifra=B.v!=null?fmt(B.v,kb.d)
      :(B.lo!=null&&B.hi!=null?fmt(B.lo,kb.d)+'–'+fmt(B.hi,kb.d)
        :(B.lo!=null?'desde '+fmt(B.lo,kb.d):'hasta '+fmt(B.hi,kb.d)));
    out.push('Rosa: '+B.autor+' publica '+cifra+' '+(kb.um||''));
  }
  const R=cur&&cur.tplRef;
  if(R&&R.vals&&R.vals[kb.k]!=null)
    out.push('Rosa: la plantilla «'+R.n+'» entró con '+fmt(R.vals[kb.k],kb.d)+' '+(kb.um||''));
  return out;
}
function presetMarcasHTML(kb){
  const p=v=>clamp((v-kb.min)/(kb.max-kb.min)*100,0,100);
  let h='';
  const B=presetBanda(kb.k);
  if(B){
    if(B.v!=null)h+=`<s class="pmk" style="left:${p(B.v)}%"></s>`;
    else{
      const lo=B.lo!=null?B.lo:kb.min, hi=B.hi!=null?B.hi:kb.max;
      h+=`<div class="pzn" style="left:${p(lo)}%;width:${Math.max(p(hi)-p(lo),1.5)}%">`
        +(B.lo!=null?'<s class="a"></s>':'')+(B.hi!=null?'<s class="b"></s>':'')+'</div>';
    }
  }
  const R=cur&&cur.tplRef;
  if(R&&R.vals&&R.vals[kb.k]!=null)h+=`<s class="pmk" style="left:${p(R.vals[kb.k])}%"></s>`;
  return h;
}
/* La firma dice QUE preset manda: si no cambia, las marcas no se vuelven
   a dibujar. Sin esto habria que rehacerlas en cada fotograma de un
   arrastre. */
function presetSig(){
  const R=cur&&cur.tplRef;
  return metodoActivo()+'|'+(R?R.id:'')+'|'+cur.type;
}
/* El paso de los botones − y + de una perilla. El de la barra es 0,1,
   que para pulsar es demasiado fino: cinco clics para mover medio punto.
   Medio punto por clic es lo que se nota en la receta. */
function pasoKnob(kb){ return kb.d?0.5:5; }
function PASO_TXT(kb){ return fmt(pasoKnob(kb),kb.d)+' '+(kb.u||'%'); }
/* =====================================================================
   DE QUE ESTA HECHA LA CIFRA DE LA PERILLA
   ---------------------------------------------------------------------
   La perilla decia 10,2 % de azucares y no decia de donde salian. Si
   echas 291 g de chocolate del 64 %, ese chocolate trae su propio azucar
   y su propia grasa, y la leche trae lactosa: la receta se mueve sola y
   el usuario tiene que poder VERLO en la perilla, no deducirlo.
   Esta tira va debajo de la cifra y dice de que esta hecha, con las
   partes que de verdad la componen y sus puntos sobre la mezcla.
   Es lo mismo que ya calculaba compute(); solo que no se enseñaba.
   ===================================================================== */
function desgloseKnob(k,c){
  const p=[];
  const add=(n,v,t)=>{if(v>0.05)p.push({n,v,t});};
  if(k==='fat'){
    add('láctea',c.fatMilk,'La que viene de la leche, la nata y los lácteos.');
    add('de cacao',c.fatCocoa,'Manteca de cacao: cristaliza en frío y endurece.');
    add('vegetal',c.fatOther,'Frutos secos, coco, grasas vegetales.');
  } else if(k==='msnf'){
    /* ESLM = (caseina + sericas + lactosa) x 1,09. Cada parte va con su
       cifra de verdad y las sales minerales -ese 9 % de mas- se nombran
       aparte, para que las tres sumen lo que dice la perilla sin que
       ninguna mienta. */
    add('proteína',c.milkProt,'Caseína y proteínas séricas: dan cuerpo y retienen agua.');
    add('lactosa',c.lactose,'El azúcar de la leche. Cuenta aquí, NO en la casilla de azúcares, pero endulza y baja el punto de congelación igual.');
    add('minerales',Math.max(0,c.msnf-c.milkProt-c.lactose),'Las sales de la leche, un 9 % del ESLM.');
  } else if(k==='sugars'){
    /* Lo que de verdad quiere ver quien formula: cuanto azucar ha puesto
       el a mano y cuanto le han metido los ingredientes por su cuenta. */
    let an=0,de=0;
    cur.items.forEach(it=>{const I=ing(it.id);if(!I)return;
      const g=it.g*((I.azu||0)+(I.pol||0))/100/(c.mass||1000)*100;
      if(I.role==='azucar')an+=g;else de+=g;});
    add('añadidos',an,'Los azúcares que has puesto tú: sacarosa, dextrosa, glucosa…');
    add('de los ingredientes',de,'El azúcar que ya traen el chocolate, la fruta, el dulce de leche o la leche condensada. Sube solo al añadirlos.');
    add('polialcoholes',c.polyols,'Maltitol, eritritol y compañía.');
  } else if(k==='solids'){
    add('grasa',c.fat,'');
    add('lácteos',c.msnf,'');
    add('azúcares',c.sugars,'');
    add('otros',c.other,'Cacao magro, fibra, estabilizante, proteína no láctea.');
  }
  return p;
}
function desgloseHTML(k,c){
  const p=desgloseKnob(k,c);
  /* Con una sola parte tambien se enseña: "azúcares · de los
     ingredientes 10,2" es precisamente lo que hay que ver cuando el
     azucar no lo has puesto tu sino el chocolate. */
  if(!p.length)return '';
  return p.map(x=>`<span${x.t?` title="${esc(x.t)}"`:''}>${esc(x.n)} <b>${fmt(x.v,1)}</b></span>`).join('');
}
function knobHTML(kb,lim){const t=cur.targets[kb.k];
  return `<div class="sl ${t.lock?'':'off'}" data-k="${kb.k}" id="knob-${kb.k}"${lim?` title="${esc(lim.n)} · ${esc(lim.msg)} — ${esc(lim.why)}"`:''}>
    <div class="hd">
      <span class="nm"><button class="nmt" data-action="ver-subs" data-k="${kb.k}" title="${esc(kb.n)}${kb.hint?' — '+esc(kb.hint):''} · Pulsa para ${subOpen(kb.k)?'plegar':'ver'} sus ingredientes">${esc(kb.n.split(' · ')[0].replace(/\s*\(.*\)/,''))}</button><em class="um">${esc(kb.um||'')}</em><button class="lk ${t.lock?'on':''}" data-action="lock" data-k="${kb.k}" title="${t.lock?'La receta persigue esta cifra: el balanceador la mantiene mientras mueves lo demás. Pulsa para soltarla.':'Suelta: la perilla enseña lo que la receta da, pero no se lo pide a nadie. Pulsa para fijarla.'}">${t.lock?'🔒':'🔓'}</button>${propBotonHTML(kb)}</span>
      <span class="stp"><button data-action="knob-step" data-k="${kb.k}" data-d="-1" title="Bajar ${esc(PASO_TXT(kb))}">−</button><button data-action="knob-step" data-k="${kb.k}" data-d="1" title="Subir ${esc(PASO_TXT(kb))}">+</button></span>
      <u class="sl-g"><input class="num" type="number" data-k="${kb.k}" step="${kb.step}" value="${fmtIn(t.v,kb.d)}"><em class="ug">${esc(kb.u||'%')}</em></u></div>
    <div class="tk">
      <div class="ln"></div><div class="zn"></div><div class="pre">${presetMarcasHTML(kb)}</div>${limMarcasHTML(lim,kb)}<div class="ach"></div><input type="range" data-k="${kb.k}" min="${kb.min}" max="${kb.max}" step="${kb.step}" value="${t.v}"></div>
    <div class="st"></div><div class="desg" id="desg-${kb.k}"></div><div class="subk-wrap" id="sub-${kb.k}"></div></div>`;}
function ingListHTML(c){const m=c.mass||1;
  return cur.items.map((it,i)=>{const I=ing(it.id);if(!I)return '';const ch=ui.changes.find(x=>x.id===it.id);
    return `<div class="r" data-i="${i}" data-sid="${esc(it.id)}"><div class="n" title="${esc(I.n)} · ${ROLE_LABEL[I.role]||''}${I.pac?` · PAC ${I.pac} · POD ${I.pod}`:''}">${esc(I.n)}<small></small></div>
      <input type="number" step="0.5" min="0" value="${it.g}" data-i="${i}" data-sid="${esc(it.id)}" class="${ch?'ch':''}">
      <span class="p">${fmt(it.g/m*100)}%</span>
      <button class="pin2 ${it.fixed?'on':''}" data-action="pin" data-i="${i}" data-id="${esc(it.id)}" title="${it.fixed?'Fijo: el balanceador no lo toca':'Ajustable'}">${it.fixed?'📌':'⚙'}</button>
      <button class="x" data-action="del-ing" data-i="${i}" data-id="${esc(it.id)}" title="Quitar">×</button></div>`;}).join('');}
function changesHTML(){if(!ui.changes.length)return '';
  return ui.changes.sort((a,b)=>Math.abs(b.d)-Math.abs(a.d)).map(x=>`<span class="${x.d>0?'up':'down'}">${esc(((ing(x.id)||{}).n||x.id).split(' ')[0])} ${x.d>0?'+':''}${fmt(x.d)}</span>`).join('');}

/* ---------------------------------------------------------------------
   ENGANCHE DE EVENTOS Y REFRESCOS
   --------------------------------------------------------------------- */
/* =====================================================================
   LOS DESPLEGABLES DE "EMPEZAR"
   ---------------------------------------------------------------------
   La columna es estrecha y estos paneles traen listas largas (los ocho
   tipos de helado, doce plantillas, cuatro atajos con sus opciones). Si
   se abrieran hacia abajo empujarian todo y habria que hacer scroll para
   volver a lo de arriba. Se abren como una ficha flotante a la DERECHA de
   la columna, encima de lo que haya.
   Van con position:fixed y no absolute porque la columna recorta lo que
   se sale de ella: en absolute el panel quedaria cortado por la mitad.
   ===================================================================== */
function cerrarDesplegables(menos){
  document.querySelectorAll('.decide .pnl').forEach(p=>{
    if(p===menos)return;
    const b=p.querySelector(':scope>.body');if(b)b.removeAttribute('style');
    if(!p.classList.contains('closed')){
      p.classList.add('closed');
      const id=p.dataset.p;if(id){S.settings.panels=S.settings.panels||{};S.settings.panels[id]=true;}
    }
  });
}
function abrirDesplegable(p){
  const b=p.querySelector(':scope>.body');if(!b)return;
  if(p.classList.contains('closed')){b.removeAttribute('style');save();return;}
  cerrarDesplegables(p);save();
  const col=p.closest('.col-a').getBoundingClientRect();
  const h=p.querySelector(':scope>h3').getBoundingClientRect();
  const z=window.__zv||1,ih=innerHeight/z;
  const alto=Math.min(ih*0.72,520);
  const top=clamp(h.top/z,64,Math.max(64,ih-alto-16));
  b.style.cssText=`position:fixed;left:${Math.round(col.right/z)}px;top:${Math.round(top)}px;`
    +`width:320px;max-height:${Math.round(alto)}px;overflow-y:auto;z-index:60;`;
}
/* Al pulsar fuera, se cierran. */
document.addEventListener('pointerdown',e=>{
  if(e.target.closest('.decide'))return;
  if(document.querySelector('.decide .pnl:not(.closed)')){cerrarDesplegables(null);save();render();}
},true);
addEventListener('resize',()=>{const p=document.querySelector('.decide .pnl:not(.closed)');if(p)abrirDesplegable(p);});

/* Los oyentes de las perillas y de sus ingredientes. Van aparte porque la
   mesa se redibuja cuando cambia de familia o aparece un ingrediente
   nuevo, y hay que volver a engancharlos. */
function bindKnobs(){
  const host=document.getElementById('knobs');if(!host)return;
  /* El aire vive ahora dentro de la mesa y su deslizador no es una
     perilla del balanceador: sin esta guarda, onKnob buscaria una perilla
     sin nombre y reventaria. */
  host.querySelectorAll('.tk>input[type=range]').forEach(r=>r.addEventListener('input',e=>{if(e.target.dataset.k)onKnob(e.target.dataset.k,parseFloat(e.target.value));}));
  host.querySelectorAll('.hd input.num').forEach(r=>r.addEventListener('change',e=>{if(e.target.dataset.k)onKnob(e.target.dataset.k,parseFloat(e.target.value));}));
  host.querySelectorAll('.tk>input[type=range]').forEach(r=>r.addEventListener('dblclick',e=>{const k=e.target.dataset.k;if(!k)return;const rg=rangeFor(cur.type,k,cur.temp);onKnob(k,(rg[0]+rg[1])/2);}));
}
/* =====================================================================
   COLUMNAS AJUSTABLES A MANO
   ---------------------------------------------------------------------
   Entre columna y columna hay una franja de 1 px que ya se ve como una
   linea. Encima de cada una se coloca un tirador invisible de 9 px: se
   arrastra y las dos columnas vecinas se reparten el movimiento, sin
   tocar a las demas ni cambiar el ancho total. Doble clic en un tirador
   devuelve el reparto de fabrica.
   Los anchos se guardan en los ajustes, asi que se conservan al cerrar.
   Solo existe de 1500 px para arriba, que es donde hay cuatro columnas;
   por debajo la pagina usa otra maquetacion y los tiradores estorbarian.
   ===================================================================== */
const COL_MIN=[240,240,200,380];          // minimo de cada columna, en px
function anchosActuales(){
  const g=document.querySelector('.std-grid');if(!g)return null;
  return [...g.children].filter(e=>e.classList.contains('col-a')||e.classList.contains('col-v')
    ||e.classList.contains('col-b')||e.classList.contains('col-c'))
    .sort((a,b)=>a.getBoundingClientRect().left-b.getBoundingClientRect().left)
    .map(e=>e.getBoundingClientRect().width/(window.__zv||1));
}
/* El orden visual (perfil · graficos · criticos · ingredientes) no es el
   del DOM: lo fija grid-column en la hoja. Para escribir anchos hay que
   darlos en el orden de las PISTAS, que es el visual. */
function aplicarAnchos(px){
  const g=document.querySelector('.std-grid');if(!g||!px)return;
  g.style.setProperty('grid-template-columns',px.map(v=>Math.round(v)+'px').join(' '),'important');
}
function montarTiradores(){
  const g=document.querySelector('.std-grid');if(!g)return;
  g.querySelectorAll('.col-tira').forEach(e=>e.remove());
  if(innerWidth/(window.__zv||1)<1300)return;                       // otra maquetacion: sin tiradores
  const guardados=S.settings.colW;
  if(guardados&&guardados.length===4)aplicarAnchos(guardados);
  /* void g.offsetWidth fuerza al navegador a rehacer el calculo antes de
     medir: sin eso, al soltar el reparto de fabrica los tiradores se
     quedaban clavados donde estaban, midiendo la maquetacion vieja. */
  const colocar=()=>{
    void g.offsetWidth;
    const w=anchosActuales();if(!w)return;
    let x=0;
    g.querySelectorAll('.col-tira').forEach((t,i)=>{x+=w[i]+1;t.style.left=(x-5)+'px';});
  };
  for(let i=0;i<3;i++){
    const t=document.createElement('div');
    t.className='col-tira';t.dataset.i=i;
    t.title='Arrastre para cambiar el ancho · doble clic para volver al reparto original';
    g.appendChild(t);
  }
  colocar();
  g._colocarTiras=colocar;
  let arr=null;
  g.addEventListener('pointerdown',e=>{
    const t=e.target.closest('.col-tira');if(!t)return;
    const w=anchosActuales();if(!w)return;
    arr={i:+t.dataset.i,x0:e.clientX,w0:w.slice()};
    t.setPointerCapture(e.pointerId);e.preventDefault();
  });
  g.addEventListener('pointermove',e=>{
    if(!arr)return;
    const d=(e.clientX-arr.x0)/(window.__zv||1),i=arr.i;
    const w=arr.w0.slice();
    /* El movimiento sale de una columna y entra en la vecina: el ancho
       total no cambia y las otras dos no se enteran. */
    const dz=Math.max(COL_MIN[i]-arr.w0[i],Math.min(arr.w0[i+1]-COL_MIN[i+1],d));
    w[i]=arr.w0[i]+dz;w[i+1]=arr.w0[i+1]-dz;
    aplicarAnchos(w);colocar();
  });
  const fin=()=>{if(!arr)return;arr=null;
    const w=anchosActuales();
    if(w){S.settings.colW=w.map(Math.round);save();}
    colocar();};
  g.addEventListener('pointerup',fin);
  g.addEventListener('pointercancel',fin);
  g.addEventListener('dblclick',e=>{
    if(!e.target.closest('.col-tira'))return;
    delete S.settings.colW;save();
    g.style.removeProperty('grid-template-columns');
    colocar();
    toast('Columnas devueltas al reparto original.');
  });
  addEventListener('resize',()=>{if(g.isConnected)colocar();});
}
function afterForm(){
  montarTiradores();
  aplicarOrdenPaneles();montarArrastrePaneles();
  /* Los desplegables de Empezar nacen cerrados: son fichas flotantes y una
     ficha flotando sola al abrir la pestaña no se entiende. Ademas, antes
     de colocarla el navegador la dibuja en linea y empuja la columna. */
  document.querySelectorAll('.decide .pnl').forEach(p=>{
    p.classList.add('closed');
    const b=p.querySelector(':scope>.body');if(b)b.removeAttribute('style');
    const id=p.dataset.p;if(id){S.settings.panels=S.settings.panels||{};S.settings.panels[id]=true;}
  });
  {const kh=document.getElementById('knobs');const c0=compute(cur.items);kh.innerHTML=mesaHTML(c0);kh.dataset.sig=mesaSig(c0);}
  bindKnobs();
  pintarCriterios();
  // Las sub-perillas se crean y se destruyen al vuelo: el oyente va en el
  // contenedor, no en cada control.
  // El deslizador de aire (#ovRange / #ovNum) se retiro de la mesa hace
  // tiempo y sus dos ramas se quitaron el 3 dic 2026 al auditar el
  // cableado: enganchaban elementos que no se dibujan en ninguna vista.
  // El aire se edita en Ajustes y lo mueve el criterio "Cuerpo".
  const kh2=document.getElementById('knobs');
  kh2.addEventListener('input',e=>{
    /* La barra de una casilla entera: sube y baja todos sus
       ingredientes a la vez, guardando el reparto. */
    if(e.target.dataset.caja!=null){
      onCaja(e.target.dataset.caja,gReal(parseFloat(e.target.value)));return;}
    /* La barra de cuota de una casilla con perilla: reparte, no pesa. */
    if(e.target.dataset.share!=null){
      const i=idxDe(e.target,e.target.dataset.share);if(i<0)return;
      onCuota(e.target.dataset.k,i,parseFloat(e.target.value));return;}
    /* El Brix del lote: recalcula el mix entero, porque el azucar de la
       fruta es azucar de la receta. */
    if(e.target.dataset.brix!=null){
      const id=e.target.dataset.brix, it=cur.items.find(x=>x.id===id);
      if(it){const v=e.target.value.trim();
        if(v===''){delete it.brix;} else {it.brix=clamp(parseFloat(v)||0,0,40);}
        if(ui.auto)runBalance(); refreshAll('brix');}
      return;}
    if(e.target.dataset.sub==null)return;
    const i=idxDe(e.target,e.target.dataset.sub);if(i<0)return;
    onGram(i,gReal(parseFloat(e.target.value)));});
  document.getElementById('rName').addEventListener('input',e=>cur.name=e.target.value);
  /* El multiplicador del lote, desde el panel de Costo. */
  document.querySelector('.std').addEventListener('change',e=>{
    if(e.target.id==='costLote'){const v=parseFloat(e.target.value);
      if(isFinite(v)){ui.batchKg=clamp(v,0.1,200);refreshAll('lote');}return;}
    if(e.target.id==='ovNum'){const v=parseFloat(e.target.value);
      if(isFinite(v)){cur.overrun=clamp(Math.round(v),0,150);refreshAll('overrun');}return;}});
  document.querySelectorAll('.pnl>h3').forEach(h=>h.addEventListener('click',(e)=>{
    /* El asa es para MOVER, no para plegar. Sin esto, el clic que cierra
       cualquier arrastre llegaba igual a la cabecera y el panel se abria
       o se cerraba en vez de cambiar de sitio: "se despliegan pero no se
       pueden mover". preventDefault en el pointerdown no basta, porque
       el navegador dispara el click despues de todos modos. */
    if(e.target.closest&&e.target.closest('.asa'))return;
    const p=h.parentNode;p.classList.toggle('closed');
    const id=p.dataset.p;if(id){S.settings.panels=S.settings.panels||{};S.settings.panels[id]=p.classList.contains('closed');save();}
    if(p.closest('.decide'))abrirDesplegable(p);
  }));
  /* Los controles manuales se crean y se destruyen al vuelo y ahora viven
     en tres sitios distintos, asi que el oyente va en la raiz. */
  document.querySelector('.std').addEventListener('change',e=>{const k=e.target.dataset.man;if(!k)return;
    cur.manual=Object.assign(manualDefaults(),cur.manual||{});
    if(k==='baseId'){cur.manual.baseId=e.target.value;switchBaseTo(e.target.value);}
    else cur.manual[k]=parseFloat(e.target.value)||0;
    applyProfile();
    refreshAll('manual');});
  /* Proceso de la receta. Viaja con la receta -no con el obrador-, porque
     la maduracion de un chocolate no es la de un sorbete. */
  document.querySelector('.std').addEventListener('change',e=>{
    const k=e.target.dataset.proc;if(!k)return;
    cur.proceso=Object.assign({},cur.proceso||{});
    cur.proceso[k]=(e.target.type==='number')?(parseFloat(e.target.value)||0):e.target.value;
    refreshAll('proceso');});
  /* La lista plana de ingredientes no existe en ninguna vista: los gramos
     se escriben en la mesa, en la sub-perilla de cada uno. Su oyente se
     quito el 3 dic 2026 al auditar el cableado -enganchaba un #ingList
     que no se dibuja-; ingListHTML() y refreshIngs() se quedan escritos
     por si la lista vuelve. */
  const xl=document.getElementById('extraList');
  if(xl)xl.addEventListener('input',e=>{const i=e.target.dataset.x;if(i==null)return;const ex=extrasOf(cur)[+i];if(ex){ex.g=Math.max(0,parseFloat(e.target.value)||0);refreshAll('extra');}});
  refreshAll(null);
}
/* Qué criterio de «Básicos» gobierna cada perilla. Si mueves la perilla a mano,
   el criterio pasa a Manual con ese valor: así los dos menús dicen lo mismo. */
const CRIT_BY_KNOB={temp:'servicio',pac:'textura',pod:'clima',fat:'cuerpo',ov:'cuerpo'};
function sincronizarCriterio(k,v){
  const ck=CRIT_BY_KNOB[k];if(!ck)return;
  cur.profile=Object.assign({},DEFAULT_PROFILE,cur.profile||{});
  cur.manual=Object.assign(manualDefaults(),cur.manual||{});
  cur.manual[k]=v;
  cur.profile[ck]='manual';
}
/* ¿Esta familia gobierna los sólidos totales por su cuenta?
   En un sorbete sí: la fibra sube los sólidos sin tocar el azúcar, así
   que son dos palancas de verdad. En una crema no hay fibra: los sólidos
   son grasa + lácteos + azúcares y punto. */
function solidosSonSuma(){ return !TYPES[cur.type].locks.includes('solids'); }
/* Mover los sólidos totales en una crema reparte el cambio entre las tres
   perillas que de verdad los forman, en la proporción que ya tenían. Antes
   no se repartía: el objetivo del total y los de los componentes se
   contradecían y el balanceador dejaba las cuatro cifras a medio camino. */
function repartirSolidos(objetivo){
  const c=compute(cur.items);
  const otros=Math.max(0,c.solids-c.fat-c.msnf-c.sugars);   // fibra, cacao, neutro
  const comp=['fat','msnf','sugars'].filter(k=>cur.targets[k]&&TYPES[cur.type].locks.includes(k));
  if(!comp.length)return [];
  const suma=comp.reduce((t,k)=>t+cur.targets[k].v,0);
  if(!(suma>0))return [];
  const f=clamp((objetivo-otros)/suma,0.2,3);
  const movidas=[];
  comp.forEach(k=>{const kb=KNOBS.find(x=>x.k===k);
    const antes=cur.targets[k].v;
    cur.targets[k].v=Math.round(clamp(antes*f,kb.min,kb.max)*10)/10;
    cur.targets[k].lock=true;
    if(Math.abs(cur.targets[k].v-antes)>=0.05)movidas.push(kb.n.split(' ')[0].toLowerCase());});
  return movidas;
}
function onKnob(k,v){const kb=KNOBS.find(x=>x.k===k);v=clamp(v,kb.min,kb.max);
  const antesVal=cur.items.length?compute(cur.items)[k]:null;
  cur.targets[k].v=v;cur.targets[k].lock=true;
  sincronizarCriterio(k,v);
  if(k==='solids'&&solidosSonSuma()){
    const m=repartirSolidos(v);
    if(m.length)toast('Sólidos totales '+fmt(v,1)+' %: se reparte en '+m.join(', ')+'.');
  }
  /* El PAC y la temperatura de servicio son el mismo hecho contado de dos
     maneras, asi que se mueven juntos: al pedir otro PAC, la vitrina se
     va sola a la que corresponde. Si has anclado la temperatura con el
     candado, manda ella y el PAC se mueve dentro de su banda. */
  /* Ya no: la temperatura la elige el heladero y no se mueve sola (11 dic).
     Al pedir otro PAC, el PAC se mueve; la vitrina se queda donde esta. */
  if(false&&k==='pac'&&!cur.tempLock){
    const T=tempParaPac(v);
    if(T!==cur.temp){cur.temp=T;sincronizarCriterio('temp',T);}
  }
  /* LA PERILLA DE UNA FAMILIA MUEVE SUS INGREDIENTES EN PROPORCION.
     En dos tiempos, y en este orden:
       1. el balanceador, con la casilla CLAVADA donde esta. Arregla todo
          lo demas -el PAC, el POD, los otros objetivos, el kilo- sin
          deshacer el reparto que tu has hecho.
       2. la casilla, escalada en bloque hasta dar la cifra pedida.
     Lo ultimo que se toca es la casilla a proposito: asi la cifra cae
     exactamente donde la pediste y no a medio camino. */
  if(PROP_CAJAS.includes(k)){
    const rows=propIdx(k);
    if(rows.length){
      const antes=cur.items.map(it=>({id:it.id,g:it.g}));
      if(ui.auto)runBalance(false,rows.map(x=>x.i));
      moverEnProporcion(k,v);
      anotarCambios(antes);
      avisarSiNoLlega(k,v,antesVal);     // esta rama salia sin avisar
      refreshAll(k);return;
    }
  }
  /* El PAC y el POD son seteos del usuario igual que la temperatura:
     tienen que mover la receta tambien en Manual. Antes solo movian la
     meta y el valor real se quedaba quieto -pedias POD 190 y la barra
     seguia en 175 sin decir por que-. */
  if(ui.auto)runBalance();
  else if(k==='pac'||k==='pod')seguirCriticos();
  /* POR QUE UNA PERILLA NO LLEGA.
     Pedias bajar la grasa de un chocolate a 5 % y se quedaba en 7,6: de
     los 76 g de grasa, 46 venian del Chocolate negro 70 %, que esta en
     Sabor y el balance no lo toca. La perilla se movia, la cifra no, y
     no habia forma de saber por que. Ahora se dice quien pone ese suelo. */
  avisarSiNoLlega(k,v,antesVal);
  refreshAll(k);}
/* Basta con que la perilla no LLEGUE. Se comprueba en las DOS salidas de
   onKnob: la de las casillas proporcionales -grasa, solidos lacteos y
   azucares- sale antes con su propio return, que es justo por donde se
   escapaba el aviso de la grasa. */
function avisarSiNoLlega(k,v,antesVal){
  if(antesVal==null||ui.drag||arrastrando(document.activeElement))return;
  const ahora=compute(cur.items)[k];
  if(Math.abs(ahora-v)>Math.max(0.3,Math.abs(v)*0.02))toast(mensajeTope(k,v,ahora));
}
/* Quien manda en esa cifra y el balance no puede tocar: los ingredientes
   de las casillas que el balanceador respeta -Sabor, sobre todo- y los
   que tengas clavados con el chinche. */
function mensajeTope(k,pedido,real){
  const INTOCABLES=['sabor','fibra','otros'];
  const cuanto={fat:I=>(I.mgl||0)+(I.mgc||0)+(I.mgo||0),
                msnf:I=>(I.pro||0)+(I.lac||0)+(I.cas||0)+(I.ser||0),
                sugars:I=>(I.azu||0)+(I.pol||0),
                solids:I=>(I.sol||0)}[k];
  const nom={fat:'La grasa',msnf:'Los sólidos lácteos',sugars:'Los azúcares',
             solids:'Los sólidos totales',pac:'El PAC',pod:'El POD'}[k]||'Ese valor';
  const culpables=cuanto?cur.items.map(it=>{const I=ing(it.id);if(!I)return null;
      const g=cuanto(I)*it.g/100;
      if(!(g>0.5))return null;
      if(it.fixed)return {n:I.n,g,por:'está clavado con el chinche'};
      if(INTOCABLES.includes(cajaDeIng(I)))return {n:I.n,g,por:'está en '+(cajaDeIng(I)==='sabor'?'Sabor':'una casilla que el balance no toca')};
      return null;})
    .filter(Boolean).sort((a,b)=>b.g-a.g):[];
  const base=`${nom} no ${real>pedido?'baja de':'pasa de'} ${fmt(real,1)}, no llega a los ${fmt(pedido,1)} solicitados.`;
  /* Para el PAC y el POD el consejo util no es "añade algo": es QUE
     azucar falta, que es lo que de verdad los mueve. */
  if(!culpables.length){
    if(k==='pod')return base+(real<pedido
      ? ' Con estos azúcares no da más dulzor: añada fructosa o azúcar invertido.'
      : ' Para bajar el dulzor, cambie azúcar por glucosa DE 38 o maltodextrina.');
    if(k==='pac')return base+(real<pedido
      ? ' Con estos azúcares no da más antifrío: añada dextrosa o azúcar invertido.'
      : ' Para bajar el PAC, cambie dextrosa por sacarosa o glucosa DE 38.');
    return base+' Con los ingredientes actuales no da más de sí: conviene añadir o retirar alguno.';
  }
  const c=culpables[0];
  return `${base} ${fmt0(c.g)} g vienen de ${c.n.toLowerCase()}, que ${c.por}.`
    +(real>pedido?` Para bajar más, reduzca ese ingrediente o sustitúyalo por otro con menos.`:'');
}
/* LA TEMPERATURA ES EL PRIMER SETEO Y ARRASTRA AL RESTO.
   Antes el re-equilibrio estaba detras de dos condiciones -que el PAC
   estuviera anclado y que el modo fuera Auto-, asi que en Manual mover la
   vitrina solo corria la banda verde: la banda se iba a -16 y el PAC se
   quedaba donde estaba. Se seteaba la temperatura y no pasaba nada.
   Ahora la temperatura manda siempre:
     · en Auto    se reequilibra la receta entera contra el nuevo PAC;
     · en Manual  se mueven SOLO los azucares -que es de donde sale el
       PAC- y los gramos escritos a mano en el resto de las casillas se
       quedan exactamente donde los pusiste. */
function onTemp(T){T=clamp(T,-20,-6);const oldR=pacRangeFor(cur.type,cur.temp);const newR=pacRangeFor(cur.type,T);cur.temp=T;
  const t=cur.targets.pac;
  if(!t.lock){t.lock=true;t.v=Math.round(clamp(compute(cur.items).pac,oldR[0],oldR[1]));}
  const rel=clamp((t.v-oldR[0])/(oldR[1]-oldR[0]),0,1);
  t.v=Math.round(newR[0]+rel*(newR[1]-newR[0]));   // el PAC se re-mapea solo: la textura elegida no cambia
  const mov=seguirCriticos();
  if(!ui.drag){
    /* Si tras mover la vitrina el PAC NO ha llegado a su meta, hay que
       decirlo aqui tambien: avisarSiNoLlega sale de las perillas, y por
       la temperatura se pasaba de largo. Quedaba un aviso que contaba el
       movimiento -"PAC 283 -> 242"- sin mencionar que la meta era 223 y
       que no se alcanza. */
    const meta=cur.targets.pac&&cur.targets.pac.v, real=cur.items.length?compute(cur.items).pac:null;
    const corto=meta>0&&real!=null&&Math.abs(real-meta)>Math.max(4,meta*0.02);
    if(corto)toast(`Vitrina ${fmt(T,1)} °C. `+mensajeTope('pac',meta,real));
    else if(mov)toast(`Vitrina ${fmt(T,1)} °C · PAC ${fmt0(mov.pac0)} → ${fmt0(mov.pac1)}`+(ui.auto?'':' · se movieron los azúcares'));
  }
  sincronizarCriterio('temp',T);
  refreshAll('temp');}

/* EL REEQUILIBRIO QUE SIGUE A UN SETEO CRITICO (temperatura, PAC, POD).
   En Auto se reparte la receta entera. En Manual mandan los gramos que
   escribiste, pero el PAC y el POD salen de los azucares: asi que se
   sueltan los azucares -y el liquido, que es quien cuadra el kilo- y
   todo lo demas se queda clavado donde lo pusiste. Soltar solo los
   azucares no basta: su peso total queda atado a 1000 g menos el resto y
   entonces el PAC tiene techo y no llega a la banda de la vitrina. */
function seguirCriticos(){
  if(!cur.items.length)return null;
  const pac0=compute(cur.items).pac;
  if(ui.auto)runBalance();
  else{
    const SUELTOS=['sugars','water'];
    const quietos=cur.items.map((it,i)=>SUELTOS.includes(cajaDeIng(ing(it.id)))?-1:i).filter(i=>i>=0);
    if(quietos.length>=cur.items.length)return null;
    runBalance(true,quietos);
  }
  const pac1=compute(cur.items).pac;
  return Math.abs(pac1-pac0)>0.5?{pac0,pac1}:null;
}
/* =====================================================================
   DE IDENTIDAD A POSICION
   ---------------------------------------------------------------------
   Los controles guardan el ID del ingrediente y resuelven el indice en
   el momento de usarlo. Antes guardaban el indice, y un indice no es una
   identidad: bastaba borrar un ingrediente de otra casilla para que
   todos los de abajo se corrieran y la perilla rotulada "sacarosa"
   empezara a mover la dextrosa. El indice se mantiene solo de respaldo.
   ===================================================================== */
/* Mientras el dedo esta sobre un deslizador, nadie le reescribe el valor.
   El foco no alcanza: en un arrastre el navegador puede mover el foco y
   entonces el repintado le metia el valor que acababa de calcular el
   balanceador, y el pulgar saltaba hacia atras bajo el raton -lo que se
   siente como que la perilla "se queda pegada" o "se mueve sola"-. */
let _arr=null;
addEventListener('pointerdown',e=>{const t=e.target;
  if(t&&t.tagName==='INPUT'&&t.type==='range')_arr=t;},true);
addEventListener('pointerup',()=>{_arr=null;},true);
addEventListener('pointercancel',()=>{_arr=null;},true);
function arrastrando(el){return _arr===el;}

function idxDe(el,fallback){
  const id=el&&(el.dataset.sid||el.dataset.id);
  if(id){const i=cur.items.findIndex(x=>x.id===id);if(i>=0)return i;}
  const f=+fallback;
  return isFinite(f)?f:-1;
}

/* =====================================================================
   NINGUN INGREDIENTE PUEDE PASARSE DEL LOTE
   ---------------------------------------------------------------------
   La barra de cada ingrediente iba de 0 al lote entero SIEMPRE, y
   onGram se tragaba la cifra tal cual. Subiendo la pasta de pistacho al
   maximo, la receta quedaba asi: pasta 1000 g clavada, todo lo demas a
   cero y el lote en 1160 g -porque la sal y el neutro tambien estan
   clavados y suman 5 g mas-. Nada lo impedia y el unico aviso era un
   "−160 g" pequeño en una esquina.
   El tope de un ingrediente no es el lote: es el lote MENOS lo que ya
   esta clavado en otros ingredientes, que es lo unico que el
   balanceador no puede bajar. Lo demas si puede ceder, hasta cero.
   Con el tope puesto, pedir el maximo deja la pasta en 995 g, la sal y
   el neutro en sus 5 g, el resto en cero y el lote clavado en 1000.
   ===================================================================== */
function topeDeIngrediente(i){
  /* Lo unico que no puede ceder sitio es lo que esta CLAVADO: en auto
     porque el balanceador no lo toca, y en manual porque onGram solo le
     pide gramos a los ingredientes sueltos. El tope es el mismo en los
     dos modos y la barra llega exactamente hasta donde se puede. */
  const clavado=cur.items.reduce((a,it,j)=>a+((j!==i&&it.fixed)?(it.g||0):0),0);
  return Math.max(0,1000-clavado);
}
/* =====================================================================
   LA BARRA DE LA CASILLA: MOVER TODOS SUS INGREDIENTES A LA VEZ
   ---------------------------------------------------------------------
   Grasa, solidos lacteos y azucares tienen perilla y por eso se podian
   mover en bloque. El LIQUIDO no tenia ninguna: con leche y agua en la
   receta habia que mover las dos barras a mano y a ojo, cuidando de no
   cambiar su proporcion. Ahora la casilla lleva su propia barra, en
   gramos, que sube y baja todos sus ingredientes GUARDANDO EL REPARTO
   que tengan: si hay 600 de leche y 200 de agua y pides 400, quedan 300
   y 100.
   No es una perilla del balanceador -el agua es la otra cara de los
   solidos totales y poner un objetivo aqui seria mandar dos veces sobre
   lo mismo-: es el mismo gesto que mover un ingrediente, aplicado a la
   casilla entera. Por eso se comporta igual que onGram: en Auto clava
   lo que pides y el balanceador cuadra el resto; en Manual los gramos
   salen de los ingredientes sueltos de las demas casillas.
   ===================================================================== */
function cajaBarraHTML(k){
  const filas=filasDeCaja(k);
  const g0=filas.reduce((a,x)=>a+(x.it.g||0),0);
  const tope=Math.max(10,Math.round(gVista(topeDeCaja(k))));
  const nom=(CAJAS_INFO[k]||{n:k}).n.toLowerCase();
  const n=filas.length;
  return `<div class="cat-bar" title="Sube y baja ${n===1?'el ingrediente':`los ${n} ingredientes`} de ${nom} a la vez, guardando el reparto que tienen.">
    <input type="range" data-caja="${k}" min="0" max="${tope}" step="1" value="${Math.round(gVista(g0))}">
    <u class="cb-g"><input type="number" class="num" data-caja="${k}" step="1" min="0" value="${Math.round(gVista(g0))}"><em>g</em></u></div>`;
}
function filasDeCaja(k){
  return cur.items.map((it,i)=>({it,i,I:ing(it.id)})).filter(x=>x.I&&cajaDeIng(x.I)===k);
}
function topeDeCaja(k){
  const filas=new Set(filasDeCaja(k).map(x=>x.i));
  const fueraClavado=cur.items.reduce((a,it,j)=>a+((!filas.has(j)&&it.fixed)?(it.g||0):0),0);
  return Math.max(0,1000-fueraClavado);
}
function onCaja(k,gObjetivo){
  const filas=filasDeCaja(k);
  if(!filas.length){toast('Esta casilla no tiene ingredientes todavía: añade uno con ＋ añadir.');return;}
  const g0=filas.reduce((a,x)=>a+(x.it.g||0),0);
  const tope=topeDeCaja(k);
  const gT=clamp(isNaN(gObjetivo)?g0:gObjetivo,0,tope);
  const nom=(CAJAS_INFO[k]||{n:k}).n;
  if(!(g0>0)){
    /* Sin gramos no hay reparto que guardar: se le dan todos al primero
       de la lista, que es lo unico que no inventa una proporcion. */
    filas[0].it.g=Math.round(gT*10)/10;
  } else {
    const f=gT/g0;
    filas.forEach(x=>{x.it.g=Math.round(x.it.g*f*10)/10;});
  }
  const subida=filas.reduce((a,x)=>a+(x.it.g||0),0)-g0;
  if(ui.auto){
    filas.forEach(x=>{x.it.fixed=true;});
    toast(`${nom} fijado en ${fmt0(gVista(gT))} g; el resto se reequilibra.`);
    runBalance();
  } else if(subida>0.05){
    const dentro=new Set(filas.map(x=>x.i));
    const hueco=Math.max(0,1000-cur.items.reduce((a,x)=>a+(x.g||0),0));
    let queda=Math.max(0,subida-hueco);
    const cand=cur.items.map((x,j)=>({x,j,I:ing(x.id)})).filter(y=>y.I&&!dentro.has(y.j)&&!y.x.fixed&&y.x.g>0)
      .sort((a,b)=>b.x.g-a.x.g);
    const cedieron=[];
    for(const y of cand){ if(queda<=0.05)break;
      const quita=Math.min(queda,y.x.g);
      y.x.g=Math.round((y.x.g-quita)*10)/10; queda-=quita;
      if(quita>0.05)cedieron.push(`${y.I.n} −${fmt0(gVista(quita))} g`);}
    if(queda>0.05){
      const f2=(gT-queda)/gT;filas.forEach(x=>{x.it.g=Math.round(x.it.g*f2*10)/10;});
      toast(`${nom} llega hasta ${fmt0(gVista(gT-queda))} g: lo demás está clavado 📌 y no hay de dónde sacar más gramos.`);
    } else if(cedieron.length){
      toast(`${nom} ${fmt0(gVista(gT))} g · ${cedieron.slice(0,2).join(' · ')}${cedieron.length>2?' …':''}. El lote sigue en ${fmt0(gVista(1000))} g.`);
    }
  }
  refreshAll('caja-'+k);
}
function onGram(i,g){const it=cur.items[i];if(!it||isNaN(g))return;
  const I=ing(it.id)||{n:it.id};
  const tope=topeDeIngrediente(i);
  const pedido=Math.max(0,g);
  const antes=it.g;
  it.g=Math.min(pedido,tope);
  /* La subida REAL es contra la cifra ya topada, no contra la pedida:
     midiendola contra la pedida, escribir 5000 a mano hacia que luego
     se le restaran los 4000 que nunca llegaron a entrar y el
     ingrediente acababa en −3010 g. */
  const subida=it.g-antes;
  if(ui.auto){
    /* AUTO: el balanceador baja lo que este suelto para cuadrar el kilo.
       El tope solo deja fuera lo que ni el puede bajar: los clavados. */
    if(pedido>tope+0.05)
      toast(`${I.n} no puede pasar de ${fmt0(gVista(tope))} g: el resto de la receta está clavado 📌 y no puede ceder más sitio.`);
    if(!it.fixed){it.fixed=true;toast(`${ing(it.id).n} fijado en ${fmt(it.g)} g; el resto se reequilibra.`);}
    runBalance();
  } else if(subida>0.05){
    /* MANUAL: aqui no se reequilibra nada por su cuenta, pero el kilo
       sigue siendo el kilo. Lo que suba este ingrediente se lo quita al
       liquido principal suelto, que es la misma regla del boton de
       gramos libres y la de balance(). Primero se gasta el hueco que
       quede y solo despues se le pide al liquido.
       Antes no pasaba ninguna de las dos cosas: la pasta subia a 1000,
       el resto se quedaba quieto y el lote acababa en 1905 g. */
    const hueco=Math.max(0,1000-cur.items.reduce((a,x)=>a+(x.g||0),0));
    const falta=Math.max(0,subida-hueco);
    if(falta>0.05){
      /* Ceden los sueltos, el liquido principal primero y despues los
         mas gordos, hasta reunir los gramos que hacen falta. */
      const cand=cur.items.map((x,j)=>({x,j,I:ing(x.id)})).filter(y=>y.I&&y.j!==i&&!y.x.fixed&&y.x.g>0);
      const liq=cand.filter(y=>['liquido','lacteo'].includes(y.I.role)).sort((a,b)=>b.x.g-a.x.g);
      const resto=cand.filter(y=>!liq.includes(y)).sort((a,b)=>b.x.g-a.x.g);
      let queda=falta; const cedieron=[];
      for(const y of liq.concat(resto)){
        if(queda<=0.05)break;
        const quita=Math.min(queda,y.x.g);
        y.x.g=Math.round((y.x.g-quita)*10)/10; queda-=quita;
        if(quita>0.05)cedieron.push(`${y.I.n} −${fmt0(gVista(quita))} g`);
      }
      if(queda>0.05){
        it.g=Math.round((it.g-queda)*10)/10;
        toast(`${I.n} llega hasta ${fmt0(gVista(it.g))} g: lo demás está clavado 📌 y no hay de dónde sacar más gramos.`);
      } else {
        toast(`${I.n} +${fmt0(gVista(subida))} g · ${cedieron.slice(0,2).join(' · ')}${cedieron.length>2?' …':''}. El lote sigue en ${fmt0(gVista(1000))} g.`);
      }
    }
  }
  refreshAll('sub'+i);}
function toggleBasic(el){const b=el.closest('.bx');if(!b)return;b.classList.toggle('closed');
  S.settings.basics=S.settings.basics||{};S.settings.basics[b.dataset.b]=b.classList.contains('closed');save();}
/* v puede venir vacia: es el "sin elegir" de la lista desplegable. Se
   guarda tal cual, y critOpt se encarga de leerlo como la referencia de
   la familia. En la base, sin embargo, vacio no cambia de ingrediente:
   no hay un liquido "ninguno" que poner en su sitio. */
function onCrit(k,v){
  cur.profile=Object.assign({},DEFAULT_PROFILE,cur.profile||{});
  if(v==='manual')cur.manual=Object.assign(manualDefaults(),cur.manual||{},{});
  if(k==='base'&&v&&v!=='manual'){cur.profile.base=v;switchBase(v);}
  else cur.profile[k]=v;
  if(k==='base'&&v==='manual')cur.manual.baseId=baseIngId()||cur.manual.baseId;
  applyProfile();
  pintarCriterios();
  refreshAll('profile');
  /* Un atajo puede quedarse sin efecto porque el criterio de autor fija
     esa perilla con una cifra publicada, y entonces parece que el boton
     esta roto. Mas vale decirlo. */
  const kk={cuerpo:'fat',clima:'sugars'}[k];
  if(kk&&v&&v!=='manual'){
    const m=METODOS.find(x=>x.id===metodoActivo());
    const metas=metasDeMetodo(m);
    if(metas&&metas[kk]!=null)
      toast(`${m.autor} fija ${META_NOMBRE[kk]||kk} en ${fmt(metas[kk],1)} %, así que el atajo no la mueve. Quita el criterio de autor arriba o toca la perilla a mano.`);
  }}
/* Equilibrado en un clic: cada parámetro al centro del rango de su familia */
function fixRecipe(){
  const T=TYPES[cur.type];const antes=compute(cur.items);const movidos=[];
  KNOBS.forEach(kb=>{if(!T.locks.includes(kb.k))return;
    const rg=rangeFor(cur.type,kb.k,cur.temp);const v=Math.round((rg[0]+rg[1])/2*(kb.d?10:1))/(kb.d?10:1);
    const t=cur.targets[kb.k];if(Math.abs(t.v-v)>0.05||!t.lock)movidos.push(kb.n.split(' · ')[0]);
    t.lock=true;t.v=v;});
  const res=runBalance();
  const d=compute(cur.items);
  const fuera=familyChecks(cur,d).filter(x=>x.st!=='ok');
  toast(movidos.length?`Corregido: ${movidos.join(', ')}${fuera.length?` · quedan ${fuera.length} límites fuera de rango`:''}`:'Ya estaba centrado.');
  return res;
}
/* Lo que define a cada familia. Sin esto, pulsar «Helado de chocolate» dejaba
   una crema blanca con los rangos del chocolate y cero cacao: un sinsentido. */
const FAMILY_SIG={
  chocolate :{d:'cacao ni cobertura',    ok:r=>r.items.some(it=>it.g>0&&(ing(it.id)||{}).cat==='Chocolate y cacao')},
  frutosecos:{d:'pasta de fruto seco',   ok:r=>r.items.some(it=>it.g>0&&(ing(it.id)||{}).cat==='Frutos secos')},
  yogur     :{d:'yogur ni queso fresco', ok:r=>r.items.some(it=>it.g>0&&/yogur|queso|mascarpone|mamia|k[eé]fir/i.test((ing(it.id)||{}).n||''))},
  sorbete   :{d:'fruta',                 ok:r=>r.items.some(it=>it.g>0&&(ing(it.id)||{}).cat==='Fruta')},
  citrico   :{d:'ningún cítrico',        ok:r=>r.items.some(it=>it.g>0&&/lim[oó]n|lima|naranja|mandarina|pomelo|yuzu|kinoto/i.test((ing(it.id)||{}).n||''))},
  vegano    :{d:'base vegetal (lleva lácteos o huevo)', ok:r=>!r.items.some(it=>it.g>0&&['Lácteos','Huevo'].includes((ing(it.id)||{}).cat))},
  paleta    :{d:'fruta',                 ok:r=>r.items.some(it=>it.g>0&&(ing(it.id)||{}).cat==='Fruta')},
};
function setFamily(k){
  const Tn=TYPES[k];const sig=FAMILY_SIG[k];
  /* Sobre una hoja en blanco no hay nada que convertir: preguntar "esta
     receta no lleva fruta, cargo la de referencia" cuando la receta esta
     vacia es ofrecer justo lo que acabas de rechazar al empezar de cero.
     Se cambia la familia y punto; la receta de referencia sigue a un clic
     en Plantilla. */
  if(sig&&cur.items.length&&!sig.ok(cur)){
    const tpl=TEMPLATES.find(t=>t.type===k);
    if(tpl&&confirm(`Esta receta no lleva ${sig.d}, que es lo que define un ${Tn.n.toLowerCase()}.\n\n¿Cargo la receta de referencia «${tpl.n}»?\n\nAceptar: carga esa receta completa.\nCancelar: solo cambia la familia y sus rangos, la receta se queda como está.`)){
      newFromTemplate(tpl.id);render();toast(`${tpl.n} cargada y balanceada.`);return;
    }
  }
  cur.type=k;const T=TYPES[k];
  cur.profile=Object.assign({},DEFAULT_PROFILE,cur.profile||{},{servicio:T.temp<=-18?'takeaway':'vitrina'});
  /* Elegir familia es decir CONTRA QUE se mide la receta, no pedir sus
     cifras. Sobre una hoja en blanco las perillas se quedan sueltas para
     que sigan a lo que vayas echando; el rango de la familia se ve igual,
     en verde, sobre la barra de cada perilla. */
  const vaciaF=hojaEnBlanco();
  KNOBS.forEach(kb=>{cur.targets[kb.k].lock=!vaciaF&&T.locks.includes(kb.k);});
  applyProfile();render();toast(`${T.n}: ${T.key||''}`);}

function refreshAll(src){
  const c=compute(cur.items);const s=sensory(cur,c);
  const xl=document.getElementById('extraList');
  if(xl&&!(document.activeElement&&document.activeElement.closest('#extraList')))xl.innerHTML=extraListHTML();
  refreshEscala(c);refreshKnobs(c,src);refreshIngs(c);refreshCanvas(c,s);refreshRings(c);refreshGauges(c);refreshSugg(c,s);refreshCost(c);refreshBatch(c);
  refreshMesa(c);
  const uno=document.querySelector('.crits');
  const escribiendo=document.activeElement&&document.activeElement.dataset&&document.activeElement.dataset.man;
  if(uno&&src!=='profile'&&src!=='manual'&&!escribiendo){
    // Si la perilla movida tiene criterio, los criterios se redibujan para
    // enseñar el valor nuevo; si no, solo cuando cambia la base.
    if(CRIT_BY_KNOB[src]&&!ui.drag)pintarCriterios();
    else if(uno.dataset.base!==detectBase())pintarCriterios();
  }
  const chg=document.getElementById('changes');if(chg)chg.innerHTML=changesHTML();
  const sub=document.getElementById('headSub');
  if(sub){sub.innerHTML=`<b>${esc(TYPES[cur.type].n.replace(/\s*\(.*\)/,''))}</b> · ${money(c.costKg)}/kg`
      +(cur.id?'':' · <span style="color:#e0a93c">sin guardar</span>');}
  ui.prev=c;ui.prevS=s;}
function refreshKnobs(c,src){
  PANEL_KNOBS.forEach(kb=>{const el=document.getElementById('knob-'+kb.k);if(!el)return;const t=cur.targets[kb.k];const rg=rangeFor(cur.type,kb.k,cur.temp);
    const p=v=>clamp((v-kb.min)/(kb.max-kb.min)*100,0,100);
    const ach=c[kb.k];const shown=t.lock?t.v:ach;
    // Hay que apuntar a los controles de LA perilla, no a los de sus sub-perillas,
    // y refrescar los dos salvo el que el usuario tenga agarrado: antes bastaba con
    // que el valor viniera de esta perilla para dejar el tirador clavado, así que
    // escribir el número a mano movía la cifra pero no la barra.
    const range=el.querySelector('.tk>input[type=range]'),num=el.querySelector('.hd input.num');
    if(document.activeElement!==range)range.value=shown;
    if(document.activeElement!==num)num.value=fmtIn(shown,kb.d);
    if(!t.lock)t.v=Math.round(ach*10)/10;
    el.querySelector('.tk>.ach').style.left=p(ach)+'%';
    const zn=el.querySelector('.tk>.zn');zn.style.left=p(rg[0])+'%';zn.style.width=(p(rg[1])-p(rg[0]))+'%';
    /* LAS MARCAS DEL PRESET. No dependen de los gramos sino de QUE preset
       manda, asi que se dibujan cuando cambia el preset y no en cada
       fotograma de un arrastre. Y el tooltip de la barra dice lo que hay
       en ella: con cinco cosas encima -verde, violeta, azul, blanco y
       rosa- no se adivina cual es cual. */
    const pre=el.querySelector('.tk>.pre'),psig=presetSig();
    if(pre&&pre.dataset.sig!==psig){pre.innerHTML=presetMarcasHTML(kb);pre.dataset.sig=psig;}
    const tk=el.querySelector('.tk');
    if(tk)tk.title=[
      'Verde: el rango de '+TYPES[cur.type].n.replace(/\s*\(.*\)/,'').toLowerCase()+' ('+fmt(rg[0],kb.d)+'\u2013'+fmt(rg[1],kb.d)+')',
      'Azul: lo que la receta da ('+fmt(ach,kb.d)+')',
      'Blanco: lo que pides. Doble clic, al centro del rango.'
    ].concat(presetTexto(kb)).join('\n');
    el.classList.toggle('off',!t.lock);
    const st=statusFor(ach,rg);
    /* =====================================================================
       EL RENGLON DE DEBAJO DE LA PERILLA: EL AVISO, SIEMPRE PUESTO
       ---------------------------------------------------------------------
       La perilla enganaba. Con el candado echado, el numero de arriba y el
       tirador ensenaban LO QUE PIDES, no lo que la receta da; lo que da
       estaba solo en una rayita azul de 3 px dentro de la barra. Por eso no
       parecia que se movieran en sincronia: movias la perilla, el
       balanceador no llegaba, y en pantalla todo seguia diciendo que si.
       Ahora este renglon esta SIEMPRE escrito y SIEMPRE empieza por la
       cifra real, con candado o sin el:
            6,0 · dentro de 6,0–12,0          (verde)
            5,2 · faltan 0,8 para 6,0          (ambar o rojo)
            7,4 · sobran 0,4 de 7,0            (ambar o rojo)
            pides 9,0 · la receta da 6,1       (rojo: no llega)
       Y cuando no llega, el tirador tambien se pone rojo, que antes solo
       lo hacia si ademas estaba fuera del rango de la familia.
       ===================================================================== */
    const tol=(kb.k==='pac'||kb.k==='pod')?2:0.3;const gap=t.lock?ach-t.v:0;
    const sEl=el.querySelector('.st');
    const noLlega=t.lock&&Math.abs(gap)>tol;
    const real=fmt(ach,kb.d);
    let msg;
    if(noLlega)msg=`pides ${fmt(t.v,kb.d)} · la receta da ${real}`;
    else if(st==='ok')msg=`${real} · dentro de ${fmt(rg[0],kb.d)}–${fmt(rg[1],kb.d)}`;
    else if(ach<rg[0])msg=`${real} · faltan ${fmt(rg[0]-ach,kb.d)} para ${fmt(rg[0],kb.d)}`;
    else msg=`${real} · sobran ${fmt(ach-rg[1],kb.d)} de ${fmt(rg[1],kb.d)}`;
    sEl.textContent=msg;sEl.className='st '+(noLlega?'bad':st);
    /* El desglose se repinta en cada refresco: es lo que tiene que
       moverse solo cuando añades un ingrediente. Son tres o cuatro
       cifras, no cuesta nada. */
    const dEl=el.querySelector('.desg');
    if(dEl){const h=desgloseHTML(kb.k,c);if(dEl.innerHTML!==h)dEl.innerHTML=h;}
    el.classList.toggle('out',st==='bad'||noLlega);
    refreshSub(kb.k,c,src);
    if(ui.prev&&src&&src!==kb.k){const thr=(kb.k==='pac'||kb.k==='pod')?1:0.08;
      if(Math.abs(c[kb.k]-ui.prev[kb.k])>thr){el.classList.add('flash');clearTimeout(ui.flash[kb.k]);ui.flash[kb.k]=setTimeout(()=>el.classList.remove('flash'),800);}}
  });}
function refreshIngs(c){
  const el=document.getElementById('ingList');if(!el)return;
  const act=document.activeElement&&document.activeElement.closest('#ingList')?document.activeElement:null;
  const focusId=act?(act.dataset.sid||null):null;
  const focus=act?act.dataset.i:null;
  if(el.children.length!==cur.items.length||el.dataset.sig!==cur.items.map(i=>i.id).join()){el.innerHTML=ingListHTML(c);el.dataset.sig=cur.items.map(i=>i.id).join();}
  else{const m=c.mass||1;cur.items.forEach((it,i)=>{const r=el.querySelector(`.r[data-i="${i}"]`);if(!r)return;const inp=r.querySelector('input');const ch=ui.changes.find(x=>x.id===it.id);
    /* Se protege el control que el usuario tiene en la mano, y se
       identifica por ingrediente: por indice, al correrse la lista, se
       protegia el equivocado y se le reescribia el valor al que estabas
       escribiendo. */
    const enMano=(focusId&&focusId===it.id)||(!focusId&&focus===String(i));
    if(!enMano&&!arrastrando(inp))inp.value=it.g;inp.classList.toggle('ch',!!ch);
    r.querySelector('.p').textContent=fmt(it.g/m*100)+'%';
    const pin=r.querySelector('.pin2');pin.classList.toggle('on',!!it.fixed);pin.textContent=it.fixed?'📌':'⚙';});}
  const tot=document.getElementById('ingTot');if(tot)tot.textContent=fmt0(c.mass)+' g';
  const xl=document.getElementById('extraList');
  if(xl){const sig=extrasOf(cur).map(e=>e.id).join();if(xl.dataset.sig!==sig){xl.innerHTML=extraListHTML();xl.dataset.sig=sig;}}
  const xt=document.getElementById('extrasTot');
  if(xt){const p=extrasPct(cur);xt.textContent=p>0?`${fmt(p)} % del mix`:'';}}
/* La bola lleva animaciones de CSS, y las animaciones de CSS arrancan de
   cero cada vez que se reemplaza el nodo. Como el lienzo se repinta con
   cada gramo que se mueve, arrastrar una perilla dejaba la bola
   parpadeando. Se guarda el dibujo anterior y, si sale igual, no se
   toca: asi el destello y el goteo corren seguidos. */
let _scoopPrev='';
/* =====================================================================
   LA HOJA EN BLANCO NO ES UNA RECETA MALA
   ---------------------------------------------------------------------
   "Nueva receta" abria con 16 avisos y 7 en rojo -Agua, ESLM, Grasa,
   Proteina lactea, Helado demasiado duro...-, "Sin ventana", "POCO
   CREMOSO", "SABOR PLANO", un cristal de 26 um y una etiqueta legal que
   certificaba la nada como vegana y sin gluten. Todos ciertos: la receta
   esta vacia. Ninguno accionable: lo unico que puedes hacer es empezar.
   Recibir a alguien con una pantalla en rojo por no haber escrito nada
   todavia es la peor primera impresion posible.
   Mientras no haya un solo gramo, los paneles que juzgan la formula se
   callan y el diagnostico dice por donde se empieza.
   ===================================================================== */
function hojaEnBlanco(){return !cur||!cur.items||!cur.items.some(it=>(it.g||0)>0);}
function refreshCanvas(c,s){
  const sc=document.getElementById('scoop');
  if(sc){const svg=scoopSVG(cur,c);
    if(!sc.firstChild||_scoopPrev!==svg){sc.innerHTML=svg;_scoopPrev=svg;}}
  const vacia=hojaEnBlanco();
  const tg=document.getElementById('scoopTags');if(tg)tg.innerHTML=vacia?'':scoopTags(cur,c,s);
  /* El cristal que se muestra ya no es "el cristal": es el POTENCIAL de la
     formula y, al lado, el estimado real con el proceso declarado. El
     numero de antes prometia una micra que solo se consigue mantecando y
     abatiendo bien, y el proceso pesa ~80 %. */
  const cl=document.getElementById('crystalLbl');
  if(cl){const cr=crystalReal(cur,c);
    cl.innerHTML=vacia?'todavía sin ingredientes'
      :`cristal <b>${fmt0(cr.pot)}</b> potencial${cr.real>cr.pot+2?` · <b class="r">${fmt0(cr.real)}</b> real`:''} µm · ${fmt0(S.settings.overrun)} % aire`;}
  /* El radar ya no necesita oyente propio: sus - y + llevan data-action
     y los recoge el delegado de siempre, como cualquier otro boton. */
  const rd=document.getElementById('radar');
  if(rd)rd.innerHTML=radarSVG(s);
  const mv=document.getElementById('matchVal');if(mv)mv.textContent=vacia?'':fmt0(s.match)+' % afín';
  const ch=document.getElementById('chart');if(ch)ch.innerHTML=mapa2DSVG(c,cur.temp);
  const hc=document.getElementById('hardChart');if(hc)hc.innerHTML=dualChartSVG(c,cur.temp);
  const vb=document.getElementById('ventanaBox');if(vb)vb.innerHTML=vacia?'':ventanaHTML(c);
  const db=document.getElementById('diagBox');if(db)db.innerHTML=vacia?'':diagHTML(cur,c);
  /* Se pinta siempre, aunque el panel este plegado: abrirlo solo cambia
     una clase y no dispara un refresco, y asi el contenido ya esta. */
  const pb=document.getElementById('procBox');if(pb)pb.innerHTML=procBoxHTML(cur,c);
  const ps=document.getElementById('procSub');
  if(ps){const ct=chequeoTemp(cur,c),P=procesoDe(cur);
    ps.textContent=`${P.tPast} °C · ${fmt(P.madH,0)} h`+(ct.fallan.length?` · ${ct.fallan.length} inerte${ct.fallan.length>1?'s':''}`:'');
    ps.className=ct.fallan.length||ct.pasados.length?'mal':'';}
  const an=document.getElementById('analysis');if(an)an.innerHTML=analysisHTML(cur,c);
  const vl=document.getElementById('viscLbl');if(vl)vl.textContent=`viscosidad ${viscosityLabel(viscosity(c)).toLowerCase()}`;
  const lb=document.getElementById('legalBox');
  if(lb)lb.innerHTML=vacia?'<p class="hint">La categoría legal, los alérgenos y la tabla nutricional salen solos en cuanto la receta tenga ingredientes.</p>':legalHTML(cur,c);
  const ln=document.getElementById('legalName');if(ln)ln.textContent=vacia?'':legalName(cur,c).name.toLowerCase();
  const cr=document.getElementById('curveRead');if(cr)cr.innerHTML=curveReadHTML(cur,c);
  const dk=document.getElementById('defx');
  if(dk&&vacia){dk.innerHTML='';}
  else if(dk){ const abierto=[...dk.querySelectorAll('details[open] summary')].map(x=>x.textContent);
          dk.innerHTML=defectosHTML(c);
          if(abierto.length)dk.querySelectorAll('details').forEach(d=>{if(abierto.includes(d.querySelector('summary').textContent))d.open=true;}); }
  const nf=TYPES[cur.type].n.replace(/\s*\(.*\)/,'');
  ['famTit','famTit2'].forEach(id=>{const e=document.getElementById(id);if(e)e.textContent=nf;});
  const fs=document.getElementById('famSel');
  if(fs&&fs.value!==cur.type)fs.value=cur.type;
  /* El desplegable de plantillas depende de la familia: si cambia la
     familia hay que rehacerlo entero, no solo reajustar su valor. */
  const ts=document.getElementById('tplSel');
  if(ts){const sig=cur.type;
    if(ts.dataset.fam!==sig){ts.innerHTML=tplOptionsHTML();ts.dataset.fam=sig;}
    const act=(cur.tplRef&&cur.tplRef.id)||'';if(ts.value!==act)ts.value=act;}}
const SUG_COLORS=['#8fb4ff','#18c964','#ffad14','#ef7a6a','#c7a0ff','#7fd6d1','#d9a3c4','#9aa7bd'];
/* Reparto del azúcar por ingrediente: es la palanca real del PAC y del POD.
   Con los azúcares totales fijos, lo que cambia es la proporción. */
function sugarBlend(){
  const rows=[];
  cur.items.forEach(it=>{const I=ing(it.id);if(!I)return;
    const g=it.g*(((I.azu||0)+(I.pol||0))/100);
    if(g>0.05)rows.push({id:it.id,n:I.n,g});});
  rows.sort((a,b)=>b.g-a.g);
  return {rows,tot:rows.reduce((a,r)=>a+r.g,0)};
}
/* Anillo fino. Nada de relleno ni sombras: solo el arco y su color. */
/* El aro vacio se dibuja como un anillo de puntos: dice "aqui va a ir
   algo" en vez de parecer un grafico roto. */
function donutSVG(parts,size,stroke,aro){
  size=size||54;stroke=stroke||7;
  const R=(size-stroke)/2, C=size/2, circ=2*Math.PI*R;
  const suma=parts.reduce((a,x)=>a+x.v,0);
  const tot=suma||1;
  let acc=0;
  /* Sin nada pesado, un anillo punteado: dice "aqui va a ir algo" en vez
     de parecer un grafico que no cargo. */
  if(suma<=0.01)return `<svg class="donut" viewBox="0 0 ${size} ${size}">
    <circle cx="${C}" cy="${C}" r="${R.toFixed(2)}" fill="none" stroke="var(--s4)"
      stroke-width="${stroke}" stroke-dasharray="3 5" opacity=".55"/></svg>`;
  const segs=parts.filter(x=>x.v>0).map(x=>{
    const f=x.v/tot, len=f*circ, off=-acc*circ; acc+=f;
    return `<circle cx="${C}" cy="${C}" r="${R.toFixed(2)}" fill="none" stroke="${x.c}" stroke-width="${stroke}"
      stroke-dasharray="${len.toFixed(2)} ${(circ-len).toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}"
      transform="rotate(-90 ${C} ${C})"><title>${esc(x.n)} ${fmt0(f*100)} %</title></circle>`;}).join('');
  return `<svg class="donut${aro?' aro-vivo':''}" ${aro?`data-aro="${aro}" `:''}viewBox="0 0 ${size} ${size}">${aro?'<title>Arrastra la raya que separa dos azúcares para cambiar la mezcla: lo que uno gana lo pierde su vecino, el azúcar total no se mueve y el PAC y el POD se recalculan solos.</title>':''}<circle cx="${C}" cy="${C}" r="${R.toFixed(2)}" fill="none" stroke="var(--s3)" stroke-width="${stroke}"/>${segs}</svg>`;
}
/* =====================================================================
   DEL ARO A LA MESA
   ---------------------------------------------------------------------
   Un color del aro y un renglon de la mesa son la misma cosa contada dos
   veces, y no habia forma de pasar de uno al otro: leias "Azucares 21 %"
   en el aro y tenias que buscar a ojo cual de las nueve casillas de
   abajo era. Ahora cada renglon de la leyenda ES un boton: lo pulsas y
   la mesa baja hasta su casilla -la despliega si estaba plegada- y la
   enciende un momento. En el aro de los azucares lleva ademas al
   ingrediente concreto, no solo a la casilla.
   Y la leyenda va en DOS COLUMNAS: cinco renglones en fila bajo un aro
   de 68 px dejaban la letra en 9,5 px para que cupieran a lo alto. En
   dos columnas caben tres y dos, sobra alto, y la letra sube a 11.
   ===================================================================== */
/* El rango de la familia para una porcion del aro. Devuelve null cuando
   esa porcion no tiene limite (p. ej. "otros"). */
function rangoAro(k){
  if(!k||!cur||!TYPES[cur.type])return null;
  if(['fat','msnf','sugars','solids'].includes(k)){
    const r=rangeFor(cur.type,k,cur.temp);
    if(r&&isFinite(r[0])&&isFinite(r[1]))return r;
  }
  /* El agua no tiene perilla, pero si limite duro de familia, y vive en
     TYPES[].limits junto a lactosa y proteina. Es el componente mas
     grande del aro: dejarlo sin rango era dejar fuera lo que mas pesa. */
  const L=(TYPES[cur.type].limits||[]).find(x=>x.k===({water:'agua',fat:'grasa',msnf:'eslm'})[k]);
  if(L&&isFinite(L.min)&&isFinite(L.max))return [L.min,L.max];
  return null;
}
function ringHTML(titulo,parts,max,dos,aro){
  const suma=parts.reduce((a,x)=>a+x.v,0);
  const tot=suma||1;
  /* Con la receta vacia TODO vale cero y el filtro se llevaba la leyenda
     entera: quedaba un donut mudo y parecia que el grafico habia
     desaparecido. Sin nada pesado todavia, el aro tiene que seguir
     diciendo QUE hay que llenar y hasta donde. */
  const vis=(suma>0.01?parts.filter(x=>x.v/tot>0.005):parts.filter(x=>x.k)).slice(0,max||4);
  const fila=x=>{
    const dest=x.k?` data-action="ring-go" data-k="${x.k}"${x.id?` data-id="${esc(x.id)}"`:''}`:'';
    /* EL ESTADO, EN EL ARO. Un preset fija los rangos y el sitio donde se
       ven tiene que ser el mismo donde se elige: antes el aro solo decia
       el porcentaje y habia que bajar a la mesa para saber si ese numero
       estaba dentro o fuera. Ahora el rango va al lado y la cifra se
       pinta segun donde caiga. */
    const v=x.v, rg=aro?null:rangoAro(x.k);
    let st='', rtxt='';
    /* Epsilon de una decima: la grasa calculada da 5,99998 y se enseña
       como 6. Sin esto, un 6 clavado dentro de un rango 6-10 se pintaba
       en ambar y no habia manera de entender por que. */
    const E=0.05;
    if(rg){
      const margen=(rg[1]-rg[0])*0.12;
      st=(v<rg[0]-margen-E||v>rg[1]+margen+E)?' mal'
        :(v<rg[0]-E||v>rg[1]+E)?' ojo':' bien';
      rtxt=`<u>${fmt0(rg[0])}–${fmt0(rg[1])}</u>`;
    }
    /* Con rango se enseña el % SOBRE LA MEZCLA, que es lo que el rango
       mide; sin rango, la cuota dentro del aro. Mezclar las dos escalas
       hacia que la cifra y su limite hablaran de cosas distintas. */
    const cifra=rg?fmt(v,1):fmt0(x.v/tot*100);
    const estado=rg?(v<rg[0]-E?' · por debajo de ':v>rg[1]+E?' · por encima de ':' · dentro de ')+fmt0(rg[0])+'–'+fmt0(rg[1])+' %':'';
    const tit=x.k?` title="${esc(x.n)}: ${fmt(v,1)} %${estado}.&#10;Pulsa para ir a ${x.id?'este ingrediente':'esta casilla'} en la lista de abajo."`:'';
    return `<button class="rg-it${st}"${dest}${tit}><i style="background:${x.c}"></i><span>${esc(x.n)}</span>${rtxt}<b>${cifra} %</b></button>`;};
  return `<div class="ring">${donutSVG(parts,aro?76:64,aro?10:8,aro)}<div class="rg-txt"><div class="rg-hd">${esc(titulo)}</div>
    <div class="rg-leg${dos&&vis.length>3?' dos':''}">${vis.map(fila).join('')}</div></div></div>`;
}
/* Pulsar un color del aro: abrir su casilla, bajar hasta ella y
   encenderla. Si se pide un ingrediente, se para en su renglon. */
function irALaCasilla(k,id){
  const m=plegadas();
  if(m[k]){delete m[k];const h=document.getElementById('knobs');if(h)h.dataset.sig='';}
  refreshAll('subs');
  const host=document.querySelector('.col-b .b-scroll');
  let el=document.querySelector(`.cat[data-cat="${k}"]`);
  if(id){const i=cur.items.findIndex(x=>x.id===id);
    const row=document.querySelector(`#sub-${k} .subk[data-si="${i}"]`);
    if(row)el=row;}
  if(!el||!host)return;
  const r=el.getBoundingClientRect(), h2=host.getBoundingClientRect();
  host.scrollTo({top:host.scrollTop+(r.top-h2.top)/(window.__zv||1)-16,behavior:'smooth'});
  document.querySelectorAll('.resalta').forEach(x=>x.classList.remove('resalta'));
  el.classList.add('resalta');
  clearTimeout(ui.resalta);
  ui.resalta=setTimeout(()=>el.classList.remove('resalta'),1600);
}
/* =====================================================================
   EL ARO DE LOS AZUCARES SE ARRASTRA
   ---------------------------------------------------------------------
   El aro decia el reparto y no se podia tocar: para cambiarlo habia que
   bajar a la mesa y buscar la casilla. Ahora se agarra LA RAYA que separa
   dos azucares y se gira: lo que uno gana lo pierde su vecino, los demas
   no se enteran, el azucar total de la receta no se mueve, y el PAC, el
   POD, la curva de congelacion y la dureza se recalculan mientras
   arrastras. Es el gesto con el que de verdad se piensa una mezcla de
   azucares: "un poco mas de dextrosa a costa de la sacarosa".
   Se trabaja siempre contra la foto de los gramos al empezar el arrastre
   (g0) y no contra los de ahora: si no, cada fotograma se montaria sobre
   el anterior y el aro se iria solo.
   ===================================================================== */
function bindAroAzucares(host){
  if(host.dataset.aro)return; host.dataset.aro='1';
  let dr=null;
  const frac=(svg,e)=>{
    const r=svg.getBoundingClientRect();
    const a=Math.atan2(e.clientY-(r.top+r.height/2),e.clientX-(r.left+r.width/2))*180/Math.PI+90;
    return (((a%360)+360)%360)/360;
  };
  host.addEventListener('pointerdown',e=>{
    const svg=e.target.closest&&e.target.closest('.donut[data-aro="sugars"]');
    if(!svg)return;
    const filas=cajaFilas('sugars').filter(x=>x.it.g>0&&!x.it.fixed);
    if(filas.length<2){toast('Con un solo az\u00facar suelto no hay nada que repartir.');return;}
    const g0=filas.map(x=>x.it.g), tot=g0.reduce((a,b)=>a+b,0);
    if(!(tot>0))return;
    const acum=[];let ac=0;g0.forEach(g=>{ac+=g/tot;acum.push(ac);});
    const p=frac(svg,e);
    let mejor=-1,dist=1;
    for(let i=0;i<acum.length-1;i++){
      const d=Math.abs(acum[i]-p), dd=Math.min(d,1-d);
      if(dd<dist){dist=dd;mejor=i;}}
    if(mejor<0||dist>0.14)return;
    dr={svg,i:mejor,filas,g0,tot,acum,v0:compute(cur.items).sugars};
    ui.dragAro=true;
    try{svg.setPointerCapture(e.pointerId);}catch(_){}
    svg.classList.add('agarrado');
    e.preventDefault();
  });
  host.addEventListener('pointermove',e=>{
    if(!dr)return;
    const {svg,i,filas,g0,tot,acum,v0}=dr;
    const antes=i>0?acum[i-1]:0, fin=acum[i+1];
    const p=clamp(frac(svg,e),antes+0.012,fin-0.012);
    const par=g0[i]+g0[i+1];
    const mio=Math.round(tot*(p-antes)*10)/10;
    filas.forEach((x,j)=>{x.it.g=g0[j];});
    filas[i].it.g=mio;
    filas[i+1].it.g=Math.round((par-mio)*10)/10;
    moverEnProporcion('sugars',v0);
    refreshAll('aro');
    e.preventDefault();
  });
  const soltar=e=>{
    if(!dr)return;
    dr.svg.classList.remove('agarrado');
    try{dr.svg.releasePointerCapture(e.pointerId);}catch(_){}
    const n=cajaFilas('sugars').filter(x=>x.it.g>0);
    toast('Mezcla de az\u00facares: '+n.map(x=>ing(x.it.id).n.split(' ')[0].toLowerCase()+' '
      +fmt0(cuotaDe('sugars',x.i))+' %').join(' \u00b7 ')
      +' \u00b7 PAC '+fmt0(compute(cur.items).pac)+' \u00b7 POD '+fmt0(compute(cur.items).pod));
    dr=null;ui.dragAro=false;
    refreshAll('aro');
  };
  host.addEventListener('pointerup',soltar);
  host.addEventListener('pointercancel',soltar);
}
/* =====================================================================
   VOLVER AL PAC PEDIDO SIN DESHACER LO QUE ACABAS DE HACER
   ---------------------------------------------------------------------
   Meter otro azucar mueve el PAC -para eso se mete-, pero si lo tenias
   pedido con el candado, lo suyo es volver a el. El azucar nuevo se
   queda con su cuota y el ajuste se hace ENTRE LOS QUE YA ESTABAN:
   se mueve reparto del que menos PAC aporta al que mas, o al reves.
   La casilla no se mueve, el reparto si.
   ===================================================================== */
function devolverPAC(k,protegido){
  const t=cur.targets.pac;
  if(!t||!t.lock)return null;
  const objetivo=t.v;
  const libres=cajaFilas(k).filter(x=>!x.it.fixed&&x.it.id!==protegido&&x.it.g>0);
  if(libres.length<2)return null;
  const pacDe=x=>(ing(x.it.id).pac||0);
  const ord=libres.slice().sort((a,b)=>pacDe(a)-pacDe(b));
  const bajo=ord[0], alto=ord[ord.length-1];
  if(pacDe(alto)-pacDe(bajo)<8)return null;            // no hay palanca
  const v0=compute(cur.items)[k];
  const suma=bajo.it.g+alto.it.g;
  if(!(suma>0))return null;
  const snap=cur.items.map(x=>x.g);
  const pon=f=>{
    cur.items.forEach((x,j)=>{x.g=snap[j];});
    bajo.it.g=suma*(1-f); alto.it.g=suma*f;
    moverEnProporcion(k,v0);
    return compute(cur.items).pac;
  };
  const p0=pon(0), p1=pon(1), crece=p1>p0;
  const lim=[Math.min(p0,p1),Math.max(p0,p1)];
  if(objetivo<=lim[0]||objetivo>=lim[1]){
    pon(objetivo<=lim[0]?(crece?0:1):(crece?1:0));
    cur.items.forEach(x=>{x.g=Math.round(x.g*10)/10;});
    return {tope:true,pac:compute(cur.items).pac};
  }
  let lo=0,hi=1;
  for(let n=0;n<22;n++){const m=(lo+hi)/2;
    if((pon(m)<objetivo)===crece)lo=m;else hi=m;}
  pon((lo+hi)/2);
  cur.items.forEach(x=>{x.g=Math.round(x.g*10)/10;});
  return {alto:ing(alto.it.id).n,bajo:ing(bajo.it.id).n,pac:compute(cur.items).pac};
}
function refreshRings(c){
  pintarLibre(null,c);
  const el=document.getElementById('rings');if(!el)return;
  /* La casilla de la mesa a la que lleva cada color. "other" no es una
     perilla sino el cajon de lo que no cae en ninguna, que en la mesa se
     llama "mas ingredientes". */
  const CAJA={water:'water',fat:'fat',msnf:'msnf',sugars:'sugars',other:'otros'};
  const comp=[['water',c.water,'Agua'],['fat',c.fat,'Grasa'],['msnf',c.msnf,'ESLM'],['sugars',c.sugars,'Azúcares'],['other',c.other,'Otros']]
    .map(([k,v,n])=>({n,v:Math.max(0,v),c:COLORS[k],k:CAJA[k]}));
  const {rows,tot}=sugarBlend();
  const corto=n=>n.replace(/\s*\(.*\)/,'').replace(/ atomizada/,'').replace(/^Azúcar /,'');
  const az=rows.map((r,i)=>({n:corto(r.n),v:r.g,c:SUG_COLORS[i%SUG_COLORS.length],k:'sugars',id:r.id}));
  /* SE REPINTA EN EL SITIO. Rehacer el innerHTML en cada refresco mataba
     el nodo del aro, y sin nodo no hay arrastre que valga: el raton se
     quedaba agarrado a un dibujo que ya no existia. Solo se reconstruye
     cuando cambia QUE hay en el aro, no cuanto. */
  const nom=a=>a.filter(x=>x.v>0).map(x=>x.n).join('|');
  const sig=nom(comp)+'//'+nom(az)+'|'+cur.type+'|'+cur.temp;
  /* Mientras el raton tiene agarrada una raya del aro no se reconstruye
     nada: solo se repintan los arcos. */
  if(el.dataset.sig!==sig&&!ui.dragAro){
    el.innerHTML=ringHTML('Composición',comp,5,true)+(tot?ringHTML('Azúcares',az,6,false,'sugars'):'');
    el.dataset.sig=sig;
    bindAroAzucares(el);
    return;
  }
  const aros=el.querySelectorAll('.ring');
  if(!pintarAnillo(aros[0],comp,5)||(tot&&!pintarAnillo(aros[1],az,6)))el.dataset.sig='';
}
/* Actualiza un aro ya dibujado: los arcos y las cifras de su leyenda.
   Devuelve false si lo que hay en pantalla ya no cuadra con los datos,
   y entonces quien llama lo manda rehacer. */
function pintarAnillo(ring,parts,max){
  if(!ring)return false;
  const tot=parts.reduce((a,x)=>a+x.v,0)||1;
  const con=parts.filter(x=>x.v>0);
  const svg=ring.querySelector('.donut');if(!svg)return false;
  const cir=svg.querySelectorAll('circle');
  if(cir.length!==con.length+1)return false;         // +1: la pista de fondo
  const size=+svg.viewBox.baseVal.width, stroke=+cir[0].getAttribute('stroke-width');
  const R=(size-stroke)/2, circ=2*Math.PI*R;
  let acc=0;
  con.forEach((x,i)=>{
    const f=x.v/tot, len=f*circ, off=-acc*circ; acc+=f;
    const c=cir[i+1];
    c.setAttribute('stroke-dasharray',len.toFixed(2)+' '+(circ-len).toFixed(2));
    c.setAttribute('stroke-dashoffset',off.toFixed(2));
    const t=c.querySelector('title');if(t)t.textContent=x.n+' '+fmt0(f*100)+' %';});
  const vis=parts.filter(x=>x.v/tot>0.005).slice(0,max||4);
  const its=ring.querySelectorAll('.rg-it');
  if(its.length!==vis.length)return false;
  vis.forEach((x,i)=>{const b=its[i].querySelector('b');if(b)b.textContent=fmt0(x.v/tot*100)+' %';});
  return true;
}
function refreshGauges(c){
  const el=document.getElementById('gauges');if(!el)return;
  /* Si estas escribiendo la temperatura, no se te reescribe el numero
     debajo del cursor: se repinta todo menos esa casilla. */
  const foco=document.activeElement, escribiendo=foco&&foco.id==='tempNum';
  const guarda=escribiendo?foco.value:null;
  el.innerHTML=triHTML(cur,c)+triFootHTML(cur,c);
  if(escribiendo){const n=document.getElementById('tempNum');
    if(n){n.value=guarda;n.focus();}}
  if(!el.dataset.bound){el.dataset.bound='1';bindTriDrag(el);bindTempNum(el);}
}
/* La casilla de la temperatura: con el teclado y con las flechas del
   propio campo. Se aplica al soltar o al salir, no en cada tecla, para
   que escribir "-15" no pase antes por "-1". */
function bindTempNum(host){
  const aplicar=e=>{const v=parseFloat(e.target.value);
    if(isFinite(v))onTemp(Math.round(clamp(v,-20,-6)*2)/2);};
  host.addEventListener('change',e=>{if(e.target.id==='tempNum')aplicar(e);});
  host.addEventListener('keydown',e=>{
    if(e.target.id!=='tempNum')return;
    if(e.key==='Enter'){e.target.blur();}
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault();
      onTemp(Math.round((cur.temp+(e.key==='ArrowUp'?0.5:-0.5))*2)/2);}
  });
}
/* Arrastre: cada barra se mueve por si sola. Antes habia que adivinar
   en que fila habia caido el raton mirando la Y dentro del SVG; ahora
   cada barra es su propio elemento y basta con la X. */
function bindTriDrag(host){
  let barra=null, clave=null;
  const aplicar=e=>{
    if(!barra)return;
    const R=triRows(cur,compute(cur.items)).find(x=>x.k===clave);
    if(!R)return;
    const b=barra.getBoundingClientRect();
    const f=clamp((e.clientX-b.left)/b.width,0,1);
    const v=R.min+f*(R.max-R.min);
    if(clave==='temp')onTemp(Math.round(clamp(v,-20,-6)*2)/2);
    else onKnob(clave,Math.round(v));
  };
  host.addEventListener('pointerdown',e=>{
    const b=e.target.closest('.tr-bar');if(!b)return;
    barra=b;clave=b.dataset.k;ui.drag=true;
    try{host.setPointerCapture(e.pointerId);}catch(_){}
    aplicar(e);e.preventDefault();});
  host.addEventListener('pointermove',e=>{if(barra)aplicar(e);});
  const fin=e=>{if(!barra)return;barra=null;clave=null;ui.drag=false;
    pintarCriterios();
    try{host.releasePointerCapture(e.pointerId);}catch(_){}};
  host.addEventListener('pointerup',fin);host.addEventListener('pointercancel',fin);
}
const AV_ICONO={bad:'⛔',warn:'⚠',info:'ℹ',ok:'✓'};
function refreshSugg(c,s){
  const el=document.getElementById('sugg');if(!el)return;
  /* Hoja en blanco: en vez de los 16 avisos de una receta que no existe,
     las dos unicas cosas que se pueden hacer desde aqui. */
  if(hojaEnBlanco()){
    const cnt0=document.getElementById('suggCount');
    if(cnt0)cnt0.textContent='hoja en blanco';
    el.innerHTML=`<div class="arranque">
      <b>Hoja en blanco</b>
      <p>Ningún ingrediente todavía. En cuanto haya gramos en la receta, aquí aparece qué está fuera de rango y cómo arreglarlo.</p>
      <ol>
        <li><b>¿Con prisa?</b> Elegí una <b>Plantilla</b> arriba: carga una receta entera ya pesada y equilibrada, y la retocás.</li>
        <li><b>¿Desde cero?</b> Elegí la <b>Familia</b> —marca los rangos contra los que se mide— y andá añadiendo ingredientes con el <b>＋ añadir</b> de cada casilla.</li>
      </ol>
    </div>`;
    const dfx=document.getElementById('defx'); if(dfx)dfx.innerHTML='';
    ui.suggActions=[];
    return;}
  const fam=familyChecks(cur,c).filter(L=>L.st!=='ok').map(L=>({lvl:L.st==='bad'?'bad':'warn',title:L.n,text:L.why,action:null}));
  const otros=suggestions(cur,c).filter(x=>x.lvl==='bad'||x.lvl==='warn');
  const sens=[];
  SENSES.forEach(x=>{const diff=s.got[x.k]-s.tgt[x.k];if(Math.abs(diff)>34)sens.push({lvl:'info',title:(diff>0?'Más ':'Menos ')+x.n.toLowerCase()+' de lo típico',text:`${fmt0(s.got[x.k])} frente a ${fmt0(s.tgt[x.k])} de referencia.`,action:null});});
  const todo=fam.concat(otros,sens);
  const list=todo.slice(0,8);
  ui.suggActions=list.map(x=>x.action);
  const cnt=document.getElementById('suggCount');
  if(cnt)cnt.textContent=todo.length?`${todo.length} aviso${todo.length>1?'s':''}`:'todo en orden';
  if(!list.length){
    el.innerHTML=`<div class="a ok"><div><b>Equilibrio correcto</b>La fórmula cumple los límites de ${esc(TYPES[cur.type].n.toLowerCase())}.</div></div>`;
    return;}
  /* Los avisos, en una fila de iconos. Eran cinco fichas de tres lineas
     cada una: media columna para decir que hay cinco cosas que mirar.
     Ahora el titular entero esta en el tooltip, asi que se leen pasando
     el raton, y al pulsar uno se abre su detalle con su arreglo. */
  const sel=(ui.aviso!=null&&list[ui.aviso])?ui.aviso:(ui.aviso===null?null:0);
  const A=list[sel];
  el.innerHTML=`<div class="alertas">${list.map((x,i)=>`<button class="${x.lvl}${i===sel?' on':''}"
      data-action="aviso" data-i="${i}" title="${esc(x.title+' — '+x.text)}">${AV_ICONO[x.lvl]||'•'}<span>${esc(x.title)}</span></button>`).join('')}
    ${todo.length>list.length?`<button class="info" disabled title="Arregla los de arriba y saldrán estos">+${todo.length-list.length} más</button>`:''}</div>
    ${A?`<div class="av-det"><div class="a ${A.lvl}"><div><b>${esc(A.title)}</b>${esc(A.text)}</div>${A.action?`<button data-action="sugg" data-i="${sel}">${esc(A.action.label)}</button>`:''}</div></div>`:''}`;}
function refreshCost(c){c=c||compute(cur.items);const el=document.getElementById('cost');if(!el)return;const kpl=kgPerLitre(cur);const st=S.settings;
  const kgFin=finishedCost(cur);                      // € por kg de helado ya terminado
  const costL=kgFin*kpl, costBola=kgFin*st.bolaG/1000;
  const pvp=costBola/(st.foodCost/100);               // precio que haría cuadrar el food cost
  const f1=st.formatos.find(f=>f.bolas===1);
  const real=f1&&f1.precio?f1.precio:null;            // lo que cobras de verdad, de Ajustes
  const gana=real!=null?real-costBola:null;
  const pctReal=real?costBola/real*100:null;
  const caro=pctReal!=null&&pctReal>st.foodCost;
  /* LO PRIMERO: LO QUE CUESTA ESTA RECETA, LA DE LA PANTALLA.
     Antes lo grande era el coste de UNA bola, que es util para poner
     precio pero no para ir a comprar. Lo que hace falta saber de un
     vistazo es cuanto dinero cuesta hacer el lote que tienes delante, y
     el multiplicador del lote esta aqui mismo para no tener que bajar a
     la mesa a cambiarlo. El coste por bola baja una linea. */
  el.innerHTML=`
  <div class="cost-hero">
    <div class="q">Hacer esta receta te cuesta</div>
    <div class="big">${money(c.costKg*ui.batchKg)}</div>
    <div class="lote-ctl">
      <button class="tb-paso" data-action="lote-paso" data-d="-0.5" title="Medio kilo menos">−</button>
      <input type="number" id="costLote" value="${(+ui.batchKg).toFixed(1)}" step="0.5" min="0.1" max="200" inputmode="decimal" aria-label="Kilos de lote">
      <span class="tb-u">kg</span>
      <button class="tb-paso" data-action="lote-paso" data-d="0.5" title="Medio kilo más">+</button>
    </div>
    <div class="sub">de mezcla, antes de mantecar · una bola de ${st.bolaG} g sale a ${money(costBola)}</div>
  </div>
  <div class="ov-box">
    <div class="ov-ln"><span>Aire de esta receta (overrun)</span>
      <span class="ov-ctl">
        <input type="number" id="ovNum" value="${fmt0(overrunDe(cur))}" step="1" min="0" max="150" inputmode="numeric" aria-label="Overrun de esta receta en por ciento">
        <b>%</b>
        <span class="tb-flechas">
          <button class="tb-flecha" data-action="ov-paso" data-d="1" title="Un punto más de aire">▲</button>
          <button class="tb-flecha" data-action="ov-paso" data-d="-1" title="Un punto menos de aire">▼</button>
        </span>
      </span></div>
    <div class="ov-ln sec"><span>${cur.overrun!=null?'Propio de esta receta':'Tomado de Ajustes ('+fmt0(S.settings.overrun)+' %)'}</span>
      ${cur.overrun!=null?'<button class="btn xs sec" data-action="ov-reset">Usar el de la casa</button>':''}</div>
    <details class="ov-ayuda"><summary>Cómo se mide el aire</summary>
      <ol>
        <li>Pesa un recipiente vacío y apúntalo.</li>
        <li>Llénalo <b>rasando</b> con la mezcla líquida, sin mantecar, y pésalo. Resta el recipiente: eso es el <b>peso de la mezcla</b>.</li>
        <li>Mantén el mismo recipiente. Llénalo rasando con el helado ya mantecado y vuelve a pesar. Resta el recipiente: ese es el <b>peso del helado</b>.</li>
        <li>El aire es: <b>(mezcla − helado) ÷ helado × 100</b>.</li>
      </ol>
      <p>Ejemplo: 1000 g de mezcla y 770 g de helado en el mismo bote → (1000 − 770) ÷ 770 × 100 = <b>30 %</b> de aire.</p>
      <p>Hazlo con la máquina y el tiempo de mantecado que uses de verdad. Una crema suele montar entre 25 y 45 %; un sorbete, entre 15 y 30 %; una paleta, casi nada.</p>
    </details>
  </div>
  <div class="cost-sell">
    <div class="ln"><span>Precio de venta recomendado</span><b>${money(pvp)}</b></div>
    <div class="ln"><span>Para que los ingredientes sean el ${fmt0(st.foodCost)} % del precio</span></div>
    ${real!=null?`
    <div class="ln key ${caro?'bad':''}"><span>Hoy cobras ${money(real)} y te quedan</span><b>${money(gana)}</b></div>
    <div class="ln"><span>Los ingredientes son el ${fmt0(pctReal)} % de lo que cobras${caro?' — te estás quedando corto':''}</span></div>`
    :`<div class="ln"><span>Pon el precio de «1 bola» en Ajustes y aquí verás lo que ganas con cada una.</span></div>`}
  </div>
  <div class="cost-rows">
    <div><span>1 litro de helado</span><b>${money(costL)}</b></div>
    <div><span>Cubeta de ${st.tinaL} L</span><b>${money(costL*st.tinaL)}</b></div>
    <div><span>Tu lote de ${fmt(ui.batchKg,1)} kg</span><b>${money(c.costKg*ui.batchKg)}</b></div>
    <div><span>1 kg de mezcla, antes de mantecar</span><b>${money(c.costKg)}</b></div>
  </div>
  <p class="hint" style="margin-top:8px">Las cifras ya descuentan un ${fmt0(st.mermaPast)} % de merma al pasteurizar y un ${fmt0(st.mermaMant)} % al mantecar, e incluyen las inclusiones. Cambia bola, cubeta, food cost y mermas en Ajustes.</p>`;}
/* El cartel de escala, lo primero que se ve en la mesa: para cuanto
   estas trabajando y que quiere decir eso en los gramos de abajo. */
/* La escala de trabajo era un cartel con deslizador en lo alto de la
   mesa: tres lineas y 70 px de alto para decir "un kilo". Ahora es un
   boton pequeno con los kilos, arriba a la derecha de Composicion, y el
   deslizador sale al pulsarlo. Mientras se arrastra solo se repintan las
   cifras: si se repintara el cartel, el deslizador se iria del raton. */
/* =====================================================================
   LOS GRAMOS QUE FALTAN POR ADJUDICAR
   ---------------------------------------------------------------------
   La receta se escribe SIEMPRE sobre 1000 g de mezcla -es lo que hace
   que los porcentajes signifiquen algo y que dos recetas se puedan
   comparar-, pero eso no se veia en ninguna parte: ibas poniendo
   ingredientes y para saber cuanto kilo te quedaba por repartir habia
   que sumar de cabeza los nueve renglones de la mesa.
   Al lado del boton del lote va ahora el de los gramos libres, en la
   misma escala con la que estas trabajando: lo que falta para llenarlo.
   Y en cuanto no queda nada -o te has pasado- se pone ROJO, que es lo
   unico que hay que ver sin leerlo.
   En Auto se queda en rojo casi siempre, y es verdad: el balanceador
   cierra el kilo en cada pasada, asi que no queda nada libre. Donde
   sirve es en Manual y mientras montas una receta a mano.
   Se pulsa: lo que falta -o lo que sobra- se lo lleva el liquido
   principal, que es el mismo remate que hace el balanceador al final de
   cada pasada.
   ===================================================================== */
function libreEstado(c){
  c=c||compute(cur.items);
  const g=gVista(1000-(c.mass||0));
  /* Dice lo que pasa, no un numero con signo: "−160 g" en una esquina
     no hace mirar a nadie. */
  if(g<-0.5)return {g,cls:'pasado',t:'te pasas '+fmt0(-g)+' g',
    tit:'Te has pasado del lote en '+fmt0(-g)+' g: la receta pesa más de lo que dice el lote, y los porcentajes son siempre sobre el lote.\nPulsa para quitárselos al líquido principal.'};
  if(g<=0.5)return {g,cls:'lleno',t:'lote completo',
    tit:'El lote está completo: no queda ni un gramo por adjudicar. Para meter algo más hay que quitárselo a otro.\nEn Auto se queda así casi siempre, porque el balanceador cierra el kilo en cada pasada.'};
  return {g,cls:'',t:fmt0(g)+' g libres',
    tit:'Lo que falta para llenar el lote: '+fmt0(g)+' g todavía sin adjudicar.\nPulsa para dárselos al líquido principal.'};
}
/* Le da al liquido principal lo que falta -o le quita lo que sobra- para
   que la receta pese el lote entero. Se elige el liquido o lacteo suelto
   mas gordo, igual que hace balance() en su ultima linea. */
function cuadrarKilo(){
  const d=1000-cur.items.reduce((a,it)=>a+(it.g||0),0);
  if(Math.abs(d)<0.05)return null;
  const cand=cur.items.map(it=>({it,I:ing(it.id)})).filter(x=>x.I&&!x.it.fixed);
  const liq=cand.filter(x=>['liquido','lacteo'].includes(x.I.role)).sort((a,b)=>b.it.g-a.it.g)[0]
    ||cand.sort((a,b)=>b.it.g-a.it.g)[0];
  if(!liq||liq.it.g+d<0)return null;
  liq.it.g=Math.round((liq.it.g+d)*10)/10;
  return {n:liq.I.n,d};
}
function refreshEscala(c){
  const el=document.getElementById('escala');if(!el)return;
  c=c||compute(cur.items);
  const kg=escalaLote(), L=kg/kgPerLitre(cur), ab=!!ui.escOpen;
  const etiq='⚖ '+fmt(kg,kg<10?1:0)+' kg';
  const pie=`≈ ${fmt(L,1)} L · ${fmt(L/S.settings.tinaL,1)} cubetas · ${fmt0(kg*1000/S.settings.bolaG)} bolas · ${money(c.costKg*kg)}`;
  if(el.dataset.ab===String(ab)&&el.contains(document.activeElement)){
    el.querySelector('.esc-mini-bt').textContent=etiq;
    pintarLibre(el,c);
    const b=el.querySelector('.esc-pop b');if(b)b.textContent=fmt(kg,kg<10?1:0)+' kg';
    const q=el.querySelector('.es-pie em');if(q)q.textContent=pie;
    return;
  }
  el.className='esc-mini';el.dataset.ab=String(ab);
  el.innerHTML=`<button class="esc-mini-bt" data-action="esc-mini" title="Para cuántos kilos de mezcla estás trabajando. Los gramos de los ingredientes se enseñan en esta escala.">${etiq}</button>
    ${ab?`<div class="esc-pop">
      <div class="es-hd"><span>Estás trabajando para</span><b>${fmt(kg,kg<10?1:0)} kg</b><span>de mezcla</span></div>
      <input type="range" id="escRange" min="0.5" max="30" step="0.5" value="${kg}">
      <div class="es-pie">Los gramos de cada ingrediente están en esta escala. Los porcentajes no cambian con el lote.<br><em>${pie}</em></div>
      ${kg!==1?`<div style="margin-top:7px"><button class="btn xs sec" data-action="lote1" title="Volver a la escala de un kilo">volver a 1 kg</button></div>`:''}</div>`:''}`;
  pintarLibre(el,c);
  const r=el.querySelector('#escRange');
  if(r)r.addEventListener('input',e=>{ui.batchKg=parseFloat(e.target.value);refreshAll('lote');});
}
/* El recuadro de gramos libres vive en Composicion y es uno solo, asi
   que se busca en el documento y no dentro de un contenedor concreto.
   Al lado dice para que lote se esta contando: "de 1,0 kg" no es un
   adorno, es lo que hace que "30 g libres" signifique algo. */
function pintarLibre(_el,c){
  const b=document.querySelector('.cmp-libre .esc-libre');if(!b)return;
  const L=libreEstado(c);
  b.textContent=L.t;b.className='esc-libre '+L.cls;b.title=L.tit;
  const t=document.getElementById('cmpLoteT');
  if(t){const kg=escalaLote();t.textContent='de '+fmt(kg,kg<10?1:0)+' kg';}
}
function refreshBatch(c){c=c||compute(cur.items);const lbl=document.getElementById('batchLbl'),info=document.getElementById('batchInfo');if(!lbl)return;
  lbl.textContent=fmt(ui.batchKg,1)+' kg';const L=ui.batchKg/kgPerLitre(cur);const m=c.mass||1;
  info.innerHTML=`≈ ${fmt(L,1)} L · ${fmt(L/S.settings.tinaL,1)} cubetas · ${fmt0(ui.batchKg*1000/S.settings.bolaG)} bolas · ${money(c.costKg*ui.batchKg)}`;
  const el=document.getElementById('ingList');if(el&&ui.batchKg!==1)el.querySelectorAll('.r').forEach((r,i)=>{const it=cur.items[i];if(!it)return;const sm=r.querySelector('small');const base=sm.textContent.split(' → ')[0];sm.textContent=base+` → ${fmt0(it.g/m*ui.batchKg*1000)} g`;});}

/* =====================================================================
   RECETAS
   ===================================================================== */
function viewRecetas(){
  const q=ui.recQ.toLowerCase().trim();const st=S.settings;const kpl=kgPerLitre();
  const list=S.recipes.filter(r=>recetaCoincide(r,q)
      &&(!ui.recType||r.type===ui.recType)
      &&(!ui.recTemp||temporadaDe(r)===ui.recTemp)
      &&(!ui.recSabor||saborDe(r)===ui.recSabor))
    .sort((a,b)=>a.name.localeCompare(b.name));
  const f1=st.formatos.find(f=>f.bolas===1);

  // Cada receta es una línea; los números solo aparecen al desplegarla.
  const uno=r=>{
    const abierta=ui.recOpen===r.id;
    const T=TYPES[r.type];
    const cab=`<div class="rec-head" data-action="rec-toggle" data-id="${r.id}">
        <span class="rc-cv">▸</span>
        <span class="rc-nm">${esc(r.name)}${isVegan(allItemsOf(r))?'<span class="vegan-dot" title="Apto para veganos">🌱</span>':''}</span>
        ${r.enVitrina?'<span class="rc-vit">En vitrina</span>':''}
        <span class="rc-sab">${esc(saborDe(r))}</span>
        <span class="rc-tmp" title="Temporada de venta">${temporadaIc(temporadaDe(r))} ${esc(temporadaN(temporadaDe(r)))}</span>
        <span class="rc-fam">${esc(T.n.replace(/\s*\(.*\)/,''))}</span></div>`;
    if(!abierta)return `<div class="rec-item">${cab}</div>`;

    // Solo se calcula la receta que está abierta: la lista no se satura ni se ralentiza.
    const c=compute(r.items,r.type);
    const ck=c.costKg, cb=finishedCost(r)*st.bolaG/1000, pvp=cb/(st.foodCost/100);
    const marg=f1&&f1.precio?f1.precio-cb:null;
    const rgP=pacRangeFor(r.type,r.temp);
    const cel=(n,v,rg,u)=>`<div><span>${n}</span><b class="${rg&&statusFor(v,rg)!=='ok'?'warnv':''}">${u==='0'?fmt0(v):fmt(v)}</b>${rg?`<small>${rg[0]}–${rg[1]}</small>`:'<small>&nbsp;</small>'}</div>`;
    return `<div class="rec-item open">${cab}
      <div class="rec-body">
        <div class="rec-par">
          ${cel('Grasa %',c.fat,T.fat)}${cel('Azúcar %',c.sugars,T.sugars)}${cel('Sólidos %',c.solids,T.solids)}
          ${cel('PAC',c.pac,rgP,'0')}${cel('POD',c.pod,T.pod,'0')}
          <div><span>Servicio</span><b>${fmt(r.temp,0)} °C</b><small>&nbsp;</small></div>
        </div>
        <div class="rec-par" style="margin-top:6px">
          <div><span>Mezcla</span><b>${money(ck)}</b><small>por kg</small></div>
          <div><span>Helado</span><b>${money(finishedCost(r)*kpl)}</b><small>por litro</small></div>
          <div><span>Bola ${st.bolaG} g</span><b>${money(cb)}</b><small>coste</small></div>
          <div><span>PVP</span><b>${money(pvp)}</b><small>food cost ${st.foodCost} %</small></div>
          <div><span>Ganas</span><b class="${marg!=null&&marg<=0?'warnv':''}">${marg!=null?money(marg):'—'}</b><small>${f1&&f1.precio?'por bola':'pon precio'}</small></div>
        </div>
        ${r.notes?`<p class="small muted" style="margin:9px 0 0">${esc(r.notes)}</p>`:''}
        <div class="rec-tmp-set"><span>Temporada de venta</span>
          <select data-action="set-temp" data-id="${r.id}">${TEMPORADAS.map(t=>`<option value="${t.k}" ${temporadaDe(r)===t.k?'selected':''}>${t.ic} ${esc(t.n)}</option>`).join('')}</select>
          <span class="small muted">Sabor: <b>${esc(saborDe(r))}</b>, sacado del ingrediente de sabor que más pesa.</span></div>
        <div class="rec-acts">
          <button class="btn xs" data-action="open" data-id="${r.id}">Abrir en el formulador</button>
          <button class="btn xs sec" data-action="ficha" data-id="${r.id}">🖨 Ficha</button>
          <button class="btn xs sec" data-action="vitrina" data-id="${r.id}">${r.enVitrina?'Quitar de vitrina':'Poner en vitrina'}</button>
          <button class="btn xs sec" data-action="dup" data-id="${r.id}">Duplicar</button>
          <button class="btn xs danger" data-action="del-recipe" data-id="${r.id}">Eliminar</button>
        </div>
      </div></div>`;};

  /* Agrupar no es lo mismo que filtrar: el filtro quita recetas, el grupo
     sólo las reparte. Por eso se pueden usar a la vez. */
  const clave={familia:r=>TYPES[r.type].n.replace(/\s*\(.*\)/,''),
               temporada:r=>temporadaIc(temporadaDe(r))+' '+temporadaN(temporadaDe(r)),
               sabor:saborDe}[ui.recGroup]||(()=>'');
  const grupos=[]; const mapa=new Map();
  list.forEach(r=>{const k=clave(r); if(!mapa.has(k)){mapa.set(k,[]);grupos.push(k);} mapa.get(k).push(r);});
  const sabores=[...new Set(S.recipes.map(saborDe))].sort((a,b)=>a.localeCompare(b));

  const cuerpo=!list.length
    ? `<div class="empty">No hay recetas${S.recipes.length?' con esos filtros':' guardadas'}. ${S.recipes.length?'Prueba a quitar alguno.':'Crea una en el Formulador y pulsa Guardar.'}</div>`
    : grupos.map(k=>`<div class="rec-grupo">
        <h3 class="rec-gtit">${esc(k)} <span>${mapa.get(k).length}</span></h3>
        <div class="rec-list">${mapa.get(k).map(uno).join('')}</div></div>`).join('');

  return `<div class="page-head"><div><h1>Índice de recetas</h1><p>Busca por nombre, nota o ingrediente, filtra por familia, temporada o sabor, y agrúpalas como te convenga. Pulsa una receta para ver sus números.</p></div>
   <div style="display:flex;gap:8px"><button class="btn sec" data-action="export-recipes">⬇ Exportar</button><label class="btn sec" style="cursor:pointer">⬆ Importar<input type="file" accept="application/json" id="impRec" class="hidden"></label><button class="btn" data-action="new-recipe">＋ Nueva</button></div></div>
  <div class="filters"><input placeholder="Buscar por nombre, nota o ingrediente…" id="recQ" value="${esc(ui.recQ)}" style="min-width:230px;flex:1">
    <select id="recType"><option value="">Todas las familias</option>${Object.entries(TYPES).map(([k,t])=>`<option value="${k}" ${ui.recType===k?'selected':''}>${esc(t.n.replace(/\s*\(.*\)/,''))}</option>`).join('')}</select>
    <select id="recTemp"><option value="">Toda temporada</option>${TEMPORADAS.map(t=>`<option value="${t.k}" ${ui.recTemp===t.k?'selected':''}>${t.ic} ${esc(t.n)}</option>`).join('')}</select>
    <select id="recSabor"><option value="">Todos los sabores</option>${sabores.map(x=>`<option ${ui.recSabor===x?'selected':''}>${esc(x)}</option>`).join('')}</select>
    <span class="small muted">${list.length} de ${S.recipes.length}</span></div>
  <div class="filters" style="margin-top:-6px"><span class="small muted">Agrupar por</span>
    ${[['familia','Familia'],['temporada','Temporada'],['sabor','Sabor']].map(([k,n])=>`<button class="btn xs ${ui.recGroup===k?'':'sec'}" data-action="rec-group" data-k="${k}">${n}</button>`).join('')}
    ${(ui.recQ||ui.recType||ui.recTemp||ui.recSabor)?`<button class="btn xs sec" data-action="rec-limpiar">Quitar los filtros</button>`:''}</div>
  ${cuerpo}`;
}
/* =====================================================================
   INGREDIENTES
   ===================================================================== */
function viewIngs(){const q=ui.ingQ.toLowerCase();const cats=[...new Set(ings().map(i=>i.cat))].sort();
  const list=ings().filter(i=>(!q||i.n.toLowerCase().includes(q))&&(!ui.ingCat||i.cat===ui.ingCat)).sort((a,b)=>a.cat.localeCompare(b.cat)||a.n.localeCompare(b.n));
  const e=ui.editIng;
  return `<div class="page-head"><div><h1>Ingredientes</h1><p>Base de datos de composición (Máster EPGB + estimaciones marcadas “est.”). Edita precio y stock directamente; para cambiar la composición de un ingrediente de la base, duplícalo y edita la copia.</p></div><button class="btn" data-action="ing-new">＋ Nuevo ingrediente</button></div>
  ${e?ingFormHTML(e):''}
  <div class="filters"><input placeholder="Buscar ingrediente…" id="ingQ" value="${esc(ui.ingQ)}" style="min-width:220px"><select id="ingCat"><option value="">Todas las categorías</option>${cats.map(c=>`<option ${ui.ingCat===c?'selected':''}>${esc(c)}</option>`).join('')}</select><span class="small muted">${list.length} ingredientes</span></div>
  <div class="card" style="overflow-x:auto"><table class="t"><thead><tr><th>Ingrediente</th><th>Rol</th><th class="num">Grasa</th><th class="num">Prot.</th><th class="num">Lactosa</th><th class="num">Azúc.</th><th class="num">Sólidos</th><th class="num">PAC</th><th class="num">POD</th><th class="num">kcal</th><th>Alérg.</th><th>Proveedor</th><th class="num">${S.settings.moneda}/kg</th><th class="num">Stock kg</th><th></th></tr></thead>
  <tbody>${list.map(i=>`<tr><td><b>${esc(i.n)}</b><div class="small muted">${esc(i.cat)} · ${SRC_LABEL[i.src]||'propio'}</div></td><td class="small">${ROLE_LABEL[i.role]||''}</td><td class="num">${fmt(i.mgl+i.mgc+i.mgo)}</td><td class="num">${fmt(i.cas+i.ser+i.pro)}</td><td class="num">${fmt(i.lac)}</td><td class="num">${fmt(i.azu+i.pol)}</td><td class="num">${fmt(i.sol)}</td><td class="num">${fmt0(i.pac)}</td><td class="num">${fmt0(i.pod)}</td><td class="num">${fmt0(i.kcal)}</td><td class="small">${(i.alg||[]).map(a=>ALG[a]).join(', ')}</td>
    <td><input type="text" value="${esc((S.ingOverrides[i.id]||{}).prov||'')}" data-prov="${i.id}" placeholder="—" style="width:110px;padding:4px;border:1px solid var(--border);border-radius:5px;background:var(--field);color:var(--ink)"></td>
    <td class="num"><input type="number" step="0.1" min="0" value="${i.price||0}" data-price="${i.id}" title="${i.price?'':'Sin precio: este ingrediente cuenta como 0 ${S.settings.moneda} en el coste. Cárgalo antes de costear.'}" style="width:70px;text-align:right;padding:4px;border-radius:5px;border:1px solid ${i.price?'var(--border)':'var(--warn,#e0a23a)'};${i.price?'':'background:rgba(224,162,58,.12)'}"></td>
    <td class="num"><input type="number" step="0.1" min="0" value="${S.stock[i.id]||0}" data-stock="${i.id}" style="width:70px;text-align:right;padding:4px;border:1px solid var(--border);border-radius:5px"></td>
    <td style="white-space:nowrap">${i.src==='u'?`<button class="btn xs sec" data-action="ing-edit" data-id="${i.id}">Editar</button> <button class="btn xs danger" data-action="ing-del" data-id="${i.id}">×</button>`:`<button class="btn xs sec" data-action="ing-dup" data-id="${i.id}">Duplicar</button>`}</td></tr>`).join('')}</tbody></table></div>`;}
function ingFormHTML(e){const f=(k,l,step=0.1)=>`<div class="field"><label>${l}</label><input type="number" step="${step}" data-f="${k}" value="${e[k]??0}"></div>`;
  return `<div class="card" style="margin-bottom:14px;border-color:var(--blue)"><h2>${e.id&&S.customIngs.find(x=>x.id===e.id)?'Editar ingrediente':'Nuevo ingrediente'} <span class="h-actions"><button class="btn xs sec" data-action="ing-cancel">Cancelar</button><button class="btn xs" data-action="ing-save">Guardar</button></span></h2>
   <div class="frow"><div class="field" style="flex:2"><label>Nombre</label><input data-f="n" value="${esc(e.n||'')}"></div>
    <div class="field"><label>Categoría</label><input data-f="cat" value="${esc(e.cat||'Otros')}" list="catList"><datalist id="catList">${[...new Set(ings().map(i=>i.cat))].map(c=>`<option value="${esc(c)}">`).join('')}</datalist></div>
    <div class="field"><label>Rol en el balance</label><select data-f="role">${Object.entries(ROLE_LABEL).map(([k,v])=>`<option value="${k}" ${e.role===k?'selected':''}>${v}</option>`).join('')}</select></div>
    <div class="field"><label>Alérgenos (códigos: ${Object.entries(ALG).map(([k,v])=>k+'='+v).join(', ')})</label><input data-f="algTxt" value="${esc((e.alg||[]).join(','))}" placeholder="L,FS"></div></div>
   <div class="frow" style="margin-top:8px">${f('mgl','Grasa láctea %')}${f('mgc','Grasa cacao %')}${f('mgo','Otras grasas %')}${f('cas','Caseína %')}${f('ser','Prot. séricas %')}${f('pro','Otras prot. %')}${f('lac','Lactosa %')}${f('azu','Azúcares %')}${f('pol','Polioles %')}${f('cac','Torta cacao %')}${f('sol','Sólidos totales %')}${f('agua','Agua %')}${f('pac','PAC (sacarosa=100)',1)}${f('pod','POD (sacarosa=100)',1)}${f('kcal','kcal/100 g',1)}${f('price','Precio '+S.settings.moneda+'/kg',0.1)}</div>
   <p class="small muted" style="margin:8px 0 0">Consejo: PAC de un azúcar simple ≈ 342 / masa molar × 100 (dextrosa 190, fructosa 190, sacarosa 100). Sólidos + agua deben sumar 100.</p></div>`;}

/* =====================================================================
   PRODUCCIÓN
   ===================================================================== */
function mermaFactor(){return (1+(S.settings.mermaPast||0)/100)*(1+(S.settings.mermaMant||0)/100);}
/* =====================================================================
   CAPA 3 · REGISTRO DE TANDA
   ---------------------------------------------------------------------
   Lo que cierra el circulo. Sin esto, la pregunta "?la receta esta mal o
   la hicimos mal?" no tiene respuesta: es adivinanza, y es la distincion
   que mas plata ahorra. Aqui NO va lo que se planifico, va LO QUE PASO:
   la temperatura alcanzada -no la programada-, el overrun medido -no el
   supuesto- y el Brix del lote de fruta, que es el que mueve el PAC de
   una tanda a otra sin que nadie toque la receta.
   ===================================================================== */
function tandaHTML(pid){
  const p=S.prod.find(x=>x.id===pid); if(!p)return '';
  const r=S.recipes.find(x=>x.id===p.recipeId); if(!r)return '';
  const T=p.tanda||{};
  const c=compute(r.items,r.type);
  const cur0={type:r.type,temp:r.temp!=null?r.temp:-12,items:r.items,
    proceso:{tPast:T.tPast,madH:T.madH,madT:T.madT,mantMin:T.mantMin,
             tSalida:T.tSalida,minAbat:T.minAbat}};
  const cr=crystalReal(cur0,c), crPlan=crystalSize(cur0,c);
  const f=(k,l,u,st=1)=>`<div class="field"><label>${l}</label>
    <input type="number" step="${st}" data-tanda="${k}" data-pid="${pid}" value="${T[k]!=null?T[k]:''}" placeholder="—"><span class="small muted">${u}</span></div>`;
  /* El overrun medido se pesa: mismo recipiente lleno de mezcla y lleno
     de helado. Es un dato, no un supuesto, y de el dependen el peso de
     bola, el costo por bola y el sabor por bocado. */
  const ovMed=(T.pesoMix>0&&T.pesoHelado>0)?((T.pesoMix-T.pesoHelado)/T.pesoHelado*100):null;
  return `<div class="card" style="margin-top:14px;border-color:var(--pink)">
    <h2>Registro de tanda · ${esc(r.name)} · ${p.date}
      <span class="h-actions"><button class="btn xs sec" data-action="tanda-close">Cerrar</button></span></h2>
    <p class="small muted" style="margin:0 0 10px">Lo que pasó <b>de verdad</b>, no lo planificado. Sin esto no se puede separar «la receta está mal» de «la hicimos mal».</p>
    <div class="frow">${f('tPast','Pasteurización alcanzada','°C')}${f('madH','Maduración','h',0.5)}${f('madT','Temperatura de maduración','°C',0.5)}</div>
    <div class="frow" style="margin-top:8px">${f('mantMin','Mantecado','min')}${f('tSalida','Sale de la máquina a','°C',0.5)}${f('minAbat','Hasta −18 °C en el centro','min')}</div>
    <div class="frow" style="margin-top:8px">${f('brix','°Brix de la fruta del lote','°Bx',0.5)}${f('pesoMix','Peso del recipiente con mezcla','g')}${f('pesoHelado','…lleno de helado','g')}</div>
    <div class="frow" style="margin-top:8px"><div class="field" style="flex:2"><label>Lotes de ingredientes sensibles (pastas, leche en polvo, yema)</label>
      <input type="text" data-tanda="lotes" data-pid="${pid}" value="${esc(T.lotes||'')}" placeholder="p. ej. pistacho L-2411, nata L-0312"></div></div>
    <div class="frow" style="margin-top:8px"><div class="field" style="flex:2"><label>Cata a 24 h</label>
      <input type="text" data-tanda="cata24" data-pid="${pid}" value="${esc(T.cata24||'')}" placeholder="textura, dulzor, defectos"></div>
      <div class="field" style="flex:2"><label>Cata a 7 días</label>
      <input type="text" data-tanda="cata7" data-pid="${pid}" value="${esc(T.cata7||'')}" placeholder="¿apareció arenosidad? ¿se ablandó?"></div></div>
    <div class="tandres">
      <div class="tr3"><span>Overrun medido</span><b>${ovMed!=null?fmt0(ovMed)+' %':'—'}</b>
        <em>${ovMed!=null?'supuesto '+fmt0(S.settings.overrun)+' %':'pesá el recipiente lleno de las dos cosas'}</em></div>
      <div class="tr3"><span>Cristal potencial</span><b>${fmt0(crPlan)}</b><em>µm · lo que la fórmula permite</em></div>
      <div class="tr3 ${cr.real>crPlan+8?'mal':cr.real>crPlan+3?'ojo':''}"><span>Cristal estimado real</span><b>${fmt0(cr.real)}</b>
        <em>µm${cr.causas.length?' · '+esc(cr.causas.join(' · ')):' · el proceso casi no castiga'}</em></div>
    </div>
    ${cr.real>crPlan+8?`<div class="vcar warn" style="margin-top:10px"><b>El proceso se está comiendo la fórmula.</b>
      <span>+${fmt0(cr.real-crPlan)} µm por encima de lo que la receta permite. Antes de tocar números, arreglá el proceso: la fórmula compra tiempo, el proceso es lo que evita el daño.
      <a data-action="teoria" data-sec="s-ley3" style="cursor:pointer">por qué →</a></span></div>`:''}
    ${ovMed!=null&&Math.abs(ovMed-S.settings.overrun)>8?`<div class="vcar warn" style="margin-top:10px"><b>El overrun real no es el supuesto.</b>
      <span>Medido ${fmt0(ovMed)} % frente a ${fmt0(S.settings.overrun)} % configurado. El peso de bola, el costo por bola y el sabor por bocado están calculados con el número equivocado.</span></div>`:''}
  </div>`;
}

function viewProd(){
  const today=hoyApp();const list=[...S.prod].sort((a,b)=>b.date.localeCompare(a.date));const low=lowStock();
  const st=S.settings;const kpl=kgPerLitre();const mf=mermaFactor();
  return `<div class="page-head"><div><h1>Producción</h1><p>Planifica por kilos de mezcla, por litros o por número de cubetas. Los kilos a pesar incluyen las mermas de proceso: ${st.mermaPast} % en el pasteurizador y ${st.mermaMant} % en la mantecadora.</p></div></div>
  <div class="grid g2" style="margin-bottom:14px">
   <div class="card"><h2>Planificar lote</h2>
    <div class="frow"><div class="field"><label>Fecha</label><input type="date" id="pDate" value="${today}"></div>
      <div class="field" style="flex:2"><label>Receta</label><select id="pRec">${S.recipes.map(r=>`<option value="${r.id}" ${ui.prodPre===r.id?'selected':''}>${esc(r.name)}</option>`).join('')}</select></div></div>
    <div class="frow" style="margin-top:8px">
      <div class="field"><label>Planificar por</label><select id="pMode"><option value="kg">Kilos de mezcla</option><option value="l">Litros de helado</option><option value="cub">Cubetas de ${st.tinaL} L</option></select></div>
      <div class="field"><label>Cantidad</label><input type="number" id="pQty" step="0.5" min="0.5" value="5"></div>
      <div class="field" style="flex:0"><label>&nbsp;</label><button class="btn" data-action="prod-add" ${S.recipes.length?'':'disabled'}>Planificar</button></div></div>
    <p class="small muted" style="margin:8px 0 0">${S.recipes.length?`Una cubeta de ${st.tinaL} L necesita ${fmt(kpl*st.tinaL,2)} kg de mezcla, ${fmt(kpl*st.tinaL*mf,2)} kg contando mermas.`:'Primero guarda alguna receta en el Formulador.'}</p></div>
   <div class="card"><h2>Lista de compras</h2>${low.length?`<table class="t"><thead><tr><th>Ingrediente</th><th class="num">Falta kg</th><th class="num">${S.settings.moneda} aprox.</th></tr></thead><tbody>${low.map(x=>`<tr><td>${esc(x.n)}</td><td class="num">${fmt(x.need-x.stock,2)}</td><td class="num">${money((x.need-x.stock)*((ing(x.id)||{}).price||0))}</td></tr>`).join('')}</tbody></table>`:'<div class="empty">Nada que comprar para lo planificado.</div>'}</div></div>
  <div class="card"><h2>Lotes</h2>${list.length?`<div class="tbl-wrap"><table class="t"><thead><tr><th>Fecha</th><th>Receta</th><th class="num">kg mezcla</th><th class="num">kg a pesar</th><th class="num">Litros</th><th class="num">Cubetas</th><th class="num">Costo</th><th>Estado</th><th></th></tr></thead><tbody>${list.map(p=>{const r=S.recipes.find(x=>x.id===p.recipeId);const L=p.kg/kpl;
    return `<tr><td class="mono">${p.date}</td><td class="n">${esc(r?r.name:'(receta borrada)')}</td><td class="num">${fmt(p.kg)}</td><td class="num">${fmt(p.kg*mf)}</td><td class="num">${fmt(L,1)}</td><td class="num">${fmt(L/st.tinaL,1)}</td><td class="num">${r?money(finishedCost(r)*p.kg):'—'}</td>
     <td>${p.status==='plan'?'<span class="tag amber">Planificado</span>':'<span class="tag green">Hecho</span>'}</td>
     <td style="white-space:nowrap" class="prod-acc">${r?`<button class="btn sm prod-pesada" data-action="prod-sheet" data-id="${p.id}">🖨 Hoja de pesada</button> `:''}${p.status==='plan'?`<button class="btn sm hecho" data-action="prod-done" data-id="${p.id}" title="Marca el lote como producido y descuenta su stock">✓ Hecho</button> `:''}<button class="btn sm sec" data-action="prod-tanda" data-id="${p.id}" title="Qué pasó de verdad en esta tanda">Tanda${p.tanda?' ✓':''}</button> <button class="btn sm danger" data-action="prod-del" data-id="${p.id}" title="Borrar este lote">×</button></td></tr>`;}).join('')}</tbody></table></div>`:'<div class="empty">Sin lotes registrados.</div>'}</div>
  <div id="sheet"></div>
  <div id="tanda"></div>`;
}
function prodSheetHTML(p){const r=S.recipes.find(x=>x.id===p.recipeId);if(!r)return '';const m=r.items.reduce((s,it)=>s+it.g,0)||1000;
  const mf=mermaFactor();const kgPesar=p.kg*mf;const ex=extrasOf(r);
  return `<div class="card" style="margin-top:14px;border-color:var(--blue)"><h2>Hoja de pesada · ${esc(r.name)} · ${fmt(kgPesar)} kg a pesar · ${p.date} <span class="h-actions"><button class="btn xs sec" data-action="print-sheet" data-id="${p.id}">Imprimir</button></span></h2>
  <table class="t"><thead><tr><th>Ingrediente</th><th class="num">g por kg</th><th class="num">g en el lote</th><th class="num">✓</th></tr></thead><tbody>${[...r.items].filter(it=>it.g>0).sort((a,b)=>b.g-a.g).map(it=>`<tr><td>${esc((ing(it.id)||{}).n||it.id)}</td><td class="num">${fmt(it.g/m*1000)}</td><td class="num"><b>${fmt(it.g/m*kgPesar*1000,0)}</b></td><td class="num">☐</td></tr>`).join('')}</tbody></table>
  ${ex.length?`<p class="small" style="margin:10px 0 4px;font-weight:700">Inclusiones (sobre el helado mantecado)</p><table class="t"><tbody>${ex.map(e=>`<tr><td>${esc((ing(e.id)||{}).n||e.id)}</td><td class="num"><b>${fmt(e.g/m*p.kg*1000,0)} g</b></td><td class="num">☐</td></tr>`).join('')}</tbody></table>`:''}
  <ol class="small" style="margin:10px 0 0;padding-left:18px">${TYPES[r.type].proc.map(s=>`<li>${esc(s)}</li>`).join('')}</ol></div>`;}

/* =====================================================================
   VITRINA Y ETIQUETAS
   ===================================================================== */
/* =====================================================================
   CAPA 5 · LA VENTANA COMPARTIDA
   ---------------------------------------------------------------------
   El problema real de toda heladeria, y el que no valida ninguna
   planilla: hay UNA temperatura de vitrina y VEINTE recetas. No se
   formula una receta: se formula una familia que comparta esa
   temperatura. Si la interseccion de todas las ventanas es vacia, no hay
   temperatura que sirva para toda la carta, y alguien va a estar siempre
   sacando piedras o charcos.
   ===================================================================== */
function ventanaCarta(recetas){
  const filas=recetas.map(r=>{
    const c=compute(r.items,r.type), v=ventanaDe(c);
    return {r,c,v,nombre:r.name};
  });
  const buenas=filas.filter(f=>f.v);
  const frio=buenas.length?Math.max(...buenas.map(f=>f.v.frio)):null;   // la mas exigente por abajo
  const tibio=buenas.length?Math.min(...buenas.map(f=>f.v.tibio)):null; // la mas exigente por arriba
  const comun=(frio!=null&&tibio!=null&&tibio>frio)?{frio,tibio,ancho:tibio-frio,centro:(frio+tibio)/2}:null;
  return {filas,comun,sinVentana:filas.filter(f=>!f.v)};
}
function cartaHTML(){
  const vit=S.recipes.filter(r=>r.enVitrina);
  const O=S.settings.obrador||{}, tv=O.tVitrina;
  if(vit.length<2)return `<div class="card" style="margin-bottom:14px"><h2>Ventana compartida</h2>
    <p class="small muted">Con al menos dos sabores en vitrina, acá se ve si todos se pueden servir a la misma temperatura. Es el problema real del negocio y el que no valida ninguna planilla.</p></div>`;
  const V=ventanaCarta(vit);
  /* GL = el carril de la izquierda donde van los nombres. Con los 54 px
     de antes, "Crema catalana 2" se dibujaba fuera del lienzo y salia
     cortado por delante ("a catalana 2"): el texto va alineado a la
     derecha, asi que lo que sobra se pierde por el borde izquierdo. */
  const tMin=-22,tMax=-4,W=740,GL=150,RH=21,H=V.filas.length*RH+46;
  const x=t=>GL+(t-tMin)/(tMax-tMin)*(W-GL-24);
  const fuera=f=>!f.v||tv==null||tv<f.v.frio||tv>f.v.tibio;
  const malas=V.filas.filter(fuera);
  const barras=V.filas.map((f,i)=>{
    const y=30+i*RH;
    if(!f.v)return `<text x="${GL-8}" y="${y+11}" font-size="10" text-anchor="end" fill="var(--st4)">${esc(f.nombre).slice(0,24)}</text>`
      +`<text x="${GL+4}" y="${y+11}" font-size="9.5" fill="#ff4a36">sin ventana</text>`;
    const mal=fuera(f);
    return `<text x="${GL-8}" y="${y+11}" font-size="10" text-anchor="end" fill="${mal?'#ff4a36':'var(--st3)'}">${esc(f.nombre).slice(0,24)}</text>`
      +`<rect x="${x(f.v.frio).toFixed(1)}" y="${y+2}" width="${Math.max(2,x(f.v.tibio)-x(f.v.frio)).toFixed(1)}" height="13" rx="3" fill="${mal?'#ff4a36':'#18c964'}" opacity=".5"/>`
      +`<text x="${(x(f.v.tibio)+6).toFixed(1)}" y="${y+12}" font-size="9" fill="var(--st4)">${fmt(f.v.ancho,1)}°</text>`;
  }).join('');
  const zonaComun=V.comun?`<rect x="${x(V.comun.frio).toFixed(1)}" y="24" width="${(x(V.comun.tibio)-x(V.comun.frio)).toFixed(1)}" height="${V.filas.length*RH+4}" fill="#18c964" opacity=".13"/>`:'';
  const ejes=[-20,-16,-12,-8].map(t=>`<line x1="${x(t).toFixed(1)}" x2="${x(t).toFixed(1)}" y1="24" y2="${H-18}" stroke="var(--s3)"/>`
    +`<text x="${x(t).toFixed(1)}" y="${H-5}" font-size="10" text-anchor="middle" fill="var(--st4)">${t}°</text>`).join('');
  const lineaV=tv!=null?`<line x1="${x(tv).toFixed(1)}" x2="${x(tv).toFixed(1)}" y1="18" y2="${H-18}" stroke="#ef7aa6" stroke-width="2"/>`
    +`<text x="${x(tv).toFixed(1)}" y="14" font-size="10" font-weight="800" fill="#ef7aa6" text-anchor="middle">vitrina ${fmt0(tv)}°</text>`:'';
  const ver=!V.comun
    ? {c:'bad',t:'No hay ninguna temperatura que sirva para toda la carta.',
       d:'Las ventanas no se solapan: a cualquier temperatura algún sabor va a estar duro o chorreando. Hay que ajustar el PAC de los que quedan fuera.'}
    : tv==null ? {c:'warn',t:'Falta declarar la temperatura de la vitrina.',d:'Se carga una vez en Ajustes › El obrador.'}
    : malas.length ? {c:'warn',t:`${malas.length} sabor${malas.length>1?'es quedan':' queda'} fuera a ${fmt0(tv)} °C.`,
       d:`La carta sí tiene zona común —de ${fmt0(V.comun.frio)} a ${fmt0(V.comun.tibio)} °C— pero la vitrina no está dentro, o esos sabores no llegan. Mover la vitrina a ${fmt0(V.comun.centro)} °C, o corregir el PAC de: ${malas.map(f=>esc(f.nombre)).join(', ')}.`}
    : {c:'ok',t:`Los ${vit.length} sabores se sirven bien a ${fmt0(tv)} °C.`,
       d:`Zona común de ${fmt0(V.comun.frio)} a ${fmt0(V.comun.tibio)} °C — ${fmt(V.comun.ancho,1)} °C de margen para toda la carta.`};
  return `<div class="card" style="margin-bottom:14px">
    <h2>Ventana compartida <span class="h-actions"><a data-action="teoria" data-sec="s-ley2" style="cursor:pointer;font-size:12px">por qué →</a></span></h2>
    <p class="small muted" style="margin:0 0 10px">Una heladería tiene <b>una temperatura de vitrina y ${vit.length} recetas</b>. Cada barra es el rango en el que ese sabor se espatula bien; la franja verde es lo que tienen en común.</p>
    <svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%;height:auto">${zonaComun}${ejes}${barras}${lineaV}</svg>
    <div class="vcar ${ver.c}"><b>${esc(ver.t)}</b><span>${ver.d}</span></div>
  </div>`;
}

function viewVitrina(){
  const vit=S.recipes.filter(r=>r.enVitrina).sort((a,b)=>a.name.localeCompare(b.name));
  const otras=S.recipes.filter(r=>!r.enVitrina).sort((a,b)=>a.name.localeCompare(b.name));
  return `<div class="page-head"><div><h1>Vitrina</h1><p>Sabores a la venta, sus alérgenos y los documentos para imprimir.</p></div>
   <div style="display:flex;gap:8px"><button class="btn sec" data-action="print-cartel" ${vit.length?'':'disabled'}>🖨 Cartel de alérgenos</button><button class="btn sec" data-action="print-labels" ${vit.length?'':'disabled'}>🖨 Etiquetas</button></div></div>
  ${cartaHTML()}
  ${vit.length?`<div class="tbl-wrap" style="margin-bottom:14px"><table class="t"><thead><tr><th>Sabor</th><th>Alérgenos</th><th class="num">Costo/kg</th><th></th></tr></thead><tbody>
    ${vit.map(r=>{const a=allergensOf(allItemsOf(r));return `<tr><td class="n">${esc(r.name)}${isVegan(allItemsOf(r))?'<span class="vegan-dot" title="Vegano">🌱</span>':''}</td>
      <td class="small">${a.length?a.map(x=>ALG[x]).join(', '):'—'}</td>
      <td class="num">${money(recipeCost(r.items))}</td>
      <td><button class="btn xs sec" data-action="vitrina" data-id="${r.id}">Quitar</button></td></tr>`;}).join('')}
    </tbody></table></div>`:'<div class="empty" style="margin-bottom:14px">Todavía no hay sabores en vitrina.</div>'}
  ${otras.length?`<div class="card"><h2>Añadir a la vitrina</h2><div style="display:flex;flex-wrap:wrap;gap:6px">${otras.map(r=>`<button class="btn sm sec" data-action="vitrina" data-id="${r.id}">＋ ${esc(r.name)}</button>`).join('')}</div></div>`:''}`;
}
function cartelHTML(vit){const cols=Object.keys(ALG);return `<div class="cartel"><h3 style="font-size:16px;text-transform:uppercase;margin-bottom:8px">${esc(S.settings.nombre)} · Información de alérgenos</h3><table><thead><tr><th>Sabor</th>${cols.map(c=>`<th style="text-align:center">${ALG[c]}</th>`).join('')}<th>Vegano</th></tr></thead><tbody>${vit.map(r=>{const a=allergensOf(allItemsOf(r));return `<tr><td><b>${esc(r.name)}</b></td>${cols.map(c=>`<td style="text-align:center">${a.includes(c)?'<span class="dot"></span>':''}</td>`).join('')}<td style="text-align:center">${isVegan(allItemsOf(r))?'🌱':''}</td></tr>`;}).join('')}</tbody></table><p class="small muted" style="margin:8px 0 0">Elaborado en un obrador que manipula leche, huevo, frutos de cáscara, cacahuetes, soja y gluten: no se descartan trazas. Fecha: ${new Date().toLocaleDateString('es-ES')}</p></div>`;}
function labelHTML(r){const a=allergensOf(allItemsOf(r));const c=compute(r.items,r.type);return `<div class="label"><h3>${esc(r.name)}</h3><div class="small muted">${TYPES[r.type].n} · ${esc(S.settings.nombre)}</div><div class="ings" style="margin-top:6px"><b>Ingredientes:</b> ${ingredientList(allItemsOf(r))}.</div><div class="alg">${a.length?'Contiene: '+a.map(x=>ALG[x]).join(', ')+'.':'Sin alérgenos declarados.'}</div>${isVegan(allItemsOf(r))?'<span class="vegan">Vegano</span>':''}<div class="small muted" style="margin-top:6px">Valor energético ${fmt0(c.kcal)} kcal/100 g · Grasas ${fmt(c.fat)} g · Azúcares ${fmt(c.sugars+c.lactose)} g · Proteínas ${fmt(c.prot)} g (por 100 g de mezcla). Conservar a −18 °C.</div></div>`;}

/* =====================================================================
   COSTOS Y PRECIOS
   ===================================================================== */
/* =====================================================================
   AJUSTES
   ===================================================================== */
function viewAjustes(){const st=S.settings;const f=(k,l,type='number',step=0.01)=>`<div class="field"><label>${l}</label><input type="${type}" step="${step}" data-set="${k}" value="${esc(st[k])}"></div>`;
  const O=st.obrador||{};
  const ob=(k,l,type='number',step=1)=>`<div class="field"><label>${l}</label><input type="${type}" step="${step}" data-obr="${k}" value="${esc(O[k])}"></div>`;
  const sel=S.recipes[0];const kpl=kgPerLitre();
  return `<div class="page-head"><div><h1>Ajustes</h1><p>Datos del negocio, parámetros de cálculo, formatos de venta y copia de seguridad. <br><span class="small muted">Archivo cargado: ${new Date(document.lastModified).toLocaleString('es-ES')}. Si esta fecha no es la de tu última versión, el navegador está usando una copia vieja: pulsa Ctrl+Shift+R.</span></p></div></div>
  <div class="grid g2">
   <div class="card"><h2>Negocio y cálculo</h2>
     <div class="frow">${f('nombre','Nombre','text')}<div class="field"><label>País</label><select id="paisSel" data-pais="1"><option value="">— elegir —</option>${(typeof PAISES!=='undefined'?PAISES:[]).map(p=>`<option value="${p[0]}" ${S.settings.pais===p[0]?'selected':''}>${p[1]} (${p[2]})</option>`).join('')}</select></div>${f('moneda','Moneda','text')}</div>
     <div class="frow" style="margin-top:8px">${f('densidad','Densidad (kg/L)')}${f('overrun','Aire / overrun (%)','number',1)}${f('tinaL','Cubeta (L)','number',0.25)}${f('bolaG','Bola (g)','number',1)}${f('foodCost','Food cost (%)','number',1)}</div>
     <div class="frow" style="margin-top:8px">${f('mermaPast','Merma pasteurizador (%)','number',0.5)}${f('mermaMant','Merma mantecadora (%)','number',0.5)}</div>
     <p class="small muted" style="margin:8px 0 0">Con ${st.overrun} % de aire, 1 kg de mezcla rinde ${fmt(1/kpl,2)} L.</p>
     <p class="small muted" style="margin:6px 0 0"><b>El aire no sale de la fórmula.</b> Lo da la mantecadora —su velocidad, el tiempo de batido— y lo que la mezcla puede retener: grasa, sólidos totales, neutro y emulgente. No se fija: se mide pesando un litro de helado y comparándolo con el litro de mezcla. Por eso vive aquí, con los datos de la casa, y no entre las perillas: el balanceador no puede moverlo moviendo gramos, y los porcentajes de la composición son siempre sobre la mezcla líquida, sin aire.<br>
     Lo que sí cambia: los litros, las cubetas, las bolas y el coste por bola; el cuerpo y la cremosidad del perfil; el aspecto de la bola; y dos avisos de defecto (gomoso por encima del 45 %, grumoso por debajo del 22 % con los sólidos altos). Para una receta suelta puedes cambiarlo sin venir aquí: en el formulador, atajo <b>Cuerpo y grasa → ✎ Manual</b>.</p></div>

   <div class="card"><h2>El obrador</h2>
     <p class="small muted" style="margin:0 0 10px">Datos de proceso que <b>no son de la receta</b>: se cargan una vez y valen para todo lo que sale de esta casa. De aquí salen tres cosas que antes no se podían calcular: si el proceso alcanza lo que la receta necesita, el cristal real frente al potencial, y si los veinte sabores caben en la única temperatura que tiene la vitrina.</p>
     <div class="frow">${ob('tPast','Pasteurizador, T máx. (°C)','number',1)}${ob('cubaL','Mantecadora (L)','number',0.5)}${ob('minAbat','Minutos hasta −18 °C','number',1)}</div>
     <div class="frow" style="margin-top:8px">
       <div class="field"><label>Homogeneización</label><select data-obr="homog">
         <option value="si" ${O.homog==='si'?'selected':''}>Homogeneizador</option>
         <option value="turmix" ${O.homog==='turmix'?'selected':''}>Turmix en caliente</option>
         <option value="no" ${O.homog==='no'?'selected':''}>Ninguna</option></select></div>
       <div class="field"><label>Abatidor</label><select data-obr="abatidor">
         <option value="1" ${O.abatidor?'selected':''}>Sí</option>
         <option value="0" ${!O.abatidor?'selected':''}>No</option></select></div>
       <div class="field"><label>Cuchillas</label><select data-obr="cuchillas">
         <option value="buenas" ${O.cuchillas==='buenas'?'selected':''}>Buenas</option>
         <option value="gastadas" ${O.cuchillas==='gastadas'?'selected':''}>Gastadas</option></select></div>
     </div>
     <div class="frow" style="margin-top:8px">${ob('tVitrina','Temperatura de vitrina (°C)','number',0.5)}${ob('choques','Ciclos de choque térmico','number',1)}</div>
     <p class="small muted" style="margin:10px 0 0"><b>La temperatura de vitrina es una sola para toda la carta.</b> Una receta perfecta a −15 °C es inservible en una vitrina a −12. Mirá en <a data-action="tab" data-t="vitrina" style="cursor:pointer">Vitrina</a> si los sabores a la venta comparten ventana.</p>
   </div>

   <div class="card"><h2>Formatos de venta <span class="h-actions"><button class="btn xs sec" data-action="fmt-add">＋ Formato</button></span></h2>
     <table class="t"><thead><tr><th>Formato</th><th class="num">Bolas</th><th class="num">ml</th><th class="num">Precio</th><th class="num">Food cost*</th><th></th></tr></thead><tbody>
     ${st.formatos.map((fm,i)=>{const ck=sel?recipeCost(sel.items):0;const cost=fm.bolas?ck*fm.bolas*st.bolaG/1000:ck*kpl*(fm.ml||0)/1000;const fc=fm.precio?cost/fm.precio*100:0;
       return `<tr><td><input data-fmt="${i}" data-k="n" value="${esc(fm.n)}" style="width:120px;padding:4px;border:1px solid var(--border);border-radius:5px"></td>
        <td class="num"><input type="number" data-fmt="${i}" data-k="bolas" value="${fm.bolas||''}" style="width:52px;padding:4px;border:1px solid var(--border);border-radius:5px;text-align:right"></td>
        <td class="num"><input type="number" data-fmt="${i}" data-k="ml" value="${fm.ml||''}" style="width:62px;padding:4px;border:1px solid var(--border);border-radius:5px;text-align:right"></td>
        <td class="num"><input type="number" step="0.1" data-fmt="${i}" data-k="precio" value="${fm.precio}" style="width:62px;padding:4px;border:1px solid var(--border);border-radius:5px;text-align:right"></td>
        <td class="num" style="color:${fc>st.foodCost?'var(--red)':'var(--green)'}">${sel?fmt0(fc)+' %':'—'}</td>
        <td><button class="btn xs danger" data-action="fmt-del" data-i="${i}">×</button></td></tr>`;}).join('')}
     </tbody></table>
     <p class="small muted" style="margin:8px 0 0">* Calculado con ${sel?esc(sel.name):'la primera receta'}. El detalle por receta está en Recetas y costos.</p></div>

   ${window.HCUENTA&&HCUENTA.uid?`<div class="card"><h2>Cuenta</h2><div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><b style="font-size:14px">${esc(HCUENTA.email)}</b><button class="btn sec" data-hc-salir>Cerrar sesión</button></div></div>

   `:''}<div class="card"><h2>Copia de seguridad</h2>
     <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sec" data-action="export-all">⬇ Exportar todo</button><label class="btn sec" style="cursor:pointer">⬆ Importar copia<input type="file" id="impAll" accept="application/json" class="hidden"></label><button class="btn danger" data-action="reset-all">Empezar de cero</button></div>
     <p class="small muted" style="margin-top:10px">${window.HCUENTA&&HCUENTA.uid?'Todo se guarda en tu cuenta.':'Todo se guarda en este navegador. Exporta un archivo para llevarlo a otro equipo.'}</p></div>

   <div class="card"><h2>Fuentes</h2>
     <ul class="small" style="margin:0;padding-left:18px;line-height:1.6">
       <li>Tabla de ingredientes del Máster de Heladería EPGB.</li>
       <li>Corvitto, <i>Los secretos del helado</i>: rangos por familia.</li>
       <li>Goff &amp; Hartel, <i>Ice Cream</i>: curva de congelación.</li>
       <li>Reglamento (UE) 1169/2011 para el etiquetado.</li></ul></div>
  </div>`;
}
/* =====================================================================
   FICHA TÉCNICA (impresión)
   ===================================================================== */
/* Telaraña diminuta para la esquina de la ficha impresa: colores fijos,
   porque la hoja se imprime en blanco y las variables del tema no valen aquí. */
function miniRadarSVG(s){
  const W=170,H=132,cx=85,cy=62,R=38;
  const n=SENSES.length;const ang=i=>-Math.PI/2+i*2*Math.PI/n;
  const pt=(i,v)=>[cx+Math.cos(ang(i))*R*v/100, cy+Math.sin(ang(i))*R*v/100];
  const poly=o=>SENSES.map((x,i)=>pt(i,o[x.k]).map(v=>v.toFixed(1)).join(',')).join(' ');
  const grid=[50,100].map(g=>`<polygon points="${SENSES.map((x,i)=>pt(i,g).map(v=>v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#ccc" stroke-width=".6"/>`).join('');
  const axes=SENSES.map((x,i)=>{const[px,py]=pt(i,100);return `<line x1="${cx}" y1="${cy}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="#ddd" stroke-width=".6"/>`;}).join('');
  const corto={cremosidad:'Cremoso',dulzor:'Dulce',firmeza:'Firme',fundente:'Fundente',cuerpo:'Cuerpo',intensidad:'Sabor'};
  const labels=SENSES.map((x,i)=>{const[px,py]=pt(i,133);const an=px<cx-6?'end':px>cx+6?'start':'middle';
    return `<text x="${px.toFixed(1)}" y="${(py+2.5).toFixed(1)}" font-size="6.6" fill="#555" text-anchor="${an}">${corto[x.k]} ${fmt0(s.got[x.k])}</text>`;}).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Perfil en boca">${grid}${axes}
    <polygon points="${poly(s.tgt)}" fill="none" stroke="#999" stroke-width="1" stroke-dasharray="3 2"/>
    <polygon points="${poly(s.got)}" fill="#000" fill-opacity=".09" stroke="#222" stroke-width="1.4" stroke-linejoin="round"/>
    ${labels}</svg>`;
}
function fichaHTML(r){const c=compute(r.items,r.type);const T=TYPES[r.type];const m=c.mass||1000;
  const st=S.settings;const kpl=kgPerLitre(r);const a=allergensOf(allItemsOf(r));const sen=sensory(r,c);
  const row=(l,v,rg)=>`<span>${l}</span><b>${v}${rg?` <span style="color:#888;font-weight:400">(${rg[0]}–${rg[1]})</span>`:''}</b>`;
  return `<div class="ficha">
  <div class="fhead">
    <div class="ft">
      <h1>${esc(r.name)}</h1>
      <p class="fmeta">${T.n} · ${esc(st.nombre)} · servicio a ${r.temp} °C · ${new Date().toLocaleDateString('es-ES')}</p>
      ${r.notes?`<p class="fnote"><i>${esc(r.notes)}</i></p>`:''}
    </div>
    <div class="fr">${miniRadarSVG(sen)}<div class="mini-leg">Perfil en boca · trazo lleno, esta receta; de puntos, la familia</div></div>
  </div>
  <div class="rule"></div>
  <h2>Ingredientes (por 1000 g de mezcla · lote ${fmt(ui.batchKg,1)} kg)</h2><table><thead><tr><th>Ingrediente</th><th class="num">g/kg</th><th class="num">%</th><th class="num">g en lote</th><th>Función</th></tr></thead><tbody>${[...r.items].filter(it=>it.g>0).sort((a,b)=>b.g-a.g).map(it=>{const I=ing(it.id)||{n:it.id};return `<tr><td>${esc(I.n)}</td><td class="num">${fmt(it.g/m*1000)}</td><td class="num">${fmt(it.g/m*100)}</td><td class="num">${fmt(it.g/m*ui.batchKg*1000,0)}</td><td>${ROLE_LABEL[I.role]||''}</td></tr>`;}).join('')}</tbody></table>
  <div class="two" style="margin-top:8px"><div class="box"><h2>Balance</h2><div class="kv">${row('Grasa',fmt(c.fat)+' %',T.fat)}${row('ESLM',fmt(c.msnf)+' %',T.msnf)}${row('Azúcares',fmt(c.sugars)+' %',T.sugars)}${row('Sólidos totales',fmt(c.solids)+' %',T.solids)}${row('Agua',fmt(c.water)+' %')}${row(`Hielo a ${r.temp} °C`,fmt0(c.frozenAt(r.temp)*100)+' %',T.fz)}${row('Energía',fmt0(c.kcal)+' kcal/100 g')}</div></div>
  <div class="box"><h2>Costo y rendimiento</h2><div class="kv">${row('Costo mezcla',money(c.costKg)+'/kg')}${row('Costo helado',money(finishedCost(r)*kpl)+'/L')}${row(`Cubeta ${st.tinaL} L`,money(finishedCost(r)*kpl*st.tinaL))}${row(`Bola ${st.bolaG} g`,money(finishedCost(r)*st.bolaG/1000))}${row('PVP bola sugerido',money(finishedCost(r)*st.bolaG/1000/(st.foodCost/100)))}</div>
   <h2>Alérgenos</h2><p>${a.length?'Contiene: <b>'+a.map(x=>ALG[x]).join(', ')+'</b>.':'Sin alérgenos declarados.'} ${isVegan(allItemsOf(r))?'Apto para veganos.':''}</p></div></div>
  <h2>Proceso</h2><ol>${T.proc.map(s=>`<li>${esc(s)}</li>`).join('')}</ol>
  <h2>Etiqueta</h2><p><b>Ingredientes:</b> ${ingredientList(allItemsOf(r))}.</p>
  <div class="foot">Overrun ${st.overrun} % · mermas ${st.mermaPast} % al pasteurizar y ${st.mermaMant} % al mantecar · food cost ${st.foodCost} %. Base de ingredientes del Máster EPGB y rangos de equilibrio de Corvitto; agua congelada estimada con la curva de Leighton.</div></div>`;}
function printFicha(r){document.getElementById('printArea').innerHTML=fichaHTML(r);document.body.classList.remove('print-labels');setTimeout(()=>window.print(),50);}
function printVitrina(kind){const vit=S.recipes.filter(r=>r.enVitrina);document.getElementById('printArea').innerHTML=kind==='labels'?`<div class="labels" style="padding:14px">${vit.map(labelHTML).join('')}</div>`:`<div style="padding:14px">${cartelHTML(vit)}</div>`;setTimeout(()=>window.print(),50);}

/* =====================================================================
   EVENTOS GLOBALES
   ===================================================================== */
function download(name,obj){const blob=new Blob([JSON.stringify(obj,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
document.getElementById('tabs').addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(b)go(b.dataset.tab);});
document.getElementById('btnRecetario').addEventListener('click',()=>{go('recetas');});
function applyTheme(){document.body.classList.toggle('light',S.settings.theme==='light');
  const b=document.getElementById('btnTheme');if(b)b.textContent=S.settings.theme==='light'?'☀':'◐';}
document.getElementById('btnTheme').addEventListener('click',()=>{S.settings.theme=S.settings.theme==='light'?'dark':'light';save();applyTheme();});
document.getElementById('app').addEventListener('click',e=>{
  const el=e.target.closest('[data-action]');if(!el)return;const a=el.dataset.action;const id=el.dataset.id;
  if(el.tagName==='A')e.preventDefault();
  switch(a){
    case 'go':go(el.dataset.tab);break;
    /* CAPA 4 · el enganche que convierte la biblioteca en ayuda.
       Cada aviso lleva un "por que" que abre la ficha que lo explica, en
       vez de dejar al usuario buscandola. */
    case 'teoria':abrirTeoria(el.dataset.sec);break;
    case 'ley-mas':{ui.leyAbierto=!ui.leyAbierto;
      try{S.settings.leyAbierto=ui.leyAbierto;save();}catch(_){}
      render();break;}
    case 'tab':go(el.dataset.t);break;
    case 'ir-vitrina':go('vitrina');break;
    /* =====================================================================
       RESOLVER LOS AZUCARES
       ---------------------------------------------------------------------
       Lo que antes era un panel de diez controles. Casi todos duplicaban
       cosas que ya existian: los tres objetivos estan en las perillas con
       su candado, y clavar un azucar es el mismo 📌 de cada fila. Dos
       mandos para lo mismo en dos sitios es lo que complica la decision.
       Queda un boton y lo unico que el balanceador general no sabe hacer:
       cumplir los tres objetivos EXACTAMENTE tocando solo los azucares,
       sin ir a buscar gramos a la nata.
       ===================================================================== */
    case 'resolver-az':{const r=corregirAzucares();if(r.msg)toast(r.msg);break;}
    case 'formular':formularTodo();break;
    case 'prod-tanda':{const e=document.getElementById('tanda');
      if(e){ui.tandaId=(ui.tandaId===id?null:id);e.innerHTML=ui.tandaId?tandaHTML(id):'';
        if(ui.tandaId)e.scrollIntoView({behavior:'smooth',block:'nearest'});}break;}
    case 'tanda-close':{ui.tandaId=null;const e=document.getElementById('tanda');if(e)e.innerHTML='';break;}
    /* Entrar por aqui dejaba al usuario en el formulador sin decirle que
       acababa de pasar; por el boton del formulador si lo decia. */
    case 'new-recipe':newVacia('crema');go('formulador');
      toast('Hoja en blanco: sin ingredientes y con todo en cero. Elige la familia y ve añadiendo lo que quieras en cada casilla.');break;
    case 'nueva':{const n=(cur&&cur.id)||(cur&&cur.items&&cur.items.length>0);
      if(n&&!confirm('¿Empezar una receta nueva de cero? Lo que no hayas guardado se pierde.'))break;
      newVacia(cur&&cur.type);render();toast('Hoja en blanco: sin ingredientes y con todo en cero. Ve añadiendo lo que quieras en cada casilla.');break;}
    case 'save':saveCurrent();break;
    case 'print-ficha':printFicha(cur);break;
    case 'mode':ui.auto=el.dataset.v==='1';S.settings.autoBalance=ui.auto;save();if(ui.auto)runBalance();render();toast(ui.auto?'Auto-balance activado: las perillas mandan.':'Modo manual: escribe los gramos. La perilla de una familia mueve sus ingredientes en proporción; el resto no se reequilibra.');break;
    case 'curso-mod':ui.cursoMod=+el.dataset.i;render();break;
      case 'metodo':aplicarMetodo(el.dataset.id||'');break;
      case 'metodo-go':go('formulador');aplicarMetodo(el.dataset.id||'');break;
      case 'bib':ui.bibTab=el.dataset.k;render();break;
    case 'teo':ui.teoTab=el.dataset.k;render();break;
    case 'ley':ui.leyAbierta=(ui.leyAbierta===el.dataset.id?null:el.dataset.id);render();break;
    case 'bib-limpiar':ui.bibQ='';ui.bibSrc='';ui.bibTema='';ui.bibAutor='';render();break;
    case 'bib-open':abrirBiblio(+el.dataset.i);break;
    case 'bib-save':bibGuardar(+el.dataset.i,null);break;
    case 'bib-vitrina':bibGuardar(+el.dataset.i,'vitrina');break;
    case 'bib-prod':bibGuardar(+el.dataset.i,'prod');break;
    case 'bx':toggleBasic(el);break;
    case 'fix':fixRecipe();render();break;
    case 'add-extra':{const v=document.getElementById('addExtra').value;cur.extras=extrasOf(cur);
      if(cur.extras.some(x=>x.id===v)){toast('Ya está añadida.');break;}
      cur.extras.push({id:v,g:60});refreshAll('extra');toast(`${ing(v).n} añadida como inclusión.`);break;}
    case 'del-extra':{cur.extras=extrasOf(cur);cur.extras.splice(+el.dataset.i,1);refreshAll('extra');break;}
    /* refreshAll y no render: render reconstruye el formulador y cerraria
       el plegable del perfil justo cuando acabas de pulsar su boton. */
    case 'sense':applySense(el.dataset.k,+el.dataset.d);refreshAll('sense');break;
    case 'sense-close':ui.sense=null;refreshAll(null);break;
    case 'crit':onCrit(el.dataset.k,el.dataset.v);break;
    case 'lim':el.classList.toggle('open');break;
    case 'lock':{const k=el.dataset.k;const t=cur.targets[k];t.lock=!t.lock;if(t.lock){t.v=Math.round(compute(cur.items)[k]*10)/10;}if(ui.auto)runBalance();refreshAll(null);break;}
    case 'pin':{const i=idxDe(el,el.dataset.i);const it=cur.items[i];if(!it)break;
      it.fixed=!it.fixed;if(ui.auto)runBalance();refreshAll('ing');break;}
    /* 🔗 — la proporcion de una casilla. Echada, sus ingredientes suben y
       bajan siempre a la vez guardando el reparto que tienen, y el
       balanceador no los reparte por su cuenta ni cuando mueves otra
       perilla. Mover LA perilla de la casilla ya los mueve en proporcion
       con esto suelto: el boton es para que el reparto aguante lo demas. */
    case 'prop':{const k=el.dataset.k;cur.prop=cur.prop||{};cur.prop[k]=!cur.prop[k];
      const nom=(KNOBS.find(x=>x.k===k)||{n:k}).n.split(' \u00b7 ')[0].replace(/\s*\(.*\)/,'').toLowerCase();
      const n=propIdx(k).length;
      toast(cur.prop[k]
        ?`Proporción de ${nom} echada: sus ${n} ingrediente${n===1?'':'s'} se mueven a la vez y el balanceador no los toca.`
        :`Proporción de ${nom} suelta: el balanceador vuelve a repartirlos.`);
      const h=document.getElementById('knobs');if(h)h.dataset.sig='';
      refreshAll(null);break;}
    case 'del-ing':{const i=idxDe(el,el.dataset.i);if(i<0)break;
      cur.items.splice(i,1);if(ui.auto)runBalance();refreshAll('ing');break;}
    case 'lote1':ui.batchKg=1;ui.escOpen=false;refreshAll('lote');break;
    case 'esc-mini':ui.escOpen=!ui.escOpen;refreshEscala();break;
    /* Los − y + de una perilla. Para quien no se lleva bien con un
       deslizador, es la forma de pedir una cifra sin apuntar con el raton
       -y la unica comoda para afinar media decima-. Hacen exactamente lo
       mismo que arrastrar el tirador: mover sus ingredientes en
       proporcion. */
    case 'knob-step':{const k=el.dataset.k,kb=KNOBS.find(x=>x.k===k);if(!kb)break;
      const d=+el.dataset.d*pasoKnob(kb);
      onKnob(k,Math.round((cur.targets[k].v+d)*10)/10);break;}
    /* Los gramos libres: se los lleva el liquido principal. */
    case 'libre':{
      const d=1000-cur.items.reduce((a,it)=>a+(it.g||0),0);
      if(Math.abs(d)<0.5){toast('El lote ya est\u00e1 completo: no queda ning\u00fan gramo por adjudicar.');break;}
      const x=cuadrarKilo();
      if(!x){toast('No hay ning\u00fan l\u00edquido suelto al que d\u00e1rselos: suelta el chinche \ud83d\udccc de alguno, o a\u00f1ade un l\u00edquido.');break;}
      if(ui.auto)runBalance();
      refreshAll('lote');
      toast(`${x.n} ${d>0?'+':'\u2212'}${fmt0(gVista(Math.abs(d)))} g: el lote queda completo.`);
      break;}
    case 'aviso':{const i=+el.dataset.i;ui.aviso=(ui.aviso===i?null:i);refreshAll('aviso');break;}
    case 'swap-ing':{const i=idxDe(el,el.dataset.i);if(i<0)break;ui.swap={i,k:el.dataset.k};
      const h=document.getElementById('knobs');if(h)h.dataset.sig='';refreshAll('swap');break;}
    case 'swap-cancel':{ui.swap=null;
      const h=document.getElementById('knobs');if(h)h.dataset.sig='';refreshAll('swap');break;}
    case 'ring-go':irALaCasilla(el.dataset.k,el.dataset.id||'');break;
    case 'ver-subs':{const m=plegadas();const k=el.dataset.k;if(m[k])delete m[k];else m[k]=1;
      const h=document.getElementById('knobs');if(h)h.dataset.sig='';refreshAll('subs');break;}
    case 'sugg':{const act=ui.suggActions[+el.dataset.i];if(act){act.fn();if(ui.auto)runBalance();render();}break;}
    case 'rec-toggle':ui.recOpen=(ui.recOpen===id?null:id);render();break;
    case 'trifoot':{S.settings.panels=S.settings.panels||{};
      S.settings.panels.trifoot=!panelClosed('trifoot',true);save();refreshAll('trifoot');break;}
    case 'temp-paso':{onTemp(Math.round((cur.temp+parseFloat(el.dataset.d))*2)/2);break;}
    case 'lote-paso':{ui.batchKg=Math.max(0.1,Math.round((ui.batchKg+parseFloat(el.dataset.d))*2)/2);
      refreshAll('lote');break;}
    case 'ov-paso':{cur.overrun=clamp(Math.round(overrunDe(cur)+parseFloat(el.dataset.d)),0,150);
      refreshAll('overrun');break;}
    case 'ov-reset':{delete cur.overrun;refreshAll('overrun');
      toast('Esta receta vuelve a usar el aire de la casa: '+fmt0(S.settings.overrun)+' %.');break;}
    case 'ctp':{S.settings.panels=S.settings.panels||{};
      S.settings.panels.ctpre=!panelClosed('ctpre',true);save();pintarCriterios();break;}
    case 'fold':{const f=el.dataset.f;S.settings.panels=S.settings.panels||{};
      S.settings.panels[f]=!panelClosed(f,true);save();
      const cerrado=panelClosed(f,true);
      const w=document.querySelector(`.txtfold[data-f="${f}"]`);
      if(w)w.classList.toggle('closed',cerrado);
      const ch=el.querySelector('.chev');if(ch)ch.textContent=cerrado?'▾':'▴';
      break;}
    case 'temp-lock':cur.tempLock=!cur.tempLock;save();render();
      toast(cur.tempLock?'Temperatura anclada: el PAC ya no la mueve.':'Temperatura libre: seguirá al PAC.');break;
    case 'defx-all':ui.defxAll=!ui.defxAll;refreshAll('defx');break;
    case 'rec-group':ui.recGroup=el.dataset.k;render();break;
    case 'rec-limpiar':ui.recQ='';ui.recType='';ui.recTemp='';ui.recSabor='';render();break;
    case 'open':loadRecipe(id);break;
    case 'dup':{const r=S.recipes.find(x=>x.id===id);if(!r)break;const d=JSON.parse(JSON.stringify(r));d.id=uid();d.name=r.name+' (copia)';d.enVitrina=false;d.createdAt=Date.now();S.recipes.push(d);save();render();toast('Receta duplicada.');break;}
    case 'ficha':{const r=S.recipes.find(x=>x.id===id);if(r)printFicha(r);break;}
    case 'vitrina':{const r=S.recipes.find(x=>x.id===id);if(!r)break;r.enVitrina=!r.enVitrina;delete r.pozos;if(cur&&cur.id===id){cur.enVitrina=r.enVitrina;delete cur.pozos;}save();render();break;}
    case 'del-recipe':{const r=S.recipes.find(x=>x.id===id);if(r&&confirm(`¿Eliminar la receta "${r.name}"? No se puede deshacer.`)){S.recipes=S.recipes.filter(x=>x.id!==id);if(cur&&cur.id===id)cur.id=null;save();render();}break;}
    case 'export-recipes':download('recetas_heladeria.json',{recipes:S.recipes,customIngs:S.customIngs});break;
    case 'export-all':download('heladeria_copia_'+fechaLocal(0)+'.json',S);break;
    case 'reset-all':if(confirm(EMPEZAR_CON_RECETAS?'¿Empezar de cero? Se borran ventas, lotes, stock y vitrina. Quedan tus recetas, ingredientes y ajustes.':'¿Empezar de cero? Se borran recetas, ventas, lotes, stock y vitrina. Quedan los ingredientes y tus ajustes.')){empezarDeCero();}break;
    case 'ing-new':ui.editIng={id:null,n:'',cat:'Otros',role:'sabor',mgl:0,mgc:0,mgo:0,gel:0,cas:0,ser:0,pro:0,lac:0,azu:0,pol:0,cac:0,sol:0,agua:100,pac:0,pod:0,kcal:0,price:0,alg:[]};go('ingredientes');break;
    case 'ing-edit':ui.editIng=JSON.parse(JSON.stringify(S.customIngs.find(x=>x.id===id)));render();break;
    case 'ing-dup':{const I=ing(id);ui.editIng=Object.assign(JSON.parse(JSON.stringify(I)),{id:null,n:I.n+' (mío)'});render();break;}
    case 'ing-cancel':ui.editIng=null;render();break;
    case 'ing-save':{const e=ui.editIng;document.querySelectorAll('[data-f]').forEach(inp=>{const k=inp.dataset.f;if(k==='algTxt')e.alg=inp.value.split(',').map(s=>s.trim().toUpperCase()).filter(s=>ALG[s]);else if(['n','cat','role'].includes(k))e[k]=inp.value;else e[k]=parseFloat(inp.value)||0;});delete e.algTxt;
      Object.assign(e,limpiarIngPropio(e));if(!e.n){toast('El ingrediente necesita un nombre.');break;}if(!e.id){e.id='u_'+uid();S.customIngs.push(e);}else{const i=S.customIngs.findIndex(x=>x.id===e.id);if(i>=0)S.customIngs[i]=e;else S.customIngs.push(e);}e.src='u';save();invalidateIngs();ui.editIng=null;render();toast('Ingrediente guardado.');break;}
    case 'ing-del':{const usan=S.recipes.filter(r=>(r.items||[]).some(it=>it.id===id)).map(r=>'· '+r.name);if(confirm(usan.length?`Este ingrediente se usa en ${usan.length} receta(s):\n${usan.slice(0,8).join('\n')}${usan.length>8?'\n…':''}\n\nSi lo eliminas, esas recetas lo perderán. ¿Eliminar igualmente?`:'¿Eliminar este ingrediente propio?')){S.customIngs=S.customIngs.filter(x=>x.id!==id);save();invalidateIngs();render();}}break;
    case 'prod-add':{const rid=document.getElementById('pRec').value;const q=parseFloat(document.getElementById('pQty').value);const mode=document.getElementById('pMode').value;const date=document.getElementById('pDate').value;
      if(!rid||!(q>0)||!date){toast('Completa receta, cantidad y fecha.');break;}
      const kpl=kgPerLitre();const kg=mode==='kg'?q:mode==='l'?q*kpl:q*S.settings.tinaL*kpl;
      S.prod.push({id:uid(),recipeId:rid,kg:Math.round(kg*100)/100,date,status:'plan'});save();render();
      toast(`Lote planificado: ${fmt(kg)} kg de mezcla.`);break;}
    /* El aviso decia siempre "stock descontado", tambien cuando no habia
       stock que descontar -que es el caso de salida, con todo a cero- y
       por tanto no se movia nada. Ahora se cuenta lo que de verdad baja
       y se dice lo que ha pasado. */
    case 'prod-done':{const p=S.prod.find(x=>x.id===id);const r=p&&S.recipes.find(x=>x.id===p.recipeId);if(!p)break;
      let bajado=0, pedido=0;
      const restar=(ident,kg)=>{pedido+=kg;const hay=S.stock[ident]||0;const quita=Math.min(hay,kg);
        if(quita>0){S.stock[ident]=hay-quita;bajado+=quita;}};
      if(r){const m=r.items.reduce((s,it)=>s+it.g,0)||1000;const mf=mermaFactor();
        r.items.forEach(it=>restar(it.id,it.g/m*p.kg*mf));
        extrasOf(r).forEach(e=>restar(e.id,e.g/m*p.kg));}
      p.status='hecho';p.doneAt=Date.now();save();render();
      toast(bajado<=0
        ? `Lote registrado. No se descontó stock: no hay existencias cargadas (se cargan en Ingredientes).`
        : bajado<pedido-0.01
          ? `Lote registrado. Descontados ${fmt(bajado,1)} de los ${fmt(pedido,1)} kg que pide: faltaba stock de algún ingrediente.`
          : `Lote registrado y ${fmt(bajado,1)} kg descontados del stock.`);
      break;}
    case 'prod-del':S.prod=S.prod.filter(x=>x.id!==id);save();render();break;
    case 'prod-sheet':{const p=S.prod.find(x=>x.id===id);document.getElementById('sheet').innerHTML=prodSheetHTML(p);document.getElementById('sheet').scrollIntoView({behavior:'smooth'});break;}
    case 'print-sheet':{const p=S.prod.find(x=>x.id===id);document.getElementById('printArea').innerHTML=`<div class="ficha">${prodSheetHTML(p).replace(/<button[^>]*>.*?<\/button>/,'')}</div>`;setTimeout(()=>window.print(),50);break;}
    case 'print-labels':printVitrina('labels');break;
    case 'print-cartel':printVitrina('cartel');break;
    case 'fmt-add':S.settings.formatos.push({n:'Nuevo formato',bolas:1,precio:0});save();render();break;
    case 'fmt-del':S.settings.formatos.splice(+el.dataset.i,1);save();render();break;
  }
});
document.getElementById('app').addEventListener('input',e=>{const t=e.target;
  if(t.id==='recQ'){ui.recQ=t.value;render();const i=document.getElementById('recQ');i.focus();i.setSelectionRange(i.value.length,i.value.length);}
  if(t.id==='ingQ'){ui.ingQ=t.value;render();const i=document.getElementById('ingQ');i.focus();i.setSelectionRange(i.value.length,i.value.length);}
  if(t.id==='bibQ'){ui.bibQ=t.value;render();const i=document.getElementById('bibQ');i.focus();i.setSelectionRange(i.value.length,i.value.length);}
  if(t.id==='solQ'){ui.solQ=t.value;render();const i=document.getElementById('solQ');i.focus();i.setSelectionRange(i.value.length,i.value.length);}
  if(t.id==='bibRQ'){ui.bibRQ=t.value;render();const i=document.getElementById('bibRQ');i.focus();i.setSelectionRange(i.value.length,i.value.length);}
  if(t.dataset.brix){ui.brix=Object.assign({brixJugo:9,brixTabla:13,cantidad:1000},ui.brix||{});ui.brix[t.dataset.brix]=parseFloat(t.value)||0;
    const out=document.querySelector('.calc-out');if(out)out.innerHTML=corrigeFruta(ui.brix).msg;}
});
document.getElementById('app').addEventListener('change',e=>{const t=e.target;
  if(t.dataset&&t.dataset.swap!=null){cambiarIngrediente(+t.dataset.swap,t.value);return;}
  /* Elegir en el desplegable de una casilla ya anade: no hace falta un
     boton "anadir" al lado para repetir lo que acabas de decir. */
  if(t.dataset&&t.dataset.addcat!=null){if(t.value)anadirIngrediente(t.value);return;}
  /* Los cuatro criterios de la columna del seteo, ahora desplegables. */
  if(t.dataset&&t.dataset.critSel){onCrit(t.dataset.critSel,t.value);return;}
  if(t.id==='famSel'&&t.value)setFamily(t.value);
  if(t.id==='tplSel'&&t.value){newFromTemplate(t.value);render();
    toast(ui.auto?'Plantilla cargada y balanceada.':'Plantilla cargada: 1000 g exactos. En Manual no se reequilibra nada más.');}
  /* Autor se retiro de la pantalla. aplicarMetodo() sigue disponible por
     si vuelve, pero ya no hay control que lo dispare. */
  if(t.id==='recType'){ui.recType=t.value;render();}
  if(t.id==='recTemp'){ui.recTemp=t.value;render();}
  if(t.id==='solFam'){ui.solFam=t.value;render();}
  if(t.id==='recSabor'){ui.recSabor=t.value;render();}
  if(t.dataset&&t.dataset.action==='set-temp'){const r=S.recipes.find(x=>x.id===t.dataset.id);
    if(r){r.temporada=t.value;if(cur&&cur.id===r.id)cur.temporada=t.value;save();render();toast(r.name+': '+temporadaN(t.value)+'.');}}
  if(t.id==='ingCat'){ui.ingCat=t.value;render();}
  if(t.id==='bibSrc'){ui.bibSrc=t.value;ui.bibTema='';ui.bibAutor='';render();}
  if(t.id==='bibTema'){ui.bibTema=t.value;render();}
  if(t.id==='bibAutor'){ui.bibAutor=t.value;render();}
  if(t.id==='bibAutorR'){ui.bibAutorR=t.value;render();}
  if(t.id==='costSel'){ui.costSel=t.value;render();}
  if(t.dataset.price!=null){const id=t.dataset.price;S.ingOverrides[id]=Object.assign(S.ingOverrides[id]||{},{price:parseFloat(t.value)||0});if(S.customIngs.find(x=>x.id===id))S.customIngs.find(x=>x.id===id).price=parseFloat(t.value)||0;save();invalidateIngs();toast('Precio actualizado.');}
  if(t.dataset.stock!=null){S.stock[t.dataset.stock]=parseFloat(t.value)||0;save();}
  if(t.dataset.prov!=null){const id=t.dataset.prov;S.ingOverrides[id]=Object.assign(S.ingOverrides[id]||{},{prov:t.value});save();invalidateIngs();}
  if(t.dataset.set){const k=t.dataset.set;S.settings[k]=t.type==='number'?(parseFloat(t.value)||0):t.value;save();document.getElementById('brandName').textContent=S.settings.nombre||'Heladería';toast('Ajuste guardado.');}
  if(t.dataset.tanda){const pid=t.dataset.pid,k=t.dataset.tanda;
    const pr=S.prod.find(x=>x.id===pid);
    if(pr){pr.tanda=Object.assign({},pr.tanda||{});
      const v=t.type==='number'?(t.value===''?null:(parseFloat(t.value)||0)):t.value;
      pr.tanda[k]=v;save();
      const e=document.getElementById('tanda');if(e)e.innerHTML=tandaHTML(pid);
      toast('Tanda guardada.');}}
  if(t.dataset.obr){const k=t.dataset.obr;const v=t.value;
    S.settings.obrador=Object.assign({},S.settings.obrador||{});
    S.settings.obrador[k]=(k==='abatidor')?(v==='1'):(t.type==='number'?(parseFloat(v)||0):v);
    save();toast('Obrador guardado.');}
  if(t.dataset.fmt!=null){const f=S.settings.formatos[+t.dataset.fmt];const k=t.dataset.k;f[k]=k==='n'?t.value:(parseFloat(t.value)||0);if(k==='bolas'&&f.bolas)delete f.ml;if(k==='ml'&&f.ml)delete f.bolas;save();render();}
  if(t.id==='impRec'||t.id==='impAll'){const file=t.files[0];if(!file)return;const rd=new FileReader();rd.onload=()=>{try{const d=JSON.parse(rd.result);
      if(t.id==='impAll'){if(!d.settings||!Array.isArray(d.recipes))throw new Error('formato');
        /* Reemplaza TODO: se pide confirmación con lo que se pierde y lo
           que entra, y antes se descarga un respaldo del estado actual. */
        const cuenta=x=>`${(x.recipes||[]).length} recetas, ${(x.ventas||[]).length} ventas y ${(x.prod||[]).length} producciones`;
        if(!confirm(`Importar esta copia REEMPLAZA todo lo que tienes ahora.\n\nAhora: ${cuenta(S)}.\nEl archivo trae: ${cuenta(d)}.\n\nAntes de reemplazar se descargará un respaldo de lo actual. ¿Continuar?`))return;
        respaldoAntesDeImportar();
        d.recipes=d.recipes.map(normalizarReceta).filter(Boolean);
        if(Array.isArray(d.customIngs))d.customIngs=d.customIngs.map(limpiarIngPropio);
        localStorage.setItem(LS_KEY,JSON.stringify(d));S=loadState();save();invalidateIngs();cur=null;render();toast('Copia importada. Se descargó un respaldo de lo anterior.');}
      else{const recs=d.recipes||d;if(!Array.isArray(recs))throw new Error('formato');let n=0;recs.map(normalizarReceta).filter(Boolean).forEach(r=>{if(!S.recipes.some(x=>x.id===r.id))S.recipes.push(r);else Object.assign(S.recipes.find(x=>x.id===r.id),r);n++;});(d.customIngs||[]).map(limpiarIngPropio).filter(ci=>ci.id).forEach(ci=>{if(!S.customIngs.some(x=>x.id===ci.id))S.customIngs.push(ci);});save();invalidateIngs();render();toast(`${n} recetas importadas.`);}
    }catch(err){toast('El archivo no tiene el formato esperado.');}
    /* Sin esto, el <input type=file> conserva el nombre del archivo y
       volver a elegir EL MISMO no dispara ningun change: el segundo
       intento de importar parecia no hacer nada. */
    finally{t.value='';}};rd.readAsText(file);}
});
window.addEventListener('afterprint',()=>{document.getElementById('printArea').innerHTML='';});

/* =====================================================================
   BIBLIOTECA — teoría, recetas del máster y herramientas de cálculo
   ===================================================================== */
/* Nombres tal y como venían escritos en las hojas del máster, con su
   equivalencia en la tabla de ingredientes. Resuelve abreviaturas ("azu"),
   erratas ("zumo limo", "pectina amarrilla") y marcas ("SE-30", "Cremodan dc"). */
const BIB_ALIAS={
  'se-30':'neutro_cremas','se 30':'neutro_cremas','cremodan dc':'neutro_cremas','cremodan se 30':'neutro_cremas',
  'azu':'sacarosa','azúcar lustre':'sacarosa','azucar lustre':'sacarosa','azúcar':'sacarosa','azucar':'sacarosa',
  'azúcar moreno':'azucar_moreno','azucar moreno':'azucar_moreno','azúcar moscovado':'azucar_moreno','moscabado light':'azucar_moreno',
  'sirope de agave':'agave','glucosa':'glucosa_38','zumo limo':'limon_zumo','zumo limón':'limon_zumo','solucio':'acido_citrico',
  'harina':'harina','harina floja':'harina','bicarbonato':'impulsor','impulsor':'impulsor','levadura fresca':'levadura_fresca',
  'avena':'avena_copos','pectina amarrilla':'pectina_am','pectina amarilla':'pectina_am','hojas de gelatina':'gelatina',
  'chocolate fundido o a trozos':'guanaja','chocolate':'guanaja','caramelo untuoso':'caramelo_untuoso','anís del mono':'anis',
  'ácido ascórbico':'acido_ascorbico','queso gorgonzola':'gorgonzola',
  'tomate':'tomate','tomate (tratado con enzimas)':'tomate',
  'alcachofa pelada':'alcachofa','alcachofas (tratadas con enzimas)':'alcachofa',
  'boniato':'boniato','pasta boniato (tratado con enzimas)':'boniato','piquillos':'piquillo',
  'arroz':'arroz_cocido','arroz con leche':'arroz_leche','arròz con leche (tratado con enzimas)':'arroz_leche',
  'croissant':'croissant','leche de croissant (tratado con enzimas)':'croissant','buñuelos':'croissant',
  'pectinasa':'enzima','celulasa':'enzima','naranginasa':'enzima','amilasa':'enzima','glucosidasa':'enzima','glucocidasa':'enzima',
};
/* Se aplica una vez al cargar: rellena los ids que faltaban y vuelve a decidir
   qué recetas se pueden calcular. Una receta es calculable cuando al menos el
   80 % de su peso tiene equivalencia en la tabla. */
(function resolverBiblio(){
  BIBLIO_RECETAS.forEach(r=>{
    const tot=r.ings.reduce((a,x)=>a+x.g,0)||1;
    r.ings.forEach(x=>{
      if(x.id)return;
      const k=(x.n||'').trim().toLowerCase();
      if(BIB_ALIAS[k])x.id=BIB_ALIAS[k];
    });
    const cubierto=r.ings.filter(x=>x.id).reduce((a,x)=>a+x.g,0)/tot;
    r.cob=cubierto;
    r.calc=r.ings.filter(x=>x.id).length>=3&&cubierto>=0.8;
  });
})();

/* =====================================================================
   BIBLIOTECA — tres puertas
   ---------------------------------------------------------------------
   Teoría   por qué el helado funciona como funciona. El curso en orden,
            las recetas del máster, el índice de fórmulas y las
            herramientas de cálculo.
   Solución se me ha estropeado esto, qué hago. Los defectos de las ocho
            familias y lo que los autores escriben sobre ellos, buscables
            por síntoma. Antes vivían escondidos en una columna del
            formulador, donde sólo los veías si ya sabías mirar ahí.
   Criterio qué propone cada autor y en qué discrepan. Es lo que alimenta
            los presets del formulador.
   ===================================================================== */
const BIB_LEGACY={curso:'teoria',metodos:'criterio',recetas:'teoria',formulas:'teoria',herramientas:'teoria'};
const TEO_LEGACY={recetas:'recetas',formulas:'formulas',herramientas:'herramientas'};
function viewBiblio(){
  const guardado=ui.bibTab||'teoria';
  const sub=BIB_LEGACY[guardado]||guardado;
  if(BIB_LEGACY[guardado]&&TEO_LEGACY[guardado]&&!ui.teoTab) ui.teoTab=TEO_LEGACY[guardado];
  const tabs=[['teoria','Teoría'],['solucion','Solución'],['criterio','Criterio']];
  const pie={teoria:'Por qué el helado se comporta como se comporta.',
             solucion:'Se me ha estropeado: qué pasó y cómo se arregla.',
             criterio:'Qué propone cada autor, y en qué no se ponen de acuerdo.'}[sub];
  return `<div class="page-head"><div><h1>Biblioteca</h1><p>${esc(pie)} ${teoriaUnificada().length} fichas de ${[...new Set(teoriaUnificada().map(f=>f.src))].length} fuentes, ${BIBLIO_RECETAS.length} recetas del máster y ${soluciones().length} defectos documentados. Cada ficha dice de dónde sale.</p></div></div>
   <div class="bib-tabs">${tabs.map(([k,n])=>`<button class="${sub===k?'on':''}" data-action="bib" data-k="${k}">${n}</button>`).join('')}</div>
   ${sub==='solucion'?bibSolucion():sub==='criterio'?bibMetodos():bibTeoriaSec()}`;
}
/* Teoría tiene cuatro caras: el curso con su buscador, las recetas del
   máster, el índice de fórmulas y las herramientas de cálculo. */
function bibTeoriaSec(){
  const t=ui.teoTab||'curso';
  const subs=[['curso','El curso'],['recetas','Recetas del máster'],['formulas','Índice de fórmulas'],['herramientas','Herramientas']];
  return `<div class="bib-subtabs">${subs.map(([k,n])=>`<button class="${t===k?'on':''}" data-action="teo" data-k="${k}">${n}</button>`).join('')}</div>
    ${t==='recetas'?bibRecetas():t==='formulas'?bibFormulas():t==='herramientas'?bibHerramientas():bibCurso()}`;
}

/* ---------------------------------------------------------------------
   SOLUCIÓN
   Los defectos típicos de las ocho familias, en una sola lista buscable
   por síntoma. Son los mismos que el formulador enciende sobre la bola
   cuando los números de tu receta los hacen probables; aquí están todos,
   también los de las familias que no tienes abiertas.
   --------------------------------------------------------------------- */
function soluciones(){
  const out=[];
  Object.entries(TYPES).forEach(([k,T])=>(T.issues||[]).forEach(d=>
    out.push({famK:k, fam:T.n.replace(/\s*\(.*\)/,''), n:d.n, s:d.s, c:d.c, f:d.f, proceso:!d.r})));
  return out;
}
/* Las fichas de teoría que hablan de defectos, para poder leer lo que
   escriben los autores además de la corrección rápida. */
function fichasDeDefectos(){
  const re=/defecto|se corrige|arenos|cristal de hielo|gomos|rancio|cortad/i;
  return teoriaUnificada().filter(f=>re.test(f.t||'')||re.test((f.p||[]).join(' ')));
}
function bibSolucion(){
  const q=(ui.solQ||'').toLowerCase().trim();
  const todos=soluciones();
  const lista=todos.filter(d=>(!ui.solFam||d.famK===ui.solFam)
    &&(!q||[d.n,d.s,d.c,d.f,d.fam].join(' ').toLowerCase().includes(q)));
  const fichas=q?fichasDeDefectos().filter(f=>(f.t+' '+f.p.join(' ')).toLowerCase().includes(q)):[];
  const grupos=[]; const mapa=new Map();
  lista.forEach(d=>{if(!mapa.has(d.fam)){mapa.set(d.fam,[]);grupos.push(d.fam);}mapa.get(d.fam).push(d);});

  return `<div class="filters"><input placeholder="¿Qué le pasa al helado? arenoso, duro, gomoso, separa agua…" id="solQ" value="${esc(ui.solQ||'')}" style="min-width:280px;flex:1">
      <select id="solFam"><option value="">Todas las familias</option>${Object.entries(TYPES).map(([k,T])=>`<option value="${k}" ${ui.solFam===k?'selected':''}>${esc(T.n.replace(/\s*\(.*\)/,''))}</option>`).join('')}</select>
      <span class="small muted">${lista.length} de ${todos.length}</span></div>
    <p class="hint" style="margin:0 0 12px">Busca por el síntoma, no por la causa: escribe lo que ves. Los marcados <b>de proceso</b> no se ven en los números — dependen de cómo trabajes el mix, así que el formulador no puede avisarte de ellos.</p>
    ${lista.length?grupos.map(g=>`<div class="rec-grupo">
       <h3 class="rec-gtit">${esc(g)} <span>${mapa.get(g).length}</span></h3>
       <div class="sol-list">${mapa.get(g).map(d=>`<div class="sol${d.proceso?' proceso':''}">
          <b>${esc(d.n)}${d.proceso?' <i>de proceso</i>':''}</b>
          <div><span>Se nota así</span>${esc(d.s)}</div>
          <div><span>Causa</span>${esc(d.c)}</div>
          <div class="fx"><span>Corrección</span>${esc(d.f)}</div>
       </div>`).join('')}</div></div>`).join('')
     :`<div class="empty">Ningún defecto coincide con eso. Prueba con una palabra del síntoma: arenoso, duro, gomoso, seco, amargo, suero.</div>`}
    ${fichas.length?`<div class="card" style="margin-top:16px"><h2>Lo que escriben los autores</h2>
       <p class="hint" style="margin:0 0 10px">Fichas de teoría que hablan de esto, por si quieres el porqué largo y no sólo la corrección.</p>
       <div class="fichas">${fichas.slice(0,8).map(f=>fichaTeoriaHTML(f,false)).join('')}</div></div>`:''}`;
}
/* Las dos fuentes de teoría en una sola lista: las fichas del máster y las
   del libro de Cappellini. Cada ficha lleva su cita y, si viene del libro,
   la página exacta del PDF para poder ir a comprobarla. */

/* =====================================================================
   FICHAS DE LAS FUENTES NUEVAS
   ---------------------------------------------------------------------
   A diferencia de las de Gelatología, que son párrafos literales del
   libro, estas están redactadas de nuevo para poder compararlas entre
   autores. Cada una dice de dónde sale y enlaza al PDF para contrastar.
   'pag' solo se rellena cuando está verificada; en Escalera y en el
   dosier SG se cita la sección, porque la numeración del PDF no es
   fiable y es preferible no inventar una referencia.
   ===================================================================== */
const BIBLIO_NUEVA=[
 {src:'Corvitto', a:'Angelo Corvitto', obra:'Los secretos del helado, el helado sin secretos',
  tema:'Formulación', t:'El overrun y cómo medirlo', pag:20,
  p:['El overrun es el aire incorporado durante el mantecado, expresado como porcentaje sobre el peso del mix.',
     'Se mide sin instrumental: se llena un recipiente con mix y se pesa, se llena el mismo recipiente con el helado ya mantecado y se vuelve a pesar, y se divide el peso del mix entre el peso del helado. Los decimales del resultado son el porcentaje de aire.',
     'Corvitto sitúa el 35 % como el overrun de un helado artesano de calidad máxima. Con esa cifra, un litro de helado pesa en torno a 740 gramos.'],
  tags:['overrun','aire','control']},

 {src:'Corvitto', a:'Angelo Corvitto', obra:'Los secretos del helado, el helado sin secretos',
  tema:'Formulación', t:'El equilibrio depende de la temperatura de servicio', pag:29,
  p:['La idea que ordena todo su método: un helado no está bien equilibrado en abstracto, sino a la temperatura a la que se va a comer.',
     'De ahí que distinga familias de helado que no admiten el mismo equilibrio. Un helado de licor y un sorbete de fruta son casos opuestos, y pretender una fórmula única para todos es el error de partida.',
     'En su planteamiento, todo helado se define por tres cosas a la vez: su textura y estructura, la cantidad de aire incorporado, y la temperatura en el momento de degustarlo.'],
  tags:['PAC','temperatura','equilibrio']},

 {src:'Corvitto', a:'Angelo Corvitto', obra:'Los secretos del helado, el helado sin secretos',
  tema:'Formulación', t:'De dónde sale el PAC de cada azúcar', pag:77,
  p:['El poder anticongelante de un azúcar depende de su peso molecular: a igualdad de peso, las moléculas más pequeñas son más numerosas y estorban más la congelación.',
     'De ahí su regla de cálculo, tomando la sacarosa como patrón con PAC 100: se divide el peso molecular de la sacarosa, 342, entre el del azúcar en cuestión, y el resultado por cien es su PAC.',
     'Los disacáridos (sacarosa y lactosa, peso molecular 342) quedan en PAC 100. Los monosacáridos y mezclas de ellos (dextrosa, fructosa, azúcar invertido y miel, peso molecular 180) casi duplican ese poder, con PAC 190.',
     'La consecuencia práctica es que sustituir sacarosa por dextrosa o invertido baja la temperatura de congelación sin cambiar el peso de azúcar, y por eso sirve para ablandar un helado demasiado firme.'],
  tags:['PAC','azúcares','peso molecular']},

 {src:'Corvitto', a:'Angelo Corvitto', obra:'Los secretos del helado, el helado sin secretos',
  tema:'Formulación', t:'Las escalas de PAC no son intercambiables', pag:77,
  p:['Conviene saberlo antes de tomar coeficientes de cualquier tabla: hay más de un método para cuantificar el poder anticongelante, y dan números distintos para el mismo azúcar.',
     'Con la regla de Corvitto, que deriva el PAC del peso molecular con la sacarosa como patrón, la dextrosa y el azúcar invertido quedan en 190. Otras tablas de uso corriente dan 173 para la dextrosa y 139 para el invertido, porque miden el descenso del punto de congelación de otra manera.',
     'Mezclar coeficientes de dos escalas en la misma fórmula produce un PAC que no corresponde a ninguna de las dos, y que por tanto ya no se puede comparar con los rangos por temperatura de servicio.',
     'La regla práctica es quedarse en una sola escala. Para añadir un azúcar nuevo a este sistema, calcular su PAC como hace él y no copiarlo de otra fuente.'],
  tags:['PAC','azúcares','método','aviso']},

 {src:'Aromitalia', a:'Curso Aromitalia', obra:'Curso Aromitalia', orden:1,
  tema:'Fundamentos', t:'Qué es un helado, físicamente',
  p:['Un helado es cuatro cosas a la vez, y de ahí viene toda su dificultad: es una disolución, porque hay sólidos disueltos en líquido; es una emulsión, porque hay grasa dispersa en agua; es una espuma, porque lleva aire incorporado; y se come semicongelado.',
     'Esa combinación lo vuelve un producto inestable. Para que se sostenga hay que mantener a la vez cuatro proporciones: el agua con los sólidos totales, el agua con los azúcares, la grasa con la sensación de frío en el paladar, y el agua congelada con la que queda sin congelar.',
     'La conclusión del curso es la que conviene tener presente desde el principio: no existe una receta perfecta. Existe la forma correcta de hacer el helado adecuado a un lugar, una temperatura, una ocasión y un paladar.'],
  tags:['fundamentos','empezar']},

 {src:'Aromitalia', a:'Curso Aromitalia', obra:'Curso Aromitalia', orden:2,
  tema:'Fundamentos', t:'Qué hace cada componente',
  p:['El agua es lo único que se congela y es el componente más abundante. Si se congela demasiada, el helado endurece.',
     'El aire no se añade como ingrediente: aparece al batir. Aumenta el volumen en torno a un 35 %. Sin aire no hay helado, hay hielo.',
     'Las grasas reducen la sensación de frío en el paladar, pero en exceso tapan los aromas y hacen el helado pesado y poco digerible.',
     'Los sólidos no grasos de la leche aportan sólidos y también reducen la sensación de frío. Sus proteínas dan estructura y ayudan a incorporar aire; en exceso, su lactosa vuelve el helado arenoso.',
     'Los azúcares aportan sólidos, dulzor y poder anticongelante, y realzan los sabores. En exceso dejan el helado demasiado blando.',
     'Los otros sólidos vienen sobre todo de los estabilizantes y suman a los sólidos totales.'],
  tags:['fundamentos','ingredientes','empezar']},

 {src:'Aromitalia', a:'Curso Aromitalia', obra:'Curso Aromitalia', orden:3,
  tema:'Proceso', t:'Método caliente o método frío',
  p:['En caliente se pasteuriza a 85 °C. Hidrata mejor los productos secos, activa aditivos que solo funcionan en caliente, da seguridad bacteriológica completa y mejor calidad organoléptica.',
     'En frío se trabaja más rápido y más barato, porque no se consume energía. A cambio exige mucho cuidado higiénico, aditivos específicos solubles en frío, y la rehidratación de los secos resulta más difícil.',
     'No es una elección de calidad contra comodidad sin más: cada método pide bases formuladas para él.'],
  tags:['proceso','pasteurización','empezar']},

 {src:'Aromitalia', a:'Curso Aromitalia', obra:'Curso Aromitalia', orden:4,
  tema:'Proceso', t:'Procedimiento directo o indirecto: la maduración',
  p:['Directo es mantecar la mezcla sin dejarla madurar. Indirecto es dejarla madurar al menos 4 a 6 horas antes.',
     'Saltarse la maduración tiene coste: las proteínas de la leche no llegan a hidratarse del todo, lo que aumenta la sensación de frío en el paladar y reduce el aire incorporado.',
     'Tampoco deja desarrollarse a los sabores que lo necesitan, como el cacao o la avellana. La maduración hidrata por completo los productos secos, las proteínas y los espesantes.'],
  tags:['proceso','maduración','empezar']},

 {src:'Aromitalia', a:'Curso Aromitalia', obra:'Curso Aromitalia', orden:5,
  tema:'Fundamentos', t:'Las dos calidades: organoléptica y estructural',
  p:['La calidad organoléptica es el gusto, el sabor, el color y el dulzor. Depende de la calidad de cada ingrediente que entra: es excelente cuando los ingredientes son excelentes.',
     'La calidad estructural es la cremosidad, la suavidad, que se pueda espatular, que no quede gomoso y que no se derrita demasiado rápido. No depende de la calidad de los ingredientes sino del balance entre ellos.',
     'Separarlas ayuda a diagnosticar: si el helado sabe mal, mira los ingredientes; si sabe bien pero se comporta mal, mira las proporciones.'],
  tags:['fundamentos','calidad','defectos','empezar']},

 {src:'Aromitalia', a:'Curso Aromitalia', obra:'Curso Aromitalia', orden:6,
  tema:'Fundamentos', t:'La cremosidad no viene de la grasa',
  p:['Es probablemente la idea más contraintuitiva del curso: la cremosidad no la da la grasa, la da el tamaño de los cristales de hielo. Cuanto más finos, más cremoso resulta.',
     'La prueba es que un sorbete sin nada de grasa resulta cremoso si sus cristales son finos.',
     'Lo que sí aporta la grasa es reducir la sensación de frío en el paladar, cosa que también hacen en parte las proteínas y los sólidos. Pero a cambio cubre y debilita los aromas, igual que el aire incorporado apaga los colores y los aromas.',
     'El cuerpo de un sorbete no se consigue con grasa sino incorporando más sólidos totales.'],
  tags:['cremosidad','cristales','sorbete','empezar']},

 {src:'Aromitalia', a:'Curso Aromitalia', obra:'Curso Aromitalia', orden:7,
  tema:'Formulación', t:'Del balance de 5 valores al de 10',
  p:['El balance clásico controlaba cinco columnas: grasas, azúcares, sólidos no grasos de la leche, otros sólidos y sólidos totales. El curso lo señala como insuficiente.',
     'El balance actual desglosa diez: a los anteriores añade las proteínas lácteas y la lactosa por separado, el POD y el PAC, y vigila además el control de lactosa y el porcentaje de agua.',
     'El motivo del cambio es que los sólidos no grasos de la leche agrupaban cosas que se comportan de forma muy distinta. Separar proteína de lactosa permite subir estructura sin arriesgar arenosidad, y tener POD y PAC a la vista permite dirigir dulzor y dureza por separado.'],
  tags:['balance','parámetros','PAC','POD']},

 {src:'Aromitalia', a:'Curso Aromitalia', obra:'Curso Aromitalia', orden:8,
  tema:'Formulación', t:'Su tabla de azúcares, y por qué no coincide con la de Corvitto',
  p:['El curso tabula nueve azúcares con su poder dulcificante, su poder anticongelante y su solubilidad, incluidas las glucosas en polvo de distinto DE y la maltodextrina, que otras fuentes no recogen.',
     'Sus valores no coinciden del todo con los de Corvitto: da dextrosa con POD 75 y PAC 180 donde Corvitto pone 70 y 190, y azúcar invertido con POD 125 donde Corvitto pone 130.',
     'Ninguna de las dos está equivocada. Son escalas construidas con criterios distintos, y por eso no se pueden mezclar dentro de una misma fórmula.',
     'Anota también que la lactosa se disuelve mal, al contrario que el resto, y que su porcentaje hay que controlarlo siempre.'],
  tags:['azúcares','PAC','POD','aviso']},

 {src:'Escalera · Postres de restaurante', a:'Jesús Escalera', obra:'Postres de restaurante 2025',
  tema:'Técnica', t:'Helado de restaurante frente a helado de heladería', pag:null, sec:'Clasificación de helados por producción',
  p:['Las máquinas de restaurante son más pequeñas y airean menos: el helado sale con un 20 a 30 % de aire, por debajo de lo habitual en heladería.',
     'Escalera convierte esa limitación en criterio. Con menos aire el sabor se concentra, y como la ración es pequeña (bola o quenelle) y va acompañada de otros elementos del postre, la mayor densidad no estorba.',
     'Esa misma lógica le permite sabores más arriesgados que en vitrina, porque el helado no se juzga solo sino dentro del conjunto del postre.',
     'Añade que en restaurante la pasteurización no siempre es necesaria, al servirse en el momento. Es un atajo válido en ese contexto y no trasladable a una vitrina de heladería.'],
  tags:['restaurante','overrun','densidad']},

 {src:'Escalera · Postres de restaurante', a:'Jesús Escalera', obra:'Postres de restaurante 2025',
  tema:'Técnica', t:'Las tres familias y los semisorbetes', pag:null, sec:'Familias clásicas',
  p:['Ordena los helados en tres familias clásicas según lo que aporta la estructura: base de yema, base blanca y sorbete.',
     'Los sorbetes los subdivide por naturaleza del ingrediente: de fruta y vegetales, de alcohol, salados y de infusión.',
     'Incorpora una cuarta categoría moderna, el semisorbete: un sorbete que lleva una parte grasa emulsionada con el agua. Queda entre el sorbete y la crema, y es el recurso para dar untuosidad a un sorbete sin convertirlo en helado de leche.'],
  tags:['familias','sorbete','semisorbete']},

 {src:'Escalera · Postres de restaurante', a:'Jesús Escalera', obra:'Postres de restaurante 2025',
  tema:'Técnica', t:'Construir un sabor desde la familia aromática', pag:null, sec:'Aromas',
  p:['Propone partir del aroma y no del ingrediente. Agrupa los aromas en familias (básicos, florales, boscosos, cálidos, animales, y los desagradables que conviene reconocer) y construye las combinaciones dentro de una misma familia o saltando entre familias afines.',
     'El método es práctico: elegida una familia, los ingredientes que comparten ese perfil combinan entre sí con poco riesgo. De la familia cítrica salen combinaciones como lima, cedrón y cardamomo verde; de la avainillada, vaina de vainilla, pera y whisky.',
     'En su enfoque el dulce cede protagonismo y deja sitio a lo ácido, lo amargo, lo picante y lo ahumado.'],
  tags:['aromas','sabor','combinaciones']},

 {src:'Curso SG', a:'Curso de helados SG', obra:'Dosier curso helados SG',
  tema:'Formulación', t:'El punto de dulzor es local, no universal', pag:null, sec:'El dulzor',
  p:['El dosier documenta que el punto de dulzor aceptado cambia según la región, y que se mueve en una horquilla amplia, entre el 17 y el 24 %.',
     'Da un caso concreto: en Cataluña el punto de dulzor se sitúa entre el 17 y el 19 %, mientras que en otras zonas se acepta entre el 22 y el 24 %.',
     'La consecuencia práctica es que el azúcar no se fija solo por tabla sino también por mercado. Un helado correcto sobre el papel puede resultar empalagoso o soso según dónde se venda.'],
  tags:['dulzor','azúcares','mercado']},

 {src:'Curso SG', a:'Curso de helados SG', obra:'Dosier curso helados SG',
  tema:'Formulación', t:'Grasa de la leche y convivencia con otras grasas', pag:null, sec:'Materias primas',
  p:['Sitúa la grasa de la leche entera entre el 3,2 y el 3,6 %.',
     'Advierte sobre la mala convivencia entre grasas de distinta naturaleza dentro de una misma fórmula, en el entorno del 6 al 10 % de grasa total: mezclarlas sin criterio genera defectos de textura.'],
  tags:['grasa','leche','materias primas']},

 /* ---------------------------------------------------------------------
    APUNTES DEL CURSO DE ALBERT ROCA  ·  17 y 18 de marzo de 2025
    ---------------------------------------------------------------------
    34 páginas manuscritas, transcritas a mano porque el PDF son fotos de
    un cuaderno sin capa de texto. Por eso no hay número de página en la
    cita: se cita la sección del cuaderno, igual que en Escalera y en el
    dosier SG, y el enlace abre el PDF completo.
    'src' es el curso; 'a' es quien daba esa parte, porque el cuaderno
    recoge tres ponentes además de Roca. 'grupo' separa sus bloques.
    Lo que en el cuaderno viene de la clase de César Romero no se repite
    aquí: ya está en las fichas del Máster EPGB.
    --------------------------------------------------------------------- */
 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · principios',
  tema:'Fundamentos', t:'Sabor sin decoración', sec:'Principios generales',
  p:['Su punto de partida es que el helado es sabor sin decoración: la máxima expresión de un ingrediente, sin nada que lo acompañe ni lo disimule.',
     'Lo construye sobre tres cosas, en este orden: sabor, textura y sensación térmica. No son tres objetivos independientes, son tres capas de lo mismo.',
     'De ahí tres reglas de partida: respetar el ingrediente y potenciarlo, escribir la receta en el contexto del tiempo de caducidad que vas a necesitar, y tener claro desde el principio qué sensación en boca quieres.',
     'El sabor mejora con la maduración: a las 24 horas está hecho, no antes.'],
  tags:['criterio','sabor','textura']},

 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · proceso',
  tema:'Proceso', t:'El orden de disolución del mix', sec:'Preparación del mix',
  p:['El orden en que entran los ingredientes no es indiferente: todo depende de cómo se disuelve cada cosa en el agua, y el resultado se nota en el overrun.',
     'Base crema: la mitad del líquido a 40 °C, luego la proteína láctea y la leche en polvo, después los azúcares no sacarosa (glucosa, dextrosa, fructosa), después la sacarosa con el neutro, se sube a 70 °C y la otra mitad del líquido entra cuando la temperatura ya va bajando.',
     'Sorbete: media parte del líquido a 40 °C, polidextrosa o inulina, los azúcares, sacarosa con neutro, se sube a 60 °C y el resto del líquido en bajada.',
     'La diferencia entre los dos no es caprichosa: en sorbete la fibra va primero porque necesita el agua libre antes de que el azúcar se la quede, y la temperatura de activación es menor.'],
  tags:['mix','orden','overrun']},

 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · proceso',
  tema:'Proceso', t:'Las dos pasteurizaciones', sec:'Pasteurización',
  p:['Dos combinaciones válidas: alta, 85 °C un segundo, o lenta, 65 °C durante 30 minutos.',
     'No solo asegura la carga bacteriológica: también activa los emulsionantes y estira los estabilizantes, que es la razón técnica de por qué el neutro necesita pasar por calor.',
     'Insiste en un detalle de obrador: los ingredientes se abren en el momento de usarlos. Leche, yemas, nata. Un envase abierto el día anterior ya no entra en un mix que vas a pasteurizar.'],
  tags:['pasteurización','higiene','neutro']},

 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · proceso',
  tema:'Proceso', t:'Maduración: doce horas el neutro, veinticuatro el sabor', sec:'Maduración',
  p:['Separa dos relojes dentro de la misma maduración. El neutro alcanza su máximo de hidratación y de viscosidad a las 12 horas. El sabor necesita 24.',
     'A 4 °C y con movimiento. Es la temperatura de estabilidad de la emulsión.',
     'Lo que ocurre dentro: se hidratan los estabilizantes, se forma la emulsión, sube la viscosidad y el agua queda controlada. Eso es lo que alarga la vida comercial del helado.',
     'Formular con 6 horas de maduración y con 24 no da el mismo helado aunque la receta sea idéntica.'],
  tags:['maduración','viscosidad','neutro']},

 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · proceso',
  tema:'Proceso', t:'Qué ocurre en cada fase del proceso', sec:'Esquema del proceso',
  p:['Mezclado: disolver sin grumos. Pasteurización: carga bacteriológica, activar emulsionantes, estirar estabilizantes. Homogenización: romper los glóbulos de grasa en glóbulos más pequeños y enfriar muy rápido.',
     'Maduración: hidratación, emulsión, viscosidad. Mantecación: rotura parcial de los glóbulos de grasa, entrada de aire entre 4 y −4 °C, congelación del agua; a −8 °C ya está congelado el 75 % del agua.',
     'Ultracongelación: bloqueo de la estructura, −40 °C en abatidor, congelando hasta −18 °C en el corazón. Conservación: evitar choques térmicos, no repasteurizar nunca y proteger la superficie.',
     'Cada fase tiene una sola misión. Intentar arreglar en una fase lo que se hizo mal en la anterior es el origen de la mayoría de los defectos.'],
  tags:['proceso','mantecación','abatimiento']},

 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · proceso',
  tema:'Proceso', t:'Las temperaturas de toda la cadena', sec:'Mantecación, stockage y exposición',
  p:['Salida de la mantecadora: −8 a −11 °C; si la mezcla es muy grasa, −6 °C.',
     'Abatimiento: −40 °C, para que el cristal de hielo se forme muy pequeño. Conservación: −22 a −24 °C, y estable.',
     'Exposición, y aquí está lo que condiciona la fórmula: vitrina de pozo −12 °C, vitrina de vidrio −15 °C porque tiene más aire dentro, y restaurante −18 °C.',
     'Tres vitrinas distintas piden tres PAC distintos. La misma receta no sirve para las tres.'],
  tags:['vitrina','conservación','abatimiento']},

 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · ingredientes',
  tema:'Ingredientes', t:'Sus parámetros de sólidos totales', sec:'Sólidos totales',
  p:['Sólidos totales es todo lo que no es agua: azúcares, grasas, proteínas, neutros. Son los que dan estructura.',
     'Sus cifras: sorbetes 30 %, base crema 38 %, base 40 a 44 %.',
     'Y el límite por el otro lado, que es el que casi nadie publica: hacen falta entre un 8 y un 10 % de agua libre para que el helado sea espatulable. Pasarse de sólidos no deja un helado más cremoso, deja un helado que no se puede espatular.',
     'Avisa además de que la fibra es un ladrón de agua que hay que contar aparte al mirar ese margen.'],
  tags:['sólidos','agua libre','espatulable']},

 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · ingredientes',
  tema:'Ingredientes', t:'La sal como herramienta de formulación', sec:'La sal',
  p:['No la trata como condimento sino como perilla: potencia el sabor, regula el dulzor y hace salivar.',
     'Dosificación entre 0,1 y 0,4 %.',
     'Que haga salivar es lo importante: todo lo que provoca salivación corta la sensación de grasa y de dulzor, así que la sal es una forma de bajar el dulzor percibido sin tocar los azúcares.'],
  tags:['sal','dulzor','sabor']},

 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · ingredientes',
  tema:'Ingredientes', t:'Fibras: dónde está el techo de cada una', sec:'Fibras',
  p:['Tienen alta afinidad por el agua: suben la viscosidad y la estabilidad, y no aportan dulzor. El exceso causa sed.',
     'Inulina: no pasar del 1,5 %. Al 3 % puede resecar el helado.',
     'Polidextrosa: es exclusiva de Danisco; su alternativa es la maltodextrina.',
     'Y una que se olvida al formular con pastas: la fibra de los frutos secos cuenta. Una pasta pura de avellana al 8 % está metiendo fibra en el mix aunque no figure como tal.'],
  tags:['fibra','inulina','polidextrosa']},

 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · ingredientes',
  tema:'Ingredientes', t:'Materia grasa entre el 6 y el 10 %', sec:'Materias grasas',
  p:['Su rango de grasa es 6 a 10 %. Aporta textura y sensación de calidez en boca.',
     'Subraya que la emulsión mecánica es lo que de verdad la incorpora: sin homogenización, la misma grasa en la misma proporción da un helado peor.',
     'Clasificación que usa: saturadas e insaturadas, y dentro de estas monoinsaturadas y poliinsaturadas. Son glicerol más ácidos grasos, de origen animal o vegetal.'],
  tags:['grasa','emulsión','calidez']},

 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · ingredientes',
  tema:'Ingredientes', t:'La proteína es la que mete el aire', sec:'Proteína',
  p:['Cadena de aminoácidos, y responsable de la incorporación de aire en el helado. Si el overrun no sube, el primer sitio donde mirar es la proteína.',
     'Sus parámetros: 3 a 4 % en lácteos, 0,5 a 1,5 % en vegetales.',
     'El rango vegetal es tan bajo por una razón concreta: la proteína vegetal deja retrogusto. En un helado vegano no puedes resolver el aire subiendo proteína como harías en una crema.'],
  tags:['proteína','overrun','vegano']},

 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · ingredientes',
  tema:'Ingredientes', t:'Overrun 20-30 % y el aire como atenuante', sec:'Overrun',
  p:['El overrun es la capacidad del mix de atrapar aire. Su parámetro recomendado: 20 a 30 %.',
     'La frase que explica por qué va tan bajo: el aire es un atenuante de sabor. Si has formulado buscando la máxima expresión del ingrediente, meter aire es diluirlo.',
     'Se incorpora en la mantecadora entre 4 y −4 °C. Fuera de esa ventana, no entra.',
     'Su fórmula: (peso del mix − peso del helado) / peso del helado.'],
  tags:['overrun','aire','sabor']},

 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · ingredientes',
  tema:'Ingredientes', t:'Neutros: 0,5-0,6 % y el efecto chicle', sec:'Neutros',
  p:['Lo que hace un neutro: incorpora aire, da textura más fina y consistente, controla la fusión, crea sensación cálida y hace de emulsionante.',
     'Dosificación recomendada: 0,5 a 0,6 %. Necesita calor para activarse: 70 a 80 °C en crema, 60 a 70 °C en sorbete.',
     'El aviso: una cantidad excesiva de neutro deja un helado elástico, gomoso, con efecto chicle. Es un defecto que no se corrige después, hay que rehacer el mix.'],
  tags:['neutro','estabilizante','defecto']},

 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · ingredientes',
  tema:'Formulación', t:'Formular a −14 o −15 °C', sec:'Temperatura de servicio',
  p:['Su recomendación es formular a −14 o −15 °C, no a −12.',
     'El motivo es de servicio, no de fórmula: hay que contar con la textura requerida y con la herramienta, pala o cuchara, y con el traspaso del helado desde conservación hasta el momento de servirlo.',
     'Un helado calculado para −12 °C que pasa por una vitrina de vidrio a −15 °C llega duro. Calculándolo a −15 llega bien a las dos.',
     'Esto lo separa de Corvitto y de Romero, que toman −12 °C como vitrina estándar. En la escala de PAC son dos bandas de diferencia: 281-300 frente a 341-360.'],
  tags:['temperatura','PAC','vitrina']},

 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · ingredientes',
  tema:'Formulación', t:'Un cuarto de los azúcares, anticristalizantes', sec:'Importancia de los azúcares reductores',
  p:['Su regla: de los azúcares de un mix, al menos un 25 % deben ser anticristalizantes.',
     'Los que tienen poder reductor (glucosa, fructosa, lactosa, maltosa) pueden donar electrones; eso los mete en la reacción de Maillard y, lo que importa aquí, impide que se formen cristales grandes de hielo.',
     'No es solo textura: bajan el punto de congelación, suben la capacidad anticongelante y hacen que el helado aguante mejor los cambios de temperatura.',
     'Es una regla de reparto, no de cantidad. Puedes tener el azúcar total en rango y aun así tener un helado cristalino si todo es sacarosa.'],
  tags:['azúcares','anticristalizante','PAC']},

 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · ingredientes',
  tema:'Formulación', t:'Mismo PAC, distinta textura', sec:'Azúcares',
  p:['Una observación de cata que desmonta la idea de que el PAC lo explica todo: fructosa y dextrosa al 20 % en solución de agua tienen texturas distintas, a pesar de compartir PAC 190.',
     'La dextrosa tiene algo más de poder anticongelante en la práctica.',
     'Conclusión de uso: el PAC te dice a qué temperatura va a estar blando el helado, no cómo se va a sentir en la boca. Dos mezclas con el mismo PAC y distinto reparto de azúcares no son el mismo helado.'],
  tags:['PAC','azúcares','textura']},

 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · ingredientes',
  tema:'Edulcorantes', t:'El DE de los jarabes de glucosa', sec:'Jarabe de glucosa y glucosa atomizada',
  p:['El DE, dextrosa equivalente, es el grado de degradación del almidón. Las bandas: 0 a 20 maltodextrinas, 36 a 39 jarabes de bajo DE, 42 a 45 medio DE, 56 a 60 alto DE.',
     'Cuanto más alto el DE, mayor poder reductor y más dulce, y menor viscosidad.',
     'Un bajo DE, al contrario, aporta mayor viscosidad, menor higroscopía, baja más la actividad de agua, liga más, tiene mayor poder anticristalizante y realza menos los aromas.',
     'Cifras de referencia del cuaderno: jarabe de glucosa DE 33, POD 24 y PAC 63; glucosa atomizada DE 38, POD 27 y PAC 72.'],
  tags:['glucosa','DE','POD','PAC']},

 {src:'Albert Roca', a:'Luis Ribas', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Luis Ribas · neutros',
  tema:'Ingredientes', t:'No existe el neutro universal', sec:'Luis Ribas: neutros',
  p:['Su primera frase es que no todos los neutros son iguales, y la última que no hay un neutro universal: cada uno sirve para un propósito distinto.',
     'Emulsionantes y estabilizantes, en conjunto, entre 0,4 y 0,7 %.',
     'El neutro no afecta desde el punto de vista sensorial. No aporta sabor: aporta estructura.',
     'Y la dosis no es invariable. Puede no ser 5 g/L. Depende del neutro concreto y de la mezcla.'],
  tags:['neutro','dosificación','Ribas']},

 {src:'Albert Roca', a:'Luis Ribas', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Luis Ribas · neutros',
  tema:'Ingredientes', t:'Emulsionantes: qué hacen y cuáles usar', sec:'Luis Ribas: emulsionantes',
  p:['Un emulsionante une agua y grasa. Es una molécula con una parte hidrófila y otra hidrófoba: glicerol más ácido graso. La emulsión es una fase dispersa dentro de otra, grasa dentro de agua.',
     'Los que prefiere: mono y diglicéridos de ácidos grasos (E471), agentes de batido (E472, E475, E477) y lecitina (E322).',
     'Su funcionalidad: previene la separación de fases, garantiza la estabilidad del aire junto con la proteína, evita el encogimiento y da textura fina.',
     'Sobre los números E: son una homologación con estudios de propiedades e inocuidad, y la dosificación recomendada está normalmente muy por debajo de cualquier riesgo.'],
  tags:['emulsionante','E471','lecitina','Ribas']},

 {src:'Albert Roca', a:'Luis Ribas', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Luis Ribas · neutros',
  tema:'Ingredientes', t:'Estabilizantes: 300 veces su peso en agua', sec:'Luis Ribas: estabilizantes',
  p:['Un estabilizante solo necesita agua, y retiene hasta 300 veces su peso. No da sabor ni prácticamente color.',
     'Trabajan todos en frío, pero todos trabajan mucho mejor en caliente, a 60 °C: el calor estira el ovillo de la molécula y así atrapa más agua según su longitud.',
     'Harinas de semillas, que dejan el helado más cremoso en boca: garrofín E410 controla fusión y derretimiento; guar E412 da texturas más espatulables, resiste mejor el maltrato físico y deja sensación más fría en boca.',
     'Algas como actores secundarios y sinérgicos: carragenato E407, alginato E401. Y aparte proteínas, pectinas, almidones y las gomas raras (tragacanto, karaya, acacia, baobab).',
     'Su funcionalidad: textura, control del agua y de la cristalización, control de la fusión, prevención de la separación del suero y cucharabilidad.'],
  tags:['estabilizante','garrofín','guar','Ribas']},

 {src:'Albert Roca', a:'Luis Ribas', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Luis Ribas · neutros',
  tema:'Proceso', t:'Cómo se añade un estabilizante sin grumos', sec:'Luis Ribas: empleo',
  p:['Premezclar en seco con un agente dispersante, normalmente azúcar.',
     'Añadir al mix no por debajo de los 40 °C, y activar a 60 °C.',
     'Asegurarse de que no se formen grumos: un grumo es estabilizante que no trabaja y que además se nota.',
     'Las mezclas integradas de fábrica están diseñadas precisamente para evitar los grumos. Si usas un estabilizante puro, el premezclado es obligatorio.',
     'Menciona el Cremodan 709 para helado seco y panetas, por ejemplo una terrina horneada: deja frío en boca.'],
  tags:['estabilizante','grumos','técnica','Ribas']},

 {src:'Albert Roca', a:'Ricard Martínez', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Ricard Martínez · el sabor',
  tema:'El sabor', t:'Las tres parcelas de un ingrediente', sec:'Ricard Martínez: sabor e ingrediente',
  p:['Cada ingrediente tiene tres parcelas: gustativa, aromática y de textura. Pensarlo solo como sabor es perder dos tercios.',
     'Su consigna es trabajar desde la excelencia: materia prima excelente y la búsqueda del sabor como prioridad.',
     'Gustos primarios: dulce, ácido, amargo, salado, umami. Secundarios: agridulce, agrio, picante.',
     'Con eso se combina de dos maneras, por afinidad o por contraste. Son decisiones distintas y conviene saber cuál estás tomando.'],
  tags:['sabor','creatividad','Martínez']},

 {src:'Albert Roca', a:'Ricard Martínez', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Ricard Martínez · el sabor',
  tema:'El sabor', t:'Lo que corta la grasa y el dulzor', sec:'Ricard Martínez: sabor e ingrediente',
  p:['La acidez disminuye la sensación de grasa y la sensación dulce. El alcohol, también. El amargor, también.',
     'La regla que los unifica: todo lo que nos haga salivar ayuda a cortar la grasa y el dulzor.',
     'Agrio es acidez más fermento. El picante se baja con almidón, alcohol, lácteos o sal.',
     'Sensaciones balsámicas: frescura, mentolados o alcoholes muy fuertes.',
     'Esto es formulación por la puerta de atrás: un helado que resulta empalagoso se puede arreglar con acidez o con sal, sin tocar los azúcares.'],
  tags:['acidez','dulzor','grasa','Martínez']},

 {src:'Albert Roca', a:'Ricard Martínez', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Ricard Martínez · el sabor',
  tema:'El sabor', t:'El aroma es el 80 % del sabor', sec:'Ricard Martínez: aroma',
  p:['El aroma es el 80 % del sabor. Las tres grandes vías que usa: cítrico, torrefacto y floral.',
     'Florales aplicables en pastelería y heladería: azahar, rosa, lavanda, jazmín, saúco, cerezo, violeta.',
     'Una distinción que corrige un error común: ácido no es lo mismo que cítrico.',
     'La textura potencia el sabor, cremosa o crujiente. Tener mordida ayuda a detectar el sabor, y por eso prefiere técnicas no invasivas que no destruyan la estructura del ingrediente.'],
  tags:['aroma','floral','textura','Martínez']},

 {src:'Albert Roca', a:'Ricard Martínez', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Ricard Martínez · el sabor',
  tema:'El sabor', t:'La intensidad del ingrediente manda en la dosis', sec:'Ricard Martínez: intensidad',
  p:['Tres gamas de intensidad. Alta: café, chocolate. Media: plátano, fresa, té verde. Baja: melón, pera, almendra.',
     'La consecuencia práctica es de dosis: un sabor de gama baja necesita mucha más materia prima en el mix para leerse, y a veces no hay sitio para tanta sin romper el equilibrio. Ahí es donde se decide si un sabor es viable o no.',
     'Para el proceso creativo trabaja por familias: lácteos, farináceos, grasas, frutas, azúcares, especias, hierbas aromáticas, infusiones, chocolate, frutos secos y alcoholes.'],
  tags:['intensidad','dosis','creatividad','Martínez']},

 {src:'Albert Roca', a:'Ricard Martínez', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Ricard Martínez · el sabor',
  tema:'El sabor', t:'La bitácora de sabores', sec:'Ricard Martínez: biblioteca de sabor',
  p:['Define muy bien el estado del ingrediente antes de combinarlo: fresco, seco, en almíbar, cocido. El mismo ingrediente en dos estados son dos ingredientes distintos.',
     'Su método es llevar una bitácora con los apuntes de cada ingrediente, para entender qué combinaciones son posibles. La memoria no basta.',
     'Su biblioteca de sabor se construye con cuatro cosas: formación, degustación, lectura y práctica.',
     'Y distingue dos formas de sabor múltiple: dos sabores integrados en un solo helado, o dos sabores que se integran en la boca.'],
  tags:['método','bitácora','creatividad','Martínez']},

 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · higiene',
  tema:'Higiene', t:'Actividad de agua y vida útil', sec:'Higiene y seguridad alimentaria',
  p:['La aw, actividad del agua, es el agua disponible en un alimento. La vida útil de un producto se basa en su actividad de agua y en su pH.',
     'La temperatura óptima para los microorganismos es 37 °C.',
     'El dato incómodo: por debajo de −18 °C no toda el agua está congelada, y sí hay posibilidad de proliferación. Congelar no esteriliza.',
     'Sus dos pasteurizaciones aquí: 65 °C durante 30 minutos, u 85 °C durante 15 segundos.',
     'Y una obligación de obrador: control de recepción de los insumos, comprobando higiene, transporte y cadena de frío.'],
  tags:['aw','higiene','pasteurización']},

 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · higiene',
  tema:'Higiene', t:'Los peligros biológicos del obrador', sec:'Peligros biológicos',
  p:['Salmonella: huevos, leche cruda sin pasteurizar, frutas crudas y hierbas, agua o hielo.',
     'S. aureus: leche cruda y quesos elaborados sin pasteurizar. E. coli: fruta y verdura, leche cruda, quesos.',
     'Listeria: muy presente en los refrigeradores y en los recodos de las cámaras frigoríficas, además de leche cruda, frutas y hierbas. Es el peligro propio de una heladería, porque vive justo donde trabajamos.',
     'Virus, como el norovirus: se transmiten de persona a persona, así que la barrera es la manipulación.'],
  tags:['listeria','salmonella','higiene']},

 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · higiene',
  tema:'Higiene', t:'Desinfección de fruta y verdura', sec:'Desinfección de frutas y vegetales',
  p:['Cinco pasos: limpiar bajo el chorro de agua; llenar un recipiente con agua y añadir lejía alimentaria según la dosificación del fabricante; sumergir; esperar como máximo 5 minutos; retirar y aclarar con agua corriente.',
     'La referencia que da el cuaderno es 1,5 ml de lejía por litro de agua.',
     'El máximo de 5 minutos importa tanto como el mínimo: pasarse deja sabor.'],
  tags:['desinfección','fruta','higiene']},

 {src:'Albert Roca', a:'Albert Roca', obra:'Apuntes del curso de heladería de Albert Roca', grupo:'Albert Roca · higiene',
  tema:'Higiene', t:'Alertas sanitarias y alérgenos', sec:'Alertas sanitarias',
  p:['La listeria también se da en helados. No es un riesgo teórico del sector cárnico.',
     'A nivel europeo hay 14 alérgenos de declaración obligatoria, y en una heladería es obligación mostrar o entregar esa información.',
     'Las prolaminas son las que causan la intolerancia al gluten y la enfermedad celíaca.',
     'Dos avisos concretos del cuaderno: contaminación física, y el óxido de etileno usado para desinfectar la harina de algarroba, que apareció en dosis muy altas. El estabilizante también es un insumo que hay que controlar.'],
  tags:['alérgenos','listeria','legal']},
];

function teoriaUnificada(){
  const epgb=BIBLIO_TEORIA.map(f=>({...f,src:'Máster EPGB',cita:'Máster de Heladería EPGB · '+f.a}));
  const gel=BIBLIO_GELATO.map(f=>({
    tema:f.parte, t:f.t, a:'Paolo Cappellini', p:f.p, tags:[],
    src:'Gelatología', grupo:(f.capT||'').trim()||null,
    cita:'Gelatología, vol. '+f.vol+(f.cap?' · cap. '+f.cap+(f.capT?' '+f.capT:''):'')+' · p. '+f.pag+' del PDF',
    pag:f.pag}));
  const nue=BIBLIO_NUEVA.map(f=>({ tema:f.tema, t:f.t, a:f.a, p:f.p, tags:f.tags||[],
   src:f.src, pag:f.pag||null, pdf:METODO_PDF[f.a]||null, grupo:f.grupo||null,
   cita:f.obra+(f.pag?' · p. '+f.pag+' del PDF':(f.sec?' · '+f.sec:''))+(f.a!==f.obra?' · '+f.a:'') }));
 return epgb.concat(gel).concat(nue);
}


/* =====================================================================
   DONDE DISCREPAN LAS FUENTES
   ---------------------------------------------------------------------
   Lo que no se ve en la tabla de métodos: los puntos en que dos autores
   dicen cosas distintas sobre el mismo asunto, con qué dice cada uno y
   qué hace este programa. No se elige un ganador salvo cuando el motor
   tiene que decidir por fuerza; en ese caso se dice cuál usa y por qué.
   'quien' es lo que publica cada fuente; 'sistema' es qué hace la app.
   ===================================================================== */
const DISCREPANCIAS=[
 {t:'La temperatura para la que se formula',
  quien:[['Albert Roca','−14 o −15 °C'],['Corvitto y César Romero','−12 °C de vitrina'],
         ['Jesús Escalera','−18 °C, postre de restaurante'],['Albert Roca (vitrinas)','pozo −12, vidrio −15, restaurante −18']],
  porque:'Roca formula para el peor punto de la cadena, no para el nominal: el helado pasa por abatidor, cámara y vitrina antes de la pala. Corvitto y Romero toman la vitrina estándar.',
  consecuencia:'Son dos bandas de PAC de diferencia: 281-300 a −12 °C frente a 341-360 a −15 °C. La misma receta cambia de dureza al cambiar de preset, y eso es lo que se ve en el gráfico de los tres puntos críticos.',
  sistema:'Cada preset trae su temperatura y la escala de PAC se recalcula sola. No hay una única respuesta correcta: depende de tu vitrina.'},

 {t:'El aire del helado artesano',
  quien:[['Angelo Corvitto','35 %, el de un artesano de calidad máxima'],['Paolo Cappellini','20-30 %, y 25-30 % como máximo'],
         ['Albert Roca','20-30 %'],['Jesús Escalera','20-30 % en máquina de restaurante'],['César Romero','30-40 % en helados artesanos']],
  porque:'Corvitto y Romero miden lo que da una mantecadora de heladería bien cargada. Cappellini y Roca lo tratan como decisión de sabor: el aire diluye el ingrediente. Escalera parte de una limitación de máquina y la convierte en criterio.',
  consecuencia:'Es la discrepancia más ancha de todas: entre 20 y 40 % hay el doble de aire. Cambia el peso por litro, el coste por bola y la intensidad de sabor percibida.',
  sistema:'El overrun es un ajuste del programa y cada preset lo mueve al valor de su autor. Por defecto, 30 %.'},

 {t:'La grasa de una crema',
  quien:[['Paolo Cappellini','3-9 %, y aviso de buttering por encima de 12 sin magros que lo compensen'],
         ['Corvitto','6-10 %, con el 8 % como ideal'],['Albert Roca','6-10 %'],
         ['César Romero','0-12 %, la grasa como variable libre'],['Carpigiani','3-12 % en cuatro bandas acopladas']],
  porque:'Romero no la fija porque para él la estructura la da el reparto agua/sólidos y la grasa es cuerpo. Corvitto pone el 8 % porque es el umbral legal para llamarlo helado de crema. Carpigiani no da un rango sino una escala: si baja la grasa, suben magros y azúcar.',
  consecuencia:'Casi todos coinciden en la práctica alrededor del 6-10 %. La diferencia real está en si la grasa se usa como palanca de estructura o sólo de cuerpo.',
  sistema:'La familia de helado marca el rango y el preset lo afina. La denominación legal se calcula aparte, según el RD 618/1998.'},

 {t:'El azúcar de una crema',
  quien:[['César Romero','18-24 %'],['Corvitto','17-22 %, con el 18 % de referencia'],
         ['Paolo Cappellini','14-24 % de composición típica, 17-19 % lo artesanal'],
         ['Curso SG','17-19 % en Cataluña, 17-24 % según la zona'],['Carpigiani','16-24 %, atado a la grasa']],
  porque:'Nadie discute la física: discuten el gusto local. Corvitto lo dice expresamente, que el dulzor varía según la zona geográfica, y el curso SG lo documenta por regiones.',
  consecuencia:'Las cinco horquillas se solapan en el 18-19 %. Ese solape es el punto de partida más seguro si no conoces a tu clientela.',
  sistema:'El criterio "Dulzor por región" de Básicos es exactamente esta discrepancia, puesta como perilla.'},

 {t:'El azúcar de un sorbete',
  quien:[['César Romero','25-30 %'],['Corvitto','5 a 8 puntos por encima de su crema, 22-30 %'],
         ['Paolo Cappellini','26-32 %, y por encima de 32 % en frutos del bosque']],
  porque:'Corvitto lo razona por ausencia: el sorbete no lleva leche en polvo, así que le falta el 5 % de lactosa que en la crema aportaba dulzor y PAC, y hay que compensarlo con azúcar. Cappellini lo razona por fibra: la fibra endurece, y cuanto más fibrosa la fruta más azúcar hace falta.',
  consecuencia:'Los dos razonamientos son compatibles y se suman. Un sorbete de limón y uno de mora no llevan el mismo azúcar aunque pesen lo mismo.',
  sistema:'La familia sorbete trae 25-30 % y los presets la mueven. La corrección por fruta se hace con el refractómetro, en Herramientas.'},

 {t:'La escala de PAC de los azúcares',
  quien:[['Corvitto','dextrosa 190, invertido 190; regla 342 ÷ peso molecular × 100'],
         ['Aromitalia','dextrosa 180, invertido 190, POD distinto'],['Otras tablas','dextrosa 173, invertido 139']],
  porque:'No es un error de nadie: son escalas construidas con criterios distintos. La de Corvitto deriva del peso molecular y por eso es reproducible a mano para cualquier azúcar nuevo.',
  consecuencia:'Mezclar coeficientes de dos escalas da un PAC que ya no se puede comparar con ninguna tabla de temperatura de servicio. Es el error silencioso más fácil de cometer.',
  sistema:'Aquí sí hay que elegir una. El motor trabaja en la escala de Corvitto. Si añades un azúcar, calcula su PAC con su regla en vez de copiarlo de otra fuente.'},

 {t:'El techo de los sólidos lácteos',
  quien:[['César Romero y Albert Roca','lactosa por debajo del 5 % del mix'],
         ['Corvitto','leche en polvo desnatada hasta un máximo del 10 %'],
         ['Paolo Cappellini','se puede pasar del 12-13 % de magros sin notar la arenosidad']],
  porque:'El límite clásico del 5 % de lactosa sale de su solubilidad en la fase acuosa. Cappellini sostiene que en la práctica, con el resto del equilibrio bien hecho, ese techo es más alto de lo que se repite.',
  consecuencia:'Es la discrepancia con más riesgo: pasarse de lactosa da arenosidad, y la arenosidad no se corrige después.',
  sistema:'El programa calcula la saturación de lactosa en la fase acuosa, no un porcentaje sobre el mix, que es la forma correcta de verlo. El aviso salta sobre el 5 %.'},

 {t:'Cuánto hay que madurar',
  quien:[['Albert Roca','12 h para el neutro, 24 h para el sabor'],
         ['César Romero','mínimo 6 h'],['Albert Roca (proceso)','a 4 °C y con movimiento']],
  porque:'Roca separa dos relojes dentro de la misma maduración: la hidratación del estabilizante acaba a las 12 h, pero el sabor sigue construyéndose hasta las 24.',
  consecuencia:'Formular con 6 h y con 24 h no da el mismo helado aunque la receta sea idéntica. Afecta a la viscosidad y a la vida comercial, no al balance.',
  sistema:'Las fichas de proceso de cada familia dicen 6-12 h. Si sigues a Roca, cuenta 24 h para los sabores que lo necesiten.'},

 {t:'La pasteurización alta, dentro del mismo cuaderno',
  quien:[['Apuntes de Roca, proceso','85 °C durante 1 segundo'],['Apuntes de Roca, higiene','85 °C durante 15 segundos'],
         ['Las dos secciones','65 °C durante 30 minutos para la lenta']],
  porque:'No es una discrepancia entre autores sino dentro del mismo cuaderno manuscrito: en la parte de proceso pone 1 segundo y en la de seguridad alimentaria 15. La lenta coincide en las dos.',
  consecuencia:'Para el cálculo no cambia nada. Para la seguridad alimentaria sí, y conviene cotejarlo con el PDF antes de darlo por bueno.',
  sistema:'Las fichas de proceso usan 85 °C sin detallar el tiempo de mantenimiento, y 65 °C / 30 min para la lenta.'},
];

/* Comparativa de métodos: los mismos datos que los presets, puestos uno
   al lado del otro. Una celda vacía significa que ese autor no publica
   esa cifra; no se rellena con la de otro. */
function bibMetodos(){
  /* Una tabla por familia de helado, porque comparar el sorbete de un
     autor con la crema de otro no dice nada. La primera fila es la
     temperatura de servicio para la que cada uno formula: es la cifra
     que más separa a unos de otros y la que arrastra todo el PAC. */
  const filas=[['agua','Agua','%'],['azucares','Azúcares','%'],['grasa','Grasa','%'],
               ['st','Sólidos totales','%'],['magros','Magros de leche','%'],['proteina','Proteína láctea','%'],
               ['lactosa','Lactosa','%'],['overrun','Aire / overrun','%'],['neutro','Neutro','%'],
               ['aguaLibre','Agua libre','%'],['sal','Sal','%']];
  const cel=v=>{ if(v==null||v==='') return `<span class="muted">—</span>`;
    if(typeof v==='number') return String(v).replace('.',',');
    if(typeof v==='string') return esc(v);
    if(!Array.isArray(v)) return `<span class="muted">—</span>`;
    if(v[1]==null) return `&gt;${v[0]}`;
    if(v[0]==null) return `&lt;${v[1]}`;
    return `${String(v[0]).replace('.',',')}–${String(v[1]).replace('.',',')}`; };
  const tempDe=m=>{ const sv=(m.perfil||{}).servicio; if(!sv) return null;
    const o=critOpt('servicio',sv); return o&&o.temp!=null?o.temp+' °C':null; };
  const tablaFam=fam=>{ const ms=metodosDeFamilia(fam); if(!ms.length) return '';
    const usadas=filas.filter(([k])=>ms.some(m=>(m.rangos&&m.rangos[k]!=null)||(m.extra&&m.extra[k]!=null)));
    return `<h3 style="margin:14px 0 6px">${esc(fam)}</h3>
    <p class="cmp-aviso">${ms.length} autores · la tabla rueda de lado para verlos todos</p>
    <div class="cmp-wrap"><table class="t"><thead><tr><th>Parámetro</th>${ms.map(m=>`<th class="num">${esc(m.autor.split(' ').slice(-1)[0])}<br><span class="small muted">${esc(m.n)}</span></th>`).join('')}</tr></thead>
    <tbody>
    <tr><td><b>Formula para servir a</b></td>${ms.map(m=>`<td class="num">${cel(tempDe(m))}</td>`).join('')}</tr>
    ${usadas.map(([k,n,u])=>`<tr><td><b>${n}</b> <span class="small muted">${u}</span></td>${ms.map(m=>`<td class="num">${cel((m.rangos&&m.rangos[k]!=null)?m.rangos[k]:(m.extra&&m.extra[k]))}</td>`).join('')}</tr>`).join('')}
    </tbody></table></div>`; };
  const tabla=tablaFam('Crema')+tablaFam('Sorbete');

  /* La tabla de PAC por temperatura estaba aquí y en Herramientas, la
     misma dos veces. Se queda sólo en Herramientas, que es donde se va a
     consultar mientras se formula. */
  const escala=`<p class="hint" style="margin:10px 0 0">La escala de PAC según la temperatura de servicio está en <b>Herramientas</b>, con el uso habitual de cada banda al lado.</p>`;

  const azuc=`<div class="card"><h2>El PAC de cada azúcar, según Corvitto</h2>
     <p class="small muted">Pág. 77 de su libro. Toma la sacarosa como patrón (PAC 100) y calcula el resto dividiendo 342, su peso molecular, entre el del azúcar en cuestión.</p>
     <table class="t"><thead><tr><th>Azúcar</th><th class="num">Peso molecular</th><th class="num">PAC</th></tr></thead><tbody>
     ${CORVITTO_AZUCARES.map(a=>`<tr><td>${esc(a.n)}</td><td class="num">${a.pm}</td><td class="num">${a.pac}</td></tr>`).join('')}
     </tbody></table></div>`;
  const vc=(v,k,r)=>{ if(v==null) return `<span class="muted">—</span>`;
     const n=String(v).replace('.',',');
     return r.pend.includes(k)?`<span style="color:#d79b3a" title="Lectura sin confirmar: comprobar en el libro">${n} ?</span>`:n; };
  const ingr=`<div class="card"><h2>Composición de los ingredientes, según Corvitto</h2>
     <p class="small muted">Pág. 147 de su libro, para la familia de la crema blanca. Tabla leída a 600 ppp de la foto del PDF y contrastada con fuentes del oficio. El PAC 50 de la leche en polvo es coherente con su propio método: el polvo es en torno a la mitad lactosa, y la lactosa tiene PAC 100.</p>
     <table class="t"><thead><tr><th>Ingrediente</th><th class="num">MG</th><th class="num">POD</th><th class="num">LPD</th><th class="num">ST</th><th class="num">PAC</th></tr></thead><tbody>
     ${CORVITTO_INGREDIENTES.map(r=>`<tr><td>${esc(r.n)}</td><td class="num">${vc(r.mg,'mg',r)}</td><td class="num">${vc(r.pod,'pod',r)}</td><td class="num">${vc(r.lpd,'lpd',r)}</td><td class="num">${vc(r.st,'st',r)}</td><td class="num">${vc(r.pac,'pac',r)}</td></tr>`).join('')}
     </tbody></table></div>`;
  const avisoPAC=`<div class="card" style="border-left:3px solid #d79b3a">
     <h2>Cuidado al mezclar tablas de PAC de distintas fuentes</h2>
     <p style="margin:0 0 6px">No todas las escuelas calculan el PAC igual, y los números no son intercambiables. Para la dextrosa circulan tanto PAC 190 como PAC 173; para el azúcar invertido, 190 y 139. Ninguno está equivocado: responden a métodos distintos de medir el descenso del punto de congelación.</p>
     <p style="margin:0"><b>Este sistema usa la escala de Corvitto</b>, la que deriva el PAC del peso molecular tomando la sacarosa como patrón. Si tomas un coeficiente de otra tabla y lo metes en la misma fórmula, el PAC resultante deja de ser comparable con sus rangos y con la escala de temperatura de servicio. Cuando incorpores un azúcar nuevo, calcula su PAC con su regla (342 ÷ peso molecular × 100) en vez de copiarlo de otra fuente.</p></div>`;
  const corvMap={}; CORVITTO_AZUCARES.forEach(a=>corvMap[a.n.toLowerCase()]=a);
  const dif=(a,b)=>(a!=null&&b!=null&&a!==b)?' style="color:#d79b3a"':'';
  const aroma=`<div class="card"><h2>Los azúcares según Aromitalia, y en qué discrepan de Corvitto</h2>
     <p class="small muted">Curso Aromitalia. Donde las dos fuentes dan un valor distinto aparece en ámbar. No es que una esté mal: son escalas construidas de otra forma. Elige una y quédate en ella.</p>
     <table class="t"><thead><tr><th>Azúcar</th><th class="num">POD Aromitalia</th><th class="num">POD Corvitto</th><th class="num">PAC Aromitalia</th><th class="num">PAC Corvitto</th><th>Solubilidad</th></tr></thead><tbody>
     ${AROMITALIA_AZUCARES.map(a=>{const c=corvMap[a.n.toLowerCase()]||{};
       return `<tr><td>${esc(a.n)}</td>
        <td class="num"${dif(a.pod,c.pod)}>${a.pod}</td><td class="num">${c.pod!=null?c.pod:'<span class="muted">—</span>'}</td>
        <td class="num"${dif(a.pac,c.pac)}>${a.pac}</td><td class="num">${c.pac!=null?c.pac:'<span class="muted">—</span>'}</td>
        <td>${esc(a.sol)}</td></tr>`;}).join('')}
     </tbody></table></div>`;
  /* Catorce tarjetas abiertas hacían una página de scroll interminable y
     repetían lo que ya se lee en el formulador al elegir el preset. Ahora
     van plegadas, como las discrepancias. */
  const fichas=`<div class="card"><h2>El criterio de cada autor, uno a uno</h2>
    <p class="hint" style="margin:0 0 10px">Lo mismo que aparece debajo del preset cuando lo aplicas, aquí junto para poder leerlo seguido.</p>
    ${METODOS.map(m=>{
    const pdfBase=METODO_PDF[m.autor];
    const pag=m.pag?(m.autor==='Angelo Corvitto'?paginaCorvitto(m.pag):m.pag):null;
    const pdf=pdfBase?pdfBase+(pag?'#page='+pag:''):null;
    return `<details class="ficha-c lectura"><summary><span class="tema-tag">${esc(m.familia)}</span><b>${esc(m.autor)}: ${esc(m.n)}</b><span>${esc(m.obra)}</span></summary>
      <div class="cuerpo">
        <p><b>Qué propone.</b> ${esc(m.propone)}</p>
        <p><b>Por qué.</b> ${esc(m.porque)}</p>
        ${m.ojo?`<p><b>Ojo:</b> ${esc(m.ojo)}</p>`:''}
        <p class="cita">${esc(m.fuente)}${m.anio?' ('+m.anio+')':''}${pdf?` · <a href="${esc(pdf)}" target="_blank" rel="noopener">abrir el PDF${pag?' en la pág. '+m.pag:''}</a>`:''}
          · <button class="btn xs" data-action="metodo-go" data-id="${m.id}">Aplicar en el formulador</button></p>
      </div></details>`;}).join('')}
    </div>`;

  const discr=`<div class="card"><h2>Dónde discrepan las fuentes</h2>
     <p class="hint" style="margin:0 0 10px">Los nueve puntos en los que el material cargado no dice lo mismo. Cada uno trae qué dice cada fuente, por qué lo dice, qué consecuencia tiene en la receta y qué hace este programa. Donde hay que elegir una, se dice cuál y por qué.</p>
     ${DISCREPANCIAS.map(d=>`<details class="ficha-c lectura"><summary><b>${esc(d.t)}</b><span>${d.quien.length} fuentes</span></summary>
       <div class="cuerpo">
         <table class="t" style="margin:0 0 8px"><tbody>${d.quien.map(([a,v])=>`<tr><td style="width:38%"><b>${esc(a)}</b></td><td>${esc(v)}</td></tr>`).join('')}</tbody></table>
         <p><b>Por qué no coinciden.</b> ${esc(d.porque)}</p>
         <p><b>Qué cambia en la receta.</b> ${esc(d.consecuencia)}</p>
         <p class="cita">Qué hace el programa: ${esc(d.sistema)}</p>
       </div></details>`).join('')}
    </div>`;

  return `<div class="card"><h2>Qué propone cada autor</h2>
      <p class="hint" style="margin:0 0 10px">Los mismos criterios que puedes aplicar como preset en el formulador, aquí puestos a comparar. Donde hay un guion, ese autor no da esa cifra.</p>
      ${tabla}</div>
    ${discr}
    ${escala}
    ${azuc}
    ${ingr}
    ${aroma}
    ${avisoPAC}
    ${fichas}`;
}


/* =====================================================================
   EL CURSO
   ---------------------------------------------------------------------
   Las mismas fichas de la Biblioteca, puestas en el orden en que tienen
   sentido para quien empieza de cero. Cada módulo agrupa lo que todas las
   fuentes dicen sobre esa etapa, así que se puede leer seguido y comparar
   a los autores sobre el mismo asunto.
   'match' empareja por [fuente, tema]; 'titulos' trae fichas sueltas que
   pedagógicamente van antes que su tema.
   ===================================================================== */
const CURSO=[
 {n:'Empezar de cero', d:'Qué es un helado y por qué es difícil hacerlo bien.',
  match:[['Albert Roca','Fundamentos'],['Aromitalia','Fundamentos'],['Gelatología','Prefacio e introducción'],['Gelatología','Helado para todos']],
  titulos:['Qué es un helado','Las dos familias','Cualidades organolépticas']},
 {n:'Los ingredientes', d:'Qué aporta cada cosa que entra en la mezcla.',
  match:[['Albert Roca','Ingredientes'],['Albert Roca','Edulcorantes'],['Máster EPGB','Edulcorantes'],['Gelatología','Estudio de productos'],['Gelatología','Química de ingredientes']]},
 {n:'El equilibrio y los números', d:'Agua y sólidos, azúcares, PAC y POD. El corazón del oficio.',
  match:[['Máster EPGB','Formulación'],['Gelatología','La estructura del helado'],['Aromitalia','Formulación'],['Corvitto','Formulación'],['Curso SG','Formulación'],['Albert Roca','Formulación']]},
 {n:'El proceso', d:'Del mix a la vitrina: pasteurizar, madurar, mantecar, conservar.',
  match:[['Albert Roca','Proceso'],['Aromitalia','Proceso'],['Máster EPGB','Técnica'],['Gelatología','Ciclo de producción y venta']]},
 {n:'El laboratorio', d:'Las máquinas y cómo condicionan lo que puedes hacer.',
  match:[['Gelatología','El laboratorio y el equipo']]},
 {n:'Higiene y seguridad', d:'Lo que no se ve y es obligatorio saber.',
  match:[['Albert Roca','Higiene'],['Gelatología','Química y microbiología']]},
 {n:'Crear y sofisticar', d:'Infusiones, frutos secos, alcohol, aromas y helado de restaurante.',
  match:[['Albert Roca','El sabor'],['Máster EPGB','Técnica avanzada'],['Gelatología','Recetas especiales y helados'],['Escalera · Postres de restaurante','Técnica']]},
 {n:'Montar el negocio', d:'Antes de abrir, y cómo vender lo que haces.',
  match:[['Gelatología','Antes de abrir una heladería'],['Gelatología','Alguna sugerencia']]},
];
function cursoModulos(){
  const todas=teoriaUnificada();
  const usadas=new Set();
  const mods=CURSO.map((m,idx)=>{
    const pick=[];
    (m.titulos||[]).forEach(t=>{ const f=todas.find(x=>x.t===t&&!usadas.has(x)); if(f){usadas.add(f);pick.push(f);} });
    m.match.forEach(([src,tema])=>{
      todas.filter(f=>f.src===src&&f.tema===tema&&!usadas.has(f))
           .sort((a,b)=>(a.orden||99)-(b.orden||99))
           .forEach(f=>{usadas.add(f);pick.push(f);});
    });
    return {...m, i:idx+1, fichas:pick};
  });
  const sobran=todas.filter(f=>!usadas.has(f));
  if(sobran.length) mods.push({n:'Otros materiales', d:'Fichas que no encajan en un módulo concreto.', i:mods.length+1, fichas:sobran});
  return mods;
}
/* Se llamaba fichaHTML, igual que la ficha imprimible de una receta, y
   como esta se define despues pisaba a aquella: el boton de imprimir la
   receta llamaba a esta sin querer y fallaba. Renombrada. */
function fichaTeoriaHTML(f,abierta){
  return `<details class="ficha-c lectura"${abierta?' open':''}><summary><span class="tema-tag">${esc(f.src)}</span><b>${esc(tituloFicha(f))}</b><span>${esc(f.a)}</span></summary>
    <div class="cuerpo">${f.p.map((p,j)=>`<p class="${j===0?'b':''}">${esc(p)}</p>`).join('')}
    <p class="cita">${esc(f.cita)}${f.pag&&(f.pdf||f.src==='Gelatología')?` · <a href="${esc(f.pdf||GELATO_PDF)}#page=${f.pag}" target="_blank" rel="noopener">abrir el PDF en esta página</a>`:(f.pdf?` · <a href="${esc(f.pdf)}" target="_blank" rel="noopener">abrir el PDF</a>`:'')}</p></div></details>`;
}

/* Dentro de un módulo, parte las fichas en secciones. Usa el capítulo del
   libro cuando lo hay, y si no la fuente. Sin esto un módulo como "Los
   ingredientes" sería una lista de cien fichas seguidas. */

/* --------------------------------------------------------------------
   Arreglo de títulos de Gelatología.
   42 fichas del libro comparten título con otra ("Vainas",
   "Introducción"...). A esas se les añade el capítulo para poder
   distinguirlas. No se toca el texto original: sólo la etiqueta con la
   que se navegan.
   Las doce fichas tituladas "Gorra" (PAC -> CAP -> gorra, cosa de la
   traducción automática) no eran texto sino restos de tablas que la
   conversión deshizo. Se quitaron del libro el 23 de noviembre de 2026
   en vez de seguir maquillándolas: están en el PDF, que es donde se
   leen bien.
   -------------------------------------------------------------------- */
let _dupCache=null;
function titulosDuplicados(){
  if(_dupCache) return _dupCache;
  const c={}; teoriaUnificada().forEach(f=>{const t=(f.t||'').trim();c[t]=(c[t]||0)+1;});
  _dupCache=new Set(Object.keys(c).filter(k=>c[k]>1));
  return _dupCache;
}
function tituloFicha(f){
  const t=(f.t||'').trim();
  if(titulosDuplicados().has(t)&&f.grupo&&f.grupo!==t) return t+' — '+f.grupo;
  return t;
}

function seccionesHTML(fichas){
  const orden=[], mapa=new Map();
  const ord=fichas.slice();
  ord.forEach(f=>{ const k=f.grupo||f.src;
    if(!mapa.has(k)){mapa.set(k,[]);orden.push(k);} mapa.get(k).push(f); });
  if(orden.length<2) return ord.map(f=>fichaTeoriaHTML(f,false)).join('');
  return orden.map(k=>`<div class="seccion">
      <h4 class="sec-tit">${esc(k)} <span>${mapa.get(k).length}</span></h4>
      <div class="sec-fichas">${mapa.get(k).map(f=>fichaTeoriaHTML(f,false)).join('')}</div>
    </div>`).join('');
}


/* =====================================================================
   ÍNDICE DE FÓRMULAS
   ---------------------------------------------------------------------
   Buscador de las fórmulas de los dos libros comerciales. Guarda solo el
   nombre, la familia y la página: la fórmula se lee en el PDF, que se abre
   justo donde está. No se copian aquí sus recetas a propósito; para eso
   están los libros. Lo de Corvitto sale de su propio índice de fórmulas
   (págs. 414-415); lo de Gelatología, de las fichas ya cargadas.
   'pag' es la página impresa del libro. En el PDF de Corvitto cada imagen
   es un pliego de dos páginas, de ahí la conversión de paginaCorvitto().
   ===================================================================== */
const FORMULAS_CORVITTO=[
 ['Cremas blancas','crema blanca',148],['Cremas blancas','nata',150],
 ['Cremas blancas','stracciatella',150],['Cremas blancas','vainilla blanca',150],
 ['Cremas blancas','nata con piñones, almendras o nueces caramelizadas',151],
 ['Cremas blancas','tutti frutti',151],['Cremas blancas','arroz con leche',152],
 ['Cremas blancas','leche merengada',152],['Cremas blancas','canela',154],
 ['Cremas blancas','café',156],
 ['Cremas de yogur','crema de yogur',166],['Cremas de yogur','crema de yogur con fruta',168],
 ['Cremas de yema de huevo','crema de yema de huevo',178],
 ['Cremas de yema de huevo','mantecado o biscuit',180],
 ['Cremas de yema de huevo','vainilla',180],
 ['Cremas de yema de huevo','crema catalana',180],
 ['Cremas de yema de huevo','caramelo toffee',180],
 ['Sorbetes de frutas','sorbete de limón',194],
 ['Sorbetes de frutas','sorbete de mandarina o naranja',196],
 ['Sorbetes de frutas','sorbete de mezcla de cítricos',198],
 ['Sorbetes de frutas','sorbete de frambuesas',202],
 ['Sorbetes de frutas','sorbete de plátanos',204],
 ['Sorbetes de frutas','sorbete de sandía',206],
 ['Sorbetes de frutas','sorbete de albaricoques y fruta de la pasión',208],
 ['Sorbetes de frutas','sorbetes de fruta a partir de un almíbar previamente preparado',210],
 ['Cremas de frutas','crema de limón',220],
 ['Cremas de frutas','crema de cocktail de cítricos',224],
 ['Cremas de frutas','crema de fresas',226],
 ['Cremas de frutas','crema de plátanos',228],
 ['Cremas de frutas','crema de frutas a partir de un mix previamente preparado',230],
 ['Cremas de chocolate','crema de chocolate con cacao seco en polvo',248],
 ['Cremas de chocolate','crema de chocolate con cobertura negra al 70%',252],
 ['Cremas de chocolate','crema de chocolate con cobertura de leche',256],
 ['Cremas de chocolate','chocolate con café',258],
 ['Cremas de chocolate','chocolate con infusión de tés o hierbas aromáticas',258],
 ['Cremas de chocolate','chocolate con pimienta de Sechuan',259],
 ['Cremas de chocolate','chocolate con mandarina',259],
 ['Cremas de chocolate','chocolate con menta',259],
 ['Cremas de chocolate','crema de chocolate blanco',262],
 ['Cremas de chocolate','chocolate blanco con vainilla de Tahití',264],
 ['Cremas de chocolate','chocolate blanco con pimienta',264],
 ['Cremas de chocolate','chocolate blanco con regaliz',264],
 ['Cremas de frutos secos','crema de avellana',274],
 ['Cremas de frutos secos','crema de turrón',276],
 ['Cremas de frutos secos','con frutos secos enteros: pistacho',278],
 ['Cremas de frutos secos','con frutos secos enteros: avellana',278],
 ['Cremas de frutos secos','con frutos secos enteros: turrón',278],
 ['Cremas de frutos secos','con frutos secos enteros: nuez',279],
 ['Cremas de frutos secos','con frutos secos enteros: cacahuete',279],
 ['Cremas de frutos secos','con frutos secos enteros: piñones',279],
 ['Cremas de tés, especias y hierbas','crema de té',286],
 ['Cremas de tés, especias y hierbas','crema de especias',290],
 ['Cremas de tés, especias y hierbas','crema de hojas frescas',292],
 ['Cremas de tés, especias y hierbas','crema de hojas secas',294],
 ['Cremas de tés, especias y hierbas','crema de pétalos de rosas',296],
 ['Sorbetes de tés, especias y hierbas','sorbete de té',306],
 ['Sorbetes de tés, especias y hierbas','sorbete de cardamomo',308],
 ['Sorbetes de tés, especias y hierbas','sorbete de albahaca',310],
 ['Cremas saladas','crema de queso roquefort',320],
 ['Cremas saladas','crema de foie gras mi-cuit',322],
 ['Cremas saladas','crema de gambas',324],
 ['Cremas saladas','crema de setas',326],
 ['Cremas saladas','crema de erizos de mar',328],
 ['Sorbetes salados','sorbete de tomate',336],
 ['Sorbetes salados','sorbete de zanahoria',339],
 ['Cremas de licor','crema blanca de whisky',362],
 ['Cremas de licor','crema de yemas con armagnac y ciruelas secas maceradas',364],
 ['Cremas de licor','vino dulce con crema mixta',366],
 ['Sorbetes de licor','sorbete de vino de hielo',372],
 ['Sorbetes de licor','sorbete de licor de frutas',374],
 ['Sorbetes de licor','sorbete de marc de champagne',376],
 ['Sorbetes al cava','sorbete de mandarina al cava',382],
 ['Sorbetes al cava','sorbete de piña al cava',385],
 ['Sorbetes al cava','sorbete de fresas al cava',386],
 ['Dietéticos','sorbete dietético de fresas',392],
 ['Dietéticos','crema dietética de yogur',393],
];
/* El PDF de Corvitto es un pliego por imagen: la pág. 148 del libro cae en
   la 73 del PDF. */
function paginaCorvitto(p){ return Math.floor(p/2) - 1; }

const RE_FORMULA=/^(crema|cremas|sorbete|sorbetes|helado|helados|granizado|gelato|mantecado|biscuit|semifr[ií]o)\b/i;
function formulasGelatologia(){
  return teoriaUnificada()
    .filter(f=>f.src==='Gelatología' && RE_FORMULA.test((f.t||'').trim()))
    .map(f=>({fam:f.grupo||f.tema, n:f.t.trim(), pag:f.pag, pdf:GELATO_PDF, libro:'Gelatología'}));
}
function indiceFormulas(){
  const c=FORMULAS_CORVITTO.map(([fam,n,pag])=>({fam,n,pag,
     pdf:METODO_PDF['Angelo Corvitto'], pdfPag:paginaCorvitto(pag), libro:'Corvitto'}));
  const g=formulasGelatologia().map(x=>({...x, pdfPag:x.pag}));
  return c.concat(g);
}
function bibFormulas(){
  const q=(ui.formQ||'').toLowerCase();
  const libro=ui.formLibro||'';
  const todas=indiceFormulas();
  const list=todas.filter(f=>(!libro||f.libro===libro)&&(!q||f.n.toLowerCase().includes(q)||(f.fam||'').toLowerCase().includes(q)));
  const libros=[...new Set(todas.map(f=>f.libro))];
  const fams=[]; const porFam=new Map();
  list.forEach(f=>{ const k=f.libro+' · '+(f.fam||'—');
    if(!porFam.has(k)){porFam.set(k,[]);fams.push(k);} porFam.get(k).push(f); });
  return `<div class="curso-intro">
      <h2>Índice de fórmulas</h2>
      <p>Las ${todas.length} fórmulas de los dos libros, buscables por nombre. Aquí solo está el nombre y la página: al pulsar se abre el PDF justo donde está la fórmula, para leerla en el original.</p>
    </div>
    <div class="filters"><input placeholder="Buscar fórmula…" id="formQ" value="${esc(ui.formQ||'')}" style="min-width:240px">
      <select id="formLibro"><option value="">Los dos libros</option>${libros.map(l=>`<option ${libro===l?'selected':''}>${esc(l)}</option>`).join('')}</select>
      <span class="small muted">${list.length} de ${todas.length}</span></div>
    ${fams.length?fams.map(k=>`<div class="seccion">
       <h4 class="sec-tit">${esc(k)} <span>${porFam.get(k).length}</span></h4>
       <div class="form-lista">${porFam.get(k).map(f=>`<a class="form-item" href="${esc(f.pdf)}#page=${f.pdfPag}" target="_blank" rel="noopener">
          <span class="form-n">${esc(f.n)}</span><span class="form-p">p. ${f.pag}</span></a>`).join('')}</div>
     </div>`).join(''):'<div class="empty">Sin resultados.</div>'}`;
}

/* El curso y el buscador son la misma lista de fichas vista de dos
   maneras, así que viven en la misma pestaña. Sin nada escrito y sin
   filtro se ven los ocho módulos en orden; en cuanto buscas o filtras,
   los módulos dejan sitio a los resultados. Antes eran dos pestañas con
   las mismas fichas dentro. */
/* =====================================================================
   CAPA 4 · LAS CINCO LEYES, AL FRENTE DEL CURSO
   ---------------------------------------------------------------------
   Los cuarenta y cinco temas desarrollados se reducen a cinco
   principios; todo lo demas se deduce de ahi. Van aqui arriba porque son
   el destino de los "por que" del formulador: cada aviso lleva al lugar
   que lo explica, en vez de dejar al usuario buscandolo. Eso es lo que
   convierte una biblioteca en ayuda.
   ===================================================================== */
const LEYES=[
 {id:'s-ley1',n:'La tensión ST ↔ PAC',
  d:'El azúcar aporta a los dos a la vez: si subís azúcar para subir sólidos, subís el PAC y el helado queda blando. La salida son los sólidos con PAC = 0 — grasa, proteína, fibra, maltodextrina. Y POD y PAC son escalas independientes: solo la sacarosa tiene las dos en 100, y esa divergencia es la herramienta.'},
 {id:'s-ley2',n:'La ventana, no el punto',
  d:'Lo que define una buena receta no es que se espatule a −12 °C, sino el ancho del rango en que se espatula bien. Cuatro grados es inoperable; siete perdona la puerta abierta y el verano. Y una heladería tiene UNA temperatura de vitrina y veinte recetas: no se formula una receta, se formula una familia que comparta esa temperatura.'},
 {id:'s-ley3',n:'El proceso pesa 80 %; la fórmula, 20 %',
  d:'Para lo que más importa —el tamaño del cristal— la fórmula es minoría. Mantecar rápido, abatir inmediato y cero choque térmico pesan más que cualquier ajuste de números. La fórmula compra tiempo; el proceso es lo que evita el daño. Por eso, antes de corregir números, hay que preguntar por el proceso.'},
 {id:'s-ley4',n:'El proceso tiene que coincidir con el ingrediente',
  d:'Un ingrediente que no alcanza su temperatura no hace nada, y la planilla sigue dando bien: es el error invisible. Garrofín y cacao piden 82 °C, la carragenina 80, la yema 82-85 y ni uno más. Y homogeneización + emulsionante + maduración son un sistema de tres piezas: ninguna funciona sola.'},
 {id:'s-ley5',n:'La deriva: hay recetas que se mueven solas',
  d:'Una receta balanceada no queda balanceada para siempre. La lactasa sin desactivar sube el PAC día a día; el ácido invierte la sacarosa y ablanda el sorbete en semanas; el variegato migra por ósmosis. Más la recristalización y la oxidación, que degradan sin cambiar ningún número.'},
 {id:'s-que',n:'Qué es un helado',
  d:'Una espuma parcialmente congelada: cristales de hielo, solución no congelada (la cremosidad), glóbulos de grasa coalescidos (que sostienen la espuma) y aire. La calidad es el equilibrio entre las cuatro. Y ST es un parámetro de resultado, no de control: no se agrega ST, se agrega azúcar, grasa, leche en polvo o fruta.'},
 {id:'s-neutro',n:'Estabilizante ≠ Emulsionante',
  d:'Los neutros comerciales llevan los dos en un solo polvo —el de cremas trae 68 % de mono/diglicéridos y el de sorbetes 2 %—, y de ahí viene la confusión. El estabilizante espesa la fase no congelada y frena la recristalización; el emulsionante desplaza la proteína del glóbulo de grasa para que pueda coalescer. Desestabiliza: para eso existe. Escala con la grasa, y en un sorbete no sirve de nada.'},
 {id:'s-diag',n:'Los cuatro modos de falla',
  d:'Duro, blando, gomoso y pastoso se reportan los cuatro como «no se espatula bien» —y la corrección es opuesta en cada caso. Con un solo eje, gomoso y pastoso son invisibles: pueden marcar una dureza perfectamente normal. Y el PAC hay que verlo por origen: un helado con licor que no cuaja no se arregla bajando azúcar.'}
];
function leyesHTML(){
  const abierta=ui.leyAbierta;
  return `<div class="leyes">
    <div class="leyes-hd"><h2>Las ocho claves</h2>
      <p>Los fundamentos destilados. Todo lo demás se deduce de acá — y es adonde llevan los «por qué» del formulador.</p></div>
    ${LEYES.map((L,i)=>`<div class="ley${abierta===L.id?' on':''}" id="${L.id}">
      <button data-action="ley" data-id="${L.id}"><u>${i<5?i+1:'·'}</u><b>${esc(L.n)}</b><s>${abierta===L.id?'−':'+'}</s></button>
      ${abierta===L.id?`<p>${esc(L.d)}</p>`:''}
    </div>`).join('')}
    <p class="leyes-pie">El curso entero, con laboratorios interactivos, está en
      <a href="biblioteca/Formulacion_interactiva.html" target="_blank">Formulación interactiva</a>.</p>
  </div>`;
}
/* Llega desde cualquier "por que" del formulador: abre la biblioteca en
   la ley que explica ese aviso, desplegada y resaltada. */
function abrirTeoria(sec){
  ui.bibTab='teoria'; ui.teoTab='curso'; ui.leyAbierta=sec||'s-que';
  ui.bibQ=''; ui.bibSrc=null; ui.bibTema=null; ui.bibAutor=null;
  go('biblio');
  setTimeout(()=>{const e=document.getElementById(ui.leyAbierta);
    if(e){e.scrollIntoView({behavior:'smooth',block:'center'});
      e.classList.add('flash');setTimeout(()=>e.classList.remove('flash'),1600);}},80);
}

function bibCurso(){
  const mods=cursoModulos();
  const abierto=ui.cursoMod==null?0:ui.cursoMod;
  const total=mods.reduce((a,m)=>a+m.fichas.length,0);
  const filtrando=!!((ui.bibQ||'').trim()||ui.bibSrc||ui.bibTema||ui.bibAutor);
  if(filtrando) return bibBuscador(total)+bibResultados();
  return bibBuscador(total)+leyesHTML()+`<div class="curso-intro">
      <h2>El curso, de cero a vitrina</h2>
      <p>Las ${total} fichas de la biblioteca ordenadas como un curso. Empieza por el módulo 1 y sigue en orden: cada uno supone lo aprendido en el anterior. Dentro de cada módulo verás qué dice cada autor sobre el mismo asunto, así que puedes comparar enfoques sin salir del tema.</p>
    </div>
    <div class="curso">${mods.map((m,i)=>`
      <section class="modulo${i===abierto?' on':''}">
        <button class="mod-cab" data-action="curso-mod" data-i="${i}">
          <span class="mod-num">${m.i}</span>
          <span class="mod-txt"><b>${esc(m.n)}</b><em>${esc(m.d)}</em></span>
          <span class="mod-n">${m.fichas.length} fichas</span>
        </button>
        ${i===abierto?`<div class="mod-cuerpo">${m.fichas.length?seccionesHTML(m.fichas):'<p class="muted">Sin fichas.</p>'}</div>`:''}
      </section>`).join('')}</div>`;
}

/* Las fichas que pasan el filtro de arriba. Una sola ficha, la de
   fichaHTML, para el curso y para el buscador: antes había dos markups
   distintos para la misma cosa. */
function teoriaFiltrada(){
  const q=(ui.bibQ||'').toLowerCase().trim();
  return teoriaUnificada()
    .filter(f=>!ui.bibSrc||f.src===ui.bibSrc)
    .filter(f=>(!ui.bibTema||f.tema===ui.bibTema)&&(!ui.bibAutor||f.a===ui.bibAutor)
      &&(!q||f.t.toLowerCase().includes(q)||f.p.join(' ').toLowerCase().includes(q)));
}
function bibBuscador(total){
  const TODAS=teoriaUnificada();
  const fuentes=[...new Set(TODAS.map(f=>f.src))];
  const base=TODAS.filter(f=>!ui.bibSrc||f.src===ui.bibSrc);
  const temas=[...new Set(base.map(f=>f.tema))];
  const autores=[...new Set(base.map(f=>f.a))];
  const n=teoriaFiltrada().length;
  const filtrando=!!((ui.bibQ||'').trim()||ui.bibSrc||ui.bibTema||ui.bibAutor);
  return `<div class="filters"><input placeholder="Buscar en las ${total} fichas…" id="bibQ" value="${esc(ui.bibQ||'')}" style="min-width:230px">
    <select id="bibSrc"><option value="">Todas las fuentes</option>${fuentes.map(s=>`<option ${ui.bibSrc===s?'selected':''}>${esc(s)}</option>`).join('')}</select>
    <select id="bibTema"><option value="">Todos los temas</option>${temas.map(t=>`<option ${ui.bibTema===t?'selected':''}>${esc(t)}</option>`).join('')}</select>
    <select id="bibAutor"><option value="">Todos los autores</option>${autores.map(a=>`<option ${ui.bibAutor===a?'selected':''}>${esc(a)}</option>`).join('')}</select>
    ${filtrando?`<button class="btn xs sec" data-action="bib-limpiar">Ver el curso entero</button><span class="small muted">${n} de ${base.length} fichas</span>`
               :`<span class="small muted">o déjalo vacío y lee el curso en orden</span>`}</div>`;
}
function bibResultados(){
  const list=teoriaFiltrada();
  return list.length?`<div class="fichas">${list.map(f=>fichaTeoriaHTML(f,false)).join('')}</div>`
                    :'<div class="empty">Sin resultados.</div>';
}
function bibRecetas(){
  /* Recalcular aquí y no solo al cargar: los identificadores de ingrediente
     se resuelven durante el uso, así que una receta puede volverse calculable
     después del arranque. Si se mira el valor guardado, la etiqueta miente. */
  BIBLIO_RECETAS.forEach(r=>{ r.calc = !!(r.ings && r.ings.length && r.ings.every(i=>i && i.id)); });

  const q=(ui.bibRQ||'').toLowerCase();
  const autores=[...new Set(BIBLIO_RECETAS.map(r=>r.autor))];
  const list=BIBLIO_RECETAS.filter(r=>(!ui.bibAutorR||r.autor===ui.bibAutorR)&&(!q||r.n.toLowerCase().includes(q)));
  return `<div class="filters"><input placeholder="Buscar receta…" id="bibRQ" value="${esc(ui.bibRQ||'')}" style="min-width:230px">
    <select id="bibAutorR"><option value="">Todos los autores</option>${autores.map(a=>`<option ${ui.bibAutorR===a?'selected':''}>${esc(a)}</option>`).join('')}</select>
    <span class="small muted">${list.length} de ${BIBLIO_RECETAS.length} · ${BIBLIO_RECETAS.filter(x=>x.calc).length} calculables: ábrelas, guárdalas, ponlas en vitrina o manda el lote a producción</span></div>
   <div class="fichas">${list.map((r,i)=>{const idx=BIBLIO_RECETAS.indexOf(r);const tot=r.ings.reduce((s,x)=>s+x.g,0);
     // Los números y el perfil solo se calculan al desplegar la ficha, no antes.
     let bloque='';
     if(r.calc){
       const rec=bibToRecipe(idx);
       if(rec){const c=compute(rec.items,rec.type);const sen=sensory(rec,c);const T=TYPES[rec.type];
         const rgP=pacRangeFor(rec.type,rec.temp);
         const cel=(n,v,rg,cero)=>`<div><span>${n}</span><b class="${rg&&statusFor(v,rg)!=='ok'?'warnv':''}">${cero?fmt0(v):fmt(v)}</b>${rg?`<small>${rg[0]}–${rg[1]}</small>`:'<small>&nbsp;</small>'}</div>`;
         bloque=`<div class="bib-num">
           <div class="bib-radar">${radarSVG(sen)}<div class="cap">Perfil en boca · la línea de color es esta receta, la verde punteada lo típico de ${esc(T.n.replace(/\s*\(.*\)/,'').toLowerCase())}</div></div>
           <div>
             <div class="rec-par">${cel('Grasa %',c.fat,T.fat)}${cel('Azúcar %',c.sugars,T.sugars)}${cel('Sólidos %',c.solids,T.solids)}${cel('PAC',c.pac,rgP,1)}${cel('POD',c.pod,T.pod,1)}<div><span>Coste</span><b>${money(c.costKg)}</b><small>por kg</small></div></div>
             <p class="small muted" style="margin:9px 0 0">Leída como <b>${esc(T.n.replace(/\s*\(.*\)/,''))}</b> y normalizada a 1000 g de mezcla${r.cob<0.999?`; ${fmt0((1-r.cob)*100)} % del peso no tiene equivalencia y no entra en el cálculo`:''}.</p>
           </div></div>`;}
     }
     return `<details class="ficha-c"><summary><span class="tema-tag" style="${r.calc?'background:var(--green-soft);color:var(--green)':''}">${r.calc?'calculable':'solo consulta'}</span><b>${esc(r.n)}</b><span>${esc(r.autor)} · ${r.ings.length} ingredientes · ${fmt0(tot)} g</span></summary>
      <div class="cuerpo"><table class="t"><tbody>${r.ings.map(x=>`<tr><td>${esc(x.n)}${x.id?'':' <span class="small muted">(sin equivalencia)</span>'}</td><td class="num">${fmt(x.g)} g</td><td class="num small muted">${fmt(x.g/tot*100)} %</td></tr>`).join('')}</tbody></table>
      ${bloque}
      ${(r.proc&&r.proc.length)?`<p style="margin-top:8px"><b>Proceso</b></p><ol style="margin:0;padding-left:18px">${r.proc.map(p=>`<li>${esc(p)}</li>`).join('')}</ol>`:''}
      <div class="bib-acts">${r.calc?`<button class="btn sm" data-action="bib-open" data-i="${idx}">Abrir en el formulador</button>
        <button class="btn sm sec" data-action="bib-save" data-i="${idx}">💾 Guardar en mis recetas</button>
        <button class="btn sm sec" data-action="bib-vitrina" data-i="${idx}">🍦 Poner en vitrina</button>
        <button class="btn sm sec" data-action="bib-prod" data-i="${idx}">🏭 Planificar producción</button>`:''}<span class="small muted" style="align-self:center">${esc(r.fuente)}</span></div></div></details>`;}).join('')}</div>`;
}
function bibHerramientas(){
  const st=ui.brix||{modo:'falta',brixJugo:9,brixTabla:13,cantidad:1000};
  const r=corrigeFruta(st);
  return `<div class="brix-wrap">
    <div class="card"><h2>Corrección de fruta con refractómetro</h2>
      <p class="small muted" style="margin:0 0 10px">Mide el jugo con el refractómetro y compáralo con el valor de la tabla merceológica. Si falta azúcar se añade azúcar; si sobra, agua. Método de la cruz, como en el curso.</p>
      <div class="frow">
        <div class="field"><label>Brix medido en el jugo</label><input type="number" step="0.5" data-brix="brixJugo" value="${st.brixJugo}"></div>
        <div class="field"><label>Brix de tabla (fruta)</label><input type="number" step="0.5" data-brix="brixTabla" value="${st.brixTabla}"></div>
        <div class="field"><label>Cantidad a corregir (g)</label><input type="number" step="50" data-brix="cantidad" value="${st.cantidad}"></div>
      </div>
      <div class="calc-out">${r.msg}</div>
      <p class="small muted" style="margin-top:9px">Valores de referencia: ${BRIX_TABLA.map(([n,b])=>`${n} ${b}`).join(' · ')}</p>
    </div>
    <div class="card"><h2>PAC según la temperatura de servicio</h2>
      <p class="small muted" style="margin:0 0 10px">Tabla del curso. El PAC de la fórmula debe caer en la banda de la temperatura a la que vas a servir.</p>
      <table class="t pac-tab"><thead><tr><th>Temperatura</th><th class="num">PAC</th><th>Uso habitual</th></tr></thead><tbody>
      ${[[-10,'Vitrina templada, consumo inmediato'],[-11,'Vitrina estándar'],[-12,'Vitrina estándar'],[-13,'Vitrina fría'],[-14,'Vitrina fría'],[-15,'Local caluroso'],[-16,'Local caluroso'],[-17,'Tarrina para llevar'],[-18,'Congelador doméstico']]
        .map(([t,u])=>{const rg=pacRangeFor('crema',t);return `<tr><td class="mono">${t} °C</td><td class="num">${rg[0]}–${rg[1]}</td><td class="small muted">${u}</td></tr>`;}).join('')}
      </tbody></table></div>
    <div class="card"><h2>Equilibrio de referencia</h2>
      <p class="small muted" style="margin:0 0 6px">Esta tabla estaba aquí repetida: son los rangos de César Romero, que ya son la primera columna de la comparativa.</p>
      <p class="hint" style="margin:0">Míralos en <b>Métodos</b>, donde además están al lado de lo que publican Corvitto, Carpigiani, Cappellini, Albert Roca y el curso SG, y debajo las nueve discrepancias entre ellos.</p>
  </div>`;
}
/* Método de la cruz: cuánta azúcar o agua añadir para llevar la fruta al Brix de tabla */
function corrigeFruta(st){
  const j=+st.brixJugo||0, t=+st.brixTabla||0, q=+st.cantidad||0;
  if(!q)return {msg:'Indica la cantidad a corregir.'};
  if(Math.abs(j-t)<0.05)return {msg:`El jugo ya está en <b>${fmt(t,1)}</b> Brix: no hace falta corregir.`};
  if(j<t){
    const partesAz=t-j, partesJugo=100-t, tot=partesAz+partesJugo;
    const az=q*partesAz/tot, ju=q*partesJugo/tot;
    return {msg:`Falta azúcar. Para <b>${fmt0(q)}</b> g corregidos: <b>${fmt(ju,1)}</b> g de jugo y <b>${fmt(az,1)}</b> g de azúcar.`};
  }
  const partesAgua=j-t, partesJugo=t, tot=partesAgua+partesJugo;
  const ag=q*partesAgua/tot, ju=q*partesJugo/tot;
  return {msg:`Sobran sólidos. Para <b>${fmt0(q)}</b> g corregidos: <b>${fmt(ju,1)}</b> g de jugo y <b>${fmt(ag,1)}</b> g de agua.`};
}
/* Abrir una receta de la biblioteca en el formulador */
/* Convierte una ficha de la Biblioteca en una receta del programa, normalizada
   a 1000 g y con su familia deducida de los ingredientes. La usan igual el
   botón de abrir en el formulador, el gráfico de la ficha y los de guardar. */
function bibToRecipe(i){
  const r=BIBLIO_RECETAS[i];if(!r)return null;
  const tot=r.ings.reduce((s,x)=>s+x.g,0)||1000;
  const items=r.ings.filter(x=>x.id).map(x=>({id:x.id,g:Math.round(x.g/tot*1000*10)/10,fixed:false}));
  if(items.length<3)return null;
  const tiene=f=>items.some(it=>{const I=ing(it.id);return I&&f(I);});
  const lacteo=tiene(I=>I.role!=='estab'&&(I.role==='lacteo'||I.role==='proteina'||I.cat==='Lácteos'));
  const fruto=tiene(I=>I.cat==='Frutos secos');
  const choco=tiene(I=>I.cat==='Chocolate y cacao');
  const fruta=tiene(I=>I.cat==='Fruta');
  const vegetal=tiene(I=>I.cat==='Bebidas vegetales');
  const porNombre=/sorbete/i.test(r.n)?'sorbete':/paleta|polo/i.test(r.n)?'paleta':null;
  const tipo = porNombre && !fruto && !choco ? porNombre : fruto?'frutosecos' : choco?'chocolate' : (vegetal&&!lacteo)?'vegano'
    : lacteo?(tiene(I=>/yogur|queso|mascarpone/i.test(I.n))?'yogur':'crema')
    : fruta?'sorbete':'sorbete';
  const rec={id:null,name:r.n,type:tipo,notes:`${r.autor} · ${r.fuente}`,temp:TYPES[tipo].temp,items,extras:[],targets:{},enVitrina:false};
  initTargets(rec);rec.profile=Object.assign({},DEFAULT_PROFILE);
  return rec;
}
function abrirBiblio(i){
  const rec=bibToRecipe(i);
  if(!rec){toast('Esta receta no tiene suficientes equivalencias para calcularla.');return;}
  cur=rec;
  const sinEq=BIBLIO_RECETAS[i].ings.filter(x=>!x.id);
  ui.prev=null;ui.changes=[];ui.auto=false;
  go('formulador');
  toast(sinEq.length?`Abierta en modo manual. ${sinEq.length} ingrediente(s) sin equivalencia: ${sinEq.map(x=>x.n).join(', ')}`:'Abierta en modo manual para respetar la receta original.');
}
/* Guarda la ficha en «Recetas» y, si se pide, la deja lista en vitrina o en
   la pantalla de producción. Si ya estaba guardada no la duplica. */
function bibGuardar(i,destino){
  const rec=bibToRecipe(i);
  if(!rec){toast('Esta receta no tiene suficientes equivalencias para guardarla.');return;}
  let ex=S.recipes.find(x=>x.name===rec.name);
  let nueva=false;
  if(!ex){rec.id=uid();rec.createdAt=Date.now();S.recipes.push(rec);ex=rec;nueva=true;}
  if(destino==='vitrina')ex.enVitrina=true;
  save();
  if(destino==='prod'){ui.prodPre=ex.id;go('produccion');toast(`«${ex.name}» lista para planificar el lote.`);return;}
  if(destino==='vitrina'){go('vitrina');toast(`«${ex.name}» puesta en la vitrina.`);return;}
  ui.recOpen=ex.id;go('recetas');
  toast(nueva?`«${ex.name}» guardada en tus recetas.`:`«${ex.name}» ya estaba guardada.`);
}

/* =====================================================================
   FICHAS PROPIAS — las 15 recetas transcritas de las hojas de la escuela
   y del obrador. Se siembran solas la primera vez que se abre el programa.
   Si borras una, no vuelve: el programa recuerda cuáles ya ha sembrado.
   ===================================================================== */
const SEED_RECIPES=[]; /* 14 dic: el sistema viene vacío; sus 15 recetas están en mis_recetas_15.json (Recetas > ⬆ Importar) */
function sembrarRecetas(){
  S.sembradas=S.sembradas||[];
  let n=0;
  SEED_RECIPES.forEach(r=>{
    if(S.sembradas.includes(r.id))return;          // ya se sembró alguna vez
    if(S.recipes.some(x=>x.id===r.id))             // ya existe: solo se anota
      {S.sembradas.push(r.id);return;}
    const c=JSON.parse(JSON.stringify(r));
    if(!c.extras)c.extras=[];
    if(!c.targets||!Object.keys(c.targets).length){c.targets={};initTargets(c);}
    if(!c.profile)c.profile=Object.assign({},DEFAULT_PROFILE);
    if(!c.createdAt)c.createdAt=Date.now();
    S.recipes.push(c);S.sembradas.push(r.id);n++;
  });
  if(n)save();
  return n;
}

/* arranque */
sembrarRecetas();
go('panel');
