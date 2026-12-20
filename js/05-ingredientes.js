/* =====================================================================
   BASE DE DATOS DE INGREDIENTES
   Fuente principal: tabla "INGREDIENTES" del Máster de Heladería EPGB
   (planilla FORMULACION / HELADOS / RECETAS). Los marcados src:'e' son
   estimaciones propias (USDA, fichas técnicas, Corvitto) y se pueden editar.
   Columnas (% sobre peso):
     mgl materia grasa láctea | mgc grasa de cacao | mgo otras grasas | gel gelificante
     cas caseína | ser prot. séricas | pro otras proteínas | lac lactosa | azu azúcares
     pol polioles | cac torta de cacao | sol sólidos totales | agua
     pac poder anticongelante (sacarosa=100) | pod poder edulcorante (sacarosa=100)
     kcal por 100 g | alg alérgenos | precio €/kg orientativo | src fuente
   Roles: azucar, lacteo, liquido, fibra, proteina, estab, grasa, sabor
   ===================================================================== */
/* De dónde sale la composición de cada ingrediente */
const SRC_LABEL = {E:'EPGB', e:'est.', A:'Argenfoods', U:'Argenfoods+USDA', a:'Argenfoods est.', u:'propio'};
const ALG = {L:'Leche',H:'Huevo',FS:'Frutos de cáscara',C:'Cacahuetes',S:'Soja',G:'Gluten',SU:'Sulfitos',SE:'Sésamo'};
const ROLE_LABEL = {azucar:'Azúcar',lacteo:'Lácteo',liquido:'Líquido base',fibra:'Fibra / sólidos',proteina:'Proteína',estab:'Estabilizante',grasa:'Grasa',sabor:'Sabor',inclusion:'Inclusión / variegato'};
const ADJ_ROLES = ['azucar','lacteo','liquido','fibra'];
const K = ['id','n','cat','role','mgl','mgc','mgo','gel','cas','ser','pro','lac','azu','pol','cac','sol','agua','pac','pod','kcal','alg','price','src'];
const RAW = DATOS.ingredientes; /* filas de la tabla "ingredientes" de Supabase, en el orden de K */
const BASE_ING = RAW.map(r=>{const o={};K.forEach((k,i)=>o[k]=r[i]);o.alg=o.alg?o.alg.split(','):[];return o;});

/* =====================================================================
   TIPOS DE PRODUCTO — rangos de referencia (% sobre mezcla; PAC y POD
   por kg de mezcla, sacarosa = 100). Síntesis de Corvitto ("Los secretos
   del helado"), apuntes EPGB y Goff & Hartel. Temperatura base = vitrina.
   ===================================================================== */
const TYPES = {
  crema:    {n:'Helado de crema (base láctea)',ic:'🍦',fz:[70,78],fat:[6,12],msnf:[8,12],sugars:[18,24],solids:[35,42],pac:[281,300],pod:[150,200],temp:-12,locks:['fat','msnf','sugars','pac','pod'],stab:'neutro_cremas',stabPct:0.4,
            proc:['Mezclar en seco los sólidos (azúcares, leche en polvo, neutro).','Calentar la leche y la nata a 40 °C; añadir los sólidos en lluvia con túrmix.','Pasteurizar a 85 °C (o 65 °C durante 30 min).','Enfriar rápidamente a 4 °C (en menos de 1 hora).','Madurar 6–12 h a 4 °C para hidratar proteínas y estabilizantes.','Mantecar hasta −8/−10 °C de extracción.','Abatir a −18 °C en el núcleo antes de pasar a conservación.','Conservar a −18/−20 °C. Servir en vitrina a −11/−13 °C.']},
  chocolate:{n:'Helado de chocolate',ic:'🍫',fz:[62,74],fat:[8,13],msnf:[6,10],sugars:[18,24],solids:[38,46],pac:[281,300],pod:[170,220],temp:-12,locks:['fat','msnf','sugars','pac','pod'],stab:'neutro_cremas',stabPct:0.35,
            proc:['Mezclar en seco azúcares, leche en polvo, cacao y neutro.','Calentar la leche a 40 °C e incorporar los sólidos con túrmix.','Añadir el chocolate troceado a 50–55 °C y emulsionar bien.','Pasteurizar a 85 °C.','Enfriar rápidamente a 4 °C.','Madurar 12 h (el cacao necesita tiempo de hidratación).','Mantecar hasta −9/−10 °C. Abatir a −18 °C.','Servir en vitrina a −12/−13 °C.']},
  frutosecos:{n:'Helado de frutos secos',ic:'🌰',fz:[64,76],fat:[10,14],msnf:[7,10],sugars:[17,24],solids:[36,45],pac:[281,300],pod:[160,210],temp:-12,locks:['fat','msnf','sugars','pac','pod'],stab:'neutro_cremas',stabPct:0.4,
            proc:['Preparar la base blanca: sólidos en seco, leche y nata a 40 °C, sólidos en lluvia.','Pasteurizar a 85 °C y enfriar a 50 °C.','Incorporar la pasta de fruto seco a 50 °C y emulsionar con túrmix 2 minutos.','Enfriar a 4 °C y madurar 6–12 h.','Mantecar hasta −9 °C. Abatir a −18 °C.','Servir a −12 °C. La grasa del fruto seco aporta cuerpo: no superar el 14 % de grasa total.']},
  yogur:    {n:'Helado de yogur / queso',ic:'🥛',fz:[70,78],fat:[5,9],msnf:[9,13],sugars:[15,24],solids:[35,42],pac:[281,300],pod:[150,205],temp:-12,locks:['fat','msnf','sugars','pac','pod'],stab:'neutro_cremas',stabPct:0.4,
            proc:['Preparar y pasteurizar la base láctea (leche, nata, azúcares, leche en polvo, neutro) a 85 °C.','Enfriar a 4 °C.','Incorporar el yogur o el queso en frío (preservar acidez y cultivos).','Madurar 4–6 h.','Mantecar y abatir a −18 °C.']},
  sorbete:  {n:'Sorbete de fruta',ic:'🍓',fz:[70,78],fat:[0,1.5],msnf:[0,1],sugars:[25,30],solids:[30,38],pac:[281,300],pod:[180,255],temp:-12,locks:['sugars','solids','pac','pod'],stab:'neutro_sorbetes',stabPct:0.4,
            proc:['Preparar el jarabe: agua + azúcares + fibra + neutro mezclados en seco.','Calentar a 85 °C removiendo hasta disolver.','Enfriar rápidamente a 4 °C.','Añadir la fruta en frío (conserva aroma y color) y mezclar con túrmix.','Madurar 2–4 h a 4 °C.','Mantecar hasta −9/−10 °C. Abatir a −18 °C.','Servir a −11/−13 °C.']},
  citrico:  {n:'Sorbete cítrico',ic:'🍋',fz:[70,78],fat:[0,1],msnf:[0,1],sugars:[25,31],solids:[30,36],pac:[281,300],pod:[190,240],temp:-12,locks:['sugars','solids','pac','pod'],stab:'neutro_sorbetes',stabPct:0.45,
            proc:['Preparar el jarabe (agua, azúcares, fibra, neutro) a 85 °C.','Enfriar a 4 °C.','Añadir el zumo cítrico en frío. Rectificar acidez.','Madurar 2–4 h.','Mantecar y abatir a −18 °C.']},
  vegano:   {n:'Helado vegano (bebida vegetal)',ic:'🌱',fz:[66,78],fat:[6,12],msnf:[0,2],sugars:[18,24],solids:[35,42],pac:[281,300],pod:[160,210],temp:-12,locks:['fat','sugars','pac','pod'],stab:'neutro_cremas',stabPct:0.45,
            proc:['Mezclar en seco azúcares, fibra, proteína vegetal y neutro.','Calentar la bebida vegetal a 40 °C, añadir los sólidos en lluvia.','Añadir la grasa (coco / fruto seco) a 60 °C y emulsionar con túrmix.','Pasteurizar a 85 °C. Enfriar a 4 °C.','Madurar 6–12 h.','Mantecar y abatir a −18 °C.']},
  paleta:   {n:'Paleta / polo de fruta',ic:'🧊',fz:[80,90],fat:[0,1],msnf:[0,1],sugars:[20,30],solids:[24,32],pac:[401,420],pod:[160,245],temp:-18,locks:['sugars','pac','pod'],stab:'neutro_sorbetes',stabPct:0.3,
            proc:['Preparar el jarabe a 85 °C con agua, azúcares y neutro.','Enfriar a 4 °C y añadir la fruta.','Dosificar en moldes; congelar a −25/−30 °C 30–40 min; insertar palitos.','Desmoldar con agua tibia. Conservar a −18 °C.','Se consume a −18 °C: PAC moderado para que mantenga el palito.']},
};

/* Plantillas de partida (g por 1000 g; fijo = no lo toca el balanceador) */
const TEMPLATES = [
 {id:'fior',n:'Fior di latte (crema blanca)',type:'crema',ic:'🍦',items:[['leche',560,0],['nata35',185,0],['lpd',26,0],['prot_serica',4,0],['sacarosa',120,0],['dextrosa',55,0],['glucosa_38',16,0],['neutro_cremas',4,1]]},
 {id:'vainilla',n:'Vainilla con yema',type:'crema',ic:'🌼',items:[['leche',545,0],['nata35',175,0],['lpd',20,0],['prot_serica',12,0],['sacarosa',120,0],['dextrosa',55,0],['glucosa_38',16,0],['yema',30,1],['vainilla_vaina',3,1],['neutro_cremas',4,1]]},
 {id:'choco70',n:'Chocolate 70%',type:'chocolate',ic:'🍫',items:[['leche',600,0],['nata35',60,0],['lpd',35,0],['sacarosa',120,0],['dextrosa',50,0],['guanaja',110,1],['cacao22',15,1],['neutro_cremas',3.5,1]]},
 {id:'avellana',n:'Avellana',type:'frutosecos',ic:'🌰',items:[['leche',620,0],['nata35',80,0],['lpd',45,0],['sacarosa',130,0],['dextrosa',35,0],['glucosa_38',10,0],['pasta_avellana',80,1],['neutro_cremas',4,1]]},
 {id:'pistacho',n:'Pistacho',type:'frutosecos',ic:'🟢',items:[['leche',620,0],['nata35',70,0],['lpd',45,0],['sacarosa',130,0],['dextrosa',35,0],['glucosa_38',10,0],['pasta_pistacho',90,1],['sal',1,1],['neutro_cremas',4,1]]},
 {id:'dulce',n:'Dulce de leche',type:'crema',ic:'🍮',items:[['leche',520,0],['nata35',165,0],['sacarosa',45,0],['dextrosa',45,0],['dulce_leche',180,1],['neutro_cremas',4,1]]},
 {id:'yogur',n:'Yogur griego',type:'yogur',ic:'🥛',items:[['leche',300,0],['nata35',60,0],['lpd',40,0],['sacarosa',120,0],['dextrosa',30,0],['glucosa_38',10,0],['yogur_griego',430,1],['neutro_cremas',4,1]]},
 {id:'frambuesa',n:'Sorbete de frambuesa',type:'sorbete',ic:'🍓',items:[['agua',300,0],['sacarosa',170,0],['dextrosa',60,0],['glucosa_38',30,0],['inulina96',20,0],['pure_frambuesa',420,1],['limon_zumo',10,1],['neutro_sorbetes',4,1]]},
 {id:'mango',n:'Sorbete de mango',type:'sorbete',ic:'🥭',items:[['agua',330,0],['sacarosa',95,0],['dextrosa',55,0],['glucosa_38',30,0],['inulina96',25,0],['pure_mango',430,1],['limon_zumo',15,1],['neutro_sorbetes',4,1]]},
 {id:'limon',n:'Sorbete de limón',type:'citrico',ic:'🍋',items:[['agua',540,0],['sacarosa',180,0],['dextrosa',60,0],['glucosa_38',30,0],['inulina96',25,0],['limon_zumo',160,1],['piel_limon',5,1],['neutro_sorbetes',4.5,1]]},
 {id:'vegano_avellana',n:'Vegano de avellana',type:'vegano',ic:'🌱',items:[['beb_avellana',620,0],['sacarosa',120,0],['dextrosa',50,0],['inulina96',30,0],['maltodextrina',20,0],['prot_guisante',15,1],['pasta_avellana',90,1],['grasa_coco',30,1],['neutro_cremas',4.5,1]]},
 {id:'paleta_fresa',n:'Paleta de fresa',type:'paleta',ic:'🧊',items:[['agua',195,0],['sacarosa',105,0],['dextrosa',140,0],['glucosa_38',20,0],['fresa',500,1],['limon_zumo',15,1],['neutro_sorbetes',3,1]]},
];

/* Curva de congelación de soluciones de sacarosa (Leighton) — % sacarosa en la fase líquida → °C */
const SUCROSE_FP = [[0,0],[5,-0.3],[10,-0.6],[15,-0.98],[20,-1.47],[25,-2.0],[30,-2.67],[35,-3.5],[40,-4.45],[45,-5.7],[50,-7.26],[55,-9.3],[60,-11.9],[65,-15.6],[70,-20.5],[75,-27]];
