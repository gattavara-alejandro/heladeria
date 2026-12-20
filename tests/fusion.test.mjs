// Pruebas de js/88-fusion.js — ejecutar con:  node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { fusionar, igual } = require('../js/88-fusion.js');

const clon = x => JSON.parse(JSON.stringify(x));
const base = {
  settings: { nombre: 'Heladería', moneda: '€', obrador: { tVitrina: -12 } },
  recipes: [{ id: 'r1', name: 'Vainilla', items: [{ id: 'leche', g: 600 }] }],
  prod: [{ id: 'p1', recipeId: 'r1', kg: 5, status: 'plan' }],
  ventas: [{ d: '2026-12-20', rid: 'r1', b: 10, m: 0 }],
  customIngs: [], stock: { leche: 10 }, ingOverrides: {}
};

test('sin cambios en ningún lado devuelve lo mismo', () => {
  assert.ok(igual(fusionar(base, clon(base), clon(base)), base));
});

test('el orden de las claves (jsonb) no cuenta como cambio', () => {
  const remoto = JSON.parse(JSON.stringify(base, Object.keys(base).sort()));
  const local = clon(base); local.settings.nombre = 'Nueva';
  assert.equal(fusionar(base, local, remoto).settings.nombre, 'Nueva');
});

test('recetas nuevas en cada equipo: quedan las dos', () => {
  const a = clon(base); a.recipes.push({ id: 'ra', name: 'Fresa', items: [] });
  const b = clon(base); b.recipes.push({ id: 'rb', name: 'Chocolate', items: [] });
  const f = fusionar(base, a, b);
  assert.deepEqual(f.recipes.map(r => r.id).sort(), ['r1', 'ra', 'rb']);
});

test('borrado en un equipo y sin tocar en el otro: se borra', () => {
  const a = clon(base); a.recipes = [];
  const f = fusionar(base, a, clon(base));
  assert.equal(f.recipes.length, 0);
  const g = fusionar(base, clon(base), a);
  assert.equal(g.recipes.length, 0);
});

test('borrado en un equipo y editado en el otro: se conserva la edición', () => {
  const a = clon(base); a.recipes = [];
  const b = clon(base); b.recipes[0].name = 'Vainilla de Madagascar';
  assert.equal(fusionar(base, a, b).recipes[0].name, 'Vainilla de Madagascar');
});

test('la misma receta, campos distintos en cada equipo: se combinan', () => {
  const a = clon(base); a.recipes[0].name = 'Vainilla 2';
  const b = clon(base); b.recipes[0].nota = 'menos azúcar';
  const r = fusionar(base, a, b).recipes[0];
  assert.equal(r.name, 'Vainilla 2');
  assert.equal(r.nota, 'menos azúcar');
});

test('el mismo campo en los dos equipos: gana este equipo', () => {
  const a = clon(base); a.settings.nombre = 'Local';
  const b = clon(base); b.settings.nombre = 'Remoto';
  assert.equal(fusionar(base, a, b).settings.nombre, 'Local');
});

test('ventas del mismo día y sabor en dos equipos: se suman', () => {
  const a = clon(base); a.ventas[0].b = 13;            // +3 en el mostrador
  const b = clon(base); b.ventas[0].b = 12; b.ventas[0].m = 0.5; // +2 y merma en el obrador
  const v = fusionar(base, a, b).ventas[0];
  assert.equal(v.b, 15);
  assert.equal(v.m, 0.5);
});

test('ventas nuevas del mismo día en dos equipos (sin base): se suman', () => {
  const a = clon(base); a.ventas.push({ d: '2026-12-21', rid: 'r1', b: 4, m: 0 });
  const b = clon(base); b.ventas.push({ d: '2026-12-21', rid: 'r1', b: 6, m: 0 });
  const v = fusionar(base, a, b).ventas.find(x => x.d === '2026-12-21');
  assert.equal(v.b, 10);
});

test('ajustes anidados y stock se combinan clave por clave', () => {
  const a = clon(base); a.settings.obrador.tVitrina = -14; a.stock.leche = 8;
  const b = clon(base); b.settings.moneda = '$'; b.stock.nata = 3;
  const f = fusionar(base, a, b);
  assert.equal(f.settings.obrador.tVitrina, -14);
  assert.equal(f.settings.moneda, '$');
  assert.deepEqual(f.stock, { leche: 8, nata: 3 });
});

test('sin base (equipos de antes de este cambio): no se pierde nada', () => {
  const a = clon(base); a.recipes.push({ id: 'ra', name: 'A', items: [] });
  const b = clon(base); b.recipes.push({ id: 'rb', name: 'B', items: [] });
  const f = fusionar(null, a, b);
  assert.deepEqual(f.recipes.map(r => r.id).sort(), ['r1', 'ra', 'rb']);
});

test('sin base, una venta que ya existía no se cuenta dos veces', () => {
  const a = clon(base); a.ventas[0].b = 13;   // ya tenía 10, sumó 3
  const b = clon(base);                       // sigue en 10
  assert.equal(fusionar(null, a, b).ventas[0].b, 13);
});

test('elementos con id repetido no se pierden', () => {
  const b0 = clon(base); b0.prod.push({ id: 'p1', recipeId: 'r1', kg: 2, status: 'plan' });
  const a = clon(b0); a.settings.nombre = 'X';
  const f = fusionar(b0, a, clon(b0));
  assert.equal(f.prod.length, 2);
});

test('no modifica los objetos de entrada', () => {
  const a = clon(base); a.ventas[0].b = 13;
  const b = clon(base); b.ventas[0].b = 12;
  const copiaA = clon(a), copiaB = clon(b);
  fusionar(base, a, b);
  assert.deepEqual(a, copiaA); assert.deepEqual(b, copiaB);
});
