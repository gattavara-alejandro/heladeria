# Auditoría v2 — Heladería (versión separada en archivos + Supabase)

Fecha: 2026-12-20 · Commit auditado: `fb769a9`
Método: lectura del código, revisión en vivo del proyecto Supabase "Heladeria" (solo lectura: advisors, políticas, triggers, tamaños) y recorrido en Chromium con un banco de pruebas local (los 186 ingredientes reales sembrados en la caché, sin iniciar sesión).

## Estado (rama `sin-login-y-arreglos`)

- ✅ 3 Importar copia: confirmación con resumen y respaldo descargado + `heladeria.respaldo` en el navegador.
- ✅ 4 XSS: escapado en el Formulador y nombres/ids de ingredientes propios limpiados al cargar, guardar e importar.
- ✅ 5 Recetas importadas se normalizan (`targets`, tipo, ids); `initTargets` ya no falla.
- ✅ 6 Migración `20261214234339_datos_por_usuario.sql` añadida.
- ✅ 9 Menú: ya no se corta ni se monta sobre los controles (1.200 px y tablet).
- ✅ Borrar un ingrediente propio avisa qué recetas lo usan.
- ✅ 1, 2 Sincronización: guardado condicional (`update ... where updated_at = <conocido>`) y fusión a tres bandas (`js/88-fusion.js`). Si dos equipos guardan a la vez, se combinan recetas, producción e ingredientes por id, las ventas del mismo día y sabor se suman y los ajustes se combinan clave por clave. El guardado al cerrar ya no pisa a otro equipo ni intenta cuerpos de más de 64 KB, y sin conexión se avisa. Probado con `node --test tests/` (21 pruebas, incluidos dos equipos simulados; el código anterior fallaba 4 de 6 escenarios).
- ✅ Revisión `/review` de gstack: encontró que una edición hecha durante una subida quedaba marcada como subida (podía perderse). Corregido, con su test.
- ⏳ 7, 8 Supabase Auth (contraseñas filtradas, registro abierto): se cambian en el panel.

Leyenda: 🔴 crítico · 🟠 importante · 🟡 menor · ✅ verificado correcto

---

## 🔴 Críticos (pérdida de datos)

### 1. El guardado al cerrar la pestaña está a punto de fallar siempre
`js/89-cuentas.js` (`pagehide`) envía `JSON.stringify(S)` con `fetch(..., {keepalive:true})`. Los navegadores **rechazan los cuerpos keepalive de más de 64 KB**, y el `catch(e){}` vacío oculta el error.
**Medido en Supabase:** el documento más grande ya ocupa **50.723 caracteres de JSON (~50 KB)**. Con unas pocas semanas más de ventas y producción, todo cierre de pestaña con cambios pendientes perderá esos cambios sin avisar.
*Arreglo:* subir con más frecuencia (sin esperar a `pagehide`), guardar `dirty` y avisar "cambios sin subir" al volver; a medio plazo, dividir el estado (ver 2).

### 2. Dos equipos a la vez: el último en guardar borra al otro
Sigue igual que en la auditoría anterior: `subir()` y `entrarCon()` hacen `upsert` del estado completo sin comparar `updated_at`. Si el mostrador registra ventas mientras el obrador edita una receta, se pierde uno de los dos.
*Arreglo corto:* `update ... where user_id = X and updated_at = <conocido>`; si no actualiza ninguna fila, bajar el remoto, fusionar por id (recetas, ventas y producción tienen `id`) y reintentar.
*Arreglo de fondo:* tablas por entidad (`recetas`, `ventas`, `produccion`) en lugar de un único JSON.

### 3. "Importar copia" reemplaza todo, sin confirmación y sin respaldo
`js/11-interfaz.js:5327`: elegir un archivo en Ajustes → *Importar copia* sobrescribe el estado completo al instante, y 1,5 s después `subir()` lo replica en Supabase y en los demás equipos. Elegir el archivo equivocado = perder todo.
*Arreglo:* `confirm()` con el resumen ("Vas a reemplazar 34 recetas y 210 ventas por 12 recetas…") y guardar antes una copia automática del estado anterior (descargable o en `localStorage`).

## 🟠 Importantes

### 4. XSS confirmado: nombre de ingrediente propio en el Formulador
`js/13-formulador-2.js:323`: `` `<option value="${I.id}">${I.n} …` `` sin `esc()`. En la prueba, un ingrediente llamado `<img src=x onerror=…>` **ejecutó código** al abrir el Formulador. Llega por *Importar recetas* (que también importa `customIngs` de un archivo ajeno). Como la sesión de Supabase vive en `localStorage`, un script inyectado podría leer el token.
Hay ~40 interpolaciones `${x.n}` sin `esc()`; la mayoría son nombres de la tabla `ingredientes` (fiables), pero conviene escapar todas por norma.

### 5. Receta importada sin `targets` queda imposible de abrir
`loadRecipe → initTargets` (`js/11-interfaz.js:639`) asume que `r.targets` existe. Una receta importada sin ese campo provoca `TypeError: Cannot set properties of undefined (setting 'fat')` y el botón **Abrir no hace nada**. La importación solo valida `r.items`.
*Arreglo:* `r.targets = r.targets || {}` en `initTargets`, y normalizar las recetas al importar.

### 6. Esquema de `heladeria_datos` fuera del repositorio
Supabase tiene la migración `20261214234339_datos_por_usuario` (tabla, RLS, trigger `heladeria_touch`), pero en `supabase/migrations/` no está. Si hubiera que recrear el proyecto, la tabla principal no se podría reconstruir desde el repo.

### 7. Protección contra contraseñas filtradas desactivada (sigue)
Advisor de seguridad de Supabase: *Leaked Password Protection Disabled*. Activarla en Authentication → Password security, y subir el mínimo de 6 a 8+ caracteres.

### 8. La biblioteca con derechos de autor la lee cualquiera que se registre
`biblioteca_leer` permite leer a todo usuario `authenticated`, y el registro es libre (botón *Crear cuenta*). En la práctica, cualquiera con un correo puede descargar las 644 fichas. Si el objetivo es protegerlas: desactivar el registro abierto o limitar la política a una lista de cuentas permitidas.

### 9. Navegación principal cortada en pantallas medianas
A 1.200 px y en tablet, los botones *Análisis* y *Solución* miden ~41 px y se ven como "Análi…" y "Solu…", montados sobre *Operación*. En móvil (375 px) la página se dibuja en miniatura: no hay versión táctil.

## 🟡 Menores

- **Accesibilidad:** 69 campos sin `<label>`, `aria-label`, `placeholder` ni `title` (38 en Ajustes, 21 en el Formulador).
- **Archivos que faltan (sigue):** `pdf/gelatologia.pdf` y `biblioteca/Formulacion_interactiva.html` dan 404.
- **Errores silenciosos:** `subir()` tiene `catch(e){}`: sin conexión no hay ningún indicador de "pendiente de subir".
- **Borrar un ingrediente propio** no avisa si hay recetas que lo usan (se probó: la app lo tolera, pero la receta cambia sin avisar).
- **Arranque:** ~90 peticiones (47 CSS + 42 JS) y 47 hojas que se pisan unas a otras ("rediseño", "ajustes-rojo", "ajustes-mandan"…). Funciona, pero cada cambio visual es arqueología. Conviene consolidar el CSS por pantalla.
- **Permisos de `anon`:** tiene `INSERT/UPDATE/DELETE/TRUNCATE` sobre `ingredientes` y `biblioteca` (valor por defecto de Supabase). RLS lo bloquea por la API, pero un `revoke all ... from anon` es más limpio.
- **Sin tests ni CI.**

## ✅ Verificado correcto

- Las 10 pestañas cargan **sin errores de JavaScript** con los 186 ingredientes reales.
- RLS activo en las 3 tablas; `heladeria_datos` limitado a `user_id = auth.uid()` en las 4 operaciones.
- Una receta que referencia un ingrediente inexistente se abre y calcula bien (`compute` lo ignora).
- Recetas y nombre de la heladería sí se escapan (el XSS se limitó al punto 4).
- Advisor de rendimiento de Supabase: sin avisos.

---

## Cómo usar gstack en este proyecto

Instalado: gstack 1.113.1, paquete Core-10, en `~/.claude/skills/gstack`. Hooks activos: guarda de comandos destructivos (`rm -rf`, `DROP TABLE`, force-push piden confirmación).

gstack trabaja sobre **ramas y diffs**, y su `/qa` necesita **una URL que se pueda recorrer**. Este proyecto no tenía ni tests ni un modo de prueba sin login; por eso el orden recomendado es:

1. **Preparar el terreno (una vez)**
   - Añadir al repo un banco de pruebas `qa/` (como el que usé: `qa.html` que siembra los ingredientes en la caché y abre la app en un iframe, sin Supabase). Solo con `ingredientes`, nunca con la biblioteca protegida.
   - Un test mínimo (Playwright o `node --test`) que recorra las pestañas y compruebe `compute()` con 2–3 recetas conocidas.
   - Añadir la migración de `heladeria_datos` al repo.

2. **Antes de arreglar algo grande → `/plan-eng-review`**
   Para los críticos 1 y 2 (sincronización), que tocan el modelo de datos. Fija el flujo de datos, los casos límite (offline, dos pestañas, token caducado) y qué tests hacen falta. Si el cambio es más de producto ("¿pasamos a tablas por entidad?"), usar `/autoplan`.

3. **Mientras se arregla → `/freeze js/89-cuentas.js`** para que el agente no toque nada más, y `/unfreeze` al terminar. Usar `/careful` cuando se trabaje con SQL de Supabase.

4. **Cada cambio, en una rama → `/review`**
   Revisa el diff contra condiciones de carrera, XSS y pérdida de datos. Es justo el tipo de fallo de esta app.

5. **Después → `/qa http://localhost:8000/qa/qa.html`**
   Abre un navegador real, recorre las pantallas, reproduce fallos y los corrige con un test. Para probar también el login, crear una cuenta de prueba en Supabase (no la tuya).

6. **Para publicar → `/gstack-ship`**
   Ejecuta los tests, revisa y abre el PR en GitHub con el registro de lo comprobado.

7. **Experiencia de usuario → instalar el paquete de diseño**
   `~/.claude/skills/gstack/setup --pack design` añade `/design-review`, útil para el punto 9 (navegación cortada, móvil) y para consolidar las 47 hojas CSS.

### Orden de trabajo sugerido
| # | Tarea | Skill gstack |
|---|---|---|
| 1 | Confirmación + respaldo en *Importar copia* (crítico 3) | `/review` → `/qa` |
| 2 | Escapar nombres (4) y `targets` por defecto (5) | `/review` → `/qa` |
| 3 | Activar contraseñas filtradas + registro (7, 8) | panel de Supabase |
| 4 | Sincronización segura y guardado al cerrar (1, 2) | `/plan-eng-review` → `/freeze` → `/review` → `/qa` |
| 5 | Navegación y móvil (9), etiquetas (a11y) | `--pack design` → `/design-review` |
