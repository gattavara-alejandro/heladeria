/* Cuentas: cada heladería entra con su correo y contraseña y ve solo lo suyo.
   El estado S se guarda como siempre en el navegador (copia rápida) y además en su cuenta. */
(function(){
var C=window.HCUENTA;if(!C||!C.activa||typeof supabase==='undefined')return;
var T=C.tabla;
var sb=window.hcSb||supabase.createClient(C.url,C.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:C.k}});
window.hcSb=sb;
function ck(u){return 'heladeria.v1.'+u;}
function mk(u){return 'heladeria.sync.'+u;}
function meta(u){try{return JSON.parse(localStorage.getItem(mk(u))||'{}');}catch(e){return {};}}
function setMeta(u,m){try{localStorage.setItem(mk(u),JSON.stringify(m));}catch(e){}}
function escH(x){return String(x==null?'':x).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}

/* ---------- pantalla de entrada ---------- */
var entrando=false;
function traducir(e){
  var m=(e&&e.message)||'';
  if(/Invalid login credentials/i.test(m))return 'Correo o contraseña incorrectos.';
  if(/already registered|already been registered|already exists/i.test(m))return 'Ese correo ya tiene una cuenta.';
  if(/Email not confirmed/i.test(m))return 'Falta confirmar el correo.';
  if(/Password should be at least|at least 6/i.test(m))return 'La contraseña debe tener al menos 6 caracteres.';
  if(/invalid.*email|valid email|Unable to validate email/i.test(m))return 'Revisa el correo.';
  if(/rate limit|security purposes/i.test(m))return 'Demasiados intentos. Espera un momento.';
  if(/Failed to fetch|NetworkError|network/i.test(m))return 'Sin conexión. Intenta de nuevo.';
  return m||'No se pudo completar.';
}
function pantalla(modo,msg,ok){
  document.documentElement.classList.add('hc-puerta');
  var d=document.getElementById('hcLogin');
  if(!d){d=document.createElement('div');d.id='hcLogin';document.body.appendChild(d);}
  var conCorreo=modo!=='nueva', conClave=modo!=='olvido';
  var boton={entrar:'Entrar',crear:'Crear cuenta',olvido:'Enviar enlace',nueva:'Guardar contraseña'}[modo];
  var marca=(document.getElementById('brandName')||{}).textContent||'Heladería';
  d.innerHTML='<form autocomplete="on" novalidate>'+
    '<div class="hc-marca"><span>🍨</span>'+escH(marca)+'</div>'+
    (conCorreo?'<label>Correo<input type="email" name="email" autocomplete="username" required></label>':'')+
    (conClave?'<label>'+(modo==='nueva'?'Nueva contraseña':'Contraseña')+'<input type="password" name="password" autocomplete="'+(modo==='entrar'?'current-password':'new-password')+'" required></label>':'')+
    '<button class="hc-ok" type="submit">'+boton+'</button>'+
    '<div class="hc-msg'+(ok?' ok':'')+'">'+escH(msg||'')+'</div>'+
    '<div class="hc-links">'+(modo==='entrar'
      ?'<a data-m="crear">Crear cuenta</a><a data-m="olvido">¿Olvidaste la contraseña?</a>'
      :(modo==='nueva'?'':'<a data-m="entrar">Volver</a>'))+'</div>'+
  '</form>';
  var f=d.querySelector('form');
  d.querySelectorAll('[data-m]').forEach(function(a){a.onclick=function(){var em=f.email&&f.email.value;pantalla(a.dataset.m);var f2=d.querySelector('form');if(em&&f2.email)f2.email.value=em;};});
  var foco=f.querySelector('input');if(foco)setTimeout(function(){foco.focus();},30);
  f.onsubmit=function(ev){ev.preventDefault();enviar(modo,f);};
}
function aviso(f,t,ok){var m=f.querySelector('.hc-msg');m.textContent=t||'';m.classList.toggle('ok',!!ok);}
async function enviar(modo,f){
  var b=f.querySelector('.hc-ok');
  var email=f.email?f.email.value.trim():'', pw=f.password?f.password.value:'';
  if(f.email&&!email){aviso(f,'Escribe tu correo.');return;}
  if(f.password&&!pw){aviso(f,'Escribe la contraseña.');return;}
  b.disabled=true;aviso(f,'');
  try{
    var r;
    if(modo==='entrar'){entrando=true;r=await sb.auth.signInWithPassword({email:email,password:pw});if(r.error)throw r.error;await entrarCon(r.data.session);return;}
    if(modo==='crear'){entrando=true;r=await sb.auth.signUp({email:email,password:pw,options:{emailRedirectTo:location.origin+location.pathname}});
      if(r.error)throw r.error;
      if(r.data.user&&Array.isArray(r.data.user.identities)&&r.data.user.identities.length===0)throw {message:'already registered'};
      if(r.data.session){await entrarCon(r.data.session);return;}
      entrando=false;pantalla('entrar','Te enviamos un correo para confirmar la cuenta.',true);return;}
    if(modo==='olvido'){r=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});if(r.error)throw r.error;
      pantalla('entrar','Te enviamos un correo con el enlace.',true);return;}
    if(modo==='nueva'){entrando=true;r=await sb.auth.updateUser({password:pw});if(r.error)throw r.error;
      var s=(await sb.auth.getSession()).data.session;await entrarCon(s);return;}
  }catch(e){entrando=false;aviso(f,traducir(e));b.disabled=false;}
}
/* ---------- guardado seguro entre equipos ----------
   El servidor guarda la hora del último cambio (updated_at). Cada equipo
   recuerda esa hora (meta.at) y lo que había entonces (la "base").
   Al subir, solo se escribe si el servidor sigue en esa misma hora; si
   otro equipo guardó entre medio, se baja lo suyo, se combina con
   HFusion (js/88-fusion.js) y se vuelve a intentar. Así nadie pisa a nadie. */
function bk(u){return 'heladeria.base.'+u;}
function leerBase(u){try{return JSON.parse(localStorage.getItem(bk(u))||'null');}catch(e){return null;}}
function guardarBase(u,d){try{localStorage.setItem(bk(u),JSON.stringify(d));}catch(e){try{localStorage.removeItem(bk(u));}catch(_){}}}
function esSesionVencida(e){return !!e&&(e.code==='PGRST301'||/JWT/i.test(e.message||''));}
async function guardarSeguro(u,local,aplicar){
  var m=meta(u),base=leerBase(u);
  for(var intento=0;intento<4;intento++){
    var r;
    if(m.at){
      r=await sb.from(T).update({datos:local}).eq('user_id',u).eq('updated_at',m.at).select('updated_at');
    }else{
      r=await sb.from(T).insert({user_id:u,datos:local}).select('updated_at');
      if(r.error&&r.error.code==='23505')r={data:[],error:null}; /* ya existía: se trata como conflicto */
    }
    if(r.error)throw r.error;
    if(r.data&&r.data.length){
      guardarBase(u,local);
      setMeta(u,{at:r.data[0].updated_at,dirty:false});
      return local;
    }
    /* Conflicto: otro equipo guardó antes. Se baja lo suyo y se combina. */
    var f=await sb.from(T).select('datos,updated_at').eq('user_id',u).maybeSingle();
    if(f.error)throw f.error;
    if(!f.data){m={at:null,dirty:true};setMeta(u,m);continue;}
    var unido=HFusion.fusionar(base,local,f.data.datos);
    base=f.data.datos;guardarBase(u,base);
    m={at:f.data.updated_at,dirty:true};setMeta(u,m);
    local=aplicar(unido,local);
  }
  throw {message:'Otro equipo está guardando a la vez; se reintentará.'};
}

/* Trae los datos de la cuenta al navegador y abre el sistema. */
async function entrarCon(s){
  if(!s||!s.user)throw {message:'No se pudo iniciar sesión.'};
  var u=s.user.id, m=meta(u), local=localStorage.getItem(ck(u));
  if(m.dirty&&local){ /* cambios hechos sin conexión en este equipo: se combinan con lo del servidor y se suben */
    await guardarSeguro(u,JSON.parse(local),function(unido){localStorage.setItem(ck(u),JSON.stringify(unido));return unido;});
  }else{
    var r=await sb.from(T).select('datos,updated_at').eq('user_id',u).maybeSingle();
    if(r.error)throw r.error;
    if(r.data){localStorage.setItem(ck(u),JSON.stringify(r.data.datos));guardarBase(u,r.data.datos);setMeta(u,{at:r.data.updated_at,dirty:false});}
    else setMeta(u,{at:null,dirty:true});
  }
  location.replace(location.origin+location.pathname);
}

/* Lo que llega del otro equipo se combina también con lo que se haya
   tocado aquí mientras tanto, y se pinta. Devuelve lo que hay que subir. */
function aplicarEnPantalla(unido,enviado){
  var actual=JSON.parse(JSON.stringify(S));
  var final=HFusion.fusionar(enviado,actual,unido);
  if(!HFusion.igual(final,actual)){
    localStorage.setItem(LS_KEY,JSON.stringify(final));
    S=loadState();invalidateIngs();
    if(cur&&cur.id&&!S.recipes.some(function(x){return x.id===cur.id;}))cur=null;
    render();
    if(typeof toast==='function')toast('Se combinaron cambios hechos en otro equipo.');
  }
  return JSON.parse(JSON.stringify(S));
}

/* ---------- guardado en la cuenta ---------- */
var tSubir=null,subiendo=null,otra=false,avisadoSinRed=false;
function marcar(){if(!C.uid)return;var m=meta(C.uid);if(!m.dirty){m.dirty=true;setMeta(C.uid,m);}clearTimeout(tSubir);tSubir=setTimeout(subir,1500);}
function subir(){
  if(!C.uid)return Promise.resolve();
  if(subiendo){otra=true;return subiendo;}
  clearTimeout(tSubir);
  subiendo=(async function(){
    try{
      var enviado=await guardarSeguro(C.uid,JSON.parse(JSON.stringify(S)),aplicarEnPantalla);
      /* Si se editó algo mientras subía, eso todavía no está en el servidor:
         sigue pendiente (si no, una sincronización lo podría pisar). */
      if(otra||!HFusion.igual(JSON.parse(JSON.stringify(S)),enviado)){var m=meta(C.uid);m.dirty=true;setMeta(C.uid,m);}
      avisadoSinRed=false;
    }catch(e){
      if(esSesionVencida(e)){vencida();return;}
      console.warn('No se pudo guardar en la cuenta; queda pendiente en este equipo.',e);
      if(!avisadoSinRed&&typeof toast==='function'){avisadoSinRed=true;toast('Sin conexión con tu cuenta: los cambios quedan guardados en este equipo y se subirán al volver la conexión.');}
    }
  })().then(function(){subiendo=null;if(otra){otra=false;return subir();}});
  return subiendo;
}
if(typeof save==='function'){var _save=save;save=function(){var r=_save.apply(this,arguments);try{marcar();}catch(e){}return r;};}
/* Al cerrar la pestaña con cambios pendientes, último intento.
   - Solo escribe si el servidor sigue como lo dejó este equipo (no pisa a otro).
   - keepalive rechaza cuerpos de más de 64 KB: si no cabe, no se intenta.
   - Los cambios siguen marcados como pendientes: al volver a abrir se
     confirman (y se combinan si hiciera falta). */
addEventListener('pagehide',function(){
  if(!C.uid)return;var m=meta(C.uid);if(!m.dirty||!m.at)return;
  try{var t=JSON.parse(localStorage.getItem(C.k)||'null');if(!t||!t.access_token)return;
    var cuerpo=JSON.stringify({datos:S});
    if(new Blob([cuerpo]).size>60000)return;
    fetch(C.url+'/rest/v1/'+T+'?user_id=eq.'+encodeURIComponent(C.uid)+'&updated_at=eq.'+encodeURIComponent(m.at),{method:'PATCH',keepalive:true,
      headers:{'apikey':C.key,'Authorization':'Bearer '+t.access_token,'Content-Type':'application/json','Prefer':'return=minimal'},
      body:cuerpo}).catch(function(){});}catch(e){console.warn('Último guardado al cerrar no enviado',e);}
});
/* Trae cambios hechos desde otro equipo. */
async function sincronizar(){
  if(!C.uid)return;
  var m=meta(C.uid);
  if(m.dirty){subir();return;}
  var r=await sb.from(T).select('updated_at').eq('user_id',C.uid).maybeSingle();
  if(r.error){if(esSesionVencida(r.error))vencida();return;}
  if(!r.data){subir();return;}
  if(r.data.updated_at===m.at)return;
  var f=await sb.from(T).select('datos,updated_at').eq('user_id',C.uid).single();
  if(f.error)return;
  if(meta(C.uid).dirty){subir();return;} /* se editó algo mientras bajaba: se combina al subir */
  localStorage.setItem(LS_KEY,JSON.stringify(f.data.datos));guardarBase(C.uid,f.data.datos);setMeta(C.uid,{at:f.data.updated_at,dirty:false});
  S=loadState();invalidateIngs();
  if(cur&&cur.id&&!S.recipes.some(function(x){return x.id===cur.id;}))cur=null;
  render();
}
function vencida(){pantalla('entrar');var f=document.querySelector('#hcLogin form');if(f&&f.email)f.email.value=C.email||'';}
async function salir(){
  if(C.uid&&meta(C.uid).dirty){await subir();}
  if(C.uid&&meta(C.uid).dirty){if(typeof toast==='function')toast('Sin conexión: no se pudo guardar en tu cuenta. Intenta de nuevo.');return;}
  try{await sb.auth.signOut();}catch(e){}
  try{localStorage.removeItem(C.k);}catch(e){}
  if(C.uid){localStorage.removeItem(ck(C.uid));localStorage.removeItem(mk(C.uid));localStorage.removeItem(bk(C.uid));}
  location.replace(location.origin+location.pathname);
}
document.addEventListener('click',function(e){if(e.target.closest('[data-hc-salir]')){e.preventDefault();e.stopPropagation();salir();}},true);

/* Solo para tests/sincronizacion.test.mjs */
if(window.__HC_TEST)window.__hcSync={subir:subir,sincronizar:sincronizar,entrarCon:entrarCon};

/* ---------- arranque ---------- */
sb.auth.onAuthStateChange(function(ev,s){
  if(ev==='PASSWORD_RECOVERY'){entrando=true;pantalla('nueva');return;}
  if(ev==='SIGNED_IN'&&s&&!C.uid&&!entrando){entrando=true;entrarCon(s).catch(function(e){entrando=false;pantalla('entrar',traducir(e));});}
  if(ev==='SIGNED_OUT'&&C.uid&&!entrando){vencida();}
});
if(!C.uid){pantalla('entrar');}else{
  sb.auth.getSession().then(function(r){
    var s=r.data&&r.data.session;
    if(!s){vencida();return;}
    if(s.user.id!==C.uid){location.reload();return;}
    sincronizar();
  });
  document.addEventListener('visibilitychange',function(){
    if(document.visibilityState==='hidden'){if(meta(C.uid).dirty)subir();}
    else sincronizar();
  });
}
})();
