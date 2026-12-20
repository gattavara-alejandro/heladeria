/* Fuentes genéricas (11 dic): en pantalla no se nombra a ninguna persona ni
   escuela. Cada fuente cargada se muestra como "Fuente A", "Fuente B"...
   Los datos internos no cambian; sólo el texto que se ve. */
(function(){
  const G=[
    [/el curso SG|el Curso SG/g,'la Fuente G'],
    [/Curso de helados SG|Curso SG|curso SG/g,'Fuente G'],
    [/del (Máster de Heladería EPGB|Máster Heladería EPGB|Máster EPGB)/g,'de la Fuente A'],
    [/César Romero|Cesar Romero|Máster de Heladería EPGB|Máster Heladería EPGB|Máster EPGB|EPGB|\bRomero\b/g,'Fuente A'],
    [/Angelo Corvitto|\bCorvitto\b/g,'Fuente B'],
    [/Albert Roca|\bRoca\b/g,'Fuente C'],
    [/\bCarpigiani\b/g,'Fuente D'],
    [/Paolo Cappellini|\bCappellini\b/g,'Fuente E'],
    [/Jesús Escalera|\bEscalera\b/g,'Fuente F'],
    [/Luis Ribas/g,'Fuente H'],
    [/Ricard Martínez/g,'Fuente I'],
    [/\bAromitalia\b/g,'Fuente J'],
    [/\bGelatología\b/g,'Fuente K'],
    [/Saray Ruiz/g,'Fuente L'],
    [/Goff\s*&(amp;)?\s*Hartel|Drewett y Hartel|\bGoff\b|\bHartel\b|\bLeighton\b|\bRussell\b|\bDrewett\b/g,'Fuente M'],
    [/\bArgenfoods\b/g,'Fuente N'],
    [/Yon Gallardo/g,'Fuente O'],
    [/Albert Soler y Aitana Donisa|Albert Soler|Aitana Donisa/g,'Fuente P'],
    [/Rosa: Fuente [A-N] publica/g,'Rosa: según las fuentes cargadas,'],
    [/\s*\(Fuente [A-P]\)/g,''],
    [/(Fuente [A-N])( · \1)+/g,'$1'],
    [/(Fuente [A-N]) y \1/g,'$1']
  ];
  const RX=/C[ée]sar|Romero|Corvitto|Roca|Carpigiani|Cappellini|Escalera|Ribas|Martínez|Aromitalia|Gelatolog|Saray|Goff|Hartel|Leighton|Russell|Drewett|Argenfoods|EPGB|SG\b|Gallardo|Soler|Donisa|Fuente [A-P]/;
  function gen(t){ if(!t||!RX.test(t)) return t; let o=t; for(const [r,s] of G) o=o.replace(r,s); return o; }
  window.fuenteGenerica=gen;
  const SALTA={SCRIPT:1,STYLE:1,TEXTAREA:1,INPUT:1,NOSCRIPT:1};
  function limpia(root){
    if(!root) return;
    if(root.nodeType===3){ const p=root.parentNode; if(p&&SALTA[p.nodeName]) return; const v=gen(root.nodeValue); if(v!==root.nodeValue) root.nodeValue=v; return; }
    if(root.nodeType!==1||SALTA[root.nodeName]) return;
    const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT,{acceptNode:n=>n.nodeType===1&&SALTA[n.nodeName]?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
    let n=root;
    do{
      if(n.nodeType===3){ const v=gen(n.nodeValue); if(v!==n.nodeValue) n.nodeValue=v; }
      else { for(const a of ['title','data-tip','aria-label','placeholder','label']){ const x=n.getAttribute&&n.getAttribute(a); if(x){ const v=gen(x); if(v!==x) n.setAttribute(a,v); } } }
    }while(n=w.nextNode());
  }
  window.limpiarFuentes=limpia;
  const mo=new MutationObserver(ms=>{ for(const m of ms){
    if(m.type==='characterData') limpia(m.target);
    else if(m.type==='attributes') limpia(m.target);
    else m.addedNodes.forEach(limpia);
  }});
  function arranca(){ limpia(document.body); mo.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['title','data-tip','aria-label','placeholder','label']}); }
  if(document.body) arranca(); else document.addEventListener('DOMContentLoaded',arranca);
})();
