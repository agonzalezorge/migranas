// El promedio por día de la semana (T-013, CU-07). Datos inventados (RN-09).
// 2026-12-07 es lunes.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { estadoVacio } from '../src/core/modelo.js';
import { nombreDelDia } from '../src/core/fechas.js';
import { promedioPorDiaDeLaSemana } from '../src/core/semana.js';
import { dibujarSemana, largoDeBarra } from '../src/ui/pantallas/semana.js';
import { dibujarInicio } from '../src/ui/pantallas/inicio.js';

const HOY = '2026-12-11';
const conDias = (dias) => ({ ...estadoVacio(), dias: Object.fromEntries(Object.entries(dias).map(([f, n]) => [f, { nivel: n }])) });

test('el nombre de cada día, con el lunes primero', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(nombreDelDia), ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']);
});

test('cada día de la semana: promedio, sobre cuántos días y cuántos con dolor', () => {
  // Dos lunes (4 y 0), un martes (3), un domingo (2).
  const r = promedioPorDiaDeLaSemana(conDias({ '2026-11-30': 4, '2026-12-07': 0, '2026-12-08': 3, '2026-12-06': 2 }), HOY);
  assert.deepEqual(r.dias[0], { dia: 0, anotados: 2, conDolor: 1, promedio: 2 });
  assert.deepEqual(r.dias[1], { dia: 1, anotados: 1, conDolor: 1, promedio: 3 });
  assert.deepEqual(r.dias[6], { dia: 6, anotados: 1, conDolor: 1, promedio: 2 });
  assert.deepEqual(r.dias[2], { dia: 2, anotados: 0, conDolor: 0, promedio: null }, 'sin días no es cero (RN-02)');
  assert.equal(r.dias.length, 7);
  assert.equal(r.desde, '2026-11-30');
  assert.equal(r.hasta, '2026-12-08');
  assert.equal(r.anotados, 4);
  assert.equal(r.convertidos, 0);
});

test('un 0 cuenta en el denominador; un día sin anotar, no', () => {
  const r = promedioPorDiaDeLaSemana(conDias({ '2026-11-30': 4, '2026-12-07': 0 }), HOY);
  assert.equal(r.dias[0].promedio, 2, 'si el 0 no contara, daría 4');
});

test('sin días: todo en null, y nada que contar', () => {
  const r = promedioPorDiaDeLaSemana(estadoVacio(), HOY);
  assert.equal(r.desde, null);
  assert.equal(r.hasta, null);
  assert.equal(r.anotados, 0);
  assert.ok(r.dias.every((d) => d.promedio === null));
});

test('un día con fecha futura no entra, aunque venga en un respaldo', () => {
  const r = promedioPorDiaDeLaSemana(conDias({ '2026-12-07': 1, '2026-12-14': 5 }), HOY);
  assert.equal(r.dias[0].promedio, 1);
  assert.equal(r.hasta, '2026-12-07');
  assert.equal(promedioPorDiaDeLaSemana(conDias({ '2026-12-11': 2 }), HOY).anotados, 1, 'hoy sí entra');
});

test('el período sale de las fechas ordenadas, no del orden en que se guardaron', () => {
  const r = promedioPorDiaDeLaSemana(conDias({ '2026-12-08': 1, '2026-10-05': 2, '2026-11-01': 3 }), HOY);
  assert.equal(r.desde, '2026-10-05');
  assert.equal(r.hasta, '2026-12-08');
});

test('cuenta los días convertidos de la escala vieja', () => {
  const e = { ...estadoVacio(), dias: { '2026-11-02': { nivel: 3, nivelOriginal: 5 }, '2026-11-03': { nivel: 1 } } };
  assert.equal(promedioPorDiaDeLaSemana(e, HOY).convertidos, 1);
});

// ── La pantalla ──

test('el largo de la barra va de 0 a 5, no del máximo de los datos', () => {
  assert.equal(largoDeBarra(0), 0);
  assert.equal(largoDeBarra(5), 100);
  assert.equal(largoDeBarra(2.5), 50);
  assert.equal(largoDeBarra(1 / 3), 6.67);
});

test('siete filas: con barra y su número, o "sin días anotados"', () => {
  const html = dibujarSemana({ hoy: HOY, estado: conDias({ '2026-11-30': 4, '2026-12-07': 0, '2026-12-08': 3 }) });
  assert.match(html, /<span class="nombre-dia">Lunes<\/span>\s*<span class="pista" aria-hidden="true"><span class="barra" style="width: 40%"><\/span><\/span>\s*<span class="valor"><strong>2,0<\/strong>\s*<span class="suave">2 días<\/span>/);
  assert.match(html, /Martes[\s\S]*?width: 60%[\s\S]*?<strong>3,0<\/strong>\s*<span class="suave">1 día<\/span>/);
  assert.match(html, /<li class="sin-dias">\s*<span class="nombre-dia">Miércoles<\/span>[\s\S]*?sin días anotados/);
  assert.equal(html.match(/<li class="sin-dias">/g).length, 5);
  assert.match(html, /con todo lo anotado del\s+30\/11\/2026 al 8\/12\/2026/);
  assert.doesNotMatch(html, /escala de 1 a 10/);
});

test('un día de la semana con todo en 0 tiene su 0,0, no "sin días"', () => {
  const html = dibujarSemana({ hoy: HOY, estado: conDias({ '2026-12-07': 0 }) });
  assert.match(html, /Lunes[\s\S]*?width: 0%[\s\S]*?<strong>0,0<\/strong>/);
});

test('sin nada anotado no hay tarjeta', () => {
  assert.equal(dibujarSemana({ hoy: HOY, estado: estadoVacio() }), '');
});

test('avisa cuántos días vinieron de la escala vieja', () => {
  const uno = { ...estadoVacio(), dias: { '2026-11-02': { nivel: 3, nivelOriginal: 5 }, '2026-11-03': { nivel: 1 } } };
  assert.match(dibujarSemana({ hoy: HOY, estado: uno }), /Incluye 1 día anotado en la\s+escala de 1 a 10 y convertido a la de 1 a 5/);
  const dos = { ...estadoVacio(), dias: { '2026-11-02': { nivel: 3, nivelOriginal: 5 }, '2026-11-03': { nivel: 1, nivelOriginal: 2 } } };
  assert.match(dibujarSemana({ hoy: HOY, estado: dos }), /Incluye 2 días anotados en la\s+escala de 1 a 10 y convertidos a la de 1 a 5/);
});

test('va en la pestaña Evolución, debajo de la evolución', () => {
  const base = {
    version: '0', hoy: HOY, ahora: '10:00', fecha: HOY, estado: conDias({ '2026-12-07': 2 }), guarda: true,
    lectura: { incidencias: [], puedeGuardar: true }, respaldo: { ultimoRespaldo: null, persistencia: null, carga: null, copias: [] },
  };
  const evolucion = dibujarInicio({ ...base, pantalla: 'evolucion' });
  assert.ok(evolucion.indexOf('id="evolucion"') < evolucion.indexOf('id="semana"'));
  assert.ok(evolucion.indexOf('id="semana"') > 0);
  assert.doesNotMatch(dibujarInicio({ ...base, pantalla: 'mes' }), /id="semana"/);
});
