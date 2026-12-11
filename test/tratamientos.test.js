// Tratamientos crónicos por período (T-010, CU-03). Datos inventados (RN-09):
// "Crónico B" y las dosis "1 u", "2 u" no son de nadie.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  estadoVacio, agregarTratamiento, fijarFinDeTratamiento, borrarTratamiento, anotarDia, agregarToma,
} from '../src/core/modelo.js';
import {
  anotarTratamiento, cambiarLaDosis, terminarTratamiento, quitarTratamiento, describirRango,
  tratamientosPorMedicamento, medicamentosCronicos, comentariosDelRegistro,
} from '../src/core/tratamientos.js';
import { formatearFechaNumerica } from '../src/core/fechas.js';
import { leerGuardado } from '../src/core/lectura.js';

const HOY = '2026-12-11';
const con = (...periodos) => periodos.reduce((e, p) => agregarTratamiento(e, { medicamento: 'Crónico B', ...p }).estado, estadoVacio());

test('la fecha en números, con año', () => {
  assert.equal(formatearFechaNumerica('2026-11-01'), '1/11/2026');
  assert.equal(formatearFechaNumerica('2026-12-31'), '31/12/2026');
});

// ── El modelo ──

test('fijar el fin: terminar, corregir y reabrir', () => {
  const e = con({ dosis: '1 u', inicio: '2026-11-01' });
  const terminado = fijarFinDeTratamiento(e, 1, '2026-11-20');
  assert.equal(terminado.ok, true);
  assert.equal(terminado.estado.tratamientos[0].fin, '2026-11-20');
  assert.equal(fijarFinDeTratamiento(terminado.estado, 1, null).estado.tratamientos[0].fin, null);
  assert.equal(fijarFinDeTratamiento(e, 1, '2026-11-01').ok, true, 'puede durar un solo día');
});

test('fijar el fin: no antes del inicio, no sobre otro período, no en uno que no existe', () => {
  const e = con({ dosis: '1 u', inicio: '2026-10-01', fin: '2026-10-31' }, { dosis: '2 u', inicio: '2026-11-01' });
  assert.deepEqual(fijarFinDeTratamiento(e, 1, '2026-09-30').errores, ['El tratamiento termina antes de empezar.']);
  assert.deepEqual(fijarFinDeTratamiento(e, 1, '2026-11-05').errores, ['Así se pisaría con Crónico B 2 u, desde el 1/11/2026.']);
  assert.deepEqual(fijarFinDeTratamiento(e, 1, null).errores, ['Así se pisaría con Crónico B 2 u, desde el 1/11/2026.'], 'reabrir el viejo pisaría el nuevo');
  assert.deepEqual(fijarFinDeTratamiento(e, 1, 'ayer').errores, ['"ayer" no es una fecha de fin válida.']);
  assert.deepEqual(fijarFinDeTratamiento(e, 9, '2026-10-30').errores, ['Ese tratamiento no existe.']);
  assert.equal(fijarFinDeTratamiento(e, 1, '2026-10-15').ok, true, 'acortarlo no pisa nada');
});

test('fijar el fin solo mira los períodos del mismo medicamento', () => {
  let e = con({ dosis: '1 u', inicio: '2026-10-01', fin: '2026-10-31' });
  e = agregarTratamiento(e, { medicamento: 'Otro C', dosis: '1 u', inicio: '2026-11-01' }).estado;
  assert.equal(fijarFinDeTratamiento(e, 1, null).ok, true);
});

test('borrar un período deja el medicamento en el catálogo', () => {
  const e = con({ dosis: '1 u', inicio: '2026-11-01' });
  const r = borrarTratamiento(e, 1);
  assert.deepEqual(r.estado.tratamientos, []);
  assert.deepEqual(r.tratamiento, e.tratamientos[0]);
  assert.deepEqual(medicamentosCronicos(r.estado), ['Crónico B']);
  assert.deepEqual(borrarTratamiento(e, 9).errores, ['Ese tratamiento no existe.']);
});

// ── Lo que hace cada toque ──

test('agregar: un "hasta" vacío es abierto, y el aviso dice lo que se cargó', () => {
  const r = anotarTratamiento(estadoVacio(), { medicamento: ' Crónico B ', dosis: '1 u', inicio: '2026-11-01', fin: '' });
  assert.equal(r.ok, true);
  assert.deepEqual(r.estado.tratamientos, [{ id: 1, medicamento: 'Crónico B', dosis: '1 u', inicio: '2026-11-01', fin: null }]);
  assert.equal(r.aviso, 'Se agregó Crónico B 1 u, desde el 1/11/2026, sigue.');
  const cerrado = anotarTratamiento(estadoVacio(), { medicamento: 'Crónico B', dosis: '1 u', inicio: '2026-10-01', fin: '2026-10-31' });
  assert.equal(cerrado.aviso, 'Se agregó Crónico B 1 u, del 1/10/2026 al 31/10/2026.');
  assert.equal(r.deshacer, undefined, 'agregar no saca nada');
});

test('agregar: lo que falta se dice en palabras', () => {
  assert.deepEqual(anotarTratamiento(estadoVacio(), { medicamento: ' ', dosis: '1 u', inicio: '2026-11-01' }).errores,
    ['Escribí el medicamento, o elegilo de la lista.']);
  assert.deepEqual(anotarTratamiento(estadoVacio(), { medicamento: undefined, dosis: '1 u', inicio: '2026-11-01' }).errores,
    ['Escribí el medicamento, o elegilo de la lista.']);
  assert.deepEqual(anotarTratamiento(estadoVacio(), { medicamento: 'Crónico B', dosis: '1 u', inicio: ' ' }).errores,
    ['Falta desde cuándo lo tomás.']);
  assert.deepEqual(anotarTratamiento(estadoVacio(), { medicamento: 'Crónico B', inicio: '2026-11-01' }).errores, ['Falta la dosis.']);
});

test('agregar: un medicamento de rescate no puede ser crónico', () => {
  const e = agregarToma(estadoVacio(), { fecha: HOY, medicamento: 'Remedio A' }).estado;
  assert.match(anotarTratamiento(e, { medicamento: 'remedio a', dosis: '1 u', inicio: '2026-11-01' }).errores[0],
    /"Remedio A" está en el catálogo como medicamento rescate, no crónico/);
});

test('cambiar la dosis: cierra uno, abre otro, y lo dice', () => {
  const e = con({ dosis: '1 u', inicio: '2026-11-01' });
  const r = cambiarLaDosis(e, 1, { dosis: '2 u', desde: '2026-11-15' });
  assert.equal(r.ok, true);
  assert.deepEqual(r.estado.tratamientos.map((t) => [t.dosis, t.inicio, t.fin]), [['1 u', '2026-11-01', '2026-11-14'], ['2 u', '2026-11-15', null]]);
  assert.equal(r.aviso, 'Desde el 15/11/2026: Crónico B 2 u. El período de 1 u quedó cerrado el 14/11/2026.');
  assert.deepEqual(cambiarLaDosis(e, 1, { dosis: '2 u', desde: '' }).errores, ['Falta desde cuándo es la dosis nueva.']);
  assert.deepEqual(cambiarLaDosis(e, 1, { desde: '2026-11-15' }).errores, ['Falta la dosis.']);
});

test('terminar: con fecha lo cierra, vacío lo reabre', () => {
  const e = con({ dosis: '1 u', inicio: '2026-11-01' });
  const r = terminarTratamiento(e, 1, '2026-11-30');
  assert.equal(r.aviso, 'Crónico B 1 u terminó el 30/11/2026.');
  const reabierto = terminarTratamiento(r.estado, 1, '');
  assert.equal(reabierto.estado.tratamientos[0].fin, null);
  assert.equal(reabierto.aviso, 'Crónico B 1 u vuelve a estar en curso.');
  assert.deepEqual(terminarTratamiento(e, 1, '2026-10-01').errores, ['El tratamiento termina antes de empezar.']);
});

test('quitar se puede deshacer, y lo dice', () => {
  const r = quitarTratamiento(con({ dosis: '1 u', inicio: '2026-11-01' }), 1);
  assert.deepEqual(r.estado.tratamientos, []);
  assert.equal(r.aviso, 'Se quitó Crónico B 1 u, desde el 1/11/2026, sigue.');
  assert.equal(r.deshacer, true);
  assert.equal(quitarTratamiento(estadoVacio(), 1).ok, false);
});

test('describir el rango', () => {
  assert.equal(describirRango({ inicio: '2026-11-01', fin: null }), 'desde el 1/11/2026, sigue');
  assert.equal(describirRango({ inicio: '2026-11-01', fin: '2026-11-02' }), 'del 1/11/2026 al 2/11/2026');
});

// ── Cómo se listan ──

test('por medicamento, en orden alfabético, cada uno con su historia en orden', () => {
  let e = con({ dosis: '2 u', inicio: '2026-11-01' }, { dosis: '1 u', inicio: '2026-10-01', fin: '2026-10-31' });
  e = agregarTratamiento(e, { medicamento: 'Antes A', dosis: '3 u', inicio: '2026-12-20' }).estado;
  e = agregarTratamiento(e, { medicamento: 'Último Z', dosis: '1 u', inicio: '2026-09-01', fin: '2026-09-10' }).estado;
  const grupos = tratamientosPorMedicamento(e, HOY);
  assert.deepEqual(grupos.map((g) => g.medicamento), ['Antes A', 'Crónico B', 'Último Z']);
  assert.deepEqual(grupos[1].periodos.map((p) => [p.dosis, p.enCurso, p.porEmpezar, p.dias]), [
    ['1 u', false, false, 31],
    ['2 u', true, false, 41],
  ]);
  assert.deepEqual(grupos[0].periodos.map((p) => [p.enCurso, p.porEmpezar, p.dias]), [[false, true, 0]], 'uno que empieza después de hoy');
  assert.deepEqual(grupos[2].periodos.map((p) => [p.enCurso, p.dias]), [[false, 10]]);
});

test('un período que termina hoy o después sigue en curso, y cuenta hasta hoy', () => {
  const e = con({ dosis: '1 u', inicio: '2026-12-01', fin: '2026-12-31' });
  const [p] = tratamientosPorMedicamento(e, HOY)[0].periodos;
  assert.equal(p.enCurso, true);
  assert.equal(p.dias, 11);
  const hoyMismo = con({ dosis: '1 u', inicio: HOY, fin: HOY });
  assert.deepEqual(tratamientosPorMedicamento(hoyMismo, HOY)[0].periodos.map((x) => [x.enCurso, x.dias]), [[true, 1]]);
});

test('el mismo medicamento escrito distinto es un solo grupo', () => {
  const e = { ...con({ dosis: '1 u', inicio: '2026-10-01', fin: '2026-10-31' }) };
  e.tratamientos = [...e.tratamientos, { id: 7, medicamento: 'crónico b', dosis: '2 u', inicio: '2026-11-01', fin: null }];
  assert.equal(tratamientosPorMedicamento(e, HOY).length, 1);
});

test('solo los crónicos se ofrecen al cargar uno', () => {
  let e = agregarToma(estadoVacio(), { fecha: HOY, medicamento: 'Remedio A' }).estado;
  e = agregarTratamiento(e, { medicamento: 'Crónico B', dosis: '1 u', inicio: '2026-11-01' }).estado;
  assert.deepEqual(medicamentosCronicos(e), ['Crónico B']);
});

test('los comentarios del registro, del más nuevo al más viejo, sin los vacíos', () => {
  let e = anotarDia(estadoVacio(), '2026-06-01', { nivel: 3, nivelOriginal: 5, comentario: 'nota vieja' }).estado;
  e = anotarDia(e, '2026-11-01', { nivel: 2, comentario: 'nota nueva' }).estado;
  e = anotarDia(e, '2026-11-02', { nivel: 2, comentario: '  ' }).estado;
  e = anotarDia(e, '2026-11-03', { nivel: 2 }).estado;
  assert.deepEqual(comentariosDelRegistro(e), [
    { fecha: '2026-11-01', comentario: 'nota nueva' },
    { fecha: '2026-06-01', comentario: 'nota vieja' },
  ]);
});

test('los períodos cargados se vuelven a leer sin incidencias', () => {
  let e = anotarTratamiento(estadoVacio(), { medicamento: 'Crónico B', dosis: '1 u', inicio: '2026-10-01' }).estado;
  e = cambiarLaDosis(e, 1, { dosis: '2 u', desde: '2026-11-01' }).estado;
  e = terminarTratamiento(e, 2, '2026-11-30').estado;
  const leido = leerGuardado(JSON.parse(JSON.stringify(e)));
  assert.deepEqual(leido.incidencias, []);
  assert.deepEqual(leido.estado.tratamientos, e.tratamientos);
});

test('un fin que llega como null también reabre', () => {
  const e = terminarTratamiento(con({ dosis: '1 u', inicio: '2026-11-01' }), 1, '2026-11-30').estado;
  const r = terminarTratamiento(e, 1, null);
  assert.equal(r.ok, true);
  assert.equal(r.estado.tratamientos[0].fin, null);
});

test('un comentario en blanco que vino de un respaldo editado no se lista', () => {
  const e = { ...estadoVacio(), dias: { '2026-11-01': { nivel: 2, comentario: '   ' }, '2026-11-02': { nivel: 2, comentario: 'nota' } } };
  assert.deepEqual(comentariosDelRegistro(e), [{ fecha: '2026-11-02', comentario: 'nota' }]);
});
