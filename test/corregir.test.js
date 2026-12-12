// Corregir y borrar, con deshacer (CU-13). Datos inventados (RN-09).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { borrarLoAnotado, elegirNivel, fijarHora, quitarHorario, quitarToma, alternarSintoma, escribirSintoma, anotarToma } from '../src/core/anotar.js';
import { estadoVacio, anotarDia, agregarToma } from '../src/core/modelo.js';
import { dibujarInicio } from '../src/ui/pantallas/inicio.js';

const HOY = '2026-12-11';
const con = (fecha, dia, estado = estadoVacio()) => anotarDia(estado, fecha, dia).estado;

test('borrar lo anotado deja el día sin anotar, no en 0 (regla 3)', () => {
  const r = borrarLoAnotado(con(HOY, { nivel: 3 }), HOY);
  assert.equal(r.ok, true);
  assert.deepEqual(r.estado.dias, {});
  assert.equal(r.deshacer, true);
  assert.equal(r.aviso, 'Se borró lo anotado (nivel 3). El día vuelve a estar sin anotar.');
});

test('el aviso dice todo lo que se borró', () => {
  const e = con(HOY, { nivel: 4, horarios: [{ inicio: '09:00', fin: '11:00' }, { inicio: '22:00' }], sintomas: ['A', 'B'], comentario: 'x', etiquetas: ['E'] });
  assert.equal(borrarLoAnotado(e, HOY).aviso,
    'Se borró lo anotado (nivel 4; horas de 09:00 a 11:00 y desde las 22:00; síntomas: A, B; comentario; etiquetas: E). El día vuelve a estar sin anotar.');
  assert.match(borrarLoAnotado(con(HOY, { nivel: 0 }), HOY).aviso, /\(nivel 0\)/);
  assert.match(borrarLoAnotado(con(HOY, { nivel: 2, horarios: [{ inicio: '22:00' }] }), HOY).aviso, /horas desde las 22:00/);
});

test('borrar el día no toca las tomas, y lo dice', () => {
  let e = con(HOY, { nivel: 3 });
  e = agregarToma(e, { fecha: HOY, medicamento: 'A' }).estado;
  e = agregarToma(e, { fecha: '2026-12-10', medicamento: 'A' }).estado;
  const r = borrarLoAnotado(e, HOY);
  assert.equal(r.estado.tomas.length, 2);
  assert.match(r.aviso, /Las tomas de ese día no se tocaron\.$/);
  // Sin tomas ese día, no hay nada que decir de ellas.
  const sinTomas = borrarLoAnotado(agregarToma(con(HOY, { nivel: 3 }), { fecha: '2026-12-10', medicamento: 'A' }).estado, HOY);
  assert.doesNotMatch(sinTomas.aviso, /tomas/);
});

test('borrar un día sin anotar no hace nada y lo dice', () => {
  const r = borrarLoAnotado(estadoVacio(), HOY);
  assert.equal(r.ok, false);
  assert.match(r.errores[0], /no estaba anotado/);
});

test('borrar no cambia el estado de antes: deshacer es volver a él', () => {
  const antes = con(HOY, { nivel: 3, sintomas: ['A'] });
  const copia = structuredClone(antes);
  borrarLoAnotado(antes, HOY);
  assert.deepEqual(antes, copia);
});

test('se ofrece deshacer en lo que saca algo, y solo ahí', () => {
  const dia = con(HOY, { nivel: 3, horarios: [{ inicio: '09:00', fin: '10:00' }], sintomas: ['A'] });
  const conToma = agregarToma(dia, { fecha: HOY, medicamento: 'R' }).estado;
  const sacan = {
    'sin dolor con horas': elegirNivel(dia, HOY, 0),
    'corregir la escala vieja': elegirNivel(con('2026-06-15', { nivel: 3, nivelOriginal: 5 }), '2026-06-15', 2),
    'borrar el inicio con fin': fijarHora(dia, HOY, 0, 'inicio', ''),
    'quitar un horario': quitarHorario(dia, HOY, 0),
    'quitar una toma': quitarToma(conToma, 1),
    'borrar el día': borrarLoAnotado(dia, HOY),
  };
  for (const [que, r] of Object.entries(sacan)) assert.equal(r.deshacer, true, que);

  const noSacan = {
    'otro nivel': elegirNivel(dia, HOY, 4),
    'sin dolor sin horas': elegirNivel(con(HOY, { nivel: 2 }), HOY, 0),
    'una hora': fijarHora(dia, HOY, 0, 'fin', '11:00'),
    'otro horario': fijarHora(dia, HOY, 1, 'inicio', '20:00'),
    'borrar el fin': fijarHora(dia, HOY, 0, 'fin', ''),
    'un síntoma': alternarSintoma(dia, HOY, 'A'),
    'un síntoma ya marcado': escribirSintoma(dia, HOY, 'a'),
    'una toma': anotarToma(dia, HOY, { hora: '', cantidad: '1', medicamento: 'R' }),
  };
  for (const [que, r] of Object.entries(noSacan)) assert.equal(r.deshacer, undefined, que);
});

// ── En la pantalla ───────────────────────────────────────────────────────────

const lectura = { estado: estadoVacio(), incidencias: [], puedeGuardar: true };
const dibujar = (cambios = {}) => dibujarInicio({
  version: '9', hoy: HOY, ahora: '14:20', fecha: HOY, estado: estadoVacio(), lectura, guarda: true,
  respaldo: { ultimoRespaldo: null, persistencia: null, carga: null, copias: [] }, ...cambios,
});

test('borrar el día se ofrece solo si el día está anotado', () => {
  assert.doesNotMatch(dibujar(), /borrar-dia/);
  assert.match(dibujar({ estado: con(HOY, { nivel: 0 }) }), /data-accion="borrar-dia">Borrar lo anotado este día</);
  assert.match(dibujar({ estado: con(HOY, { nivel: 2 }), lectura: { ...lectura, puedeGuardar: false } }), /data-accion="borrar-dia" disabled>/);
});

test('un aviso que se puede deshacer lleva su botón, pegado al texto', () => {
  const html = dibujar({ mensaje: { tipo: 'aviso', texto: 'Se borró <x>', lugar: 'dia', deshacer: true } });
  assert.match(html, /<div class="mensaje mensaje-aviso con-deshacer" role="status">\s*<p>Se borró &lt;x&gt;<\/p>\s*<button type="button" class="secundario chico" data-accion="deshacer">Deshacer<\/button>/);
  assert.doesNotMatch(dibujar({ mensaje: { tipo: 'aviso', texto: 'Algo', lugar: 'dia' } }), /deshacer/);
});

test('el botón de deshacer va en la tarjeta del aviso', () => {
  const html = dibujar({ estado: agregarToma(estadoVacio(), { fecha: HOY, medicamento: 'R' }).estado,
    mensaje: { tipo: 'aviso', texto: 'Se quitó', lugar: 'tomas', deshacer: true } });
  assert.match(html.match(/id="tomas">[\s\S]*?<\/section>/)[0], /data-accion="deshacer"/);
  assert.equal(html.match(/data-accion="deshacer"/g).length, 1);
});

test('un error de guardado al deshacer deja el botón para reintentar', () => {
  assert.match(dibujar({ mensaje: { tipo: 'error', texto: 'Lleno', lugar: 'dia', deshacer: true } }),
    /class="mensaje mensaje-error con-deshacer" role="alert">[\s\S]*data-accion="deshacer"/);
});
