// ¿Este tratamiento cambió algo? (T-015, CU-09). Datos inventados (RN-09).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { estadoVacio, agregarTratamiento } from '../src/core/modelo.js';
import { cuentasDeVentana, antesYDurante } from '../src/core/comparar.js';
import { dibujarTratamientos } from '../src/ui/pantallas/tratamientos.js';

const HOY = '2026-12-11';
const conDias = (dias) => ({ ...estadoVacio(), dias: Object.fromEntries(Object.entries(dias).map(([f, n]) => [f, { nivel: n }])) });
const periodo = (inicio, fin = null) => ({ id: 1, medicamento: 'Crónico B', dosis: '1 u', inicio, fin });

test('las cuentas de una ventana: sin anotar no cuenta; el 0 sí, en el grupo de menos de 3', () => {
  const e = conDias({ '2026-11-30': 4, '2026-12-01': 0, '2026-12-03': 2, '2026-12-05': 5 });
  assert.deepEqual(cuentasDeVentana(e, '2026-12-01', '2026-12-04'), {
    desde: '2026-12-01', hasta: '2026-12-04', dias: 4, anotados: 2, grupos: { debajo: 2, tres: 0, encima: 0 }, promedio: 1,
  });
  assert.deepEqual(cuentasDeVentana(e, '2026-12-02', '2026-12-02'), {
    desde: '2026-12-02', hasta: '2026-12-02', dias: 1, anotados: 0, grupos: { debajo: 0, tres: 0, encima: 0 }, promedio: null,
  });
  assert.equal(cuentasDeVentana(e, '2026-11-30', '2026-12-05').anotados, 4, 'los dos bordes adentro');
  assert.deepEqual(cuentasDeVentana(e, '2026-11-30', '2026-12-05').grupos, { debajo: 2, tres: 0, encima: 2 });
});

test('antes y durante tienen el mismo largo, y el antes termina el día anterior al inicio', () => {
  const r = antesYDurante(estadoVacio(), periodo('2026-12-01'), HOY);
  assert.equal(r.durante.desde, '2026-12-01');
  assert.equal(r.durante.hasta, HOY);
  assert.equal(r.durante.dias, 11);
  assert.equal(r.antes.dias, 11);
  assert.equal(r.antes.desde, '2026-11-20');
  assert.equal(r.antes.hasta, '2026-11-30');
});

test('un período terminado va hasta su fin; uno que termina después de hoy, hasta hoy', () => {
  const cerrado = antesYDurante(estadoVacio(), periodo('2026-11-01', '2026-11-10'), HOY);
  assert.equal(cerrado.durante.hasta, '2026-11-10');
  assert.equal(cerrado.durante.dias, 10);
  assert.equal(cerrado.antes.desde, '2026-10-22');
  const futuro = antesYDurante(estadoVacio(), periodo('2026-12-10', '2026-12-31'), HOY);
  assert.equal(futuro.durante.hasta, HOY);
  assert.equal(futuro.durante.dias, 2);
  const terminaHoy = antesYDurante(estadoVacio(), periodo('2026-12-10', HOY), HOY);
  assert.equal(terminaHoy.durante.hasta, HOY);
});

test('un período que empieza hoy compara un día con el de ayer; uno futuro no compara', () => {
  const r = antesYDurante(conDias({ '2026-12-10': 3, '2026-12-11': 1 }), periodo(HOY), HOY);
  assert.equal(r.durante.dias, 1);
  assert.equal(r.antes.desde, '2026-12-10');
  assert.equal(r.antes.promedio, 3);
  assert.equal(r.durante.promedio, 1);
  assert.equal(antesYDurante(estadoVacio(), periodo('2026-12-12'), HOY), null);
});

test('cruza meses y años sin perder días', () => {
  const r = antesYDurante(estadoVacio(), periodo('2027-01-02', '2027-01-03'), '2027-02-01');
  assert.equal(r.antes.desde, '2026-12-31');
  assert.equal(r.antes.hasta, '2027-01-01');
});

// ── La pantalla ──

const conTratamientos = (estado, ...lista) => lista.reduce((e, t) => agregarTratamiento(e, t).estado, estado);

test('cada período lleva su tabla de antes y durante, y la tarjeta dice que no prueba causalidad', () => {
  const e = conTratamientos(conDias({ '2026-11-29': 4, '2026-11-30': 2, '2026-12-01': 1, '2026-12-02': 0 }),
    { medicamento: 'Crónico B', dosis: '1 u', inicio: '2026-12-01', fin: '2026-12-02' });
  const html = dibujarTratamientos({ hoy: HOY, estado: e, editable: true });
  assert.match(html, /No dice que el tratamiento haya causado el cambio/);
  assert.match(html, /Antes: los 2 días anteriores, del 29\/11\/2026 al 30\/11\/2026\.\s+Durante: del 1\/12\/2026 al 2\/12\/2026\./);
  assert.match(html, /<th scope="row">Promedio<\/th><td>3,0<\/td><td>0,5<\/td>/);
  // Antes: 4 y 2. Durante: 1 y 0.
  assert.match(html, /<th scope="row">Días con menos de 3<\/th><td>1<\/td><td>2<\/td>/);
  assert.match(html, /<th scope="row">Días con 3<\/th><td>0<\/td><td>0<\/td>/);
  assert.match(html, /<th scope="row">Días con más de 3<\/th><td>1<\/td><td>0<\/td>/);
  assert.doesNotMatch(html, /con dolor/i);
  assert.match(html, /<th scope="row">Días anotados<\/th><td>2 de 2<\/td><td>2 de 2<\/td>/);
  assert.doesNotMatch(html, /no hay con qué comparar/);
});

test('sin días anotados antes lo dice, con rayas en vez de ceros', () => {
  const e = conTratamientos(conDias({ '2026-12-05': 2 }), { medicamento: 'Crónico B', dosis: '1 u', inicio: '2026-12-05' });
  const html = dibujarTratamientos({ hoy: HOY, estado: e, editable: true });
  assert.match(html, /<th scope="row">Promedio<\/th><td>—<\/td><td>2,0<\/td>/);
  assert.match(html, /<th scope="row">Días con menos de 3<\/th><td>—<\/td><td>1<\/td>/);
  assert.match(html, /<th scope="row">Días con más de 3<\/th><td>—<\/td><td>0<\/td>/);
  assert.match(html, /<th scope="row">Días anotados<\/th><td>0 de 7<\/td><td>1 de 7<\/td>/);
  assert.match(html, /Antes de que empezara no hay días anotados: no hay con qué comparar\./);
});

test('un período de un día dice "el día anterior"; uno que no empezó no tiene tabla', () => {
  const e = conTratamientos(estadoVacio(),
    { medicamento: 'Crónico B', dosis: '1 u', inicio: HOY },
    { medicamento: 'Último Z', dosis: '3 u', inicio: '2026-12-20' });
  const html = dibujarTratamientos({ hoy: HOY, estado: e, editable: true });
  assert.match(html, /Antes: el día anterior, del 10\/12\/2026 al 10\/12\/2026\./);
  assert.equal(html.match(/<table class="antes-durante">/g).length, 1);
});

test('sin tratamientos no aparece la aclaración', () => {
  assert.doesNotMatch(dibujarTratamientos({ hoy: HOY, estado: estadoVacio(), editable: true }), /causado el cambio/);
});
