// La rejilla por día de la semana (T-016, CU-15). Datos inventados (RN-09).
//
// El calendario que usan estos tests:
// - noviembre de 2026 empieza en domingo: tiene 5 domingos, 5 lunes (2, 9, 16,
//   23, 30) y 4 martes;
// - diciembre de 2026 empieza en martes: tiene 4 lunes (7, 14, 21, 28) y
//   5 martes (1, 8, 15, 22, 29);
// - febrero de 2026 tiene 28 días: 4 de cada uno.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { estadoVacio } from '../src/core/modelo.js';
import { rejilla, fechasDelDiaEnElMes } from '../src/core/rejilla.js';
import { dibujarRejilla } from '../src/ui/pantallas/rejilla.js';
import { dibujarInicio } from '../src/ui/pantallas/inicio.js';

const HOY = '2026-12-11'; // viernes
const conDias = (dias) => ({ ...estadoVacio(), dias: Object.fromEntries(Object.entries(dias).map(([f, n]) => [f, { nivel: n }])) });
const LUNES = 0;
const MARTES = 1;

test('las fechas de un día de la semana dentro de un mes', () => {
  assert.deepEqual(fechasDelDiaEnElMes('2026-11', LUNES), ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30']);
  assert.deepEqual(fechasDelDiaEnElMes('2026-12', LUNES), ['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']);
  assert.deepEqual(fechasDelDiaEnElMes('2026-12', 6), ['2026-12-06', '2026-12-13', '2026-12-20', '2026-12-27']);
});

test('los meses van del primero anotado al de hoy, y hay siete bloques de lunes a domingo', () => {
  const r = rejilla(conDias({ '2026-11-09': 3 }), HOY);
  assert.deepEqual(r.meses, ['2026-11', '2026-12']);
  assert.deepEqual(r.bloques.map((b) => b.dia), [0, 1, 2, 3, 4, 5, 6]);
});

test('la fila N cruza el N.º lunes de cada mes', () => {
  const r = rejilla(conDias({ '2026-11-16': 4, '2026-12-07': 2 }), HOY);
  const lunes = r.bloques[LUNES];
  assert.deepEqual(lunes.filas.map((f) => f.orden), [1, 2, 3, 4, 5]);
  assert.deepEqual(lunes.filas[2].celdas[0], { tipo: 'con dolor', fecha: '2026-11-16', nivel: 4 }, '3.º lunes de noviembre');
  assert.deepEqual(lunes.filas[0].celdas[1], { tipo: 'con dolor', fecha: '2026-12-07', nivel: 2 }, '1.º lunes de diciembre');
});

test('las cinco celdas: con dolor, sin dolor, sin anotar, futuro y no existe', () => {
  const r = rejilla(conDias({ '2026-11-02': 0, '2026-11-09': 5 }), HOY);
  const [nov, dic] = [0, 1];
  const fila = (n) => r.bloques[LUNES].filas[n - 1].celdas;
  assert.deepEqual(fila(1)[nov], { tipo: 'sin dolor', fecha: '2026-11-02', nivel: 0 });
  assert.deepEqual(fila(2)[nov], { tipo: 'con dolor', fecha: '2026-11-09', nivel: 5 });
  assert.deepEqual(fila(3)[nov], { tipo: 'sin anotar', fecha: '2026-11-16' });
  assert.deepEqual(fila(1)[dic], { tipo: 'sin anotar', fecha: '2026-12-07' }, 'el 7 ya pasó y no se anotó');
  assert.deepEqual(fila(2)[dic], { tipo: 'futuro', fecha: '2026-12-14' }, 'el 14 todavía no pasó: no es un hueco');
  assert.deepEqual(fila(5)[dic], { tipo: 'no existe' }, 'diciembre no tiene 5.º lunes');
  assert.deepEqual(fila(5)[nov], { tipo: 'sin anotar', fecha: '2026-11-30' });
});

test('hoy cuenta como pasado: anotado o sin anotar, nunca futuro', () => {
  const r = rejilla(conDias({ '2026-11-02': 1 }), HOY);
  const viernes = r.bloques[4];
  assert.deepEqual(viernes.filas[1].celdas[1], { tipo: 'sin anotar', fecha: '2026-12-11' });
});

test('un bloque tiene tantas filas como el mes que más veces tuvo ese día', () => {
  const r = rejilla(conDias({ '2026-11-02': 1 }), HOY);
  assert.equal(r.bloques[MARTES].filas.length, 5, 'diciembre tiene 5 martes');
  assert.deepEqual(r.bloques[MARTES].filas[4].celdas[0], { tipo: 'no existe' }, 'noviembre, 4');
  assert.equal(r.bloques[4].filas.length, 4, 'ni noviembre ni diciembre tienen 5 viernes');

  // Con un solo febrero de 28 días, ningún bloque tiene 5.º: no hay filas enteras tachadas.
  const febrero = rejilla(conDias({ '2026-02-03': 2 }), '2026-02-28');
  assert.deepEqual(febrero.meses, ['2026-02']);
  assert.deepEqual(febrero.bloques.map((b) => b.filas.length), [4, 4, 4, 4, 4, 4, 4]);
});

test('el pie: el promedio de ese día de la semana en cada mes, sin contar los días sin anotar', () => {
  // Lunes de noviembre: 4, 0 y tres sin anotar. Lunes de diciembre: ninguno.
  const r = rejilla(conDias({ '2026-11-02': 4, '2026-11-09': 0, '2026-11-03': 3 }), HOY);
  assert.deepEqual(r.bloques[LUNES].pie, [{ anotados: 2, promedio: 2 }, { anotados: 0, promedio: null }],
    'el 0 cuenta (si no, daría 4); un mes sin lunes anotados no tiene promedio, no 0');
  assert.deepEqual(r.bloques[MARTES].pie[0], { anotados: 1, promedio: 3 });
});

test('sin nada anotado, no hay meses ni filas', () => {
  const r = rejilla(estadoVacio(), HOY);
  assert.deepEqual(r.meses, []);
  assert.deepEqual(r.bloques.map((b) => b.filas.length), [0, 0, 0, 0, 0, 0, 0]);
});

// ── La pantalla ──────────────────────────────────────────────────────────────

const html = dibujarRejilla({ hoy: HOY, estado: conDias({ '2026-11-02': 0, '2026-11-09': 5, '2026-11-03': 3 }) });
const cuantas = (texto, clase) => texto.split(`class="rejilla-celda ${clase}"`).length - 1;

test('sin días anotados no hay tarjeta: la evolución ya lo dice', () => {
  assert.equal(dibujarRejilla({ hoy: HOY, estado: estadoVacio() }), '');
});

test('cada bloque abre con el nombre del día y los meses, para no perderlos al bajar', () => {
  assert.match(html, /<th scope="rowgroup">Lunes<\/th><th scope="col">nov 26<\/th><th scope="col">dic 26<\/th>/);
  assert.match(html, /<th scope="rowgroup">Domingo<\/th>/);
  assert.equal(html.split('scope="rowgroup"').length - 1, 7);
  assert.match(html, /<th scope="row">5\.º<\/th>/);
});

test('cada celda con nivel lleva su color y su número (PRODUCTO §8)', () => {
  assert.match(html, /class="rejilla-celda nivel-5" title="[^"]*9 de noviembre[^"]*: nivel 5">5<\/td>/);
  assert.match(html, /class="rejilla-celda nivel-0" title="[^"]*: sin dolor">0<\/td>/);
});

test('los vacíos se distinguen, y cada uno dice qué es para un lector de pantalla', () => {
  assert.match(html, /class="rejilla-celda sin-anotar"[^>]*><span class="para-lector">sin anotar<\/span>/);
  assert.match(html, /class="rejilla-celda no-existe"><span class="para-lector">no hubo<\/span>/);
  assert.match(html, /class="rejilla-celda futuro"><span class="para-lector">todavía no pasó<\/span>/);
  // Noviembre: 30 días, todos pasados. Diciembre: 11 pasados y 20 por venir.
  // Una celda por día que existió, y las tachadas completan los bloques de 5 filas.
  assert.equal(cuantas(html, 'futuro'), 20);
  assert.equal(cuantas(html, 'nivel-0') + cuantas(html, 'nivel-5') + cuantas(html, 'nivel-3') + cuantas(html, 'sin-anotar'), 30 + 11);
  // Bloques de 5 filas: domingo, lunes (por noviembre), martes, miércoles y
  // jueves (por diciembre) → 5 filas × 2 meses × 5 bloques + 4 × 2 × 2 = 66 celdas.
  assert.equal(cuantas(html, 'no-existe'), 66 - 61);
});

test('el pie de cada bloque: el promedio por mes, o una raya si no hubo días anotados', () => {
  assert.match(html, /<tr class="pie-bloque"><th scope="row">Promedio<\/th><td>2,5<\/td><td>—<\/td><\/tr>/, 'lunes: 0 y 5');
  assert.match(html, /<td>3,0<\/td><td>—<\/td>/, 'martes');
});

test('la tabla se desliza sola, con nombre para recordar dónde quedó', () => {
  assert.match(html, /<div class="desliza" data-desliza="rejilla">/);
});

test('va en la pestaña Evolución, después del gráfico y antes del promedio por día', () => {
  const estado = conDias({ '2026-11-02': 2 });
  const base = {
    version: '0', hoy: HOY, ahora: '10:00', fecha: HOY, estado, guarda: true,
    lectura: { incidencias: [], puedeGuardar: true }, respaldo: { ultimoRespaldo: null, persistencia: null, carga: null, copias: [] },
  };
  const evo = dibujarInicio({ ...base, pantalla: 'evolucion' });
  const i = (s) => evo.indexOf(s);
  assert.ok(i('id="evolucion"') < i('id="rejilla"') && i('id="rejilla"') < i('id="semana"'));
  assert.doesNotMatch(dibujarInicio({ ...base, pantalla: 'dia' }), /id="rejilla"/);
});
