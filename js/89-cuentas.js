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
/* Trae los datos de la cuenta al navegador y abre el sistema. */
async function entrarCon(s){
  if(!s||!s.user)throw {message:'No se pudo iniciar sesión.'};
  var u=s.user.id, m=meta(u), local=localStorage.getItem(ck(u));
  if(m.dirty&&local){ /* cambios hechos sin conexión en este equipo: primero se suben */
    var up=await sb.from(T).upsert({user_id:u,datos:JSON.parse(local)},{onConflict:'user_id'}).select('updated_at').single();
    if(up.error)throw up.error;setMeta(u,{at:up.data.updated_at,dirty:false});
  }else{
    var r=await sb.from(T).select('datos,updated_at').eq('user_id',u).maybeSingle();
    if(r.error)throw r.error;
    if(r.data){localStorage.setItem(ck(u),JSON.stringify(r.data.datos));setMeta(u,{at:r.data.updated_at,dirty:false});}
    else setMeta(u,{at:null,dirty:true});
  }
  location.replace(location.origin+location.pathname);
}

/* ---------- guardado en la cuenta ---------- */
var tSubir=null,subiendo=null,otra=false;
function marcar(){if(!C.uid)return;var m=meta(C.uid);if(!m.dirty){m.dirty=true;setMeta(C.uid,m);}clearTimeout(tSubir);tSubir=setTimeout(subir,1500);}
function subir(){
  if(!C.uid)return Promise.resolve();
  if(subiendo){otra=true;return subiendo;}
  clearTimeout(tSubir);
  subiendo=(async function(){
    try{var r=await sb.from(T).upsert({user_id:C.uid,datos:S},{onConflict:'user_id'}).select('updated_at').single();
      if(!r.error)setMeta(C.uid,{at:r.data.updated_at,dirty:otra});
      else if(r.error.code==='PGRST301'||/JWT/i.test(r.error.message||''))vencida();
    }catch(e){}
  })().then(function(){subiendo=null;if(otra){otra=false;return subir();}});
  return subiendo;
}
if(typeof save==='function'){var _save=save;save=function(){var r=_save.apply(this,arguments);try{marcar();}catch(e){}return r;};}
/* al cerrar la pestaña con cambios pendientes, último intento */
addEventListener('pagehide',function(){
  if(!C.uid||!meta(C.uid).dirty)return;
  try{var t=JSON.parse(localStorage.getItem(C.k)||'null');if(!t)return;
    fetch(C.url+'/rest/v1/'+T+'?on_conflict=user_id',{method:'POST',keepalive:true,
      headers:{'apikey':C.key,'Authorization':'Bearer '+t.access_token,'Content-Type':'application/json','Prefer':'resolution=merge-duplicates,return=minimal'},
      body:JSON.stringify({user_id:C.uid,datos:S})});}catch(e){}
});
/* Trae cambios hechos desde otro equipo. */
async function sincronizar(){
  if(!C.uid)return;
  var m=meta(C.uid);
  if(m.dirty){subir();return;}
  var r=await sb.from(T).select('updated_at').eq('user_id',C.uid).maybeSingle();
  if(r.error){if(r.error.code==='PGRST301'||/JWT/i.test(r.error.message||''))vencida();return;}
  if(!r.data){subir();return;}
  if(r.data.updated_at===m.at||meta(C.uid).dirty)return;
  var f=await sb.from(T).select('datos,updated_at').eq('user_id',C.uid).single();
  if(f.error||meta(C.uid).dirty)return;
  localStorage.setItem(LS_KEY,JSON.stringify(f.data.datos));setMeta(C.uid,{at:f.data.updated_at,dirty:false});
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
  if(C.uid){localStorage.removeItem(ck(C.uid));localStorage.removeItem(mk(C.uid));}
  location.replace(location.origin+location.pathname);
}
document.addEventListener('click',function(e){if(e.target.closest('[data-hc-salir]')){e.preventDefault();e.stopPropagation();salir();}},true);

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
