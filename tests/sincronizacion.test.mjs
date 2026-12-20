// Prueba el guardado real de js/89-cuentas.js con dos "equipos" que comparten
// una tabla heladeria_datos simulada en memoria (sin red ni cuentas reales).
// Ejecutar con:  node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const raiz = new URL('../', import.meta.url);
const FUSION = readFileSync(new URL('js/88-fusion.js', raiz), 'utf8');
const CUENTAS = readFileSync(new URL('js/89-cuentas.js', raiz), 'utf8');
const UID = '11111111-1111-1111-1111-111111111111';
const esperar = (ms = 30) => new Promise(r => setTimeout(r, ms));

/* jsonb devuelve las claves en otro orden: lo imitamos */
function ordenar(x) {
  if (Array.isArray(x)) return x.map(ordenar);
  if (x && typeof x === 'object') return Object.fromEntries(Object.keys(x).sort((a, b) => a.length - b.length || a.localeCompare(b)).map(k => [k, ordenar(x[k])]));
  return x;
}

function crearServidor() {
  const s = { fila: null, reloj: 0, caido: false, escrituras: 0 };
  s.sello = () => new Date(Date.UTC(2026, 11, 20, 12) + (++s.reloj) * 1000).toISOString().replace('Z', '+00:00');
  class Consulta {
    constructor() { this.op = 'select'; this.filtros = []; this.modo = 'lista'; }
    select() { return this; }
    update(v) { this.op = 'update'; this.valor = v; return this; }
    insert(v) { this.op = 'insert'; this.valor = v; return this; }
    upsert(v) { this.op = 'upsert'; this.valor = v; return this; }
    eq(c, v) { this.filtros.push([c, v]); return this; }
    maybeSingle() { this.modo = 'quizas'; return this; }
    single() { this.modo = 'uno'; return this; }
    then(ok, ko) { return Promise.resolve().then(() => this.ejecutar()).then(ok, ko); }
    ejecutar() {
      if (s.caido) return { data: null, error: { message: 'TypeError: Failed to fetch' } };
      const coincide = s.fila && this.filtros.every(([c, v]) => s.fila[c] === v);
      let filas = [];
      if (this.op === 'update') {
        if (coincide) { s.fila.datos = ordenar(JSON.parse(JSON.stringify(this.valor.datos))); s.fila.updated_at = s.sello(); s.escrituras++; filas = [{ updated_at: s.fila.updated_at }]; }
      } else if (this.op === 'insert') {
        if (s.fila) return { data: null, error: { code: '23505', message: 'duplicate key' } };
        s.fila = { user_id: this.valor.user_id, datos: ordenar(JSON.parse(JSON.stringify(this.valor.datos))), updated_at: s.sello() }; s.escrituras++;
        filas = [{ updated_at: s.fila.updated_at }];
      } else if (this.op === 'upsert') {
        throw new Error('upsert ciego: no debería usarse');
      } else if (coincide) filas = [JSON.parse(JSON.stringify(s.fila))];
      if (this.modo === 'quizas') return { data: filas[0] || null, error: null };
      if (this.modo === 'uno') return filas[0] ? { data: filas[0], error: null } : { data: null, error: { message: 'no rows' } };
      return { data: filas, error: null };
    }
  }
  s.cliente = () => ({ from: () => new Consulta(), auth: { onAuthStateChange() {}, getSession: async () => ({ data: { session: { user: { id: UID } } } }), signOut: async () => ({}) } });
  return s;
}

function crearEquipo(srv, estadoInicial) {
  const guardado = new Map();
  const localStorage = { getItem: k => guardado.has(k) ? guardado.get(k) : null, setItem: (k, v) => guardado.set(k, String(v)), removeItem: k => guardado.delete(k) };
  const ctx = { console, setTimeout, clearTimeout, Promise, JSON, Blob, Math, Object, Array, Map, Set, localStorage, toasts: [], __HC_TEST: true };
  ctx.window = ctx;
  ctx.HCUENTA = { activa: true, login: true, uid: UID, email: '', url: 'https://x.supabase.co', key: 'k', k: 'token', tabla: 'heladeria_datos' };
  ctx.hcSb = srv.cliente();
  ctx.supabase = { createClient: () => ctx.hcSb };
  ctx.document = { addEventListener() {}, querySelector: () => null, getElementById: () => null, visibilityState: 'visible' };
  ctx.addEventListener = () => {};
  ctx.location = { origin: '', pathname: '/', replace() {}, reload() {} };
  ctx.LS_KEY = 'heladeria.v1.' + UID;
  if (estadoInicial) localStorage.setItem(ctx.LS_KEY, JSON.stringify(estadoInicial));
  ctx.loadState = () => JSON.parse(localStorage.getItem(ctx.LS_KEY) || '{"settings":{},"recipes":[],"prod":[],"ventas":[],"customIngs":[],"stock":{},"ingOverrides":{}}');
  ctx.S = ctx.loadState();
  ctx.cur = null; ctx.render = () => {}; ctx.invalidateIngs = () => {}; ctx.toast = m => ctx.toasts.push(m);
  ctx.save = () => localStorage.setItem(ctx.LS_KEY, JSON.stringify(ctx.S));
  vm.createContext(ctx);
  vm.runInContext(FUSION, ctx);
  vm.runInContext(CUENTAS, ctx);
  ctx.editar = fn => { fn(ctx.S); ctx.save(); };          // como hace la app: cambia S y llama a save()
  ctx.subir = () => ctx.__hcSync.subir();
  ctx.sincronizar = () => ctx.__hcSync.sincronizar();
  ctx.meta = () => JSON.parse(localStorage.getItem('heladeria.sync.' + UID) || '{}');
  return ctx;
}

const inicial = () => ({
  settings: { nombre: 'Heladería' }, recipes: [{ id: 'r1', name: 'Vainilla', items: [{ id: 'leche', g: 600 }] }],
  prod: [], ventas: [{ d: '2026-12-20', rid: 'r1', b: 10, m: 0 }], customIngs: [], stock: {}, ingOverrides: {}
});

async function dosEquipos() {
  const srv = crearServidor();
  const A = crearEquipo(srv, inicial());
  await A.subir(); await esperar();                 // A crea la fila
  const B = crearEquipo(srv);                      // B entra con otro navegador vacío
  await esperar(); await B.sincronizar(); await esperar();
  return { srv, A, B };
}

test('un equipo nuevo recibe lo que hay en la cuenta', async () => {
  const { B } = await dosEquipos();
  assert.equal(B.S.recipes[0].name, 'Vainilla');
  assert.equal(B.meta().dirty, false);
});

test('dos equipos editan a la vez: no se pierde nada de ninguno', async () => {
  const { srv, A, B } = await dosEquipos();
  A.editar(S => { S.recipes.push({ id: 'ra', name: 'Fresa', items: [] }); S.ventas[0].b += 3; });
  B.editar(S => { S.recipes.push({ id: 'rb', name: 'Chocolate', items: [] }); S.ventas[0].b += 2; S.settings.nombre = 'La Nueva'; });
  await A.subir();
  await B.subir();                                 // B choca con A: combina y reintenta
  await esperar();
  const d = srv.fila.datos;
  assert.deepEqual(d.recipes.map(r => r.id).sort(), ['r1', 'ra', 'rb']);
  assert.equal(d.ventas[0].b, 15, 'las bolas de los dos equipos se suman');
  assert.equal(d.settings.nombre, 'La Nueva');
  assert.ok(B.toasts.some(t => /combinaron/.test(t)), 'B avisa de que combinó');
  assert.deepEqual(B.S.recipes.map(r => r.id).sort(), ['r1', 'ra', 'rb'], 'B ve lo de A');
  await A.sincronizar(); await esperar();
  assert.deepEqual(A.S.recipes.map(r => r.id).sort(), ['r1', 'ra', 'rb'], 'A recibe lo de B');
  assert.equal(A.S.ventas[0].b, 15);
});

test('un borrado en un equipo llega al otro y no se resucita', async () => {
  const { srv, A, B } = await dosEquipos();
  A.editar(S => { S.recipes = []; });
  await A.subir();
  B.editar(S => { S.settings.nombre = 'Otro'; });  // B toca otra cosa
  await B.subir(); await esperar();
  assert.equal(srv.fila.datos.recipes.length, 0);
  assert.equal(srv.fila.datos.settings.nombre, 'Otro');
});

test('sin conexión: avisa una vez, guarda en el equipo y sube al volver', async () => {
  const { srv, A } = await dosEquipos();
  srv.caido = true;
  A.editar(S => { S.recipes.push({ id: 'off', name: 'Sin red', items: [] }); });
  await A.subir();
  A.editar(S => { S.recipes[0].name = 'Vainilla 2'; });
  await A.subir();
  assert.equal(A.toasts.filter(t => /Sin conexión/.test(t)).length, 1);
  assert.equal(A.meta().dirty, true);
  assert.ok(A.localStorage.getItem(A.LS_KEY).includes('Sin red'));
  srv.caido = false;
  await A.sincronizar(); await esperar(50);
  assert.ok(srv.fila.datos.recipes.some(r => r.id === 'off'));
  assert.equal(A.meta().dirty, false);
});

test('cambios sin subir de un equipo que vuelve no pisan lo que hizo el otro', async () => {
  const { srv, A, B } = await dosEquipos();
  srv.caido = true;
  B.editar(S => { S.recipes.push({ id: 'rb', name: 'Hecha sin red', items: [] }); });
  await B.subir();
  srv.caido = false;
  A.editar(S => { S.recipes.push({ id: 'ra', name: 'Hecha en A', items: [] }); });
  await A.subir();
  await B.sincronizar(); await esperar(50);       // B vuelve con cambios pendientes
  assert.deepEqual(srv.fila.datos.recipes.map(r => r.id).sort(), ['r1', 'ra', 'rb']);
});

test('lo editado mientras se sube no se pierde si después guarda otro equipo', async () => {
  const { A, B } = await dosEquipos();
  A.editar(S => { S.settings.nombre = 'Primero'; });
  const subida = A.subir();                        // empieza a subir...
  A.editar(S => { S.recipes.push({ id: 'durante', name: 'Editada durante la subida', items: [] }); });
  await subida;
  assert.equal(A.meta().dirty, true, 'sigue habiendo algo sin subir');
  B.editar(S => { S.settings.moneda = '$'; });
  await B.subir(); await esperar();
  await A.sincronizar(); await esperar(50);         // A vuelve a mirar el servidor
  assert.ok(A.S.recipes.some(r => r.id === 'durante'), 'la edición sigue en A');
  assert.equal(A.S.settings.moneda, '$', 'y A recibe lo de B');
});

test('nunca se usa el upsert ciego de antes', async () => {
  const { A } = await dosEquipos();
  A.editar(S => { S.settings.nombre = 'X'; });
  await A.subir();                                 // el servidor simulado lanza error si se usa upsert
  assert.equal(A.meta().dirty, false);
});
