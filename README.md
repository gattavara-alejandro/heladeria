# Heladería — Administración y Formulador inteligente

Aplicación web (HTML + JavaScript sin compilación) para gestionar una heladería: formulación de helados, recetas, producción, vitrina, ventas y biblioteca técnica.

## Estructura

```
index.html            página (solo el esqueleto; carga css/ y js/arranque.js)
css/                  estilos, en el orden en que se aplican (el número indica el orden)
js/arranque.js        trae los datos de Supabase y carga el resto de js/ en orden
js/NN-*.js            código de la app, numerado en orden de carga
js/89-cuentas.js      inicio de sesión y guardado del estado de cada cuenta en Supabase
datos/                (no versionado) ingredientes.json para el modo sin inicio de sesión
vendor/supabase.js    librería supabase-js
supabase/migrations/  esquema de la base de datos (SQL)
```

## Dónde vive cada dato (Supabase)

| Tabla | Qué guarda | Quién la lee / escribe |
|---|---|---|
| `heladeria_datos` | Todo el estado de cada heladería (recetas, ventas, producción, ajustes) en un documento JSON por usuario | Cada usuario solo la suya (RLS `user_id = auth.uid()`) |
| `ingredientes` | Composición de cada ingrediente (grasa, sólidos, PAC, POD, alérgenos, precio…) | Lectura para cualquier usuario con sesión; se edita desde el panel de Supabase |
| `biblioteca` | Fichas de la biblioteca: `teoria`, `recetas`, `gelatologia`, `lecturas` | Lectura para cualquier usuario con sesión; se edita desde el panel de Supabase |

La app guarda una copia de `ingredientes` y `biblioteca` en el navegador y solo la vuelve a descargar cuando cambia la función `contenido_version()` (número de filas y última edición de cada tabla). Al editar una fila desde el panel de Supabase, todos los usuarios reciben el cambio la próxima vez que abran la app.

El contenido de la biblioteca procede de libros y material de cursos con derechos de autor, por eso no está en este repositorio: solo en la base de datos, accesible con sesión iniciada.

## Inicio de sesión (desactivado por ahora)

En `js/02-cuentas-puerta.js` está el interruptor `LOGIN_ACTIVO`:

- `false` (actual): la app abre directamente, sin cuenta. Los ingredientes salen de `datos/ingredientes.json` (no está en el repositorio: `datos/` está en `.gitignore`; se genera con la consulta de abajo), la biblioteca queda vacía y todo se guarda solo en ese navegador (Ajustes → Exportar todo para llevarlo a otro equipo). Los datos que ya estaban en una cuenta de Supabase no aparecen en este modo.
- `true`: vuelve el sistema de cuentas con Supabase tal como estaba.

Para generar `datos/ingredientes.json`, en Supabase → SQL Editor ejecutar y guardar el resultado (el array) en ese archivo:

```sql
select json_agg(json_build_array(id,nombre,categoria,rol,mgl,mgc,mgo,gel,cas,ser,pro,lac,azu,pol,cac,sol,agua,pac,pod,kcal,alergenos,precio,fuente) order by orden) from public.ingredientes;
```

La sincronización entre equipos ya combina cambios en lugar de pisarlos (ver `AUDITORIA-2026-12-20-v2.md`). Antes de activarlo, conviene probarlo con una cuenta de prueba en dos navegadores.

## Ejecutar en local

La app necesita servirse por `http(s)` (no abriendo el archivo) para conectarse a Supabase:

```bash
python3 -m http.server 8000
```

y abrir `http://localhost:8000`. La URL debe estar permitida en Supabase → Authentication → URL Configuration para los enlaces de confirmación y recuperación de contraseña.

## Tests

```bash
node --test tests/
```

Prueban la fusión de cambios entre equipos (`js/88-fusion.js`) y el guardado real de `js/89-cuentas.js` con dos equipos simulados contra una tabla en memoria (sin red ni cuentas).

## Pasar datos antiguos a una cuenta

Si usabas la versión de archivo único, tus recetas están en ese navegador: en la versión antigua, Ajustes → **Exportar todo**; en la nueva, inicia sesión y Ajustes → **Importar copia**. Se sube a tu cuenta automáticamente.

## Pendiente

- `pdf/gelatologia.pdf` y `biblioteca/Formulacion_interactiva.html` no están en el proyecto; los botones que los abren fallan. El PDF podría ir a Supabase Storage (bucket privado).
- Ver `AUDITORIA.md`.
