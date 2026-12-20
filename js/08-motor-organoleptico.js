/* =====================================================================
   MOTOR ORGANOLÉPTICO
   Traduce la composición en los seis ejes que se perciben en boca.
   Cada eje devuelve 0–100 y se compara con el objetivo de la familia.
   ===================================================================== */
/* Potencia aromática: cuánto sabor aporta cada punto porcentual del ingrediente */
function flavourPower(I){
  const n=I.n.toLowerCase();
  if(/aroma|extracto|vainilla en vaina|café soluble|piel de/.test(n))return 22;
  if(/pasta pura|pasta de|praliné|praline|tahini/.test(n))return 8;
  if(I.cat==='Chocolate y cacao')return /cacao en polvo|pasta pura de cacao/.test(n)?9:4;
  if(/limón|limon|yuzu|lima|mandarina|naranja|pasión|pasion|maracuy/.test(n))return 4.2;
  if(I.cat==='Alcohol')return 4;
  if(I.cat==='Frutos secos')return 6;
  if(I.cat==='Fruta')return 1.7;
  if(/dulce de leche|mascarpone|yogur|queso|trufa|café/.test(n))return 1.6;
  if(I.cat==='Lácteos'||I.cat==='Huevo')return 1.2;
  return 1.5;
}
function sensory(cur,c){
  const T=TYPES[cur.type];const ov=S.settings.overrun;
  const fz=c.frozenAt(cur.temp)*100;
  const fzR=T.fz||[68,76];
  const stabPct=c.stab||0;
  const m=c.mass||1000;
  const flav=cur.items.reduce((s,it)=>{const I=ing(it.id);return s+((I&&I.role==='sabor')?it.g/m*100*flavourPower(I):0);},0);
  // Cremosidad: grasa y sólidos lácteos lubrican; el hielo fino (muchos sólidos) suaviza; el agua libre resta
  const crem=clamp(c.fat*4.2 + c.msnf*2.0 + (c.solids-30)*1.1 + stabPct*18 + Math.min(c.sugars,30)*0.45 - Math.max(0,fz-fzR[1])*0.9, 0, 100);
  // Dulzor: POD sobre el rango útil de la heladería (100–260)
  const dulz=clamp((c.pod-100)/1.7, 0, 100);
  // Firmeza: hielo a la temperatura de servicio; la grasa de cacao y la láctea sólida añaden dureza
  const firm=clamp((fz-45)*1.9 + c.fatCocoa*1.6 + c.fatMilk*0.35 - stabPct*6, 0, 100);
  // Fundente: facilidad de deshacerse en boca; PAC alto y grasa lubricante aceleran, estabilizante frena
  const fund=clamp((c.pac-180)/2.2 + c.fat*1.5 - stabPct*26 - c.solids*0.45 + 28, 0, 100);
  // Cuerpo: materia seca menos aire
  const cuer=clamp((c.solids-24)*3.4 - (ov-25)*0.55, 0, 100);
  // Intensidad: peso de los ingredientes de sabor, penalizado por grasa que enmascara y por aire
  const lacteo=Math.min(c.msnf,13)*2.6 + Math.min(c.fatMilk,10)*1.4;
  const inten=clamp(flav + lacteo*(flav<20?1:0.45) - Math.max(0,c.fat-12)*1.6 - Math.max(0,ov-40)*0.45, 0, 100);
  const got={cremosidad:crem,dulzor:dulz,firmeza:firm,fundente:fund,cuerpo:cuer,intensidad:inten};
  let tgt=T.sensory||{cremosidad:60,dulzor:52,firmeza:52,fundente:58,cuerpo:58,intensidad:60};
  // En verano el paladar pide más frescura y nota menos el azúcar; en invierno,
  // al revés: más untuosidad y menos dulzor. Mueve la referencia de la familia.
  const TEMPORADA_SENS={
    verano:{dulzor:5,fundente:6,cremosidad:-4,cuerpo:-4},
    invierno:{dulzor:-4,fundente:-5,cremosidad:5,cuerpo:5},
  };
  const tp=(cur.profile||{}).temporada;
  let shift=TEMPORADA_SENS[tp];
  if(tp==='manual'){const t=clamp(((cur.manual||{}).temporada||0)/100,-1,1);
    shift={dulzor:5*t,fundente:6*t,cremosidad:-4*t,cuerpo:-4*t};}
  if(shift){tgt=Object.assign({},tgt);Object.entries(shift).forEach(([k,d])=>tgt[k]=clamp(tgt[k]+d,0,100));}
  const gap=SENSES.reduce((s,x)=>s+Math.abs(got[x.k]-tgt[x.k]),0)/SENSES.length;
  return {got,tgt,gap,match:clamp(100-gap*1.6,0,100)};
}
/* Diámetro medio de cristal estimado (µm): función del agua congelada y de lo que la frena */
/* =====================================================================
   CAPA 3 · PROCESO DE LA RECETA
   ---------------------------------------------------------------------
   Tres vidas distintas, tres lugares distintos:
     obrador  -> S.settings.obrador   se carga UNA vez (Ajustes)
     receta   -> cur.proceso          viaja con la receta (columna 1)
     tanda    -> S.prod[].proceso     lo que de verdad paso (Produccion)
   procesoDe() funde los dos primeros: la receta manda donde dice algo y
   el obrador pone el resto.
   ===================================================================== */
/* Maduracion minima por familia. La grasa necesita cristalizar y el
   estabilizante terminar de hidratarse, y eso solo pasa en frio y con
   tiempo: una receta perfecta mantecada en caliente sale sin estructura
   y no hay numero que lo arregle. */
const MAD_MIN={crema:8,chocolate:12,frutosecos:12,yogur:6,fruta:4,sorbete:2,vegano:12,granizado:0};
function madMinima(type){return MAD_MIN[type]!=null?MAD_MIN[type]:6;}
function procesoDe(cur){
  const O=(S.settings&&S.settings.obrador)||{}, P=(cur&&cur.proceso)||{};
  const v=(a,b,d)=>a!=null?a:(b!=null?b:d);
  return {
    tPast:   v(P.tPast,   O.tPast,   85),
    madH:    v(P.madH,    null,      madMinima(cur&&cur.type)),
    madT:    v(P.madT,    null,      4),
    mantMin: v(P.mantMin, null,      10),
    tSalida: v(P.tSalida, null,      -7),
    homog:   v(P.homog,   O.homog,   'turmix'),
    cubaL:   v(null,      O.cubaL,   6),
    carga:   v(P.carga,   null,      70),
    abatidor:v(P.abatidor,O.abatidor,true),
    /* Estos cuatro son del obrador, salvo que una TANDA concreta diga
       otra cosa: una tarde que el abatidor estaba lleno y el helado se
       quedo una hora en el carro es un dato de esa tanda, no de la casa. */
    minAbat: v(P.minAbat, O.minAbat, 15),
    cuchillas:v(P.cuchillas,O.cuchillas,'buenas'),
    choques: v(P.choques, O.choques, 0)
  };
}

/* =====================================================================
   LA VENTANA DE ESPATULABILIDAD
   ---------------------------------------------------------------------
   El grafico ya pintaba la banda servible (dureza 30-58) pero nadie leia
   el dato que importa: a que temperaturas entra la curva en esa banda y,
   sobre todo, CUANTOS GRADOS DE ANCHO tiene. Una receta que solo sirve a
   -12 clavados es inoperable en una vitrina real -la puerta abierta, el
   verano, el ciclo de desescarche la sacan de rango-. Una de 7 grados de
   ancho perdona todo eso. El ancho es la medida de robustez.
   ===================================================================== */
const HARD_LO=30, HARD_HI=58;
function ventanaDe(c){
  let frio=null,tibio=null;
  for(let T=-26;T<=-2;T+=0.05){
    const h=hardnessAt(c,T);
    if(h>=HARD_LO&&h<=HARD_HI){ if(frio===null)frio=T; tibio=T; }
  }
  if(frio===null)return null;
  return {frio,tibio,ancho:tibio-frio,centro:(frio+tibio)/2};
}
function ventanaCalidad(a){return a>=6?'ok':a>=4?'warn':'bad';}
/* Cuerpo / elasticidad: el segundo eje del diagnostico. Con un solo eje
   -la dureza- gomoso y pastoso son invisibles, porque los dos pueden dar
   una dureza perfectamente normal. MODELO PROPUESTO: queda por calibrar
   con tandas reales. */
function cuerpoDe(c){
  const esp=(c.stabNet!=null?c.stabNet:(c.stab||0));
  return clamp((esp/0.45)*42+(c.solids-37)*3.6+8,0,100);
}

/* =====================================================================
   EL CHEQUEO UNICO DE TEMPERATURA
   ---------------------------------------------------------------------
   Esto sustituye cinco avisos sueltos (garrofin, carragenina, yema,
   cacao y proteasas de fruta) por una sola pregunta: ?tu proceso alcanza
   lo que tu receta necesita? Es el error invisible por excelencia: el
   ingrediente que no llega a su temperatura NO HACE NADA, y la planilla
   sigue dando bien. Un mix con garrofin pasteurizado a 65 grados tiene
   el neutro en la etiqueta y cero viscosidad en la cubeta.
   ===================================================================== */
const T_REQ=[
  {re:/garrof|lbg|algarrob/i,          t:82,         n:'Garrofín (LBG)',        si:'no hidrata: cero viscosidad'},
  {re:/carragen/i,                     t:80,         n:'Carragenina',           si:'no se activa: suelta suero'},
  {re:/cremodan|neutro cremas/i,       t:82,         n:'Neutro de cremas',      si:'lleva garrofín: queda inerte'},
  {re:/^yema|yema de huevo/i,          t:82, max:85, n:'Yema (coagulación)',    si:'no cuaja: sin cuerpo'},
  {re:/cacao en polvo|cacao 2|^cacao/i,t:82,         n:'Cacao en polvo',        si:'queda crudo, arenoso y plano'},
  {re:/almid[oó]n|maicena/i,           t:82,         n:'Almidón',               si:'no gelatiniza'},
  {re:/agar/i,                         t:90,         n:'Agar agar',             si:'no gelifica'},
  {re:/gelatina/i,                     t:75,         n:'Gelatina',              si:'no se disuelve del todo'},
  {re:/^kiwi|^pina|piña|anan[aá]|papaya|^higo/i,t:78,n:'Fruta con proteasa',    si:'DESTRUYE la proteína láctea',
   soloConLacteo:true, grave:true}
];
function chequeoTemp(cur,c){
  const P=procesoDe(cur), T=P.tPast;
  const hayLacteo=(c.milkProt||0)>0.3;
  const out=[];
  (cur.items||[]).forEach(it=>{
    const I=ing(it.id); if(!I||!(it.g>0))return;
    const txt=(I.id||'')+' '+(I.n||'');
    T_REQ.forEach(r=>{
      if(!r.re.test(txt))return;
      if(r.soloConLacteo&&!hayLacteo)return;
      if(out.some(o=>o.n===r.n))return;
      const over=r.max&&T>r.max, ok=T>=r.t&&!over;
      out.push({n:r.n,ing:I.n,t:r.t,max:r.max,si:r.si,ok,over,grave:!!r.grave});
    });
  });
  /* La proteina serica solo cuenta como aporte estructural si se
     desnaturaliza, y eso pasa por encima de 75 grados. */
  if((c.milkProt||0)>2.5) out.push({n:'Proteína sérica',ing:'de los lácteos',t:75,
    si:'no desnaturaliza: peor overrun y menos agua ligada',ok:T>=75,over:false,grave:false});
  return {temp:T, lista:out, fallan:out.filter(o=>!o.ok&&!o.over), pasados:out.filter(o=>o.over)};
}

/* Cristal POTENCIAL: el que la formula permite en condiciones ideales.
   No es el cristal real -el proceso pesa ~80 %-: eso lo calcula
   crystalReal() mas abajo, y la diferencia entre los dos ES el
   diagnostico de proceso. */
function crystalSize(cur,c){
  const fz=c.frozenAt(cur.temp);
  /* La grasa enmascara el cristal segun lo que de verdad hay en la
     interfase: la estructural, no la total. */
  const gr=(c.fatStruct!=null?c.fatStruct:c.fat);
  const esp=(c.stabNet!=null?c.stabNet:(c.stab||0));
  const brake=esp*13 + c.msnf*0.55 + c.solids*0.3 + gr*0.35;
  const base=26+fz*48;
  return clamp(base-brake, 14, 75);
}
/* =====================================================================
   CRISTAL REAL = potencial + lo que el proceso le suma.
   Penalizaciones en micras, sobre el potencial. Son estimaciones de
   orden de magnitud, no medidas: sirven para separar "la receta esta
   mal" de "la hicimos mal", que es la distincion que mas plata ahorra.
   ===================================================================== */
function crystalReal(cur,c){
  const P=procesoDe(cur), pot=crystalSize(cur,c);
  let p=0, causas=[];
  const min=P.mantMin;
  if(min>20){p+=10;causas.push('mantecado de '+min+' min');}
  else if(min>14){p+=4;causas.push('mantecado algo largo');}
  if(P.tSalida>-5){p+=8;causas.push('sale a '+P.tSalida+' \u00b0C');}
  else if(P.tSalida>-6){p+=3;causas.push('sale templado');}
  if(P.minAbat>60){p+=14;causas.push('tarda '+P.minAbat+' min en abatir');}
  else if(P.minAbat>20){p+=6;causas.push('abatido lento');}
  else if(P.minAbat>10){p+=2;}
  if(!P.abatidor){p+=6;causas.push('sin abatidor');}
  if(P.carga<40||P.carga>85){p+=5;causas.push('cuba al '+P.carga+' %');}
  if(P.cuchillas==='gastadas'){p+=7;causas.push('cuchillas gastadas');}
  if(P.choques>0){p+=P.choques*5;causas.push(P.choques+' ciclo'+(P.choques>1?'s':'')+' de choque t\u00e9rmico');}
  if(P.madH<madMinima(cur.type)){p+=4;causas.push('maduraci\u00f3n corta');}
  return {pot, real:clamp(pot+p,14,110), pena:p, causas};
}
/* Reglas duras de la familia: devuelve cada límite con su estado */
/* Un limite es el TOTAL de su categoria -y entonces habla de la misma
   cifra que la perilla- o es el tope de una PARTE y no duplica nada.
   Vivia mas abajo, junto a la mesa; sube aqui porque familyChecks lo
   necesita y es quien manda ahora. */
const LIM_TOTAL={grasa:'fat', eslm:'msnf', azucar:'sugars', solidos_p:'sugars', solidos:'solids'};
/* =====================================================================
   EL RANGO DE LA FAMILIA MANDA
   ---------------------------------------------------------------------
   La misma cifra tenia DOS rangos buenos a la vez y no coincidian. En la
   barra de una perilla, la zona verde salia de TYPES[familia][perilla]
   -el rango de la familia- y las marcas violetas del limite traian sus
   propios minimo y maximo: en crema, grasa 6-12 la una y 6-10 las otras.
   Y lo mismo, por detras, en el diagnostico, en los avisos y en las
   sugerencias, que leian el limite.
   Ahora, cuando un limite es el TOTAL de una perilla, se mide contra el
   RANGO DE LA FAMILIA y punto. Los limites que no son el total de ninguna
   perilla -lactosa, proteina lactea, agua, cacao magro, fruta, zumo...-
   se quedan exactamente como estaban: esos no duplicaban nada.
   De los 18 totales que hay entre las ocho familias, 10 ya decian lo
   mismo; los 8 que no, estan en el LEEME con sus cifras de antes y de
   ahora.
   ===================================================================== */
function familyChecks(cur,c){
  const T=TYPES[cur.type];
  return (T.limits||[]).map(L=>{
    const v=L.test(c,cur);
    const kn=LIM_TOTAL[L.k], rg=kn?rangeFor(cur.type,kn,cur.temp):null;
    const min=rg?rg[0]:L.min, max=rg?rg[1]:L.max;
    /* Cifras con coma y sin decimal de adorno: 5 y no 5,0; 3,2 y no 3.2. */
    const nm=x=>fmt(x,Math.round(x)===x?0:1);
    let st='ok',msg='';
    /* La misma tolerancia que en las perillas: lo que se enseña con una
       decima no puede salir avisado por una millonesima. Una grasa de
       6,00 clavada en un limite de 6 salia en ambar diciendo "6,0 ·
       minimo 6". */
    const eps=Math.max(Math.abs(max!=null?max:min)*0.002,0.05);
    if(min!=null&&v<min-eps){st=v<min*0.8?'bad':'warn';msg=`${fmt(v,1)} ${L.u} · mínimo ${nm(min)}`;}
    else if(max!=null&&v>max+eps){st=v>max*1.2?'bad':'warn';msg=`${fmt(v,1)} ${L.u} · máximo ${nm(max)}`;}
    else msg=`${fmt(v,1)} ${L.u}`+(min!=null&&max!=null?` · ${nm(min)}–${nm(max)}`:max!=null?` · máx ${nm(max)}`:` · mín ${nm(min)}`);
    return {k:L.k,n:L.n,v,st,msg,why:L.why,min,max,u:L.u};
  });
}
/* Color aproximado de la mezcla, para dibujar la bola */
function mixColor(cur){
  const T=TYPES[cur.type];const m=cur.items.reduce((s,it)=>s+it.g,0)||1000;
  let best=null,bestG=0;
  cur.items.forEach(it=>{const I=ing(it.id);if(!I||I.role!=='sabor')return;if(it.g>bestG){bestG=it.g;best=I;}});
  const PAL={ivoire:['#f7e9c8','#e8d49a'],guanaja:['#4e2a1c','#2e170e'],manjari:['#5f3421','#3a1c10'],jivara:['#8a5a36','#5e3a20'],
    cacao22:['#5a3524','#361d12'],pasta_cacao:['#4a2718','#2b140c'],pasta_pistacho:['#b9cc7a','#8aa346'],pasta_almendra:['#e4d3ab','#c9b282'],
    pasta_avellana:['#c9a97c','#a0794c'],pasta_cacahuete:['#d2a86f','#a87c42'],praline_avellana:['#c79a63','#9c7038'],praline_almendra:['#dcc192','#b89a62'],
    dulce_leche:['#c98a43','#a0661f'],cafe_soluble:['#6b4a32','#43291a'],cafe_espresso:['#7a5a40','#4d3420'],
    pure_frambuesa:['#e4567f','#b32a53'],frambuesa:['#e4567f','#b32a53'],fresa:['#f1748c','#c94059'],pure_mango:['#f6c04a','#dd9316'],mango:['#f6c04a','#dd9316'],
    pure_pasion:['#f2cb52','#d79d1c'],maracuya:['#f2cb52','#d79d1c'],limon_zumo:['#f6efb0','#e2d568'],piel_limon:['#f6efb0','#e2d568'],
    naranja_zumo:['#f9b562','#e48a21'],pure_mandarina:['#f9b562','#e48a21'],arandano:['#7b6fb5','#4b3f87'],mora:['#8a5a9e','#5b3570'],
    pina:['#f3e08a','#d9bf46'],platano:['#f0e2a6','#d6c061'],cereza:['#cf4653','#9c2330'],uva:['#a37fc0','#6f4b94'],
    yogur_griego:['#fbf7ef','#e9e2d2'],mascarpone:['#fbf5e6','#ead9bd'],queso_crema:['#fbf7ef','#e9e2d2'],
    pure_coco:['#fdf8f0','#ece0cd'],coco_rallado:['#fdf8f0','#ece0cd'],vainilla_vaina:['#f8edd2','#e6d4a4'],aroma_vainilla:['#f8edd2','#e6d4a4']};
  if(best&&PAL[best.id])return PAL[best.id];
  /* Si el sabor no esta en la lista de arriba, el color sale de su
     NOMBRE (una mandarina es naranja, no el fucsia del sorbete) y, si no,
     de su categoria. El color de la familia queda para cuando no hay
     ningun sabor puesto. */
  if(best){const k=colorPorNombre(best);if(k)return k;}
  return [T.color||'#f6e7c8',T.color2||'#e8d2a4'];
}
const COLOR_SABOR=[
  [/muc[ií]lago|chocolate blanco|ivoire/i,['#f4ecd8','#e0d2b0']],
  [/alcachofa|esp[aá]rrago/i,['#c9d9a0','#98ae62']],
  [/mandarin|naranj|clementin|tangerin|kumquat|calabaza|zapallo|zanahoria|papaya|ma[ií]z|elote|azafr[aá]n|l[uú]cuma|n[ií]spero|caqui|persim/i,['#f8a94a','#e07f16']],
  [/mango|maracuy|pasi[oó]n|melocot[oó]n|durazno|albaricoque|damasco|mel[oó]n|guayaba|carambola/i,['#f7bf4a','#df9419']],
  [/lim[oó]n|yuzu|bergamot|pomelo|toronja|jengibre/i,['#f6efb0','#e2d568']],
  [/\blima\b|lima |kiwi|menta|hierbabuena|albahaca|matcha|t[eé] verde|aguacate|palta|apio|pepino|estrag[oó]n|perejil|cilantro|manzana verde/i,['#bfe0a0','#86b85c']],
  [/pistach/i,['#b9cc7a','#8aa346']],
  [/fresa|frutilla|sand[ií]a|chicle|rosa\b|p[eé]talos|pitahaya|guinda/i,['#f1748c','#c94059']],
  [/frambues|granada|remolacha|betarraga|hibisco|jamaica/i,['#e4567f','#b32a53']],
  [/cereza|tomate|pimiento|aj[ií] /i,['#cf4653','#9c2330']],
  [/ar[aá]ndano|mora|cassis|grosella|uva|maqui|higo|ciruela|lavanda|violeta|ube|taro/i,['#8a6fb5','#5b4387']],
  [/pi[ñn]a|anan[aá]|pl[aá]tano|banana|pera|manzana|membrillo|chirimoya|guan[aá]bana/i,['#f3e5a0','#d9c45a']],
  [/chocolate|cacao|gianduj|brownie|nibs/i,['#5a3524','#361d12']],
  [/caf[eé]|espresso|moka|tiramis/i,['#7a5a40','#4d3420']],
  [/dulce de leche|cajeta|caramel|toffee|butterscotch|manjar|panela|melaza|miel|turr[oó]n|galleta|speculoos|canela|pan |croissant|brioche|bizcocho/i,['#d39a55','#a8702c']],
  [/avellan|almendr|nuez|nueces|cacahuet|man[ií]\b|pecana|macadamia|anacardo|casta[ñn]a|s[eé]samo|tahin|praline|pralin/i,['#cfae80','#a5804f']],
  [/coco|yogur|queso|leche|nata|crema|mascarpone|reques|ricotta|arroz|horchata|vainilla|haba tonka|sal\b/i,['#f8f0dc','#e7d9b4']],
  [/ron|whisk|co[ñn]ac|brandy|licor|amaretto|baileys|pisco|vino/i,['#e2b56d','#b88536']]];
const COLOR_CAT={'Fruta':['#f3b07a','#d9844a'],'Chocolate y cacao':['#5a3524','#361d12'],'Frutos secos':['#cfae80','#a5804f'],
  'Lácteos':['#f8f0dc','#e7d9b4'],'Huevo':['#f6e39a','#e2c45a'],'Alcohol':['#e2b56d','#b88536'],'Azúcares':['#f3e7cf','#e0cfa8']};
function colorPorNombre(I){
  const n=(I.n||'')+' '+(I.id||'').replace(/_/g,' ');
  for(const [re,c] of COLOR_SABOR) if(re.test(n)) return c;
  return COLOR_CAT[I.cat]||null;
}
