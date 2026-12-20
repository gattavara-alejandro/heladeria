# Auditoría — heladeria_online (index.html)

Fecha: 2026-12-20. Método: checklist de `/review` de gstack (pasada crítica + informativa) aplicado al archivo entero, más un recorrido estilo `/qa` en Chromium headless.

## Críticos

1. **Sincronización entre equipos: el último en guardar pisa al otro, sin avisar.**
   `subir()` y `entrarCon()` hacen `upsert` del estado `S` completo sin comprobar si el servidor cambió desde el último `updated_at` conocido. Si el equipo A y el B editan a la vez, gana el último en subir y los cambios del otro se pierden. El mismo riesgo existe cuando un equipo con cambios offline (`dirty`) vuelve a entrar.
   *Arreglo:* guardar con control de concurrencia (`update ... where updated_at = <conocido>`; si no actualiza filas, avisar o fusionar), o pasar a filas por entidad (recetas, ventas...) en lugar de un único JSON.

2. **Último guardado al cerrar la pestaña (`pagehide`) puede fallar en silencio.**
   `fetch(..., {keepalive:true})` tiene un límite de cuerpo de 64 KB y usa el `access_token` guardado, que puede haber caducado. Hoy los datos ocupan ~12 KB, pero con el uso crecerán. Además el `catch` vacío oculta el fallo.
   *Arreglo:* mantener `dirty=true` hasta confirmar respuesta (ya ocurre) y mostrar un aviso de “cambios sin subir” al volver; comprimir o recortar el payload; no depender de `pagehide` como única vía.

## Importantes

3. ✅ *Resuelto en la migración: la biblioteca y los ingredientes viven en Supabase.* **Contenido con derechos de autor en el código.** `BIBLIO_GELATO` (~720 KB) son extractos del libro *Gelatología* (Paolo Cappellini) y `BIBLIO_TEORIA` es material del máster EPGB. Publicarlo en un repo público puede infringir derechos. Mantener el repo privado o sacar esos textos a un archivo no versionado.
4. ✅ *Resuelto en la migración: separado en `css/`, `js/` y `vendor/`.* **Archivo monolítico de 2,4 MB / 15.000 líneas** con 43 bloques `<script>`, una fuente woff2 en base64 y supabase-js incrustado. Difícil de revisar por diffs (y gstack trabaja con diffs). Separar en `index.html`, `css/`, `js/` (módulos por pestaña) y `data/` (bibliotecas en JSON cargadas bajo demanda).
5. **Recursos referenciados que no están en el proyecto:** `pdf/gelatologia.pdf` y `biblioteca/Formulacion_interactiva.html`. Los botones que los abren darán 404.
6. **Supabase Auth: protección contra contraseñas filtradas desactivada** (advisor de seguridad). Activarla en Authentication → Password security. Contraseña mínima actual: 6 caracteres.

## Correcto / verificado

- **RLS** activo en `heladeria_datos` con políticas de lectura/alta/cambio/borrado `user_id = auth.uid()`. La clave `sb_publishable_…` en el HTML es pública por diseño; con este RLS no expone datos ajenos.
- **XSS:** 80 asignaciones a `innerHTML`; los textos de usuario (nombres de recetas, ajustes, avisos) pasan por `esc()`. No hay `eval`, `new Function` ni `document.write`.
- **QA en navegador:** carga en ~0,3 s en local, se recorrieron las 13 pestañas sin errores de JavaScript ni de consola.

## Menores

- 34 `input` sin `<label>`, `aria-label` ni placeholder (accesibilidad / lectores de pantalla).
- Enlaces `http://` (cenicana.org, azucarera.es): pasar a `https://`.
- Varios `catch(e){}` vacíos en la sincronización: registrar el error al menos en consola.
- Sin tests ni CI: `/review`, `/qa` y `/gstack-ship` rinden mucho más con una mínima batería (p. ej. Playwright que recorra las pestañas y pruebe `compute()` con recetas conocidas).
