/* 14 dic: "Empezar de cero" deja la heladería como el primer día. Antes "Borrar todo"
   borraba también los ajustes y, al recargar, volvían a aparecer las 15 recetas sembradas. */
var EMPEZAR_CON_RECETAS=false;
function empezarDeCero(){
  try{if(typeof simActiva==='function'&&simActiva())simSalir();}catch(e){}
  const recs=EMPEZAR_CON_RECETAS?S.recipes.map(r=>{const c=Object.assign({},r);c.enVitrina=false;delete c.demoVit;delete c.pozos;return c;}):[];
  const nuevo={settings:S.settings,ingOverrides:S.ingOverrides||{},customIngs:S.customIngs||[],recipes:recs,prod:[],stock:{},ventas:[],
    sembradas:SEED_RECIPES.map(r=>r.id)};
  delete nuevo.settings.simHoy;
  S=nuevo;save();invalidateIngs();cur=null;
  ['psHoja','rxDeshacer','anaOpen','tandaId','prodPre','regDia','recOpen'].forEach(k=>{delete ui[k];});if(Array.isArray(ui.regExtra))ui.regExtra=[];
  go('panel');toast('Listo: la heladería parte de cero.');
}
