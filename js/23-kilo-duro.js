/* EL KILO ES UN LIMITE DURO (pedido de Alejandro, 10 dic).
   Pase lo que pase -subir un ingrediente, escribir gramos, añadir uno
   nuevo, Autoformular o Corregir-, la mezcla pesa 1000 g. Lo que sobra
   sale de los liquidos (primero el agua, luego el resto de la casilla
   Liquido); si no hay liquido que vaciar, sale en proporcion de lo que
   no esta clavado. Lo que falta lo pone el liquido. Nunca "te pasas". */
function asegurarKilo(){
  try{
    if(typeof cur==='undefined'||!cur||!Array.isArray(cur.items)||!cur.items.length)return false;
    const tot=()=>cur.items.reduce((a,x)=>a+(+x.g||0),0);
    let d=1000-tot(); if(Math.abs(d)<0.05)return false;
    const esLiq=it=>{const I=ing(it.id);if(!I)return false;
      if(it.id==='agua'||I.role==='liquido')return true;
      try{return typeof cajaDe==='function'&&cajaDe(it.id)==='water';}catch(e){return false;}};
    const liq=cur.items.filter(it=>esLiq(it)&&!it.fixed).sort((a,b)=>(b.id==='agua')-(a.id==='agua')||b.g-a.g);
    const r1=x=>Math.round(x*10)/10;
    if(d>0){ if(liq.length){liq[0].g=r1(liq[0].g+d);} return true; }
    /* sobra: vaciar liquidos */
    for(const it of liq){ if(d>=-0.05)break; const q=Math.min(it.g,-d); it.g=r1(it.g-q); d+=q; }
    if(d<-0.05){
      /* sin liquido que vaciar: en proporcion de lo suelto, y si todo esta
         clavado, de todo */
      let pool=cur.items.filter(it=>!it.fixed&&it.g>0);
      if(!pool.length)pool=cur.items.filter(it=>it.g>0);
      const s=pool.reduce((a,x)=>a+x.g,0)||1, f=Math.max(0,(s+d)/s);
      pool.forEach(it=>it.g=r1(it.g*f));
    }
    /* redondeos: el ultimo decimo al liquido o al mas grande */
    const e=1000-tot(); if(Math.abs(e)>=0.05){const t=liq[0]||cur.items.slice().sort((a,b)=>b.g-a.g)[0];t.g=r1(Math.max(0,t.g+e));}
    return true;
  }catch(e){return false;}
}
(function(){
  const RA=window.refreshAll;
  if(typeof RA==='function') window.refreshAll=function(){ asegurarKilo(); return RA.apply(this,arguments); };
})();
