// El respaldo: armar el archivo, leerlo y prever qué cambia. Datos inventados (RN-09).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { nombreDelRespaldo, contenidoDelRespaldo, leerRespaldo, previsualizar } from '../src/core/respaldo.js';
import { estadoVacio, anotarDia, agregarToma, agregarTratamiento, agregarSintoma } from '../src/core/modelo.js';

const con = (fecha, dia, estado = estadoVacio()) => anotarDia(estado, fecha, dia).estado;

function estadoCompleto() {
  let e = con('2026-06-15', { nivel: 3, nivelOriginal: 5 });
  e = con('2026-12-11', { nivel: 4, horarios: [{ inicio: '09:00', fin: '12:00' }], sintomas: ['Uno'], comentario: 'Nota', etiquetas: ['Vino'] }, e);
  e = con('2026-12-10', { nivel: 0 }, e);
  e = agregarSintoma(e, 'Sin usar').estado;
  e = agregarToma(e, { fecha: '2026-12-11', hora: '09:30', medicamento: 'Remedio A', cantidad: 2 }).estado;
  e = agregarTratamiento(e, { medicamento: 'Crónico B', dosis: '1 u', inicio: '2026-11-01' }).estado;
  return e;
}
const datos = { fecha: '2026-12-11', versionApp: '9.9.9' };

test('el nombre lleva la fecha primero, para que se ordene solo', () => {
  assert.equal(nombreDelRespaldo('2026-12-11'), 'migranas-2026-12-11.json');
});

test('el respaldo dice qué es, de cuándo y de qué versión, y se lee con sangría', () => {
  const texto = contenidoDelRespaldo(estadoVacio(), datos);
  const leido = JSON.parse(texto);
  assert.equal(leido.aplicacion, 'Migrañas');
  assert.equal(leido.exportado, '2026-12-11');
  assert.equal(leido.versionApp, '9.9.9');
  assert.match(texto, /^\{\n  "aplicacion"/);
  assert.ok(texto.endsWith('}\n'));
});

test('ida y vuelta: lo que se baja se carga igual, con todo (regla 1 del respaldo)', () => {
  const estado = estadoCompleto();
  const leido = leerRespaldo(contenidoDelRespaldo(estado, datos));
  assert.deepEqual(leido.estado, estado);
  assert.deepEqual(leido.incidencias, []);
  assert.equal(leido.exportado, '2026-12-11');
  assert.equal(leido.versionApp, '9.9.9');
});

test('cada parte del estado viaja en el respaldo: ninguna se olvida', () => {
  // Si mañana el estado suma un campo y el respaldo no lo lleva, se pierde al
  // cargar sin que nada falle (en Viajecor pasó con las fechas de viaje).
  const estado = estadoCompleto();
  const leido = JSON.parse(contenidoDelRespaldo(estado, datos));
  for (const campo of Object.keys(estadoVacio())) {
    assert.deepEqual(leido[campo], estado[campo], campo);
  }
});

test('un archivo vacío, que no es JSON o que no es un objeto se rechaza con motivo', () => {
  assert.deepEqual(leerRespaldo(''), { error: 'El archivo está vacío.' });
  assert.deepEqual(leerRespaldo('  \n'), { error: 'El archivo está vacío.' });
  assert.deepEqual(leerRespaldo(null), { error: 'El archivo está vacío.' });
  assert.match(leerRespaldo('fecha,nivel\n2026-12-01,3').error, /no se pudo leer como JSON/);
  for (const texto of ['[1]', '"x"', '3', 'null']) {
    assert.match(leerRespaldo(texto).error, /no tiene la forma de un respaldo/, texto);
  }
});

test('un JSON que no es de esta app se rechaza: sin días o sin versión', () => {
  assert.match(leerRespaldo('{"version":1}').error, /no parece un respaldo de Migrañas/);
  assert.match(leerRespaldo('{"dias":{}}').error, /no parece un respaldo de Migrañas/);
  assert.match(leerRespaldo('{"version":"1","dias":{}}').error, /no parece/);
});

test('un respaldo de una versión más nueva no se carga', () => {
  assert.match(leerRespaldo('{"version":4,"dias":{}}').error, /versión más nueva.*formato 4; esta entiende hasta el 3/);
  assert.equal(leerRespaldo('{"version":1,"dias":{}}').error, undefined);
});

test('lo roto de un respaldo queda afuera con aviso, igual que al abrir', () => {
  const leido = leerRespaldo(JSON.stringify({ version: 1, dias: { '2026-12-10': { nivel: 1 }, '2026-12-11': { nivel: 9 } } }));
  assert.deepEqual(Object.keys(leido.estado.dias), ['2026-12-10']);
  assert.match(leido.incidencias[0], /Un registro de días/);
});

test('los datos de quien lee no entran al estado', () => {
  const leido = leerRespaldo(contenidoDelRespaldo(estadoVacio(), datos));
  assert.deepEqual(Object.keys(leido.estado).sort(), Object.keys(estadoVacio()).sort());
});

test('una fecha o versión rara en el archivo no impide cargarlo', () => {
  const leido = leerRespaldo(JSON.stringify({ version: 1, dias: {}, exportado: 'ayer', versionApp: 3 }));
  assert.equal(leido.exportado, null);
  assert.equal(leido.versionApp, null);
  assert.deepEqual(leido.incidencias, []);
});

test('la previa cuenta lo que trae, lo que hay, lo que se perdería y lo que cambia', () => {
  let ahora = con('2026-12-08', { nivel: 1 });
  ahora = con('2026-12-09', { nivel: 2 }, ahora);
  ahora = con('2026-12-10', { nivel: 3 }, ahora);
  ahora = con('2026-12-01', { nivel: 1 }, ahora);
  let archivo = con('2026-12-09', { nivel: 2 });
  archivo = con('2026-12-10', { nivel: 4 }, archivo);
  archivo = con('2026-12-11', { nivel: 0 }, archivo);
  const previa = previsualizar(ahora, leerRespaldo(contenidoDelRespaldo(archivo, datos)));
  assert.equal(previa.diasEnArchivo, 3);
  assert.equal(previa.diasAhora, 4);
  assert.deepEqual(previa.sePierden, ['2026-12-01', '2026-12-08'], 'en orden');
  assert.deepEqual(previa.cambian, ['2026-12-10']);
  assert.equal(previa.exportado, '2026-12-11');
  assert.equal(previa.versionApp, '9.9.9');
});

test('el mismo día con los campos en otro orden no cuenta como cambio', () => {
  const ahora = { ...estadoVacio(), dias: {
    '2026-12-10': { horarios: [{ fin: '10:00', inicio: '09:00' }], nivel: 3 },
    '2026-12-11': { nivel: 1, sintomas: ['A', 'B'] },
    '2026-12-12': { nivel: 2, horarios: [{ inicio: '09:00' }, { inicio: '20:00' }] },
    '2026-12-13': { nivel: 2, horarios: [{ inicio: '09:00', fin: '10:00' }] },
  } };
  const archivo = { ...estadoVacio(), dias: {
    '2026-12-10': { nivel: 3, horarios: [{ inicio: '09:00', fin: '10:00' }] },
    '2026-12-11': { nivel: 1, sintomas: ['B', 'A'] },
    '2026-12-12': { nivel: 2, horarios: [{ inicio: '20:00' }, { inicio: '09:00' }] },
    '2026-12-13': { nivel: 2, horarios: [{ inicio: '09:00', fin: '10:30' }] },
  } };
  const previa = previsualizar(ahora, { estado: archivo, incidencias: [], exportado: null, versionApp: null });
  assert.deepEqual(previa.cambian, ['2026-12-11', '2026-12-12', '2026-12-13'],
    'el orden de una lista sí es un dato distinto; el de los campos, ni afuera ni adentro de un horario, no');
});

test('la previa cuenta tomas y tratamientos y pasa las incidencias', () => {
  const leido = leerRespaldo(contenidoDelRespaldo(estadoCompleto(), datos));
  leido.incidencias = ['Algo'];
  const previa = previsualizar(estadoVacio(), leido);
  assert.equal(previa.tomas, 1);
  assert.equal(previa.tratamientos, 1);
  assert.deepEqual(previa.incidencias, ['Algo']);
  assert.deepEqual(previa.sePierden, []);
});

test('el respaldo conserva la fecha de la recodificación', () => {
  const e = { ...con('2026-06-15', { nivel: 3, nivelOriginal: 5 }), recodificadoEl: '2026-12-10' };
  const leido = leerRespaldo(contenidoDelRespaldo(e, datos));
  assert.equal(leido.estado.recodificadoEl, '2026-12-10');
  assert.deepEqual(leido.estado.dias['2026-06-15'], { nivel: 3, nivelOriginal: 5 });
});

test('un respaldo de la forma 1, de antes de los varios horarios, se carga con sus horas convertidas (T-023)', () => {
  const viejo = JSON.stringify({ version: 1, dias: { '2026-12-10': { nivel: 2, horaInicio: '09:00', horaFin: '10:00' } } });
  const leido = leerRespaldo(viejo);
  assert.equal(leido.error, undefined);
  assert.deepEqual(leido.estado.dias['2026-12-10'], { nivel: 2, horarios: [{ inicio: '09:00', fin: '10:00' }] });
  assert.deepEqual(leido.incidencias, []);
});
