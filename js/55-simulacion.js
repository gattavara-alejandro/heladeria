/* SIMULACIÓN (12 dic): el sistema avanza día a día con datos de ejemplo. Cada día: se hacen los lotes planificados
   (baja el stock), se vende lo que hay en vitrina, llega el pedido de lo que se acaba, y se planifica mañana.
   Todo queda marcado demo y "Salir" devuelve stock, fecha y datos a como estaban. */
(function(){const real=gvHoy;gvHoy=function(){return S.simHoy||real();};})();
let _simT=null;
function simActiva(){return !!S.simHoy;}
function simIniciar(){if(!simActiva()){const bak={stock:JSON.parse(JSON.stringify(S.stock))};if(!gvHayDatos()||!gvHayDemo())gvCargarDemo();S.simBak=bak;S.simHoy=gvMas(gvD(Date.now()),0);S.simLog=null;
    /* primer plan para hoy si no hay */ simPlanificar(gvMas(S.simHoy,-1));simProducir(S.simHoy,{kg:0,lotes:0});save();}
  simBarra();render();}
function simPlanificar(dBase){/* planifica para dBase+1 con lo que diría Solución ese día */const keep=S.simHoy;S.simHoy=dBase;
  const P=gvPlanManana().filter(x=>x.falta>0);const man=gvMas(dBase,1);P.forEach(x=>S.prod.push({id:uid(),recipeId:x.r.id,kg:x.falta,date:man,status:'plan',demo:true}));S.simHoy=keep;return P.reduce((t,x)=>t+x.falta,0);}
function simProducir(D,L){const mf=mermaFactor();
  S.prod.filter(p=>p.status==='plan'&&p.date<=D&&p.demo).forEach(p=>{const r=S.recipes.find(x=>x.id===p.recipeId);if(!r)return;const m=r.items.reduce((t,it)=>t+it.g,0)||1000;
    r.items.forEach(it=>{if(!(it.g>0))return;const need=it.g/m*p.kg*mf;S.stock[it.id]=Math.max(0,(S.stock[it.id]||0)-need);});
    p.status='hecho';p.date=D;p.doneAt=Date.now();L.kg+=p.kg;L.lotes++;});
}
function simDia(){if(!simActiva())return;const D=S.simHoy,kb=gvKgBola(),mf=mermaFactor();const L={kg:0,lotes:0,bolas:0,sin:0,merma:0,llego:0,plan:0};
  let s=Number(D.replace(/-/g,''));const rnd=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
  /* 2 · vender */
  const A=gvAgg(28);const mp={};A.L.forEach(x=>mp[x.r.id]=x.mPct/100);
  S.recipes.filter(r=>r.enVitrina).forEach(r=>{const hay=(gvStockVit(r.id)||0)/kb;const dem=Math.round(gvPron(r.id,D)*(0.8+rnd()*0.4));
    const b=Math.max(0,Math.min(dem,Math.floor(hay)));if(b<dem)L.sin++;const m=Math.round(b*kb*(mp[r.id]||.05)*(0.6+rnd()*0.8)*100)/100;
    if(b||m){const v=gvReg(D,r.id);if(v){v.b=b;v.m=m;}else S.ventas.push({d:D,rid:r.id,b,m,demo:true});}L.bolas+=b;L.merma+=m;});
  /* 3 · llega el pedido de lo que se acaba en menos de 3 días */
  const keep=S.simHoy;gvCobertura().filter(x=>x.dias<3&&x.ped>0).forEach(x=>{S.stock[x.id]=(S.stock[x.id]||0)+x.ped;L.llego++;});
  /* 4 · planificar mañana y pasar de día */
  L.plan=simPlanificar(D);S.simHoy=gvMas(D,1);simProducir(S.simHoy,L);S.simLog=L;save();simBarra();render();}
function simPlay(){if(_simT){clearInterval(_simT);_simT=null;}else{simDia();_simT=setInterval(simDia,(S.simVel||1600));}simBarra();}
function simVel(v){S.simVel=+v;save();if(_simT){clearInterval(_simT);_simT=setInterval(simDia,S.simVel);}}
function simSalir(){if(_simT){clearInterval(_simT);_simT=null;}const bak=S.simBak;const dIds=Object.keys(S.demoStock||{});delete S.simHoy;delete S.simLog;delete S.simBak;
  gvBorrarDemo();if(bak){S.stock=bak.stock;dIds.forEach(id=>delete S.stock[id]);}delete S.demoStock;save();simBarra();render();}
function simBarra(){let b=document.getElementById('simBar');document.body.classList.toggle('sim-on',simActiva());
  if(!simActiva()){if(b)b.remove();return;}
  if(!b){b=document.createElement('div');b.id='simBar';document.body.appendChild(b);}
  const D=S.simHoy,L=S.simLog;const dn=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'][new Date(D+'T12:00:00').getDay()];
  b.innerHTML=`<span class="sim-tit">Simulador</span><span class="d">${dn} ${D.slice(8)}/${D.slice(5,7)}</span>
   ${L&&L.bolas!=null?`<span class="ev"><span>Ayer <b>${fmt(L.bolas,0)}</b> bolas</span><span>merma <b>${fmt(L.merma,1)} kg</b></span>${L.sin?`<span class="bad">sin helado <b class="bad">${L.sin}</b></span>`:`<span class="ok">✓ vitrina</span>`}<span>Hoy <b>${fmt(L.kg,1)} kg</b> producidos</span>${L.llego?`<span>llegó pedido <b>${L.llego}</b></span>`:''}</span>`:''}
   <button class="p" onclick="simPlay()">${_simT?'⏸':'▶'}</button><button onclick="simDia()">+1 día</button>
   <select onchange="simVel(this.value)">${[[2600,'×1'],[1600,'×2'],[700,'×4']].map(([v,t])=>`<option value="${v}" ${(S.simVel||1600)==v?'selected':''}>${t}</option>`).join('')}</select>
   <button onclick="simSalir()">Salir</button>`;}
/* botón Simular junto a Cargar/Borrar ejemplo; "Borrar ejemplo" durante la simulación = Salir */
(function(){const bd=gvBotonDemo;gvBotonDemo=function(){if(simActiva())return '';return `<span style="display:inline-flex;gap:8px">${bd()}<button class="btn xs" onclick="simIniciar()">▶ Simular</button></span>`;};
  const borrar=gvBorrarDemo;gvBorrarDemo=function(){if(simActiva()&&!gvBorrarDemo._dentro){gvBorrarDemo._dentro=1;try{simSalir();}finally{gvBorrarDemo._dentro=0;}return;}borrar();};})();
(function(){simBarra();if(['panel','analisis','solucion','produccion','ingredientes','vitrina'].includes(ui.tab))render();})();
