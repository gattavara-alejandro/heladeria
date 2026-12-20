(function(){
  var C={url:'https://julinrvmvoepgjtifmym.supabase.co',key:'sb_publishable_xIIIQZuzNBJAN0qEJ9v9Ug_BFLcnvdh',k:'sb-julinrvmvoepgjtifmym-auth-token',tabla:'heladeria_datos'};
  C.activa=/^https?:$/.test(location.protocol)&&window.top===window;
  C.uid=null;C.email='';
  if(C.activa){
    try{var t=JSON.parse(localStorage.getItem(C.k)||'null');if(t&&t.user&&t.refresh_token){C.uid=t.user.id;C.email=t.user.email||'';}}catch(e){}
    if(!C.uid)document.documentElement.classList.add('hc-puerta');
  }
  if(!(C.activa&&!C.uid))document.documentElement.classList.add('hc-cargando');
  window.HCUENTA=C;
})();
