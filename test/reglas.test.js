// Las reglas de cada familia: cuánto se usó y cuánto queda (T-025). Datos
// inventados (RN-09).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { estadoVacio, agregarToma, fijarFamilia, fijarReglas, consumosPorMes } from '../src/core/modelo.js';
import { usoDeLaFamilia, reglasDelDia, describirReglas, escribirReglas } from '../src/core/reglas.js';

const HOY = '2026-12-11';

/** Un estado con tomas `[fecha, hora, medicamento, cantidad]`, familias y reglas. */
function con({ tomas = [], familias = {}, reglas = {} }) {
  let e = estadoVacio();
  for (const [fecha, hora, medicamento, cantidad = 1] of tomas) e = agregarToma(e, { fecha, hora, medicamento, cantidad }).estado;
  for (const [nombre, familia] of Object.entries(familias)) e = fijarFamilia(e, nombre, familia).estado;
  for (const [familia, r] of Object.entries(reglas)) e = fijarReglas(e, familia, r).estado;
  return e;
}

test('las marcas de una familia suman juntas; las de otra familia y las sin familia, no', () => {
  const e = con({
    tomas: [[HOY, '08:00', 'Marca A', 2], [HOY, '12:00', 'Marca B'], [HOY, '09:00', 'Otra C'], [HOY, '10:00', 'Suelta D']],
    familias: { 'Marca A': 'triptanes', 'Marca B': 'triptanes', 'Otra C': 'antiinflamatorios' },
  });
  assert.equal(usoDeLaFamilia(e, 'triptanes', HOY).dia, 3, 'los consumos son la suma de las cantidades');
  assert.equal(usoDeLaFamilia(e, 'antiinflamatorios', HOY).dia, 1);
  assert.equal(usoDeLaFamilia(e, 'analgesicos', HOY).dia, 0);
});

test('los 7 días son el día y los 6 anteriores, una ventana que se corre', () => {
  const e = con({
    tomas: [['2026-12-04', null, 'Triptanes'], ['2026-12-05', null, 'Triptanes', 2], ['2026-12-11', null, 'Triptanes'], ['2026-12-12', null, 'Triptanes']],
  });
  assert.equal(usoDeLaFamilia(e, 'triptanes', HOY).semana, 3, 'del 5 al 11: no el 4, no el 12');
  assert.equal(usoDeLaFamilia(e, 'triptanes', '2026-12-10').semana, 3, 'del 4 al 10');
  assert.equal(usoDeLaFamilia(e, 'triptanes', '2026-12-03').semana, 0);
});

test('los días del mes son fechas con alguna toma, en el mes del calendario', () => {
  const e = con({
    tomas: [['2026-11-30', null, 'Triptanes'], ['2026-12-01', null, 'Triptanes', 3], ['2026-12-01', null, 'Triptanes'], ['2026-12-20', null, 'Triptanes']],
  });
  assert.equal(usoDeLaFamilia(e, 'triptanes', HOY).diasDelMes, 2, 'el 1 y el 20: un día con dos tomas es un día');
  assert.equal(usoDeLaFamilia(e, 'triptanes', '2026-11-15').diasDelMes, 1);
});

test('sin la hora de ahora, o sin regla de horas, no hay cuenta de horas', () => {
  const e = con({ tomas: [[HOY, '08:00', 'Triptanes']], reglas: { triptanes: { horasEntreTomas: 4 } } });
  assert.equal(usoDeLaFamilia(e, 'triptanes', HOY).horas, null);
  const sinRegla = con({ tomas: [[HOY, '08:00', 'Triptanes']], reglas: { triptanes: { porDia: 2 } } });
  assert.equal(usoDeLaFamilia(sinRegla, 'triptanes', HOY, '10:00').horas, null);
});

test('las horas se cumplen desde la última toma con hora', () => {
  const e = con({ tomas: [[HOY, '08:00', 'Triptanes'], [HOY, '09:30', 'Triptanes']], reglas: { triptanes: { horasEntreTomas: 4 } } });
  assert.deepEqual(usoDeLaFamilia(e, 'triptanes', HOY, '10:00').horas, {
    ultima: { fecha: HOY, hora: '09:30' }, cumplidas: false, cuando: { enDias: 0, hora: '13:30' }, sinHora: false,
  });
  assert.equal(usoDeLaFamilia(e, 'triptanes', HOY, '13:29').horas.cumplidas, false);
  assert.deepEqual(usoDeLaFamilia(e, 'triptanes', HOY, '13:30').horas, {
    ultima: { fecha: HOY, hora: '09:30' }, cumplidas: true, cuando: null, sinHora: false,
  }, 'justo a la hora, ya se cumplieron');
});

test('las horas cruzan la medianoche, para un lado y para el otro', () => {
  const ayer = con({ tomas: [['2026-12-10', '22:00', 'Triptanes']], reglas: { triptanes: { horasEntreTomas: 6 } } });
  assert.deepEqual(usoDeLaFamilia(ayer, 'triptanes', HOY, '01:00').horas.cuando, { enDias: 0, hora: '04:00' });
  const tarde = con({ tomas: [[HOY, '21:00', 'Triptanes']], reglas: { triptanes: { horasEntreTomas: 6 } } });
  assert.deepEqual(usoDeLaFamilia(tarde, 'triptanes', HOY, '22:00').horas.cuando, { enDias: 1, hora: '03:00' });
  const largo = con({ tomas: [[HOY, '10:00', 'Triptanes']], reglas: { triptanes: { horasEntreTomas: 72 } } });
  assert.deepEqual(usoDeLaFamilia(largo, 'triptanes', HOY, '11:00').horas.cuando, { enDias: 3, hora: '10:00' });
  // Una toma de hace días ya no cuenta para 4 horas.
  const vieja = con({ tomas: [['2026-12-01', '23:00', 'Triptanes']], reglas: { triptanes: { horasEntreTomas: 4 } } });
  assert.equal(usoDeLaFamilia(vieja, 'triptanes', HOY, '00:30').horas.cumplidas, true);
});

test('una toma con una hora que todavía no llegó, o de un día futuro, no es la última', () => {
  const e = con({
    tomas: [[HOY, '08:00', 'Triptanes'], [HOY, '18:00', 'Triptanes'], ['2026-12-12', '01:00', 'Triptanes']],
    reglas: { triptanes: { horasEntreTomas: 4 } },
  });
  assert.deepEqual(usoDeLaFamilia(e, 'triptanes', HOY, '10:00').horas.ultima, { fecha: HOY, hora: '08:00' });
});

test('sin ninguna toma con hora, las horas están cumplidas; una toma de hoy sin hora se dice', () => {
  const sinNada = con({ reglas: { triptanes: { horasEntreTomas: 4 } } });
  assert.deepEqual(usoDeLaFamilia(sinNada, 'triptanes', HOY, '10:00').horas, { ultima: null, cumplidas: true, cuando: null, sinHora: false });
  const sinHora = con({ tomas: [[HOY, null, 'Triptanes'], ['2026-12-10', null, 'Triptanes']], reglas: { triptanes: { horasEntreTomas: 4 } } });
  assert.equal(usoDeLaFamilia(sinHora, 'triptanes', HOY, '10:00').horas.sinHora, true);
  const ayerSinHora = con({ tomas: [['2026-12-10', null, 'Triptanes']], reglas: { triptanes: { horasEntreTomas: 4 } } });
  assert.equal(usoDeLaFamilia(ayerSinHora, 'triptanes', HOY, '10:00').horas.sinHora, false, 'solo las de hoy');
});

test('las reglas del día: solo las familias con alguna regla, en su orden', () => {
  const e = con({ tomas: [[HOY, '08:00', 'Triptanes']], reglas: { analgesicos: { porDia: 3 }, triptanes: { porDia: 2 } } });
  const dia = reglasDelDia(e, HOY, '10:00');
  assert.deepEqual(dia.map((f) => [f.familia, f.nombre, f.reglas]), [
    ['triptanes', 'Triptanes', { porDia: 2 }], ['analgesicos', 'Analgésicos u otros', { porDia: 3 }],
  ]);
  assert.equal(dia[0].uso.dia, 1);
  assert.deepEqual(reglasDelDia(estadoVacio(), HOY), []);
});

test('las reglas en palabras, solo las que hay', () => {
  assert.equal(describirReglas({ porDia: 2, porSemana: 4, horasEntreTomas: 6, diasPorMes: 8 }), '2 por día · 4 en 7 días · 6 h entre tomas · 8 días por mes');
  assert.equal(describirReglas({ diasPorMes: 1 }), '1 día por mes');
  assert.equal(describirReglas({}), '');
  assert.equal(describirReglas(undefined), '');
});

// ── Escribirlas desde el formulario ──

const vacias = { porDia: '', porSemana: '', horasEntreTomas: '', diasPorMes: '' };

test('escribir las reglas: los campos vacíos no son regla, y se dice cómo quedaron', () => {
  const r = escribirReglas(estadoVacio(), 'triptanes', { ...vacias, porDia: ' 2 ', diasPorMes: '8' });
  assert.equal(r.ok, true);
  assert.deepEqual(r.estado.reglas, { triptanes: { porDia: 2, diasPorMes: 8 } });
  assert.equal(r.aviso, 'Reglas de Triptanes: 2 por día · 8 días por mes.');
  assert.equal(r.deshacer, undefined, 'fijar no saca nada');
});

test('sacar una regla que estaba lleva deshacer; sacarlas todas lo dice', () => {
  const e = escribirReglas(estadoVacio(), 'triptanes', { ...vacias, porDia: '2', diasPorMes: '8' }).estado;
  const una = escribirReglas(e, 'triptanes', { ...vacias, porDia: '2' });
  assert.deepEqual(una.estado.reglas, { triptanes: { porDia: 2 } });
  assert.equal(una.deshacer, true);
  const todas = escribirReglas(e, 'triptanes', vacias);
  assert.deepEqual(todas.estado.reglas, {});
  assert.equal(todas.aviso, 'Triptanes ya no tiene reglas.');
  assert.equal(todas.deshacer, true);
  // Cambiar un número no saca nada.
  assert.equal(escribirReglas(e, 'triptanes', { ...vacias, porDia: '3', diasPorMes: '8' }).deshacer, undefined);
});

test('lo que no es un número de la regla no se guarda, y se dice cuál', () => {
  for (const malo of ['0', '2,5', '-1', 'dos', '1e1', '2 por día', '51']) {
    const r = escribirReglas(estadoVacio(), 'triptanes', { ...vacias, porDia: malo });
    assert.deepEqual(r.errores, [`Consumos por día: "${malo}" no es un número de 1 a 50. Para no tener esa regla, dejá el campo vacío.`], malo);
  }
  const dos = escribirReglas(estadoVacio(), 'triptanes', { ...vacias, porSemana: 'x', diasPorMes: '32' });
  assert.equal(dos.errores.length, 2, 'se dicen todos los errores juntos');
  assert.match(dos.errores[1], /^Días por mes: "32" no es un número de 1 a 31/);
  assert.equal(escribirReglas(estadoVacio(), 'opioides', { ...vacias, porDia: '2' }).ok, false);
  // Un campo que falta del todo es como uno vacío.
  assert.deepEqual(escribirReglas(estadoVacio(), 'triptanes', { porDia: '2' }).estado.reglas, { triptanes: { porDia: 2 } });
});

test('el tope de consumos del mes: 7 días × 4,5, hacia abajo; sin regla de 7 días, ninguno (T-028)', () => {
  assert.equal(consumosPorMes({ porSemana: 4 }), 18);
  assert.equal(consumosPorMes({ porSemana: 3 }), 13, '13,5 se redondea hacia abajo');
  assert.equal(consumosPorMes({ porDia: 2 }), null);
  assert.equal(consumosPorMes(undefined), null);
});

test('los consumos del mes van del 1 hasta la fecha', () => {
  const e = con({ tomas: [['2026-11-30', null, 'Triptanes'], ['2026-12-01', null, 'Triptanes', 2], [HOY, null, 'Triptanes'], ['2026-12-12', null, 'Triptanes']] });
  assert.equal(usoDeLaFamilia(e, 'triptanes', HOY).consumosDelMes, 3);
  assert.equal(usoDeLaFamilia(e, 'triptanes', '2026-12-01').consumosDelMes, 2);
});
