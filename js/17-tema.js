/* El boton de tema pasa a ser un interruptor que dice en que modo estas. */
(function(){
  if(typeof applyTheme!=='function')return;
  var orig=applyTheme;
  applyTheme=function(){
    orig();
    var b=document.getElementById('btnTheme');if(!b)return;
    var dia=S.settings.theme==='light';
    b.classList.add('dn');b.title='Cambiar entre modo día y modo noche';
    b.innerHTML='<span class="'+(dia?'on':'')+'">☀ Día</span><span class="'+(dia?'':'on')+'">☾ Noche</span>';
  };
  applyTheme();
})();
/* LA MONEDA, SEGUN EL PAIS. La primera vez se deduce del idioma del
   navegador (es-CL -> $, es-ES -> €...). Se cambia en Ajustes > País. */
var PAISES=[['ES','España','€'],['AR','Argentina','$'],['BO','Bolivia','Bs'],['BR','Brasil','R$'],['CL','Chile','$'],
 ['CO','Colombia','$'],['CR','Costa Rica','₡'],['CU','Cuba','$'],['EC','Ecuador','$'],['SV','El Salvador','$'],
 ['US','Estados Unidos','US$'],['GT','Guatemala','Q'],['HN','Honduras','L'],['IT','Italia','€'],['FR','Francia','€'],
 ['PT','Portugal','€'],['DE','Alemania','€'],['MX','México','$'],['NI','Nicaragua','C$'],['PA','Panamá','B/.'],
 ['PY','Paraguay','₲'],['PE','Perú','S/'],['PR','Puerto Rico','$'],['DO','Rep. Dominicana','RD$'],['GB','Reino Unido','£'],
 ['UY','Uruguay','$'],['VE','Venezuela','Bs'],['CA','Canadá','CA$'],['CH','Suiza','CHF']];
(function(){
  try{
    if(!S.settings.pais){
      var langs=(navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language||'']);
      var reg=null;langs.some(function(l){var m=/-([A-Za-z]{2})\b/.exec(l||'');if(m){reg=m[1].toUpperCase();return true;}});
      var p=PAISES.find(function(x){return x[0]===reg;});
      if(p){S.settings.pais=p[0];
        /* solo se pisa la moneda si seguia la de fabrica: si la escribiste tu, se respeta */
        if(!S.settings.moneda||S.settings.moneda==='€')S.settings.moneda=p[2];
        save();}
    }
  }catch(e){}
  document.addEventListener('change',function(e){
    var t=e.target;if(!t||!t.dataset||!t.dataset.pais&&t.dataset.pais!=='')return;
    if(t.id!=='paisSel')return;
    var p=PAISES.find(function(x){return x[0]===t.value;});
    S.settings.pais=t.value; if(p)S.settings.moneda=p[2]; save(); render();
  });
})();
