// Lo que cambia con cada toque del formulario del día. Datos inventados (RN-09).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { elegirNivel, fijarHora, alternarSintoma, escribirSintoma, diasSinAnotar } from '../src/core/anotar.js';
import { estadoVacio, anotarDia, agregarSintoma } from '../src/core/modelo.js';

const HOY = '2026-12-11';
const con = (fecha, dia, estado = estadoVacio()) => anotarDia(estado, fecha, dia).estado;

test('un toque en un nivel anota el día', () => {
  const r = elegirNivel(estadoVacio(), HOY, 3);
  assert.equal(r.ok, true);
  assert.deepEqual(r.estado.dias, { [HOY]: { nivel: 3 } });
  assert.equal(r.aviso, null);
});

test('sin dolor se anota como 0: es un dato, no un día en blanco (RN-01)', () => {
  const r = elegirNivel(estadoVacio(), HOY, 0);
  assert.deepEqual(r.estado.dias[HOY], { nivel: 0 });
  assert.equal(r.aviso, null, 'sin horas que sacar, no hay nada que avisar');
});

test('otro nivel corrige el día y conserva lo demás', () => {
  const antes = con(HOY, { nivel: 2, horaInicio: '08:00', sintomas: ['Uno'] });
  assert.deepEqual(elegirNivel(antes, HOY, 4).estado.dias[HOY], { nivel: 4, horaInicio: '08:00', sintomas: ['Uno'] });
});

test('el mismo nivel otra vez no cambia nada: devuelve el mismo estado', () => {
  const antes = con(HOY, { nivel: 2 });
  const r = elegirNivel(antes, HOY, 2);
  assert.equal(r.estado, antes, 'el mismo objeto: así la app sabe que no hay nada que guardar');
});

test('sin dolor saca las horas, y lo avisa', () => {
  const antes = con(HOY, { nivel: 3, horaInicio: '09:00', horaFin: '11:00', sintomas: ['Uno'] });
  const r = elegirNivel(antes, HOY, 0);
  assert.deepEqual(r.estado.dias[HOY], { nivel: 0, sintomas: ['Uno'] });
  assert.match(r.aviso, /sin dolor no lleva horas: se sacaron \(de 09:00 a 11:00\)/);

  const soloInicio = elegirNivel(con(HOY, { nivel: 3, horaInicio: '09:00' }), HOY, 0);
  assert.match(soloInicio.aviso, /\(desde las 09:00\)/);
});

test('corregir un día de la escala vieja saca el nivel original, y lo avisa', () => {
  const antes = con('2026-06-15', { nivel: 3, nivelOriginal: 5 });
  const r = elegirNivel(antes, '2026-06-15', 4);
  assert.equal(r.ok, true);
  assert.deepEqual(r.estado.dias['2026-06-15'], { nivel: 4 });
  assert.match(r.aviso, /escala vieja \(5 de 10\)/);
});

test('los dos avisos juntos se dicen los dos', () => {
  const antes = con('2026-06-15', { nivel: 3, nivelOriginal: 5, horaInicio: '10:00' });
  const r = elegirNivel(antes, '2026-06-15', 0);
  assert.match(r.aviso, /no lleva horas.*escala vieja/);
});

test('un nivel inválido no se anota', () => {
  for (const nivel of [6, -1, 2.5, NaN]) {
    const r = elegirNivel(estadoVacio(), HOY, nivel);
    assert.equal(r.ok, false, String(nivel));
  }
});

test('las horas se fijan y se borran', () => {
  let e = con(HOY, { nivel: 3 });
  e = fijarHora(e, HOY, 'horaInicio', '09:00').estado;
  e = fijarHora(e, HOY, 'horaFin', '10:15').estado;
  assert.deepEqual(e.dias[HOY], { nivel: 3, horaInicio: '09:00', horaFin: '10:15' });
  const r = fijarHora(e, HOY, 'horaFin', '');
  assert.deepEqual(r.estado.dias[HOY], { nivel: 3, horaInicio: '09:00' });
  assert.equal(r.aviso, null);
});

test('borrar el inicio borra también el fin, y lo avisa', () => {
  const antes = con(HOY, { nivel: 3, horaInicio: '09:00', horaFin: '10:15' });
  const r = fijarHora(antes, HOY, 'horaInicio', '');
  assert.deepEqual(r.estado.dias[HOY], { nivel: 3 });
  assert.match(r.aviso, /se sacó también la de fin \(10:15\)/);
});

test('borrar el inicio cuando no hay fin no avisa nada', () => {
  const r = fijarHora(con(HOY, { nivel: 3, horaInicio: '09:00' }), HOY, 'horaInicio', '');
  assert.deepEqual(r.estado.dias[HOY], { nivel: 3 });
  assert.equal(r.aviso, null);
});

test('las horas que el modelo rechaza vuelven como error', () => {
  const e = con(HOY, { nivel: 3, horaInicio: '09:00' });
  assert.equal(fijarHora(e, HOY, 'horaFin', '09:00').ok, false);
  assert.equal(fijarHora(con(HOY, { nivel: 3 }), HOY, 'horaFin', '10:00').ok, false);
  assert.equal(fijarHora(con(HOY, { nivel: 0 }), HOY, 'horaInicio', '10:00').ok, false);
  assert.deepEqual(fijarHora(e, HOY, 'nivel', '1').errores, ['"nivel" no es una hora del día.']);
});

test('sin nivel no hay horas ni síntomas: primero el nivel', () => {
  for (const r of [
    fijarHora(estadoVacio(), HOY, 'horaInicio', '09:00'),
    alternarSintoma(estadoVacio(), HOY, 'Uno'),
    escribirSintoma(estadoVacio(), HOY, 'Uno'),
  ]) {
    assert.deepEqual(r.errores, ['Primero elegí el nivel de dolor.']);
  }
});

test('un síntoma del catálogo se marca y se desmarca', () => {
  let e = agregarSintoma(con(HOY, { nivel: 2 }), 'Uno').estado;
  e = alternarSintoma(e, HOY, 'Uno').estado;
  assert.deepEqual(e.dias[HOY].sintomas, ['Uno']);
  e = alternarSintoma(e, HOY, 'uno').estado;
  assert.equal('sintomas' in e.dias[HOY], false, 'desmarcado, el día queda sin síntomas');
  assert.deepEqual(e.sintomas, ['Uno'], 'pero el botón queda');
});

test('marcar un síntoma conserva los otros marcados', () => {
  let e = con(HOY, { nivel: 2, sintomas: ['Uno', 'Dos'] });
  e = alternarSintoma(e, HOY, 'Tres').estado;
  assert.deepEqual(e.dias[HOY].sintomas, ['Uno', 'Dos', 'Tres']);
  e = alternarSintoma(e, HOY, 'Dos').estado;
  assert.deepEqual(e.dias[HOY].sintomas, ['Uno', 'Tres']);
});

test('un síntoma escrito nuevo se marca y queda como botón', () => {
  const r = escribirSintoma(con(HOY, { nivel: 2 }), HOY, '  Nuevo ');
  assert.deepEqual(r.estado.dias[HOY].sintomas, ['Nuevo']);
  assert.deepEqual(r.estado.sintomas, ['Nuevo']);
  assert.equal(r.aviso, null);
});

test('un síntoma escrito que ya está en la lista marca el que estaba (RN-03)', () => {
  const e = agregarSintoma(con(HOY, { nivel: 2 }), 'Mareo').estado;
  const r = escribirSintoma(e, HOY, 'MAREO');
  assert.deepEqual(r.estado.dias[HOY].sintomas, ['Mareo']);
  assert.deepEqual(r.estado.sintomas, ['Mareo']);
  assert.match(r.aviso, /Ya estaba en la lista como "Mareo"/);
  // Escrito igual, no hay nada que avisar.
  assert.equal(escribirSintoma(e, HOY, 'Mareo').aviso, null);
});

test('un síntoma escrito que ya estaba marcado no cambia nada, y lo dice', () => {
  const e = con(HOY, { nivel: 2, sintomas: ['Mareo'] });
  const r = escribirSintoma(e, HOY, 'mareo');
  assert.equal(r.estado, e);
  assert.match(r.aviso, /"Mareo" ya estaba marcado/);
});

test('un síntoma vacío no se agrega', () => {
  for (const texto of ['', '   ', null]) {
    assert.deepEqual(escribirSintoma(con(HOY, { nivel: 2 }), HOY, texto).errores, ['Escribí el síntoma antes de agregarlo.']);
  }
});

test('sin ningún día anotado no hay días que falten', () => {
  assert.deepEqual(diasSinAnotar(estadoVacio(), HOY), []);
});

test('faltan los días entre el primero anotado y ayer, del más nuevo al más viejo', () => {
  let e = con('2026-12-05', { nivel: 1 });
  e = con('2026-12-08', { nivel: 0 }, e);
  assert.deepEqual(diasSinAnotar(e, HOY), ['2026-12-10', '2026-12-09', '2026-12-07', '2026-12-06']);
});

test('el orden en que se anotaron los días no cambia cuáles faltan', () => {
  // Un día viejo anotado después de uno nuevo: el primero es el más viejo,
  // no el primero que se anotó.
  let e = con('2026-12-09', { nivel: 1 });
  e = con('2026-12-07', { nivel: 1 }, e);
  assert.deepEqual(diasSinAnotar(e, HOY), ['2026-12-10', '2026-12-08']);
});

test('hoy no cuenta como faltante: es el día que está en pantalla', () => {
  assert.deepEqual(diasSinAnotar(con('2026-12-10', { nivel: 1 }), HOY), []);
  assert.deepEqual(diasSinAnotar(con(HOY, { nivel: 1 }), HOY), []);
});

test('los días que faltan cruzan meses y años sin tope (RN-04)', () => {
  const e = con('2025-12-30', { nivel: 1 });
  const faltan = diasSinAnotar(e, '2026-01-02');
  assert.deepEqual(faltan, ['2026-01-01', '2025-12-31']);
  assert.equal(diasSinAnotar(con('2024-01-01', { nivel: 1 }), HOY).length, 1074);
});
