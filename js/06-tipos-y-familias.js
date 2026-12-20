/* =====================================================================
   CARÁCTER DE CADA FAMILIA DE HELADO
   Cada familia tiene su física, sus límites duros y sus defectos típicos.
   sensory: objetivo organoléptico (0–100) en los seis ejes de la rueda.
   limits : reglas duras propias de la familia (se evalúan sobre la mezcla).
   issues : defectos característicos con su causa y su corrección.
   ===================================================================== */
const SENSES=[
  {k:'cremosidad',n:'Cremosidad',d:'grasa, sólidos y finura del hielo'},
  {k:'dulzor',n:'Dulzor',d:'POD percibido en boca'},
  {k:'firmeza',n:'Firmeza',d:'resistencia a la espátula a la temperatura de servicio'},
  {k:'fundente',n:'Fundente',d:'rapidez con que se deshace en boca'},
  {k:'cuerpo',n:'Cuerpo',d:'densidad y peso; aire y sólidos'},
  {k:'intensidad',n:'Intensidad',d:'fuerza del sabor característico'},
];
const FAMILY={
 crema:{color:'#f6e7c8',color2:'#e8d2a4',
  key:'El equilibrio entre agua y sólidos lácteos. Es la familia más sensible a la lactosa.',
  sensory:{cremosidad:78,dulzor:52,firmeza:52,fundente:55,cuerpo:62,intensidad:36},
  limits:[
   {k:'lactosa',n:'Lactosa',test:c=>c.lactose,max:5,u:'%',why:'Por encima del 5 % la lactosa cristaliza y deja sin agua al resto de sólidos: textura arenosa (EPGB).'},
   {k:'agua',n:'Agua',test:c=>c.water,min:55,max:65,u:'%',why:'El equilibrio base de un helado de crema está entre 55 y 65 % de agua (EPGB).'},
   {k:'eslm',n:'ESLM',test:c=>c.msnf,min:8,max:12,u:'%',why:'Los sólidos lácteos dan cuerpo y retienen agua, pero en exceso aportan lactosa y sabor a leche en polvo.'},
   {k:'grasa',n:'Grasa',test:c=>c.fat,min:6,max:10,u:'%',why:'Menos de 6 % pierde untuosidad; más de 10 % desestabiliza en la mantecadora y tapa el aroma.'},
   {k:'prot',n:'Proteína láctea',test:c=>c.milkProt,min:3.2,max:3.8,u:'%',why:'Entre 3,2 y 3,8 % de proteína láctea para una emulsión correcta del mix (EPGB).'}],
  issues:[
   {n:'Arenoso con los días',r:c=>c.water>0&&c.lactose/c.water*100>11,s:'Textura con granos que se notan al fundir.',c:'Lactosa por encima del 11 % del agua.',f:'Cambiar leche en polvo por proteína sérica, caseinato o lácteos sin lactosa.'},
   {n:'Mantecoso o grumoso',r:c=>c.fat>10,s:'Granos de grasa que se pegan al paladar.',c:'Grasa alta con emulsionante excesivo o mantecado largo.',f:'Bajar la grasa hacia el 8 % y reducir el tiempo de mantecado.'},
   {n:'Hielo grueso y seco',r:c=>c.solids<34,s:'Cristales grandes, se deshace en agua.',c:'Sólidos totales por debajo del 34 %.',f:'Subir leche en polvo, inulina o maltodextrina sin tocar el dulzor.'},
   {n:'Gomoso o chicloso',r:(c,ov)=>ov>45,s:'Se estira, no se funde limpio.',c:'Overrun muy elevado o mala dosificación del neutro.',f:'Bajar el neutro a 0,3–0,4 % y reducir el aire batido.'},
   {n:'Grumoso',r:(c,ov)=>c.solids>42&&ov<22,s:'Grumos sueltos, textura irregular.',c:'Sólidos elevados con overrun bajo.',f:'Bajar sólidos o subir el aire incorporado.'},
   {n:'Sabor a cocido',s:'Sabe a leche hervida.',c:'La leche pasó de temperatura y las proteínas se desnaturalizaron.',f:'Pasteurizar a 85 °C sin superarlos y enfriar rápido.'}]},
 chocolate:{color:'#5c3222',color2:'#3b1f14',
  key:'El cacao magro absorbe agua y empuja la fórmula hacia la dureza. La grasa de cacao congela más dura que la láctea.',
  sensory:{cremosidad:70,dulzor:58,firmeza:58,fundente:50,cuerpo:78,intensidad:80},
  limits:[
   {k:'torta',n:'Cacao magro (torta)',test:c=>c.cocoa,min:3,max:8,u:'%',why:'Es la parte seca del cacao: da color y amargor, pero absorbe agua y endurece. Por encima del 8 % el helado queda terroso y seco.'},
   {k:'grasa',n:'Grasa total',test:c=>c.fat,min:8,max:13,u:'%',why:'La manteca de cacao es más dura que la láctea: cuenta doble en la sensación de firmeza.'},
   {k:'azucar',n:'Azúcares',test:c=>c.sugars,min:18,max:24,u:'%',why:'El chocolate ya trae su propio azúcar; sumado al de la receta se dispara con facilidad.'},
   {k:'solidos',n:'Sólidos totales',test:c=>c.solids,min:38,max:46,u:'%',why:'Es la familia con más sólidos: el cacao los aporta sin aportar agua.'}],
  issues:[
   {n:'Duro como una piedra',r:(c,ov,t,rg)=>c.pac<rg[0],s:'No se puede servir a −12 °C.',c:'Manteca de cacao y cacao magro suben la firmeza; el PAC se queda corto.',f:'Subir el PAC con dextrosa o azúcar invertido, 20–40 puntos por encima de un helado de crema.'},
   {n:'Seco y terroso',r:c=>c.cocoa>8,s:'Se deshace en polvo, resta jugosidad.',c:'Cacao en polvo por encima del 8 % de torta.',f:'Sustituir parte del cacao en polvo por cobertura, que aporta grasa y azúcar.'},
   {n:'Amargo y astringente',r:c=>c.sugars<18,s:'Raspa la lengua.',c:'Cobertura muy alta en cacao sin azúcar compensatorio.',f:'Subir ligeramente los azúcares o mezclar con una cobertura del 55–64 %.'},
   {n:'Pierde brillo en vitrina',s:'Superficie mate y agrietada.',c:'Grasa de cacao que recristaliza por oscilación térmica.',f:'Estabilizar la vitrina y añadir un punto de grasa láctea.'}]},
 frutosecos:{color:'#cdb98a',color2:'#a98f5f',
  key:'La pasta aporta casi dos tercios de su peso en grasa y resta poder anticongelante. Manda la pasta, no la leche.',
  sensory:{cremosidad:82,dulzor:50,firmeza:50,fundente:58,cuerpo:75,intensidad:82},
  limits:[
   {k:'pasta',n:'Pasta de fruto seco',test:(c,cur)=>pctOfRole(cur,'pasta'),min:7,max:13,u:'%',why:'Menos del 7 % no se percibe el sabor; más del 13 % satura de grasa y el helado se vuelve pesado y aceitoso.'},
   {k:'grasa',n:'Grasa total',test:c=>c.fat,min:10,max:14,u:'%',why:'Hay que contar la grasa de la pasta: una pasta pura aporta 60 g de grasa por cada 100 g.'},
   {k:'eslm',n:'ESLM',test:c=>c.msnf,min:7,max:10,u:'%',why:'Suficiente para dar estructura sin competir con el sabor del fruto seco.'}],
  issues:[
   {n:'Separa aceite',r:c=>c.fat>14,s:'Película grasa en la superficie.',c:'Grasa por encima del 14 % con emulsión insuficiente.',f:'Emulsionar la pasta a 50 °C con túrmix y revisar el neutro.'},
   {n:'Pesado y empalagoso',r:c=>c.solids>44,s:'Tapa el paladar, cuesta comer más de una bola.',c:'Demasiada pasta o demasiada nata encima de la pasta.',f:'Bajar la nata: la grasa ya viene del fruto seco.'},
   {n:'Sabor plano',r:c=>c.sugars>24,s:'Se nota la leche más que el pistacho.',c:'Pasta por debajo del 7 % o exceso de azúcar.',f:'Subir la pasta y añadir una pizca de sal para realzar.'},
   {n:'Rancio con el tiempo',s:'Sabor a cartón o a pintura.',c:'Oxidación de la grasa insaturada del fruto seco.',f:'Pasta fresca, envase cerrado y rotación rápida.'}]},
 yogur:{color:'#f7f3ea',color2:'#e3ddcf',
  key:'La acidez desestabiliza las proteínas. El yogur entra en frío, nunca se pasteuriza.',
  sensory:{cremosidad:66,dulzor:50,firmeza:50,fundente:62,cuerpo:58,intensidad:62},
  limits:[
   {k:'eslm',n:'ESLM',test:c=>c.msnf,min:9,max:13,u:'%',why:'El yogur aporta sólidos lácteos propios: hay que contarlos para no pasarse de lactosa.'},
   {k:'grasa',n:'Grasa',test:c=>c.fat,min:5,max:9,u:'%',why:'Una grasa moderada deja que la acidez se exprese.'},
   {k:'lactosa_agua',n:'Lactosa sobre el agua',test:c=>c.lactose/Math.max(c.water,1)*100,max:11,u:'%',why:'Mismo riesgo de arenosidad que en las cremas, agravado porque el yogur ya trae lactosa.'}],
  issues:[
   {n:'Textura cortada',s:'Granulado fino, aspecto de requesón.',c:'Se pasteurizó el yogur o se mezcló caliente.',f:'Incorporar el yogur a 4 °C sobre la base ya fría.'},
   {n:'Pierde la acidez',r:c=>c.sugars>24,s:'Sabe a leche dulce, no a yogur.',c:'Demasiado azúcar o poco yogur.',f:'Subir el yogur por encima del 35 % y bajar el POD.'},
   {n:'Suelta suero',s:'Charquito de líquido en la cubeta.',c:'Proteína desestabilizada por el pH bajo.',f:'Añadir estabilizante resistente a ácido y madurar menos tiempo.'}]},
 sorbete:{color:'#f06292',color2:'#c2185b',
  key:'Sin grasa ni proteína, toda la estructura la sostienen el azúcar, la fibra y el estabilizante. Manda el Brix de la fruta.',
  sensory:{cremosidad:32,dulzor:62,firmeza:55,fundente:72,cuerpo:42,intensidad:84},
  limits:[
   {k:'fruta',n:'Fruta',test:(c,cur)=>pctOfRole(cur,'fruta'),min:35,max:60,u:'%',why:'Por debajo del 35 % el sorbete sabe a jarabe. La norma italiana pide 25 % como mínimo y 15 % en frutas ácidas.'},
   {k:'azucar',n:'Azúcares',test:c=>c.sugars,min:25,max:30,u:'%',why:'Entre 25 y 30 % en un sorbete: son su esqueleto y controlan el hielo y el dulzor (EPGB).'},
   {k:'agua',n:'Agua',test:c=>c.water,min:60,max:70,u:'%',why:'El equilibrio base de un sorbete está entre 60 y 70 % de agua (EPGB).'},
   {k:'solidos',n:'Sólidos totales',test:c=>c.solids,min:30,max:36,u:'%',why:'Menos del 30 % da un bloque de hielo; más del 36 % resulta pegajoso.'},
   {k:'grasa',n:'Grasa',test:c=>c.fat,max:1.5,u:'%',why:'Un sorbete debe quedar limpio en boca: la grasa lo convierte en otra cosa.'}],
  issues:[
   {n:'Duro y astillado',r:c=>c.sugars<25||c.solids<30,s:'Se rompe en lascas al servir.',c:'Azúcares o sólidos por debajo del rango.',f:'Subir la dextrosa y añadir 2 % de inulina sin tocar el dulzor.'},
   {n:'Blando que no cuaja',r:(c,ov,t,rg)=>c.pac>rg[1],s:'No mantiene la forma en la vitrina.',c:'PAC excesivo, fruta muy madura o alcohol.',f:'Cambiar dextrosa por sacarosa y revisar el Brix de la fruta.'},
   {n:'Pierde color y aroma',s:'Pardea, sabe a cocido.',c:'La fruta se calentó con el jarabe.',f:'Pasteurizar solo el jarabe y añadir la fruta en frío.'},
   {n:'Separa agua en la cubeta',r:c=>c.stab<0.3&&c.water>68,s:'Capa de hielo en la base.',c:'Estabilizante insuficiente para tanta agua libre.',f:'Subir el neutro de sorbetes a 0,4–0,5 %.'},
   {n:'Muy frío al paladar',r:c=>c.water>70&&c.pod<180,s:'Enfría la boca, el sabor no se abre.',c:'Exceso de agua en el mix y dulzor insuficiente.',f:'Subir azúcares hacia el 28 % y añadir fibra.'},
   {n:'Pesado y poco aireado',r:c=>c.sugars>30,s:'Denso, cuesta espatular, se funde rápido.',c:'Exceso de azúcares: impide la incorporación de aire.',f:'Bajar azúcares por debajo del 30 % y revisar el PAC.'}]},
 citrico:{color:'#ffe082',color2:'#f9a825',
  key:'El ácido baja el pH, ataca los estabilizantes y hace que el helado se perciba más duro de lo que indica el PAC.',
  sensory:{cremosidad:26,dulzor:60,firmeza:52,fundente:80,cuerpo:36,intensidad:86},
  limits:[
   {k:'zumo',n:'Zumo cítrico',test:(c,cur)=>pctOfRole(cur,'fruta'),min:14,max:28,u:'%',why:'Por debajo del 14 % no hay carácter; por encima del 28 % la acidez resulta agresiva y corta el estabilizante.'},
   {k:'azucar',n:'Azúcares',test:c=>c.sugars,min:26,max:32,u:'%',why:'El azúcar compensa la acidez y sostiene la estructura.'},
   {k:'solidos',n:'Sólidos totales',test:c=>c.solids,min:30,max:34,u:'%',why:'Margen estrecho: es la familia con menos materia seca disponible.'}],
  issues:[
   {n:'Agresivo en boca',r:c=>c.sugars<25,s:'Pica, raspa, cansa.',c:'Zumo alto con azúcar insuficiente.',f:'Subir los azúcares o rebajar el zumo con agua y piel.'},
   {n:'Se vuelve líquido',s:'Pierde cuerpo en vitrina.',c:'El pH bajo ha degradado el estabilizante.',f:'Usar estabilizante resistente a ácido y añadir el zumo al final.'},
   {n:'Amargo',s:'Retrogusto desagradable.',c:'Exceso de albedo blanco de la piel.',f:'Rallar solo la capa coloreada de la piel.'}]},
 vegano:{color:'#c5e1a5',color2:'#7cb342',
  key:'Sin proteína láctea no hay red que retenga el aire. Hay que reconstruirla con fibra, proteína vegetal y grasa.',
  sensory:{cremosidad:62,dulzor:52,firmeza:52,fundente:58,cuerpo:60,intensidad:64},
  limits:[
   {k:'grasa',n:'Grasa',test:c=>c.fat,min:6,max:11,u:'%',why:'Sustituye a la grasa láctea; el coco y el fruto seco son los que mejor funcionan.'},
   {k:'fibra',n:'Fibra y sólidos neutros',test:(c,cur)=>pctOfRole(cur,'fibra'),min:2,max:6,u:'%',why:'La inulina y la maltodextrina ocupan el lugar de la leche en polvo.'},
   {k:'prot',n:'Proteína total',test:c=>c.prot,min:1.5,u:'%',why:'Sin algo de proteína el aire no se sostiene y el helado queda hielo puro.'},
   {k:'solidos',n:'Sólidos totales',test:c=>c.solids,min:34,max:42,u:'%',why:'Hay que llegar a los mismos sólidos que una crema, por otro camino.'}],
  issues:[
   {n:'Hielo grueso',r:c=>c.solids<35,s:'Granuloso, se nota el agua.',c:'Faltan sólidos que retengan el agua.',f:'Subir inulina, maltodextrina y proteína vegetal.'},
   {n:'Sabe a la bebida vegetal',s:'Gusto a avena o a soja por encima del sabor.',c:'Bebida neutra en exceso.',f:'Reforzar con pasta de fruto seco o cacao y una pizca de sal.'},
   {n:'Textura harinosa',r:c=>c.prot>4,s:'Se seca en el paladar.',c:'Demasiada proteína vegetal o almidón.',f:'Bajar la proteína al 1,5–2,5 % y compensar con grasa.'}]},
 paleta:{color:'#90caf9',color2:'#1e88e5',
  key:'No se mantece ni lleva aire: el cristal se forma quieto. Y se come a −18 °C, no a −12 °C.',
  sensory:{cremosidad:18,dulzor:60,firmeza:72,fundente:60,cuerpo:34,intensidad:80},
  limits:[
   {k:'solidos',n:'Sólidos totales',test:c=>c.solids,min:24,max:32,u:'%',why:'Estructura ligera; el exceso de sólidos la vuelve chiclosa.'},
   {k:'solidos_p',n:'Azúcares',test:c=>c.sugars,min:20,max:32,u:'%',why:'La paleta se come a −18 °C: necesita más azúcar que un sorbete para no quedar como un bloque de hielo.'}],
  issues:[
   {n:'Se cae del palito',r:(c,ov,t,rg)=>c.pac>rg[1],s:'La paleta se desprende al desmoldar o al comer.',c:'PAC demasiado alto para −18 °C.',f:'Bajar la dextrosa y subir la sacarosa; congelar más rápido.'},
   {n:'Hielo astillado',s:'Cristales largos que crujen.',c:'Congelación lenta en molde.',f:'Abatir a −30 °C y usar moldes metálicos.'},
   {n:'Exuda jarabe',r:c=>c.sugars>28,s:'Gotea dulce al chupar y queda hielo soso.',c:'Azúcar mal repartido entre el agua libre.',f:'Subir el estabilizante y homogeneizar antes de dosificar.'}]},
};
/* % del peso de la mezcla que aportan los ingredientes de un rol conceptual */
function pctOfRole(cur,kind){
  const m=cur.items.reduce((s,it)=>s+it.g,0)||1000;
  let g=0;
  cur.items.forEach(it=>{const I=ing(it.id);if(!I)return;
    const isPasta=I.cat==='Frutos secos'&&/pasta|praliné|praline/i.test(I.n);
    const isFruta=I.cat==='Fruta';
    const isFibra=I.role==='fibra';
    if((kind==='pasta'&&isPasta)||(kind==='fruta'&&isFruta)||(kind==='fibra'&&isFibra))g+=it.g;});
  return g/m*100;
}
Object.entries(FAMILY).forEach(([k,f])=>{if(TYPES[k])Object.assign(TYPES[k],f);});
/* FAMILIA LIBRE: para lo que no encaja en ninguna -un helado de fruta con
   grasa, una crema sin lacteos...-. Mide con la fisica de la crema
   (temperatura, PAC, POD) pero SIN limites de familia: la grasa, los
   solidos lacteos y la fruta van donde el heladero los ponga, y
   Autoformular solo persigue azucares, PAC y POD. */
TYPES.libre=Object.assign({},TYPES.crema,{n:'Libre (sin reglas de familia)',ic:'✨',
  fz:[66,78],fat:[0,20],msnf:[0,14],sugars:[16,32],solids:[26,48],pod:[150,255],
  locks:['sugars','pac','pod'],color:'#f3e7cf',color2:'#e0cfa8',limits:[],
  issues:(TYPES.crema.issues||[]).filter(d=>!/Mantecoso|Arenoso/.test(d.n||''))});
