/* MONEDAS LOCALES (14 dic): Sudamérica, EE. UU., Canadá, México y Centroamérica, y Europa.
   [código, país, símbolo, ISO, decimales, locale, unidades por 1 EUR (referencia, dic 2025)]. */
var MONEDAS=[
 ['AR','Argentina','$','ARS',0,'es-AR',1700],['BO','Bolivia','Bs','BOB',2,'es-BO',8.0],['BR','Brasil','R$','BRL',2,'pt-BR',6.3],
 ['CL','Chile','$','CLP',0,'es-CL',1090],['CO','Colombia','$','COP',0,'es-CO',4450],['EC','Ecuador','US$','USD',2,'es-EC',1.16],
 ['GY','Guyana','G$','GYD',0,'en-GY',243],['PY','Paraguay','₲','PYG',0,'es-PY',8200],['PE','Perú','S/','PEN',2,'es-PE',3.95],
 ['SR','Surinam','SRD','SRD',2,'nl-SR',44],['UY','Uruguay','$','UYU',0,'es-UY',46],['VE','Venezuela','US$','USD',2,'es-VE',1.16],
 ['US','Estados Unidos','US$','USD',2,'en-US',1.16],['CA','Canadá','CA$','CAD',2,'en-CA',1.62],['MX','México','$','MXN',2,'es-MX',21.3],
 ['CR','Costa Rica','₡','CRC',0,'es-CR',580],['SV','El Salvador','US$','USD',2,'es-SV',1.16],['GT','Guatemala','Q','GTQ',2,'es-GT',8.9],
 ['HN','Honduras','L','HNL',2,'es-HN',30.5],['NI','Nicaragua','C$','NIO',2,'es-NI',42.7],['PA','Panamá','B/.','USD',2,'es-PA',1.16],
 ['DO','Rep. Dominicana','RD$','DOP',0,'es-DO',73],['PR','Puerto Rico','US$','USD',2,'es-PR',1.16],['CU','Cuba','$','CUP',0,'es-CU',140],
 ['DE','Alemania','€','EUR',2,'de-DE',1],['AT','Austria','€','EUR',2,'de-AT',1],['BE','Bélgica','€','EUR',2,'fr-BE',1],['BG','Bulgaria','€','EUR',2,'bg-BG',1],
 ['HR','Croacia','€','EUR',2,'hr-HR',1],['CY','Chipre','€','EUR',2,'el-CY',1],['SK','Eslovaquia','€','EUR',2,'sk-SK',1],['SI','Eslovenia','€','EUR',2,'sl-SI',1],
 ['ES','España','€','EUR',2,'es-ES',1],['EE','Estonia','€','EUR',2,'et-EE',1],['FI','Finlandia','€','EUR',2,'fi-FI',1],['FR','Francia','€','EUR',2,'fr-FR',1],
 ['GR','Grecia','€','EUR',2,'el-GR',1],['IE','Irlanda','€','EUR',2,'en-IE',1],['IT','Italia','€','EUR',2,'it-IT',1],['LV','Letonia','€','EUR',2,'lv-LV',1],
 ['LT','Lituania','€','EUR',2,'lt-LT',1],['LU','Luxemburgo','€','EUR',2,'fr-LU',1],['MT','Malta','€','EUR',2,'en-MT',1],['NL','Países Bajos','€','EUR',2,'nl-NL',1],
 ['PT','Portugal','€','EUR',2,'pt-PT',1],['AD','Andorra','€','EUR',2,'ca-AD',1],['MC','Mónaco','€','EUR',2,'fr-MC',1],['ME','Montenegro','€','EUR',2,'sr-ME',1],
 ['GB','Reino Unido','£','GBP',2,'en-GB',0.87],['CH','Suiza','CHF','CHF',2,'de-CH',0.93],['NO','Noruega','kr','NOK',2,'nb-NO',11.8],
 ['SE','Suecia','kr','SEK',2,'sv-SE',11.0],['DK','Dinamarca','kr','DKK',2,'da-DK',7.46],['IS','Islandia','kr','ISK',0,'is-IS',145],
 ['PL','Polonia','zł','PLN',2,'pl-PL',4.23],['CZ','Chequia','Kč','CZK',2,'cs-CZ',24.3],['HU','Hungría','Ft','HUF',0,'hu-HU',385],
 ['RO','Rumanía','lei','RON',2,'ro-RO',5.09],['RS','Serbia','RSD','RSD',0,'sr-RS',117],['BA','Bosnia y Herzegovina','KM','BAM',2,'bs-BA',1.96],
 ['MK','Macedonia del Norte','den','MKD',0,'mk-MK',61.5],['AL','Albania','L','ALL',0,'sq-AL',97],['MD','Moldavia','L','MDL',2,'ro-MD',19.7],
 ['UA','Ucrania','₴','UAH',2,'uk-UA',48],['TR','Turquía','₺','TRY',2,'tr-TR',49]
].sort((a,b)=>a[1].localeCompare(b[1],'es'));
PAISES=MONEDAS.map(m=>[m[0],m[1],m[2]]);
function monPais(){return MONEDAS.find(m=>m[0]===S.settings.pais)||null;}
function monTasa(){const m=monPais();return m?m[6]:1;}
const _monFmt={};
function moneyFmt(v,d){if(v==null||isNaN(v))return '—';const m=monPais();if(!m)return fmt(v,d)+' '+S.settings.moneda;
  let dec=Math.min(d==null?2:d,m[4]);if(m[4]===0&&Math.abs(v)>0&&Math.abs(v)<10)dec=1;
  const k=m[0]+dec;if(!_monFmt[k])_monFmt[k]=new Intl.NumberFormat(m[5],{minimumFractionDigits:dec,maximumFractionDigits:dec,useGrouping:'always'});
  let n;try{n=_monFmt[k].format(v);}catch(e){n=fmt(v,dec);}
  if(m[3]==='CLP'||m[3]==='COP'||m[3]==='ARS'||m[3]==='UYU'||m[3]==='PYG'||m[3]==='CRC'||m[3]==='CUP'||m[3]==='DOP')n=n.replace(/[   ]/g,'.');
  const neg=v<0;n=n.replace('-','').replace('−','');
  const antes=/^(US\$|CA\$|\$|R\$|S\/|£|₲|₡|Q|L|C\$|B\/\.|RD\$|G\$|Bs|₴|₺)$/.test(m[2]);
  return (neg?'−':'')+(antes?m[2]+(m[2].length>1&&!/\$$/.test(m[2])?' ':'')+n:n+' '+m[2]);}
/* precios del catálogo (en euros) pasados a la moneda del país; los que pusiste tú no se tocan */
(function(){const a=allIngs;allIngs=function(){const L=a();const t=monTasa();if(t===1)return L;const base=new Set(BASE_ING.map(i=>i.id));
  L.forEach(i=>{if(base.has(i.id)&&!(S.ingOverrides[i.id]&&S.ingOverrides[i.id].price!=null)&&i.price){const m=monPais();i.price=m&&m[4]===0?Math.round(i.price*t):Math.round(i.price*t*100)/100;}});return L;};})();
function redondeoBonito(x){if(!x)return 0;const p=Math.pow(10,Math.floor(Math.log10(Math.abs(x)))-1);return Number((Math.round(x/p)*p).toPrecision(12));}
/* los formatos de venta de fábrica (en euros) pasan a la moneda local; si ya pusiste tus precios, se respetan */
function monAsentar(){const t=monTasa();const prev=S.settings.monTasaFmt==null?1:S.settings.monTasaFmt;if(prev===t)return false;
  const FAB=[3,4.5,5.5,9,16];const fab=FAB.map(p=>p*prev);
  const cerca=f=>{let j=-1,dm=1e9;fab.forEach((p,i)=>{const dd=Math.abs(p-f.precio)/p;if(dd<dm){dm=dd;j=i;}});return dm<=0.12?j:-1;};
  if(S.settings.formatos.every(f=>cerca(f)>=0))S.settings.formatos.forEach(f=>{f.precio=redondeoBonito(FAB[cerca(f)]*t);});
  S.settings.monTasaFmt=t;return true;}
(function(){try{const m=monPais();if(m)S.settings.moneda=m[2];if(monAsentar()){}invalidateIngs();save();}catch(e){}
  document.addEventListener('change',e=>{const t=e.target;if(!t||t.id!=='paisSel')return;setTimeout(()=>{const m=monPais();if(m)S.settings.moneda=m[2];monAsentar();invalidateIngs();save();render();},0);});
  if(typeof render==='function')render();})();
