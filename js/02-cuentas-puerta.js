/* =====================================================================
   INICIO DE SESIÓN: INTERRUPTOR
   LOGIN_ACTIVO=false → la app abre directamente, sin cuenta:
     - los ingredientes salen de datos/ingredientes.json
     - la biblioteca queda vacía (su contenido solo está en Supabase)
     - todo se guarda en este navegador (Ajustes → Exportar todo para llevarlo)
   LOGIN_ACTIVO=true  → vuelve el sistema de cuentas con Supabase tal como estaba.
   ===================================================================== */
var LOGIN_ACTIVO=false;
(function(){
  var C={url:'https://julinrvmvoepgjtifmym.supabase.co',key:'sb_publishable_xIIIQZuzNBJAN0qEJ9v9Ug_BFLcnvdh',k:'sb-julinrvmvoepgjtifmym-auth-token',tabla:'heladeria_datos'};
  C.login=LOGIN_ACTIVO;
  C.activa=LOGIN_ACTIVO&&/^https?:$/.test(location.protocol)&&window.top===window;
  C.uid=null;C.email='';
  if(C.activa){
    try{var t=JSON.parse(localStorage.getItem(C.k)||'null');if(t&&t.user&&t.refresh_token){C.uid=t.user.id;C.email=t.user.email||'';}}catch(e){}
    if(!C.uid)document.documentElement.classList.add('hc-puerta');
  }
  if(!(C.activa&&!C.uid))document.documentElement.classList.add('hc-cargando');
  window.HCUENTA=C;
})();
