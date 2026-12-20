/* =====================================================================
   BIBLIOTECA DEL MÁSTER DE HELADERÍA EPGB
   Teoría y recetas extraídas del material del curso. Cada ficha conserva
   su autor y su fuente. Las recetas marcadas como calculables se pueden
   abrir en el formulador; el resto se consultan tal cual.
   ===================================================================== */
const BIBLIO_TEORIA=DATOS.teoria; /* tabla "biblioteca", colección "teoria" */
const BIBLIO_RECETAS=DATOS.recetas; /* tabla "biblioteca", colección "recetas" */

/* Una receta solo es calculable si TODOS sus ingredientes tienen equivalencia
   en la tabla. Se deriva aquí, al cargar, en vez de confiar en el valor
   guardado: así la etiqueta nunca puede contradecir a los datos. */
BIBLIO_RECETAS.forEach(r=>{
  r.calc = !!(r.ings && r.ings.length && r.ings.every(i=>i && i.id));
});

/* =====================================================================
   GELATOLOGÍA — Paolo Cappellini (Volúmenes 1 y 2, edición EXTRACTO)
   Fichas extraídas del PDF del libro. Cada una guarda el volumen, el
   capítulo y la página del PDF de la que sale, y el botón de la ficha
   abre el PDF justo en esa página. El PDF vive en biblioteca/.
   ===================================================================== */
const GELATO_PDF="pdf/gelatologia.pdf";
const BIBLIO_GELATO=DATOS.gelatologia; /* tabla "biblioteca", colección "gelatologia" */
/* Tabla merceológica: Brix de referencia por fruta, para corregir con refractómetro */
const BRIX_TABLA=[['Fresa',8],['Frambuesa',10],['Mora',10],['Arándano',12],['Cereza',14],['Melocotón',11],
 ['Albaricoque',12],['Pera',12],['Manzana',12],['Uva',16],['Naranja',11],['Mandarina',11],['Limón',8],
 ['Pomelo',9],['Piña',13],['Mango',15],['Maracuyá',14],['Plátano',20],['Melón',9],['Sandía',8],['Kiwi',13],
 ['Higo',16],['Granada',15],['Coco',6],['Tomate',5],['Lichi',17]];
