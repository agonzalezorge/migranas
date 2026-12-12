// Leer lo guardado: lo que se entiende entra, lo que no, se dice. Todos los
// datos son inventados (RN-09).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { leerGuardado, horariosDeLaVersion1 } from '../src/core/lectura.js';
import { estadoVacio, anotarDia, agregarToma, agregarTratamiento, agregarSintoma } from '../src/core/modelo.js';

/** Un estado armado con las operaciones del modelo, como lo guardaría la app. */
function estadoDePrueba() {
  let e = estadoVacio();
  e = anotarDia(e, '2026-06-15', { nivel: 3, nivelOriginal: 5 }).estado;
  e = anotarDia(e, '2026-12-10', { nivel: 0 }).estado;
  e = anotarDia(e, '2026-12-11', { nivel: 4, horarios: [{ inicio: '09:00', fin: '12:30' }, { inicio: '20:00' }], sintomas: ['Uno'], comentario: 'Nota', etiquetas: ['Vino'] }).estado;
  e = agregarSintoma(e, 'Sin usar').estado;
  e = agregarToma(e, { fecha: '2026-12-11', hora: '09:30', medicamento: 'Remedio A', cantidad: 2 }).estado;
  e = agregarToma(e, { fecha: '2026-06-15', medicamento: 'Remedio A' }).estado;
  e = agregarTratamiento(e, { medicamento: 'Crónico B', dosis: '1 u', inicio: '2026-11-01' }).estado;
  return e;
}

/** Lo que pasaría por el teléfono: a texto y de vuelta. */
const ida = (estado) => JSON.parse(JSON.stringify(estado));

test('un estado bien formado se lee entero, sin incidencias y sin perder nada', () => {
  const original = estadoDePrueba();
  const { estado, incidencias, descartados } = leerGuardado(ida(original));
  assert.deepEqual(estado, original);
  assert.deepEqual(incidencias, []);
  assert.equal(descartados, 0);
});

test('el estado vacío se lee como vacío', () => {
  const { estado, incidencias } = leerGuardado(ida(estadoVacio()));
  assert.deepEqual(estado, estadoVacio());
  assert.deepEqual(incidencias, []);
});

test('un día roto queda afuera, con aviso, y los demás entran', () => {
  const guardado = ida(estadoDePrueba());
  guardado.dias['2026-12-09'] = { nivel: 7 };
  guardado.dias['2026-02-30'] = { nivel: 1 };
  const { estado, incidencias, descartados } = leerGuardado(guardado);

  assert.equal(descartados, 2);
  assert.deepEqual(Object.keys(estado.dias).sort(), ['2026-06-15', '2026-12-10', '2026-12-11']);
  assert.equal(incidencias.length, 1);
  assert.match(incidencias[0], /^2 registros de días no se pudieron leer y quedaron afuera\. Detalle: /);
  assert.match(incidencias[0], /2026-12-09: El nivel tiene que ser un entero/);
  assert.match(incidencias[0], /2026-02-30: "2026-02-30" no es una fecha válida/);
});

test('un día roto nunca se convierte en otra cosa: ni en 0, ni en sin dolor (RN-02)', () => {
  const guardado = ida(estadoVacio());
  for (const nivel of ['0', null, false, '', -1]) {
    guardado.dias = { '2026-12-11': { nivel } };
    const { estado } = leerGuardado(guardado);
    assert.deepEqual(estado.dias, {}, String(nivel));
  }
});

test('el aviso de un solo registro está escrito en singular', () => {
  const guardado = ida(estadoVacio());
  guardado.dias = { '2026-12-11': { nivel: 9 } };
  assert.match(leerGuardado(guardado).incidencias[0], /^Un registro de días no se pudo leer y quedó afuera\./);
});

test('una lista que no es lista se dice, y no rompe el resto', () => {
  const guardado = ida(estadoDePrueba());
  guardado.tomas = 'muchas';
  guardado.sintomas = { a: 1 };
  const { estado, incidencias } = leerGuardado(guardado);
  assert.deepEqual(estado.tomas, []);
  assert.ok(incidencias.some((t) => /lista de tomas guardada no era una lista/.test(t)));
  assert.ok(incidencias.some((t) => /lista de síntomas guardada no era una lista/.test(t)));
  assert.equal(Object.keys(estado.dias).length, 3);
});

test('días que no tienen forma de días se dicen y cuentan como descartados', () => {
  for (const dias of [null, [], 'x']) {
    const { estado, incidencias, descartados } = leerGuardado({ version: 1, dias });
    assert.deepEqual(estado.dias, {});
    assert.match(incidencias.join(), /no tenían forma de lista de días/, String(dias));
    assert.equal(descartados, 1);
  }
});

test('lo que falta se lee como vacío, sin aviso: un estado viejo puede no tener todo', () => {
  const { estado, incidencias, descartados } = leerGuardado({ version: 1 });
  assert.deepEqual(estado, estadoVacio());
  assert.deepEqual(incidencias, []);
  assert.equal(descartados, 0);
});

test('sin versión, se avisa y se lee como la actual', () => {
  const guardado = ida(estadoDePrueba());
  delete guardado.version;
  const { estado, incidencias, descartados } = leerGuardado(guardado);
  assert.match(incidencias[0], /no decían con qué versión/);
  assert.equal(descartados, 0);
  assert.equal(Object.keys(estado.dias).length, 3);
});

test('un medicamento roto o repetido queda afuera con aviso', () => {
  const guardado = ida(estadoVacio());
  guardado.medicamentos = [
    { nombre: 'A', tipo: 'rescate', maximoMensual: null },
    { nombre: 'a ', tipo: 'rescate', maximoMensual: null },
    { nombre: '', tipo: 'rescate', maximoMensual: null },
    { nombre: 'B', tipo: 'otro', maximoMensual: null },
    { nombre: 'C', tipo: 'crónico', maximoMensual: 40 },
    'D',
    ['F'],
    { nombre: 'G', tipo: 'rescate', maximoMensual: 0 },
    { nombre: 'E', tipo: 'crónico', maximoMensual: 10 },
  ];
  const { estado, incidencias, descartados } = leerGuardado(guardado);
  assert.deepEqual(estado.medicamentos.map((m) => m.nombre), ['A', 'E']);
  assert.equal(descartados, 7);
  for (const motivo of [/#7: no tiene la forma esperada/, /"0" no es un número de días/, /"a " está repetido/, /no tiene nombre/, /"otro" no es rescate ni crónico/, /"40" no es un número de días/, /#6: no tiene la forma esperada/]) {
    assert.match(incidencias[0], motivo);
  }
});

test('un síntoma vacío o repetido en el catálogo queda afuera', () => {
  const guardado = ida(estadoVacio());
  guardado.sintomas = ['Uno', 'uno', '  ', 3, 'Dos'];
  const { estado, descartados, incidencias } = leerGuardado(guardado);
  assert.deepEqual(estado.sintomas, ['Uno', 'Dos']);
  assert.equal(descartados, 3);
  assert.match(incidencias[0], /"uno" está repetido/);
});

test('un síntoma de un día que falta en el catálogo se agrega al catálogo', () => {
  // El día es el dato; el catálogo se reconstruye a partir de él.
  const guardado = ida(estadoVacio());
  guardado.dias = { '2026-12-11': { nivel: 2, sintomas: ['Nuevo'] } };
  const { estado, descartados } = leerGuardado(guardado);
  assert.deepEqual(estado.sintomas, ['Nuevo']);
  assert.equal(descartados, 0);
  // Y si ya estaba escrito de otra forma, no se duplica.
  guardado.sintomas = ['NUEVO'];
  assert.deepEqual(leerGuardado(guardado).estado.sintomas, ['NUEVO']);
});

test('una toma cuyo medicamento falta en el catálogo entra, y el medicamento también', () => {
  const guardado = ida(estadoVacio());
  guardado.tomas = [{ id: 1, fecha: '2026-12-11', hora: null, medicamento: ' Remedio A', cantidad: 1 }];
  const { estado, descartados } = leerGuardado(guardado);
  assert.equal(descartados, 0);
  assert.deepEqual(estado.medicamentos, [{ nombre: 'Remedio A', tipo: 'rescate', familia: null }]);
  assert.equal(estado.tomas[0].medicamento, 'Remedio A');
});

test('una toma escrita distinto que el catálogo toma la forma del catálogo (L-002)', () => {
  const guardado = ida(estadoDePrueba());
  guardado.tomas[0].medicamento = 'remedio a';
  assert.equal(leerGuardado(guardado).estado.tomas[0].medicamento, 'Remedio A');
});

test('una toma rota, sin id o con id repetido queda afuera con aviso', () => {
  const guardado = ida(estadoVacio());
  const toma = (cambios) => ({ id: 1, fecha: '2026-12-11', hora: '10:00', medicamento: 'A', cantidad: 1, ...cambios });
  guardado.tomas = [
    toma({}), toma({ id: 1 }), toma({ id: 0 }), toma({ id: '3' }), toma({ id: 4, hora: '25:00' }),
    toma({ id: 5, cantidad: 0 }), null, toma({ id: 6 }),
  ];
  const { estado, incidencias, descartados } = leerGuardado(guardado);
  assert.deepEqual(estado.tomas.map((t) => t.id), [1, 6]);
  assert.equal(descartados, 6);
  for (const motivo of [/el id 1 está repetido/, /#3: no tiene un id válido/, /#4: no tiene un id válido/, /hora HH:MM/, /cantidad/, /#7: no tiene la forma esperada/]) {
    assert.match(incidencias[0], motivo);
  }
});

test('una toma de un medicamento crónico queda afuera: no contamina el rescate', () => {
  const guardado = ida(estadoDePrueba());
  guardado.tomas.push({ id: 50, fecha: '2026-12-11', hora: null, medicamento: 'crónico b', cantidad: 1 });
  const { estado, incidencias } = leerGuardado(guardado);
  assert.ok(!estado.tomas.some((t) => t.id === 50));
  assert.match(incidencias.join(), /"crónico b" está en el catálogo como crónico, no rescate/);
});

test('un tratamiento roto, de un medicamento de rescate o que pisa a otro queda afuera', () => {
  const guardado = ida(estadoDePrueba());
  const id = guardado.tratamientos[0].id;
  guardado.tratamientos.push(
    { id: 60, medicamento: 'Crónico B', dosis: '2 u', inicio: '2026-12-01', fin: null },
    { id: 61, medicamento: 'Remedio A', dosis: '1', inicio: '2026-12-01', fin: null },
    { id: 62, medicamento: 'Crónico C', dosis: '', inicio: '2026-12-01', fin: null },
    { id, medicamento: 'Crónico D', dosis: '1', inicio: '2026-12-01', fin: null },
    { id: 63, medicamento: 'Crónico B', dosis: '3 u', inicio: '2026-09-01', fin: '2026-10-31' },
  );
  const { estado, incidencias, descartados } = leerGuardado(guardado);
  assert.deepEqual(estado.tratamientos.map((t) => t.id), [id, 63]);
  assert.equal(descartados, 4);
  for (const motivo of [/se pisa con Crónico B 1 u, desde el 2026-11-01/, /como rescate, no crónico/, /Falta la dosis/, new RegExp(`el id ${id} está repetido`)]) {
    assert.match(incidencias.join(), motivo);
  }
});

test('dos tratamientos de medicamentos distintos pueden ir a la vez', () => {
  const guardado = ida(estadoDePrueba());
  guardado.tratamientos.push({ id: 70, medicamento: 'Crónico C', dosis: '1', inicio: '2026-12-01', fin: null });
  const { estado, descartados } = leerGuardado(guardado);
  assert.equal(descartados, 0);
  assert.equal(estado.tratamientos.length, 2);
});

test('un tratamiento con el medicamento escrito distinto toma la forma del catálogo', () => {
  const guardado = ida(estadoDePrueba());
  guardado.tratamientos[0].medicamento = 'CRÓNICO B';
  assert.equal(leerGuardado(guardado).estado.tratamientos[0].medicamento, 'Crónico B');
});

test('el próximo id es mayor que todos los que hay, diga lo que diga lo guardado', () => {
  // Un id repetido haría que borrar una toma borre otra.
  const guardado = ida(estadoDePrueba());
  guardado.siguienteId = 2;
  assert.equal(leerGuardado(guardado).estado.siguienteId, 4);
  guardado.siguienteId = 90;
  assert.equal(leerGuardado(guardado).estado.siguienteId, 90);
  guardado.siguienteId = 'x';
  assert.equal(leerGuardado(guardado).estado.siguienteId, 4);
  assert.equal(leerGuardado({ version: 1 }).estado.siguienteId, 1);
});

test('lo leído es una copia: cambiarla no cambia lo guardado', () => {
  const guardado = ida(estadoDePrueba());
  const copia = structuredClone(guardado);
  const { estado } = leerGuardado(guardado);
  estado.tomas[0].cantidad = 99;
  estado.medicamentos[0].nombre = 'Otro';
  assert.deepEqual(guardado, copia);
});

test('no hay tope de registros: se leen todos (L-001)', () => {
  const guardado = ida(estadoVacio());
  guardado.dias = {};
  for (let i = 0; i < 1500; i += 1) {
    const fecha = new Date(Date.UTC(2023, 0, 1 + i)).toISOString().slice(0, 10);
    guardado.dias[fecha] = { nivel: i % 6 };
  }
  assert.equal(Object.keys(leerGuardado(guardado).estado.dias).length, 1500);
});

test('la fecha de la recodificación se lee si es una fecha, y si no se dice', () => {
  assert.equal(leerGuardado(ida(estadoVacio())).estado.recodificadoEl, null);
  assert.equal(leerGuardado({ version: 1 }).estado.recodificadoEl, null, 'lo guardado antes de T-009 no la tiene');
  assert.deepEqual(leerGuardado({ version: 1, recodificadoEl: null }).incidencias, []);
  const bien = leerGuardado({ version: 1, recodificadoEl: '2026-12-10' });
  assert.equal(bien.estado.recodificadoEl, '2026-12-10');
  assert.deepEqual(bien.incidencias, []);
  const mal = leerGuardado({ version: 1, recodificadoEl: 'ayer' });
  assert.equal(mal.estado.recodificadoEl, null);
  assert.deepEqual(mal.incidencias, ['La fecha de la conversión de la escala vieja ("ayer") no es una fecha; quedó sin fecha.']);
});

// ── De la forma 1 a la 2: las horas sueltas pasan a ser horarios (T-023) ──

test('un día de la forma 1 con sus dos horas se lee como un horario, sin perder nada', () => {
  const guardado = { ...ida(estadoVacio()), version: 1, dias: {
    '2026-12-09': { nivel: 4, horaInicio: '22:00', horaFin: '03:00', sintomas: ['Uno'] },
    '2026-12-10': { nivel: 2, horaInicio: '09:00' },
    '2026-12-11': { nivel: 3, comentario: 'Sin horas' },
  } };
  const { estado, incidencias, descartados } = leerGuardado(guardado);
  assert.deepEqual(estado.dias, {
    '2026-12-09': { nivel: 4, sintomas: ['Uno'], horarios: [{ inicio: '22:00', fin: '03:00' }] },
    '2026-12-10': { nivel: 2, horarios: [{ inicio: '09:00' }] },
    '2026-12-11': { nivel: 3, comentario: 'Sin horas' },
  });
  assert.deepEqual(incidencias, [], 'la conversión no pierde nada: no hay nada que avisar');
  assert.equal(descartados, 0);
  assert.equal(estado.version, 5, 'lo leído queda en la forma de ahora, y así se guarda');
});

test('un fin sin inicio de la forma 1 sigue sin leerse, con el motivo', () => {
  const guardado = { ...ida(estadoVacio()), version: 1, dias: { '2026-12-10': { nivel: 2, horaFin: '10:00' } } };
  const { estado, incidencias, descartados } = leerGuardado(guardado);
  assert.deepEqual(estado.dias, {});
  assert.equal(descartados, 1);
  assert.match(incidencias[0], /2026-12-10: El horario no tiene hora de inicio/);
});

test('la conversión deja tranquilo lo que no es de la forma 1', () => {
  const nuevo = { nivel: 2, horarios: [{ inicio: '09:00' }] };
  assert.equal(horariosDeLaVersion1(nuevo), nuevo);
  for (const raro of [null, 'texto', [1], 3]) assert.equal(horariosDeLaVersion1(raro), raro);
  // Una hora que no es texto no se tira: pasa, y la validación la rechaza.
  assert.deepEqual(horariosDeLaVersion1({ nivel: 2, horaInicio: '09:00', horaFin: 0 }), { nivel: 2, horarios: [{ inicio: '09:00', fin: 0 }] });
  // Horas vacías de la forma 1: no había horario.
  assert.deepEqual(horariosDeLaVersion1({ nivel: 2, horaInicio: '', horaFin: null }), { nivel: 2 });
  // Las dos formas a la vez no se adivinan: queda como está y la validación lo rechaza.
  const mezcla = { nivel: 2, horaInicio: '08:00', horarios: [{ inicio: '09:00' }] };
  assert.equal(horariosDeLaVersion1(mezcla), mezcla);
});

// ── Familias (T-024) ──

test('un medicamento de antes de las familias se lee sin familia, salvo que se llame como una', () => {
  const guardado = { ...ida(estadoVacio()), version: 2, medicamentos: [
    { nombre: 'Remedio A', tipo: 'rescate', maximoMensual: null },
    { nombre: 'Triptanes', tipo: 'rescate', maximoMensual: 4 },
    { nombre: 'Analgésicos u otro', tipo: 'rescate', maximoMensual: null },
    { nombre: 'Crónico B', tipo: 'crónico', maximoMensual: null },
    { nombre: 'Triptán', tipo: 'crónico', maximoMensual: null },
  ] };
  delete guardado.reglas;
  const { estado, incidencias } = leerGuardado(guardado);
  assert.deepEqual(estado.medicamentos, [
    { nombre: 'Remedio A', tipo: 'rescate', familia: null },
    { nombre: 'Triptanes', tipo: 'rescate', familia: 'triptanes' },
    { nombre: 'Analgésicos u otro', tipo: 'rescate', familia: 'analgesicos' },
    { nombre: 'Crónico B', tipo: 'crónico', familia: null },
    { nombre: 'Triptán', tipo: 'crónico', familia: null },
  ], 'un crónico no tiene familia, aunque se llame como una; el máximo ya no es del medicamento');
  assert.deepEqual(estado.reglas, { triptanes: { diasPorMes: 4 } }, 'el máximo pasó a su familia');
  assert.deepEqual(incidencias, []);
});

test('una familia guardada se respeta, también la falta de una elegida a propósito', () => {
  const guardado = { ...ida(estadoVacio()), medicamentos: [
    { nombre: 'Triptanes', tipo: 'rescate', familia: null },
    { nombre: 'Remedio A', tipo: 'rescate', familia: 'antiinflamatorios' },
  ] };
  assert.deepEqual(leerGuardado(guardado).estado.medicamentos.map((m) => m.familia), [null, 'antiinflamatorios']);
});

test('una familia que no existe, o en un crónico, deja afuera el medicamento con su motivo', () => {
  const guardado = { ...ida(estadoVacio()), medicamentos: [
    { nombre: 'Remedio A', tipo: 'rescate', familia: 'opioides' },
    { nombre: 'Crónico B', tipo: 'crónico', familia: 'triptanes' },
    { nombre: 'Remedio C', tipo: 'rescate', familia: 'triptanes' },
  ] };
  const { estado, incidencias, descartados } = leerGuardado(guardado);
  assert.deepEqual(estado.medicamentos.map((m) => m.nombre), ['Remedio C']);
  assert.equal(descartados, 2);
  assert.match(incidencias[0], /la familia "opioides" no es una de las tres/);
  assert.match(incidencias[0], /es crónico y tiene familia/);
});

test('una toma de un medicamento que falta en el catálogo lo agrega con la familia de su nombre', () => {
  const guardado = ida(estadoVacio());
  guardado.tomas = [{ id: 1, fecha: '2026-12-11', hora: null, medicamento: 'Triptanes', cantidad: 1 }];
  assert.equal(leerGuardado(guardado).estado.medicamentos[0].familia, 'triptanes');
});

// ── Reglas (T-025) ──

/** Lo guardado con la forma 3: máximos por medicamento, sin reglas. */
function deLaForma3(medicamentos) {
  const guardado = { ...ida(estadoVacio()), version: 3, medicamentos };
  delete guardado.reglas;
  return guardado;
}

test('los máximos de la forma 3 pasan a su familia cuando dicen lo mismo', () => {
  const { estado, incidencias } = leerGuardado(deLaForma3([
    { nombre: 'Remedio A', tipo: 'rescate', maximoMensual: 8, familia: 'triptanes' },
    { nombre: 'Remedio B', tipo: 'rescate', maximoMensual: 8, familia: 'triptanes' },
    { nombre: 'Remedio C', tipo: 'rescate', maximoMensual: null, familia: 'triptanes' },
    { nombre: 'Remedio D', tipo: 'rescate', maximoMensual: 10, familia: 'antiinflamatorios' },
    { nombre: 'Crónico B', tipo: 'crónico', maximoMensual: 5, familia: null },
  ]));
  assert.deepEqual(estado.reglas, { antiinflamatorios: { diasPorMes: 10 }, triptanes: { diasPorMes: 8 } });
  assert.deepEqual(incidencias, [], 'el de un crónico no pasa a ninguna parte, y no hay nada que decir');
});

test('máximos distintos en una familia, o en un medicamento sin familia, no se eligen: se dicen', () => {
  const { estado, incidencias, descartados } = leerGuardado(deLaForma3([
    { nombre: 'Remedio A', tipo: 'rescate', maximoMensual: 10, familia: 'triptanes' },
    { nombre: 'Remedio B', tipo: 'rescate', maximoMensual: 6, familia: 'triptanes' },
    { nombre: 'Remedio C', tipo: 'rescate', maximoMensual: 4, familia: null },
  ]));
  assert.deepEqual(estado.reglas, {});
  assert.equal(descartados, 0, 'nada quedó afuera: no hace falta apartar una copia');
  assert.deepEqual(incidencias, [
    'El máximo de días por mes ahora es de cada familia, y en Triptanes había máximos distintos (6 y 10 días). Fijalo en Tratamientos.',
    '"Remedio C" tenía un máximo de 4 días por mes. Ahora el máximo es de cada familia: elegí su familia y fijalo en Tratamientos.',
  ]);
});

test('las reglas guardadas se leen; las rotas quedan afuera con su motivo', () => {
  const guardado = { ...ida(estadoVacio()), reglas: {
    triptanes: { porDia: 2, horasEntreTomas: 4 },
    analgesicos: { porDia: 0 },
    opioides: { porDia: 1 },
    antiinflamatorios: {},
  } };
  const { estado, incidencias, descartados } = leerGuardado(guardado);
  assert.deepEqual(estado.reglas, { triptanes: { porDia: 2, horasEntreTomas: 4 } }, 'una familia sin reglas no se guarda vacía');
  assert.equal(descartados, 2);
  assert.match(incidencias[0], /2 registros de reglas/);
  assert.match(incidencias[0], /Analgésicos u otros: La regla de consumos por día tiene que ser/);
  assert.match(incidencias[0], /"opioides" no es una familia/);
});

test('unas reglas que no tienen forma de reglas se dicen, y no rompen el resto', () => {
  for (const malas of [null, [1], 'x']) {
    const { estado, descartados, incidencias } = leerGuardado({ ...ida(estadoVacio()), reglas: malas });
    assert.deepEqual(estado.reglas, {});
    assert.equal(descartados, 1);
    assert.match(incidencias[0], /no tienen forma de reglas/);
  }
});

test('las reglas leídas son una copia', () => {
  const guardado = { ...ida(estadoVacio()), reglas: { triptanes: { porDia: 2 } } };
  const { estado } = leerGuardado(guardado);
  estado.reglas.triptanes.porDia = 9;
  assert.equal(guardado.reglas.triptanes.porDia, 2);
});


// ── La forma 4: la regla de consumos en 7 días se va (T-029) ──

test('la regla de consumos en 7 días de la forma 4 se saca, con el número que tenía; las demás quedan', () => {
  const guardado = { ...ida(estadoVacio()), version: 4, reglas: {
    triptanes: { porDia: 2, porSemana: 4, diasPorMes: 8 },
    analgesicos: { porSemana: 6 },
    antiinflamatorios: { horasEntreTomas: 6 },
  } };
  const { estado, incidencias, descartados } = leerGuardado(guardado);
  assert.deepEqual(estado.reglas, { triptanes: { porDia: 2, diasPorMes: 8 }, antiinflamatorios: { horasEntreTomas: 6 } },
    'una familia que solo tenía esa regla queda sin reglas');
  assert.equal(descartados, 0, 'no es un dato roto: es una regla que ya no existe');
  assert.deepEqual(incidencias, [
    'Triptanes tenía la regla de 4 consumos en 7 días. Esa regla ya no existe: ahora la de 7 días cuenta días con consumo. Fijala en Tratamientos.',
    'Analgésicos u otros tenía la regla de 6 consumos en 7 días. Esa regla ya no existe: ahora la de 7 días cuenta días con consumo. Fijala en Tratamientos.',
  ]);
  assert.equal(estado.version, 5);
  assert.equal(guardado.reglas.triptanes.porSemana, 4, 'lo guardado no se toca al leer');
});

test('en la forma 5, "porSemana" es una regla desconocida, no la vieja', () => {
  const guardado = { ...ida(estadoVacio()), reglas: { triptanes: { porSemana: 4, diasPorSemana: 2 } } };
  const { estado, incidencias, descartados } = leerGuardado(guardado);
  assert.deepEqual(estado.reglas, {});
  assert.equal(descartados, 1);
  assert.match(incidencias[0], /regla desconocida: "porSemana"/);
});

test('en la forma 4, unas reglas que no son un objeto siguen rechazándose por su forma', () => {
  for (const malas of [null, 'x', 4]) {
    const { descartados, incidencias } = leerGuardado({ ...ida(estadoVacio()), version: 4, reglas: { triptanes: malas } });
    assert.equal(descartados, 1, String(malas));
    assert.match(incidencias[0], /Triptanes: Las reglas no tienen forma de reglas/);
  }
});
