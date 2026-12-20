/* =====================================================================
   NUTRICIÓN, REOLOGÍA, DENOMINACIÓN LEGAL Y GARANTÍAS
   ===================================================================== */

/* Fracción de grasa saturada sobre la grasa del ingrediente.
   Estimación por naturaleza de la grasa (no viene en la ficha EPGB). */
function satShare(I){
  const n=(I.n||'').toLowerCase();
  if(/coco|palma/.test(n))return 0.90;
  if(/oliva/.test(n))return 0.15;
  if(/girasol|colza/.test(n))return 0.10;
  if(/pistacho|almendra|avellana|cacahuete|nuez|pecana|sésamo|tahini/.test(n))return 0.10;
  if(I.cat==='Frutos secos')return 0.12;
  if(I.cat==='Bebidas vegetales')return 0.18;
  if(I.cat==='Huevo')return 0.32;
  return 0.30;
}
/* Declaración nutricional por 100 g de mezcla (Reglamento UE 1169/2011) */
function nutrition(items){
  const m=items.reduce((s,it)=>s+it.g,0)||1000;
  const t={fat:0,sat:0,carb:0,sugar:0,fib:0,prot:0,salt:0,kcal:0};
  items.forEach(it=>{const I=ing(it.id);if(!I||!(it.g>0))return;const f=it.g/m*100;
    const gl=(I.mgl||0),gc=(I.mgc||0),go=(I.mgo||0);
    t.fat+=f*(gl+gc+go)/100;
    t.sat+=f*(gl*0.66+gc*0.60+go*satShare(I))/100;
    const fib=/inulina|oligofructosa/i.test(I.n)?(I.sol||0)-(I.azu||0):0;
    t.fib+=f*fib/100;
    t.sugar+=f*((I.azu||0)+(I.lac||0))/100;
    t.carb+=f*((I.azu||0)+(I.lac||0)+(I.pol||0)+(/maltodextrina|almidón|almidon/i.test(I.n)?(I.sol||0)-(I.azu||0):0))/100;
    t.prot+=f*((I.cas||0)+(I.ser||0)+(I.pro||0))/100;
    t.salt+=f*(/^sal$/i.test(I.n)?100:(I.cat==='Lácteos'?0.12:0))/100;
    t.kcal+=f*(I.kcal||0)/100;
  });
  t.carb=Math.max(t.carb,t.sugar);
  t.kj=t.kcal*4.184;
  return t;
}
/* Índice de viscosidad de la mezcla antes de mantecar (0–100, estimación) */
function viscosity(c){
  const v=(c.stab||0)*95 + c.solids*0.95 + c.prot*3.4 + c.fat*0.9 + c.msnf*0.8 - 22;
  return clamp(v,0,100);
}
function viscosityLabel(v){return v<30?'Fluida':v<55?'Media':v<78?'Densa':'Muy densa';}

/* Dureza relativa a cada temperatura (0–100).
   El hielo manda; la grasa sólida añade firmeza por debajo de su punto de fusión. */
function hardnessAt(c,T){
  const fz=c.frozenAt(T);
  const base=Math.pow(fz,2.1)*118;
  /* La grasa que endurece es la que CRISTALIZA: manteca de cacao y coco /
     palma. Los aceites y las pastas de frutos secos siguen liquidos a -18
     y no endurecen nada: contarlas aqui daba chocolates y pistachos con la
     misma dureza en papel y muy distinta en la cubeta. */
  const grasaDura=((c.fatFirm!=null?c.fatFirm:c.fatCocoa)*1.5+c.fatMilk*0.45)*clamp((-T-6)/12,0,1);
  /* Lo que frena la dureza es el espesante, no el emulsionante que viene
     en el mismo polvo. */
  const esp=(c.stabNet!=null?c.stabNet:(c.stab||0));
  return clamp(base+grasaDura-esp*7,0,100);
}

/* Denominación legal — España, RD 618/1998 y normativa UE de helados.
   Devuelve la categoría que cumple la mezcla y por qué. */
function legalName(cur,c){
  const items=cur.items;const m=items.reduce((s,it)=>s+it.g,0)||1000;
  const fruta=pctOfRole(cur,'fruta');
  const mgl=c.fatMilk, prot=c.milkProt, eslm=c.msnf, st=c.solids, fat=c.fat;
  const R=[];
  if(mgl>=8&&prot>=2.5)R.push({n:'Helado de crema',w:'≥ 8 % de grasa láctea y ≥ 2,5 % de proteína láctea'});
  if(mgl>=2.5&&eslm>=6)R.push({n:'Helado de leche',w:'≥ 2,5 % de grasa láctea y ≥ 6 % de extracto seco magro lácteo'});
  if(mgl<=0.3&&eslm>=6)R.push({n:'Helado de leche desnatada',w:'≤ 0,3 % de grasa láctea y ≥ 6 % de extracto seco magro lácteo'});
  if(fruta>=15&&st>=20&&fat<1.5)R.push({n:'Sorbete',w:`${fmt(fruta)} % de fruta y ${fmt(st)} % de extracto seco`});
  if(fruta>=15&&mgl>0)R.push({n:'Helado de fruta',w:`${fmt(fruta)} % de fruta`});
  if(fat>=5&&c.prot>=0.5)R.push({n:'Helado',w:'≥ 5 % de materia grasa y ≥ 0,5 % de proteína'});
  if(st>=12&&fat<1&&fruta<15)R.push({n:'Helado de agua',w:`${fmt(st)} % de extracto seco, sin grasa`});
  const best=R[0]||{n:'Preparado helado',w:'no alcanza los mínimos de ninguna categoría legal'};
  return {name:best.n,why:best.w,all:R.map(x=>x.n)};
}

/* Garantías alimentarias. Las que dependen de certificación se marcan como
   condición necesaria, no como certificado. */
function guarantees(items){
  const a=allergensOf(items);
  const used=items.filter(it=>it.g>0).map(it=>ing(it.id)).filter(Boolean);
  const lact=compute(items).lactose;
  const alcohol=used.some(I=>I.cat==='Alcohol');
  const animal=used.some(I=>(I.alg||[]).includes('L')||(I.alg||[]).includes('H')||/miel|gelatina/i.test(I.n));
  return [
    {k:'vegano',n:'Vegano',ok:!animal,why:animal?'lleva ingredientes de origen animal':'sin ingredientes de origen animal'},
    {k:'gluten',n:'Sin gluten',ok:!a.includes('G'),why:a.includes('G')?'contiene cereales con gluten':'ningún ingrediente aporta gluten'},
    {k:'lactosa',n:'Sin lactosa',ok:lact<0.1,why:lact<0.1?`lactosa ${fmt(lact,2)} % (por debajo de 0,1 %)`:`lactosa ${fmt(lact,2)} %`},
    {k:'huevo',n:'Sin huevo',ok:!a.includes('H'),why:a.includes('H')?'contiene huevo':'sin huevo'},
    {k:'frutos',n:'Sin frutos de cáscara',ok:!a.includes('FS')&&!a.includes('C'),why:(a.includes('FS')||a.includes('C'))?'contiene frutos de cáscara o cacahuete':'sin frutos de cáscara'},
    {k:'halal',n:'Apto halal*',ok:!alcohol&&!animal===false?!alcohol:!alcohol,why:alcohol?'contiene alcohol':'sin alcohol; requiere certificación del obrador'},
    {k:'kosher',n:'Apto kosher*',ok:!used.some(I=>/gelatina/i.test(I.n)),why:'sin gelatina; requiere supervisión rabínica'},
  ];
}
