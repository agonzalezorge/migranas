// El modelo de datos. Todos los datos de estos tests son inventados (RN-09).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  estadoVacio, anotarDia, borrarDia, estadoDelDia, validarDia,
  agregarToma, validarToma, buscarMedicamento, fijarReglas, validarReglas, REGLAS,
  agregarTratamiento, cambiarDosis, VERSION_DEL_MODELO,
  agregarSintoma, duracionEnMinutos, cruzaLaMedianoche, describirHorario,
  FAMILIAS, nombreDeFamilia, familiaPorNombre, fijarFamilia,
} from '../src/core/modelo.js';

/** Corre una operación que tiene que salir bien y devuelve el estado nuevo. */
function bien(resultado) {
  assert.equal(resultado.ok, true, `se esperaba éxito y falló: ${resultado.errores?.join(' / ')}`);
  return resultado.estado;
}

/** Corre una operación que tiene que fallar y devuelve los errores, unidos. */
function mal(resultado) {
  assert.equal(resultado.ok, false, 'se esperaba un error y salió bien');
  assert.ok(resultado.errores.length > 0);
  assert.equal(resultado.estado, undefined, 'una operación que falla no devuelve estado');
  return resultado.errores.join(' / ');
}

// ── RN-02: un día sin anotar no es un día sin dolor ──────────────────────────
//
// Es la regla más importante del proyecto. Si en algún lado se crea un día con
// 0 por defecto, los promedios dicen que estás mejor de lo que estás, y nada
// falla. Estos tests son los que tienen que verlo.

test('el estado vacío no tiene ningún día: ni con 0 ni con nada', () => {
  const estado = estadoVacio();
  assert.deepEqual(estado.dias, {});
  assert.equal(estadoDelDia(estado, '2026-12-11').tipo, 'sin anotar');
});

test('un día sin nivel no se guarda, y no aparece un 0 en su lugar', () => {
  const estado = estadoVacio();
  // Sin el campo, el mensaje dice por qué no se guarda: es la regla, explicada.
  for (const datos of [{}, { comentario: 'algo' }, { etiquetas: ['x'] }]) {
    assert.match(mal(anotarDia(estado, '2026-12-11', datos)), /Falta el nivel de dolor\. Un día sin nivel es un día sin anotar/);
  }
  for (const datos of [{ nivel: undefined }, { nivel: null }]) {
    assert.match(mal(anotarDia(estado, '2026-12-11', datos)), /entero de 0 a 5/);
  }
  assert.deepEqual(estado.dias, {}, 'el estado original no se tocó');
});

test('el nivel no acepta nada que se parezca a un número sin serlo', () => {
  // Un "0" de texto, un false o un '' que se cuelan como 0 son la forma más
  // fácil de romper RN-02 sin que nada falle.
  for (const nivel of ['0', '3', '', false, true, 0.5, 2.0001, -1, 6, NaN, Infinity, [], {}]) {
    assert.match(mal(anotarDia(estadoVacio(), '2026-12-11', { nivel })), /entero de 0 a 5/, String(nivel));
  }
});

test('anotar una toma no crea el día: tomar un medicamento no dice cuánto dolió', () => {
  const estado = bien(agregarToma(estadoVacio(), { fecha: '2026-12-11', hora: '10:00', medicamento: 'Remedio A' }));
  assert.equal(estadoDelDia(estado, '2026-12-11').tipo, 'sin anotar');
  assert.deepEqual(estado.dias, {});
});

test('agregar un tratamiento no crea ningún día', () => {
  const estado = bien(agregarTratamiento(estadoVacio(),
    { medicamento: 'Crónico B', dosis: '10 mg', inicio: '2026-11-01' }));
  assert.deepEqual(estado.dias, {});
});

test('los tres estados se distinguen en el dato', () => {
  let estado = estadoVacio();
  for (let nivel = 0; nivel <= 5; nivel += 1) {
    estado = bien(anotarDia(estado, `2026-11-0${nivel + 1}`, { nivel }));
  }
  estado = bien(anotarDia(estado, '2026-12-01', { nivel: 0 }));
  estado = bien(anotarDia(estado, '2026-12-02', { nivel: 3 }));

  // El 1 es el dolor más leve que vale la pena anotar, y es dolor (RN-01):
  // cada nivel de 1 a 5 es "con dolor", y solo el 0 es "sin dolor".
  assert.equal(estadoDelDia(estado, '2026-11-01').tipo, 'sin dolor');
  for (let nivel = 1; nivel <= 5; nivel += 1) {
    assert.equal(estadoDelDia(estado, `2026-11-0${nivel + 1}`).tipo, 'con dolor', `nivel ${nivel}`);
  }
  assert.equal(estadoDelDia(estado, '2026-12-01').tipo, 'sin dolor');
  assert.equal(estadoDelDia(estado, '2026-12-02').tipo, 'con dolor');
  assert.equal(estadoDelDia(estado, '2026-12-03').tipo, 'sin anotar');
  assert.equal(estadoDelDia(estado, '2026-12-03').dia, undefined);
  assert.equal(Object.keys(estado.dias).length, 8);
});

test('el 0 se guarda como 0, que es un dato', () => {
  const estado = bien(anotarDia(estadoVacio(), '2026-12-11', { nivel: 0 }));
  assert.deepEqual(estado.dias['2026-12-11'], { nivel: 0 });
});

test('borrar un día lo devuelve a sin anotar, no a 0', () => {
  let estado = bien(anotarDia(estadoVacio(), '2026-12-11', { nivel: 4 }));
  estado = bien(borrarDia(estado, '2026-12-11'));
  assert.equal(estadoDelDia(estado, '2026-12-11').tipo, 'sin anotar');
  assert.ok(!('2026-12-11' in estado.dias));
});

test('borrar un día que no estaba anotado lo dice, en vez de no hacer nada', () => {
  // L-005: un "no pasó nada" callado no distingue un caso raro de un error.
  assert.match(mal(borrarDia(estadoVacio(), '2026-12-11')), /no estaba anotado/);
});

// ── Días ─────────────────────────────────────────────────────────────────────

test('el estado lleva la versión del modelo', () => {
  assert.equal(estadoVacio().version, VERSION_DEL_MODELO);
  // 2 desde T-023 (los horarios), 3 desde T-024 (las familias), 4 desde T-025
  // (las reglas), 5 desde T-029 (los días en 7). Subirla sin una conversión
  // en la lectura dejaría afuera los datos de la forma anterior.
  assert.equal(VERSION_DEL_MODELO, 5);
});

test('cada nivel de 0 a 5 se acepta', () => {
  for (let nivel = 0; nivel <= 5; nivel += 1) {
    assert.equal(bien(anotarDia(estadoVacio(), '2026-12-11', { nivel })).dias['2026-12-11'].nivel, nivel);
  }
});

test('una fecha que no existe no se anota', () => {
  for (const fecha of ['2026-02-30', '11/12/2026', '', undefined]) {
    assert.match(mal(anotarDia(estadoVacio(), fecha, { nivel: 2 })), /no es una fecha válida/, String(fecha));
  }
});

test('corregir el nivel no borra el comentario ni las etiquetas', () => {
  let estado = bien(anotarDia(estadoVacio(), '2026-12-11', { nivel: 2, comentario: 'Nota', etiquetas: ['uno'] }));
  estado = bien(anotarDia(estado, '2026-12-11', { nivel: 4 }));
  assert.deepEqual(estado.dias['2026-12-11'], { nivel: 4, comentario: 'Nota', etiquetas: ['uno'] });
});

test('un comentario vacío se saca, y uno con texto queda como se escribió', () => {
  let estado = bien(anotarDia(estadoVacio(), '2026-12-11', { nivel: 2, comentario: '  Así, con Tildes  ' }));
  assert.equal(estado.dias['2026-12-11'].comentario, '  Así, con Tildes  ');
  estado = bien(anotarDia(estado, '2026-12-11', { comentario: '   ' }));
  assert.deepEqual(estado.dias['2026-12-11'], { nivel: 2 });
});

test('las etiquetas se limpian: bordes, vacías y repetidas al normalizar', () => {
  // RN-03: "Dormí mal" y "dormi mal " son la misma etiqueta. Gana la primera
  // forma escrita, sin cambiarle tildes ni mayúsculas.
  const estado = bien(anotarDia(estadoVacio(), '2026-12-11',
    { nivel: 1, etiquetas: [' Dormí mal ', 'dormi  MAL', '', '   ', 'Vino'] }));
  assert.deepEqual(estado.dias['2026-12-11'].etiquetas, ['Dormí mal', 'Vino']);
});

test('una lista de etiquetas que queda vacía no se guarda', () => {
  const estado = bien(anotarDia(estadoVacio(), '2026-12-11', { nivel: 1, etiquetas: ['  '] }));
  assert.deepEqual(estado.dias['2026-12-11'], { nivel: 1 });
});

test('validarDia rechaza etiquetas que no son una lista de textos, y repetidas', () => {
  assert.match(validarDia('2026-12-11', { nivel: 1, etiquetas: ['Vino', 'vino'] }).join(), /La etiqueta "vino" está repetida/);
  // `anotarDia` limpia antes de validar, así que esto es lo que la lectura de
  // un respaldo (T-003) va a ver: datos que no pasaron por la limpieza.
  assert.match(validarDia('2026-12-11', { nivel: 1, etiquetas: 'vino' }).join(), /lista/);
  assert.match(validarDia('2026-12-11', { nivel: 1, etiquetas: ['vino', 3] }).join(), /vacía/);
  assert.match(validarDia('2026-12-11', { nivel: 1, etiquetas: ['vino', '   '] }).join(), /vacía/);
  assert.match(validarDia('2026-12-11', { nivel: 1, etiquetas: ['Vino', 'vino '] }).join(), /repetida/);
  assert.match(validarDia('2026-12-11', { nivel: 1, comentario: 4 }).join(), /texto/);
  assert.deepEqual(validarDia('2026-12-11', { nivel: 1, etiquetas: ['Vino', 'Café'] }), []);
});

test('un campo desconocido se rechaza: un "nivell" no se guarda callado', () => {
  assert.match(mal(anotarDia(estadoVacio(), '2026-12-11', { nivel: 1, nivell: 3 })), /campo desconocido: "nivell"/);
});

test('validarDia rechaza lo que no tiene forma de día', () => {
  for (const malo of [null, 3, 'nivel', [1]]) {
    assert.match(validarDia('2026-12-11', malo).join(), /forma de día/, String(malo));
  }
});

test('anotar no cambia el estado que recibe', () => {
  const estado = bien(anotarDia(estadoVacio(), '2026-12-10', { nivel: 1 }));
  const copia = structuredClone(estado);
  bien(anotarDia(estado, '2026-12-11', { nivel: 2 }));
  bien(anotarDia(estado, '2026-12-10', { nivel: 5 }));
  bien(borrarDia(estado, '2026-12-10'));
  assert.deepEqual(estado, copia);
});

// ── El nivel original de la escala vieja (RN-08) ─────────────────────────────

test('un día de la escala vieja guarda su nivel original junto al convertido', () => {
  const estado = bien(anotarDia(estadoVacio(), '2026-06-15', { nivel: 3, nivelOriginal: 5 }));
  assert.deepEqual(estado.dias['2026-06-15'], { nivel: 3, nivelOriginal: 5 });
});

test('el nivel original tiene que convertirse en el nivel guardado', () => {
  assert.match(mal(anotarDia(estadoVacio(), '2026-06-15', { nivel: 4, nivelOriginal: 5 })),
    /se convierte en 3, no en 4/);
  assert.match(mal(anotarDia(estadoVacio(), '2026-06-15', { nivel: 3, nivelOriginal: 11 })),
    /no es un nivel de la escala 1 a 10/);
});

test('un día de la escala nueva no puede tener nivel original', () => {
  // Es la regla por fecha (RN-08): desde diciembre no hay nada que convertir.
  assert.match(mal(anotarDia(estadoVacio(), '2026-12-01', { nivel: 3, nivelOriginal: 5 })), /escala vieja/);
  bien(anotarDia(estadoVacio(), '2026-11-30', { nivel: 3, nivelOriginal: 5 }));
});

// ── Tomas ────────────────────────────────────────────────────────────────────

test('una toma lleva id, hora y cantidad, y el medicamento entra al catálogo', () => {
  const resultado = agregarToma(estadoVacio(), { fecha: '2026-12-11', hora: '08:30', medicamento: ' Remedio A ', cantidad: 2 });
  const estado = bien(resultado);
  assert.deepEqual(estado.tomas, [{ id: 1, fecha: '2026-12-11', hora: '08:30', medicamento: 'Remedio A', cantidad: 2 }]);
  assert.equal(resultado.id, 1);
  assert.deepEqual(estado.medicamentos, [{ nombre: 'Remedio A', tipo: 'rescate', familia: null }]);
  assert.equal(estado.siguienteId, 2);
});

test('una toma sin hora es válida, y queda sin hora: no se inventa (RN-10)', () => {
  const estado = bien(agregarToma(estadoVacio(), { fecha: '2026-06-15', medicamento: 'Remedio A' }));
  assert.equal(estado.tomas[0].hora, null);
  assert.equal(estado.tomas[0].cantidad, 1);
});

test('la segunda vez gana la forma del medicamento que ya existe (L-002)', () => {
  let estado = bien(agregarToma(estadoVacio(), { fecha: '2026-12-10', medicamento: 'Remedio Ácido' }));
  estado = bien(agregarToma(estado, { fecha: '2026-12-11', medicamento: 'remedio acido  ' }));
  assert.deepEqual(estado.tomas.map((t) => t.medicamento), ['Remedio Ácido', 'Remedio Ácido']);
  assert.equal(estado.medicamentos.length, 1);
  assert.deepEqual(estado.tomas.map((t) => t.id), [1, 2]);
});

test('una hora mal escrita se rechaza', () => {
  for (const hora of ['8:30', '24:00', '12:60', '1230', '', 'mañana', 830]) {
    assert.match(mal(agregarToma(estadoVacio(), { fecha: '2026-12-11', hora, medicamento: 'A' })), /hora HH:MM/, String(hora));
  }
  for (const hora of ['00:00', '23:59', '09:05']) {
    bien(agregarToma(estadoVacio(), { fecha: '2026-12-11', hora, medicamento: 'A' }));
  }
});

test('una toma sin medicamento, sin fecha o con cantidad rara se rechaza', () => {
  assert.match(mal(agregarToma(estadoVacio(), { fecha: '2026-12-11', medicamento: '  ' })), /Falta el medicamento/);
  assert.match(mal(agregarToma(estadoVacio(), { fecha: '2026-12-11' })), /Falta el medicamento/);
  assert.match(mal(agregarToma(estadoVacio(), { fecha: '2026-13-11', medicamento: 'A' })), /fecha válida/);
  for (const cantidad of [0, -1, 1.5, '2', null]) {
    assert.match(mal(agregarToma(estadoVacio(), { fecha: '2026-12-11', medicamento: 'A', cantidad })), /cantidad/, String(cantidad));
  }
});

test('validarToma junta todos los errores, no solo el primero', () => {
  assert.equal(validarToma({ fecha: 'x', hora: 'y', medicamento: '', cantidad: 0 }).length, 4);
});

test('un medicamento crónico no se puede anotar como toma de rescate', () => {
  // Si se pudiera, el conteo de rescate del mes —el número que va a la
  // consulta— se contaminaría con el crónico (CU-03).
  const estado = bien(agregarTratamiento(estadoVacio(), { medicamento: 'Crónico B', dosis: '10 mg', inicio: '2026-11-01' }));
  assert.match(mal(agregarToma(estado, { fecha: '2026-12-11', medicamento: 'cronico b' })), /crónico, no rescate/);
});

// ── Catálogo ─────────────────────────────────────────────────────────────────

test('las reglas de una familia las fija el usuario, y se empieza sin ninguna (RN-07)', () => {
  let estado = estadoVacio();
  assert.deepEqual(estado.reglas, {});
  estado = bien(fijarReglas(estado, 'triptanes', { porDia: 2, diasPorSemana: 4, horasEntreTomas: null, diasPorMes: 8 }));
  assert.deepEqual(estado.reglas, { triptanes: { porDia: 2, diasPorSemana: 4, diasPorMes: 8 } }, 'la regla en null no se guarda');
  estado = bien(fijarReglas(estado, 'antiinflamatorios', { horasEntreTomas: 6 }));
  assert.deepEqual(Object.keys(estado.reglas), ['triptanes', 'antiinflamatorios']);
  // Todas en null: la familia queda sin reglas, y no se guarda vacía.
  estado = bien(fijarReglas(estado, 'triptanes', { porDia: null, diasPorSemana: null, horasEntreTomas: null, diasPorMes: null }));
  assert.deepEqual(estado.reglas, { antiinflamatorios: { horasEntreTomas: 6 } });
});

test('una regla fuera de rango, desconocida o de una familia que no existe se rechaza', () => {
  assert.deepEqual(REGLAS.map((r) => [r.campo, r.hasta]), [['diasPorSemana', 7], ['diasPorMes', 31], ['porDia', 50], ['horasEntreTomas', 168]],
    'en el orden que pidió el usuario (D-042)');
  for (const [campo, malo] of [['porDia', 0], ['porDia', 51], ['diasPorSemana', 8], ['diasPorSemana', 0], ['horasEntreTomas', 169], ['diasPorMes', 32], ['diasPorMes', 2.5], ['porDia', '2']]) {
    assert.match(mal(fijarReglas(estadoVacio(), 'triptanes', { [campo]: malo })), /tiene que ser un número entero de 1 a/, `${campo} ${malo}`);
  }
  for (const [campo, bueno] of [['porDia', 1], ['porDia', 50], ['diasPorSemana', 7], ['diasPorSemana', 1], ['horasEntreTomas', 168], ['diasPorMes', 31]]) {
    bien(fijarReglas(estadoVacio(), 'triptanes', { [campo]: bueno }));
  }
  assert.match(mal(fijarReglas(estadoVacio(), 'triptanes', { otra: 3 })), /regla desconocida: "otra"/);
  assert.match(mal(fijarReglas(estadoVacio(), 'triptanes', { porSemana: 4 })), /regla desconocida: "porSemana"/, 'la de consumos en 7 días ya no existe');
  assert.match(mal(fijarReglas(estadoVacio(), 'opioides', { porDia: 2 })), /"opioides" no es una familia/);
  assert.deepEqual(validarReglas(null), ['Las reglas no tienen forma de reglas.']);
  assert.deepEqual(validarReglas([1]), ['Las reglas no tienen forma de reglas.']);
  assert.deepEqual(validarReglas({}), []);
});

test('buscar un medicamento que no está devuelve null', () => {
  assert.equal(buscarMedicamento(estadoVacio(), 'Nada'), null);
});

// ── Tratamientos ─────────────────────────────────────────────────────────────

test('un tratamiento es un período; abierto si no tiene fin', () => {
  const resultado = agregarTratamiento(estadoVacio(), { medicamento: 'Crónico B', dosis: ' 10 mg ', inicio: '2026-11-01' });
  const estado = bien(resultado);
  assert.deepEqual(estado.tratamientos, [{ id: 1, medicamento: 'Crónico B', dosis: '10 mg', inicio: '2026-11-01', fin: null }]);
  assert.equal(resultado.id, 1);
  assert.deepEqual(estado.medicamentos, [{ nombre: 'Crónico B', tipo: 'crónico', familia: null }]);
  assert.deepEqual(estado.tomas, [], 'un tratamiento no genera tomas (CU-03)');
});

test('un tratamiento que termina antes de empezar, o sin dosis, se rechaza', () => {
  assert.match(mal(agregarTratamiento(estadoVacio(), { medicamento: 'B', dosis: '1', inicio: '2026-11-10', fin: '2026-11-09' })), /antes de empezar/);
  bien(agregarTratamiento(estadoVacio(), { medicamento: 'B', dosis: '1', inicio: '2026-11-10', fin: '2026-11-10' }));
  assert.match(mal(agregarTratamiento(estadoVacio(), { medicamento: 'B', dosis: ' ', inicio: '2026-11-10' })), /Falta la dosis/);
  assert.match(mal(agregarTratamiento(estadoVacio(), { medicamento: '', dosis: '1', inicio: '2026-11-10' })), /Falta el medicamento/);
  assert.match(mal(agregarTratamiento(estadoVacio(), { medicamento: 'B', dosis: '1', inicio: 'ayer' })), /inicio válida/);
  assert.match(mal(agregarTratamiento(estadoVacio(), { medicamento: 'B', dosis: '1', inicio: '2026-11-10', fin: 'luego' })), /fin válida/);
});

test('dos períodos del mismo medicamento no se pueden pisar', () => {
  let estado = bien(agregarTratamiento(estadoVacio(), { medicamento: 'Crónico B', dosis: '10', inicio: '2026-10-01', fin: '2026-10-31' }));

  // Pisa el último día, empieza adentro, envuelve entero, y uno abierto antes.
  for (const [inicio, fin] of [['2026-10-31', null], ['2026-10-15', '2026-11-15'], ['2026-09-01', '2026-12-01'], ['2026-09-01', null]]) {
    assert.match(mal(agregarTratamiento(estado, { medicamento: 'crónico b', dosis: '20', inicio, fin })), /Se pisa/, `${inicio}..${fin}`);
  }
  // Al día siguiente, o terminando el día antes, no pisa.
  estado = bien(agregarTratamiento(estado, { medicamento: 'Crónico B', dosis: '20', inicio: '2026-11-01' }));
  bien(agregarTratamiento(estado, { medicamento: 'Crónico B', dosis: '5', inicio: '2026-09-01', fin: '2026-09-30' }));
  // Otro medicamento en el mismo período, sí.
  bien(agregarTratamiento(estado, { medicamento: 'Crónico C', dosis: '1', inicio: '2026-10-01' }));
});

test('un período abierto pisa a cualquiera que empiece después', () => {
  // Abierto quiere decir "sigue hasta hoy": un período nuevo del mismo
  // medicamento que empiece después es un cambio de dosis mal cargado.
  const estado = bien(agregarTratamiento(estadoVacio(), { medicamento: 'Crónico B', dosis: '10', inicio: '2026-10-01' }));
  assert.match(mal(agregarTratamiento(estado, { medicamento: 'Crónico B', dosis: '20', inicio: '2027-03-01', fin: '2027-03-31' })), /Se pisa/);
  assert.match(mal(agregarTratamiento(estado, { medicamento: 'Crónico B', dosis: '20', inicio: '2027-03-01' })), /Se pisa/);
  bien(agregarTratamiento(estado, { medicamento: 'Crónico B', dosis: '5', inicio: '2026-09-01', fin: '2026-09-30' }));
});

test('un medicamento de rescate no se puede cargar como tratamiento', () => {
  const estado = bien(agregarToma(estadoVacio(), { fecha: '2026-12-11', medicamento: 'Remedio A' }));
  assert.match(mal(agregarTratamiento(estado, { medicamento: 'Remedio A', dosis: '1', inicio: '2026-12-01' })), /rescate, no crónico/);
});

test('cambiar la dosis cierra el período el día antes y abre otro (D-005)', () => {
  let estado = bien(agregarTratamiento(estadoVacio(), { medicamento: 'Crónico B', dosis: '10 mg', inicio: '2026-11-01' }));
  const resultado = cambiarDosis(estado, 1, { dosis: '20 mg', desde: '2026-12-01' });
  estado = bien(resultado);
  assert.equal(resultado.id, 2);
  assert.deepEqual(estado.tratamientos, [
    { id: 1, medicamento: 'Crónico B', dosis: '10 mg', inicio: '2026-11-01', fin: '2026-11-30' },
    { id: 2, medicamento: 'Crónico B', dosis: '20 mg', inicio: '2026-12-01', fin: null },
  ]);
  assert.equal(estado.siguienteId, 3);
});

test('cambiar la dosis de un período cerrado mantiene su fin en el nuevo', () => {
  let estado = bien(agregarTratamiento(estadoVacio(), { medicamento: 'B', dosis: '1', inicio: '2026-10-01', fin: '2026-10-31' }));
  estado = bien(cambiarDosis(estado, 1, { dosis: '2', desde: '2026-10-31' }));
  assert.deepEqual(estado.tratamientos.map((t) => [t.dosis, t.inicio, t.fin]),
    [['1', '2026-10-01', '2026-10-30'], ['2', '2026-10-31', '2026-10-31']]);
});

test('cambiar la dosis fuera del período, o sin dosis, se rechaza', () => {
  const estado = bien(agregarTratamiento(estadoVacio(), { medicamento: 'B', dosis: '1', inicio: '2026-10-01', fin: '2026-10-31' }));
  assert.match(mal(cambiarDosis(estado, 1, { dosis: '2', desde: '2026-10-01' })), /después del 1\/10\/2026, cuando empezó la anterior/);
  assert.match(mal(cambiarDosis(estado, 1, { dosis: '2', desde: '2026-09-15' })), /después del/);
  assert.match(mal(cambiarDosis(estado, 1, { dosis: '2', desde: '2026-11-01' })), /terminó el 31\/10\/2026: no se le puede cambiar la dosis el 1\/11\/2026/);
  assert.match(mal(cambiarDosis(estado, 1, { dosis: '', desde: '2026-10-10' })), /Falta la dosis/);
  assert.match(mal(cambiarDosis(estado, 1, { dosis: '2', desde: 'mañana' })), /fecha válida/);
  assert.match(mal(cambiarDosis(estado, 99, { dosis: '2', desde: '2026-10-10' })), /no existe/);
});

test('los ids no se repiten entre tomas y tratamientos', () => {
  let estado = bien(agregarToma(estadoVacio(), { fecha: '2026-12-11', medicamento: 'A' }));
  estado = bien(agregarTratamiento(estado, { medicamento: 'B', dosis: '1', inicio: '2026-12-01' }));
  estado = bien(agregarToma(estado, { fecha: '2026-12-11', medicamento: 'A' }));
  assert.deepEqual([...estado.tomas.map((t) => t.id), ...estado.tratamientos.map((t) => t.id)].sort(), [1, 2, 3]);
});

// ── Horas del dolor (D-016, T-023) ───────────────────────────────────────────

const conHorarios = (horarios, nivel = 3) => anotarDia(estadoVacio(), '2026-12-11', { nivel, horarios });

test('un día con dolor puede llevar uno o varios horarios, con inicio y fin', () => {
  const estado = bien(conHorarios([{ inicio: '09:15', fin: '13:45' }, { inicio: '20:00', fin: '21:00' }]));
  assert.deepEqual(estado.dias['2026-12-11'], { nivel: 3, horarios: [{ inicio: '09:15', fin: '13:45' }, { inicio: '20:00', fin: '21:00' }] });
  assert.equal(duracionEnMinutos(estado.dias['2026-12-11'].horarios[0]), 270);
});

test('se guardan en el orden en que se anotaron, aunque se pisen', () => {
  const horarios = [{ inicio: '20:00' }, { inicio: '09:00', fin: '21:00' }];
  assert.deepEqual(bien(conHorarios(horarios)).dias['2026-12-11'].horarios, horarios);
});

test('un horario puede tener solo el inicio, pero no solo el fin', () => {
  const estado = bien(conHorarios([{ inicio: '09:15' }]));
  assert.equal(duracionEnMinutos(estado.dias['2026-12-11'].horarios[0]), null, 'sin fin no hay duración, y no se inventa');
  assert.match(mal(conHorarios([{ fin: '10:00' }])), /El horario no tiene hora de inicio/);
  assert.match(mal(conHorarios([{ inicio: '08:00' }, { fin: '10:00' }])), /El horario 2 no tiene hora de inicio/);
});

test('un dolor que cruza la medianoche dura lo que dura', () => {
  assert.equal(duracionEnMinutos({ inicio: '22:00', fin: '03:00' }), 300);
  assert.equal(duracionEnMinutos({ inicio: '23:59', fin: '00:00' }), 1);
  assert.equal(duracionEnMinutos({ inicio: '00:00', fin: '23:59' }), 1439);
  assert.equal(cruzaLaMedianoche({ inicio: '22:00', fin: '03:00' }), true);
  assert.equal(cruzaLaMedianoche({ inicio: '09:00', fin: '10:00' }), false);
  assert.equal(cruzaLaMedianoche({ inicio: '22:00' }), false);
  assert.equal(cruzaLaMedianoche({ inicio: '10:00', fin: '09:59' }), true);
});

test('sin las dos horas, la duración es null', () => {
  assert.equal(duracionEnMinutos({ inicio: '10:00' }), null);
  assert.equal(duracionEnMinutos({ fin: '10:00' }), null);
  assert.equal(duracionEnMinutos(undefined), null);
});

test('la misma hora de inicio y de fin se rechaza', () => {
  assert.match(mal(conHorarios([{ inicio: '10:00', fin: '10:00' }])), /la hora de inicio y la de fin son la misma/);
});

test('una hora mal escrita se rechaza, en los dos campos', () => {
  for (const hora of ['9:15', '24:00', '10:60', 'mediodía', 915]) {
    assert.match(mal(conHorarios([{ inicio: hora }])), /hora de inicio tiene que ser HH:MM/, String(hora));
    assert.match(mal(conHorarios([{ inicio: '08:00', fin: hora }])), /hora de fin tiene que ser HH:MM/, String(hora));
  }
});

test('los horarios tienen que ser una lista de horarios, sin campos de más', () => {
  assert.match(mal(conHorarios('09:00')), /tienen que ser una lista/);
  assert.match(mal(conHorarios(null)), /tienen que ser una lista/);
  assert.match(mal(conHorarios([null])), /no tiene forma de horario/);
  assert.match(mal(conHorarios([['09:00']])), /no tiene forma de horario/);
  assert.match(mal(conHorarios([{ inicio: '09:00', nivel: 3 }])), /campo desconocido: "nivel"/);
  // Las horas sueltas de la forma 1 ya no son campos del día: las convierte la lectura.
  assert.match(mal(anotarDia(estadoVacio(), '2026-12-11', { nivel: 3, horaInicio: '09:00' })), /campo desconocido: "horaInicio"/);
});

test('una lista de horarios vacía no se guarda: el día queda sin el campo', () => {
  const estado = bien(conHorarios([{ inicio: '09:00' }]));
  assert.deepEqual(bien(anotarDia(estado, '2026-12-11', { horarios: [] })).dias['2026-12-11'], { nivel: 3 });
  assert.deepEqual(validarDia('2026-12-11', { nivel: 3, horarios: [] }), ['La lista de horarios está vacía.']);
});

test('un día con 0 no tiene horas de dolor', () => {
  assert.match(mal(conHorarios([{ inicio: '10:00' }], 0)), /con 0 no tiene horas/);
  // Y pasar a 0 un día que tenía horas obliga a sacarlas: no se borran solas.
  const estado = bien(conHorarios([{ inicio: '10:00', fin: '11:00' }], 2));
  assert.match(mal(anotarDia(estado, '2026-12-11', { nivel: 0 })), /con 0 no tiene horas/);
  bien(anotarDia(estado, '2026-12-11', { nivel: 0, horarios: [] }));
});

test('una hora de fin vacía la saca; un horario sin nada se va', () => {
  let estado = bien(conHorarios([{ inicio: '10:00', fin: '11:00' }], 2));
  estado = bien(anotarDia(estado, '2026-12-11', { horarios: [{ inicio: '10:00', fin: '' }, { inicio: null, fin: null }] }));
  assert.deepEqual(estado.dias['2026-12-11'], { nivel: 2, horarios: [{ inicio: '10:00' }] });
});

test('describir un horario: con fin y sin fin', () => {
  assert.equal(describirHorario({ inicio: '08:00', fin: '10:30' }), 'de 08:00 a 10:30');
  assert.equal(describirHorario({ inicio: '08:00' }), 'desde las 08:00');
});

// ── Síntomas (D-016) ─────────────────────────────────────────────────────────

test('el catálogo de síntomas empieza vacío', () => {
  assert.deepEqual(estadoVacio().sintomas, []);
});

test('un síntoma nuevo entra al catálogo y desde ahí es un botón más', () => {
  let estado = bien(anotarDia(estadoVacio(), '2026-12-10', { nivel: 3, sintomas: ['Síntoma Uno', ' Síntoma Dos '] }));
  assert.deepEqual(estado.sintomas, ['Síntoma Uno', 'Síntoma Dos']);
  assert.deepEqual(estado.dias['2026-12-10'].sintomas, ['Síntoma Uno', 'Síntoma Dos']);

  // El mismo síntoma escrito distinto usa la forma del catálogo (L-002).
  estado = bien(anotarDia(estado, '2026-12-11', { nivel: 2, sintomas: ['sintoma uno', 'Tres'] }));
  assert.deepEqual(estado.dias['2026-12-11'].sintomas, ['Síntoma Uno', 'Tres']);
  assert.deepEqual(estado.sintomas, ['Síntoma Uno', 'Síntoma Dos', 'Tres']);
});

test('sacar un síntoma de un día no lo saca del catálogo', () => {
  let estado = bien(anotarDia(estadoVacio(), '2026-12-11', { nivel: 3, sintomas: ['Uno'] }));
  estado = bien(anotarDia(estado, '2026-12-11', { sintomas: [] }));
  assert.deepEqual(estado.dias['2026-12-11'], { nivel: 3 });
  assert.deepEqual(estado.sintomas, ['Uno']);
});

test('un síntoma se puede agregar al catálogo sin usarlo', () => {
  let estado = bien(agregarSintoma(estadoVacio(), '  Nuevo  '));
  assert.deepEqual(estado.sintomas, ['Nuevo']);
  assert.match(mal(agregarSintoma(estado, 'nuevo')), /"Nuevo" ya está en la lista/);
  assert.match(mal(agregarSintoma(estado, '   ')), /Falta el nombre/);
  assert.match(mal(agregarSintoma(estado, null)), /Falta el nombre/);
  estado = bien(agregarSintoma(estado, 'Otro'));
  assert.deepEqual(estado.sintomas, ['Nuevo', 'Otro']);
});

test('validarDia rechaza síntomas vacíos, repetidos o que no son lista', () => {
  assert.match(validarDia('2026-12-11', { nivel: 1, sintomas: 'uno' }).join(), /síntomas tienen que ser una lista/);
  assert.match(validarDia('2026-12-11', { nivel: 1, sintomas: ['uno', ' '] }).join(), /síntoma vacío/);
  assert.match(validarDia('2026-12-11', { nivel: 1, sintomas: ['Uno', 'uno'] }).join(), /El síntoma "uno" está repetido/);
  assert.deepEqual(validarDia('2026-12-11', { nivel: 1, sintomas: ['Uno', 'Dos'] }), []);
});

test('un día sin dolor puede tener síntomas', () => {
  // Hay síntomas sin dolor de cabeza. Anotarlos no es decir que dolió.
  const estado = bien(anotarDia(estadoVacio(), '2026-12-11', { nivel: 0, sintomas: ['Uno'] }));
  assert.equal(estadoDelDia(estado, '2026-12-11').tipo, 'sin dolor');
});

test('anotar síntomas no cambia el catálogo del estado que recibe', () => {
  const estado = estadoVacio();
  bien(anotarDia(estado, '2026-12-11', { nivel: 1, sintomas: ['Uno'] }));
  assert.deepEqual(estado.sintomas, []);
});

// ── Cantidad y consumos (D-016) ──────────────────────────────────────────────

test('dos pastillas juntas son una toma de cantidad 2', () => {
  const estado = bien(agregarToma(estadoVacio(), { fecha: '2026-12-11', hora: '10:00', medicamento: 'A', cantidad: 2 }));
  assert.equal(estado.tomas.length, 1);
  assert.equal(estado.tomas[0].cantidad, 2);
});

// ── Familias de rescate (T-024) ──────────────────────────────────────────────

test('las familias son tres, en el orden de las columnas del Excel', () => {
  assert.deepEqual(FAMILIAS.map((f) => f.clave), ['antiinflamatorios', 'triptanes', 'analgesicos']);
  assert.equal(nombreDeFamilia('triptanes'), 'Triptanes');
  assert.equal(nombreDeFamilia('analgesicos'), 'Analgésicos u otros');
  assert.equal(nombreDeFamilia('otra'), null);
  assert.equal(nombreDeFamilia(null), null);
});

test('un medicamento que se llama como una familia es esa familia, escrito como sea', () => {
  assert.equal(familiaPorNombre(' TRIPTANES '), 'triptanes');
  assert.equal(familiaPorNombre('Triptán'), 'triptanes');
  assert.equal(familiaPorNombre('antiinflamatorio'), 'antiinflamatorios');
  assert.equal(familiaPorNombre('Analgésicos u otro'), 'analgesicos');
  // Una marca no se adivina: se elige.
  assert.equal(familiaPorNombre('Remedio A'), null);
  assert.equal(familiaPorNombre('Triptanes de noche'), null);
});

test('una toma de un medicamento nuevo lo deja en el catálogo sin familia, salvo que se llame como una', () => {
  let e = bien(agregarToma(estadoVacio(), { fecha: '2026-12-11', medicamento: 'Remedio A' }));
  e = bien(agregarToma(e, { fecha: '2026-12-11', medicamento: 'triptanes' }));
  assert.deepEqual(e.medicamentos.map((m) => m.familia), [null, 'triptanes']);
  // Un crónico no tiene familia, aunque se llame como una.
  const c = bien(agregarTratamiento(estadoVacio(), { medicamento: 'Triptanes', dosis: '1', inicio: '2026-12-01' }));
  assert.equal(c.medicamentos[0].familia, null);
});

test('se elige, se cambia y se saca la familia de un medicamento de rescate', () => {
  let e = bien(agregarToma(estadoVacio(), { fecha: '2026-12-11', medicamento: 'Remedio A' }));
  e = bien(fijarFamilia(e, 'remedio a', 'triptanes'));
  assert.equal(e.medicamentos[0].familia, 'triptanes');
  e = bien(fijarFamilia(e, 'Remedio A', 'analgesicos'));
  assert.equal(e.medicamentos[0].familia, 'analgesicos');
  e = bien(fijarFamilia(e, 'Remedio A', null));
  assert.equal(e.medicamentos[0].familia, null);
});

test('una familia que no existe, un medicamento que no está o uno crónico se rechazan', () => {
  const e = bien(agregarToma(estadoVacio(), { fecha: '2026-12-11', medicamento: 'Remedio A' }));
  assert.match(mal(fijarFamilia(e, 'Remedio A', 'opioides')), /"opioides" no es una familia/);
  assert.match(mal(fijarFamilia(e, 'Remedio A', '')), /no es una familia/);
  assert.match(mal(fijarFamilia(e, 'Otro', 'triptanes')), /no está en el catálogo/);
  const c = bien(agregarTratamiento(estadoVacio(), { medicamento: 'Crónico B', dosis: '1', inicio: '2026-12-01' }));
  assert.match(mal(fijarFamilia(c, 'Crónico B', 'triptanes')), /solo los de rescate tienen familia/);
});

