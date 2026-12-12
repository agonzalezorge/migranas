// Importar el Excel viejo (T-009, CU-12). Todo con libros inventados (RN-09):
// los niveles, cantidades y comentarios de acá no son de nadie.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { interpretarLibro, planDeImportacion, aplicarImportacion, ANIO_DEL_EXCEL } from '../src/core/importar.js';
import { estadoVacio, anotarDia, agregarToma, agregarTratamiento, fijarFamilia, buscarMedicamento } from '../src/core/modelo.js';
import { leerGuardado } from '../src/core/lectura.js';
import { leerLibro } from '../src/datos/libro.js';
import { hojaDeMes, hojaLeida, crearXlsx, ENCABEZADO } from './ayuda-xlsx.js';

const HOY = '2026-12-11';
const leer = (...hojas) => interpretarLibro(hojas.map(hojaLeida), HOY);
const filaDe = (r, fecha) => r.filas.find((f) => f.fecha === fecha);

test('la fecha sale de la hoja, el número de día y el año del Excel', () => {
  const r = leer(hojaDeMes(6, { 15: { d: 5 } }), hojaDeMes(9, { 3: { d: 2 } }));
  assert.equal(ANIO_DEL_EXCEL, 2026);
  assert.deepEqual(r.filas.map((f) => f.fecha), ['2026-06-15', '2026-09-03']);
  assert.deepEqual(r.descartadas, []);
  assert.equal(r.hojasLeidas, 2);
});

test('el nivel se guarda tal como se anotó; la conversión es después', () => {
  const r = leer(hojaDeMes(6, { 15: { d: 9 } }));
  assert.equal(filaDe(r, '2026-06-15').nivel, 9);
});

test('setiembre y septiembre son el mismo mes, con o sin mayúsculas', () => {
  for (const nombre of ['Setiembre', 'septiembre', ' SETIEMBRE ']) {
    const hoja = { ...hojaDeMes(9, { 3: { d: 2 } }), nombre };
    assert.deepEqual(leer(hoja).filas.map((f) => f.fecha), ['2026-09-03'], nombre);
  }
});

test('el día de la semana es el control: si no coincide, la fila se rechaza con su nombre', () => {
  const r = leer(hojaDeMes(6, { 15: { d: 5, semana: 'Martes' }, 16: { d: 4, semana: '' }, 17: { d: 3, semana: 'miércoles' } }));
  assert.deepEqual(r.filas.map((f) => f.fecha), ['2026-06-17'], 'sin tildes ni mayúsculas, igual coincide');
  assert.deepEqual(r.descartadas, [
    { hoja: 'Junio', fila: 16, motivo: 'dice "Martes", pero el 15/6/2026 fue lunes.' },
    { hoja: 'Junio', fila: 17, motivo: 'no dice el día de la semana, y sin él no se puede comprobar la fecha (16/6/2026).' },
  ]);
});

test('una fila de otro mes en la hoja equivocada se rechaza', () => {
  const r = leer(hojaDeMes(6, { 15: { d: 5, mes: 'Julio' }, 16: { d: 4, mes: 'Cualquiera' } }));
  assert.deepEqual(r.filas, []);
  assert.match(r.descartadas[0].motivo, /dice "Julio" y está en la hoja Junio/);
  assert.match(r.descartadas[1].motivo, /dice "Cualquiera"/);
});

test('un día que no existe en ese mes se rechaza, no se corre al siguiente', () => {
  const hoja = hojaDeMes(6, {});
  hoja.filas.push(['Junio', 'Miércoles', 31, 5]);
  hoja.filas.push(['Junio', 'Lunes', 'uno', 5]);
  const r = leer(hoja);
  assert.deepEqual(r.filas, []);
  assert.deepEqual(r.descartadas.map((d) => d.motivo), ['el día "31" no existe en Junio.', 'el día "uno" no existe en Junio.']);
});

test('un blanco no es un cero: la fila sin nivel no trae nivel', () => {
  const r = leer(hojaDeMes(6, { 15: { e: 1 } }));
  assert.equal(filaDe(r, '2026-06-15').nivel, null);
  const plan = planDeImportacion(estadoVacio(), r);
  assert.deepEqual(plan.dias, [], 'no se crea ningún día');
  assert.equal(plan.tomas.length, 1, 'la toma sí entra: tomar algo no dice cuánto dolió');
});

test('las filas sin nada anotado son días sin anotar, aunque estén en el futuro', () => {
  const r = leer(hojaDeMes(12, { 3: { d: 2 } }));
  assert.deepEqual(r.filas.map((f) => f.fecha), ['2026-12-03']);
  assert.deepEqual(r.descartadas, []);
});

test('una fecha futura con algo anotado se rechaza', () => {
  const r = leer(hojaDeMes(12, { 12: { d: 2 }, 11: { d: 3 } }));
  assert.deepEqual(r.filas.map((f) => f.fecha), ['2026-12-11'], 'hoy sí');
  assert.match(r.descartadas[0].motivo, /el 12\/12\/2026 todavía no pasó/);
});

test('los niveles válidos dependen de la fecha, no del valor (RN-08)', () => {
  const r = leer(
    hojaDeMes(11, { 1: { d: 0 }, 2: { d: 11 }, 3: { d: 10 }, 4: { d: 1 }, 5: { d: 7.5 }, 6: { d: '8' }, 7: { d: 'mucho' } }),
    hojaDeMes(12, { 1: { d: 0 }, 2: { d: 6 }, 3: { d: 5 } }),
  );
  assert.deepEqual(r.filas.map((f) => [f.fecha, f.nivel]), [
    ['2026-11-03', 10], ['2026-11-04', 1], ['2026-11-06', 8], ['2026-12-01', 0], ['2026-12-03', 5],
  ]);
  const motivos = r.descartadas.map((d) => `${d.fila}: ${d.motivo}`);
  assert.deepEqual(motivos, [
    '2: el dolor "0" no es un nivel de la escala 1 a 10, que es la que se usaba antes de diciembre.',
    '3: el dolor "11" no es un nivel de la escala 1 a 10, que es la que se usaba antes de diciembre.',
    '6: el dolor "7.5" no es un nivel de la escala 1 a 10, que es la que se usaba antes de diciembre.',
    '8: el dolor "mucho" no es un nivel de la escala 1 a 10, que es la que se usaba antes de diciembre.',
    '3: el dolor "6" no es un nivel de la escala 0 a 5, que es la de desde diciembre.',
  ]);
});

test('las cantidades de tomas: un entero, un blanco es nada, un 0 no es una toma', () => {
  const r = leer(hojaDeMes(6, { 1: { d: 3, e: 2, f: 0 }, 2: { d: 3, g: 'dos' }, 3: { d: 3, g: -1 } }));
  assert.deepEqual(filaDe(r, '2026-06-01').tomas, [{ medicamento: 'Antiinflamatorios', cantidad: 2 }]);
  assert.deepEqual(filaDe(r, '2026-06-01').cantidades, [2, 0, null]);
  assert.deepEqual(r.descartadas.map((d) => d.motivo), [
    '"dos" en Analgésicos u otro no es una cantidad de tomas.',
    '"-1" en Analgésicos u otro no es una cantidad de tomas.',
  ]);
});

test('las filas del pie no son días, y una fila sin número de día pero con datos se rechaza', () => {
  const hoja = hojaDeMes(6, { 1: { d: 4 } });
  hoja.filas.push(['Junio', 'Algo', undefined, 7]);
  hoja.filas.push(['Junio']);
  const r = leer(hoja);
  assert.deepEqual(r.filas.map((f) => f.fecha), ['2026-06-01']);
  assert.deepEqual(r.descartadas, [{ hoja: 'Junio', fila: hoja.filas.length - 1, motivo: 'no tiene número de día, y sin él no hay fecha.' }]);
});

test('un día repetido se rechaza la segunda vez, diciendo dónde estaba', () => {
  const hoja = hojaDeMes(6, { 1: { d: 4 } }, { sinPie: true });
  hoja.filas.push(['Junio', 'Lunes', 1, 9]);
  const r = leer(hoja);
  assert.equal(filaDe(r, '2026-06-01').nivel, 4);
  assert.match(r.descartadas[0].motivo, /el 1\/6\/2026 ya apareció en la hoja "Junio", fila 2/);
});

test('las filas se leen en orden aunque lleguen desordenadas', () => {
  const hoja = hojaLeida(hojaDeMes(6, { 1: { d: 4 }, 2: { d: 5 } }));
  hoja.filas = new Map([...hoja.filas].reverse());
  const r = interpretarLibro([hoja], HOY);
  assert.deepEqual(r.filas.map((f) => f.fecha), ['2026-06-01', '2026-06-02']);
});

test('una hoja que no es un mes, o con otras columnas, no se lee, y se dice', () => {
  const resumen = { nombre: 'Resumen', filas: [ENCABEZADO] };
  const corrida = hojaDeMes(7, { 1: { d: 4 } });
  corrida.filas[0] = ['Mes', 'Día', 'Dolor (1 - 10)', 'Día #', 'A', 'B', 'C'];
  const sinNombre = hojaDeMes(8, { 1: { d: 4 } });
  sinNombre.filas[0] = [...ENCABEZADO.slice(0, 5), '', 'C'];
  const r = leer(resumen, corrida, sinNombre);
  assert.deepEqual(r.filas, []);
  assert.equal(r.hojasLeidas, 0);
  assert.deepEqual(r.avisos, [
    'La hoja "Resumen" no es el nombre de un mes y no se leyó.',
    'La hoja "Julio" no se leyó: la columna C tendría que decir "dia #…" y dice "Dolor (1 - 10)".',
    'La hoja "Agosto" no se leyó: la columna F tendría que tener el nombre de un medicamento, y está vacía.',
  ]);
  assert.deepEqual(interpretarLibro([], HOY).avisos, ['El archivo no tiene ninguna hoja.']);
  assert.match(leer({ nombre: 'Mayo', filas: [] }).avisos[0], /columna A tendría que decir "mes…" y dice ""/);
});

test('un comentario de un día sin nivel no entra, y se dice', () => {
  const r = leer(hojaDeMes(6, { 1: { h: 'nota inventada' } }));
  assert.deepEqual(r.avisos, ['Junio, fila 2: el comentario no entra, porque el día no tiene nivel y un día sin nivel es un día sin anotar.']);
});

// ── El contraste con el pie del Excel (L-008) ──

test('si lo leído coincide con el pie de la hoja, no hay diferencias', () => {
  const r = leer(hojaDeMes(6, { 1: { d: 4, e: 2 }, 2: { d: 7, f: 1, e: 0 }, 3: { g: 3 } }));
  assert.deepEqual(r.contraste, [{ hoja: 'Junio', diferencias: [] }]);
});

test('una hoja sin nada anotado coincide con un promedio que da error', () => {
  const r = leer(hojaDeMes(6, {}));
  assert.deepEqual(r.contraste, [{ hoja: 'Junio', diferencias: [] }]);
});

test('si el pie dice otra cosa, se dice qué y cuánto', () => {
  const r = leer(hojaDeMes(6, { 1: { d: 4, e: 2 }, 2: { d: 7 } }, { pie: { promedio: 5, dias: [2, 0, 0], consumos: [2, 1, 0] } }));
  assert.deepEqual(r.contraste[0].diferencias, [
    'el promedio del Excel es 5 y el de lo leído es 5,5.',
    'Antiinflamatorios: el Excel dice 2 días y se leyeron 1.',
    'Triptanes: el Excel dice 1 consumos y se leyeron 0.',
  ]);
});

test('una fila rechazada hace que el pie no coincida: no pasa en silencio', () => {
  const r = leer(hojaDeMes(6, { 1: { d: 4, e: 1, semana: 'Domingo' }, 2: { d: 6 } }));
  assert.equal(r.descartadas.length, 1);
  assert.deepEqual(r.contraste[0].diferencias, [
    'el promedio del Excel es 5 y el de lo leído es 6.',
    'Antiinflamatorios: el Excel dice 1 días y se leyeron 0.',
    'Antiinflamatorios: el Excel dice 1 consumos y se leyeron 0.',
  ]);
});

test('un promedio del Excel sin nada leído, o nada en el Excel con algo leído, no coinciden', () => {
  const r1 = leer(hojaDeMes(6, { 1: { d: 4, semana: 'Domingo' } }));
  assert.deepEqual(r1.contraste[0].diferencias, ['el promedio del Excel es 4 y el de lo leído es ninguno.']);
  const r2 = leer(hojaDeMes(6, { 1: { d: 4 } }, { pie: { promedio: null, dias: ['x'] } }));
  assert.deepEqual(r2.contraste[0].diferencias, [
    'el promedio del Excel es ninguno y el de lo leído es 4.',
    'Antiinflamatorios: el Excel dice nada días y se leyeron 0.',
  ]);
});

test('el promedio se compara con tolerancia, sin redondear el del Excel', () => {
  const r = leer(hojaDeMes(6, { 1: { d: 1 }, 2: { d: 1 }, 3: { d: 2 } }, { pie: { promedio: 4 / 3 } }));
  assert.deepEqual(r.contraste[0].diferencias, []);
  const r2 = leer(hojaDeMes(6, { 1: { d: 1 }, 2: { d: 1 }, 3: { d: 2 } }, { pie: { promedio: 1.33 } }));
  assert.deepEqual(r2.contraste[0].diferencias, ['el promedio del Excel es 1,33 y el de lo leído es 1,33.']);
});

test('una hoja sin pie lo dice', () => {
  const r = leer(hojaDeMes(6, { 1: { d: 4 } }, { sinPie: true }));
  assert.deepEqual(r.contraste[0].diferencias, ['no tiene filas de resumen contra las cuales comparar.']);
});

test('un pie a medias se contrasta con lo que tiene', () => {
  const hoja = hojaDeMes(6, { 1: { d: 4, e: 1 } });
  hoja.filas.splice(-2, 2);
  const r = leer(hoja);
  assert.deepEqual(r.contraste[0].diferencias, []);
  const sinPromedio = hojaDeMes(6, { 1: { d: 4, e: 1 } }, { pie: { dias: [3] } });
  sinPromedio.filas.splice(-3, 1);
  assert.deepEqual(leer(sinPromedio).contraste[0].diferencias, ['Antiinflamatorios: el Excel dice 3 días y se leyeron 1.']);
});

// ── Lo que entra ──

test('el plan: recodifica antes de diciembre, guarda el número viejo y cuenta por tramo', () => {
  const r = leer(
    hojaDeMes(11, { 1: { d: 1 }, 2: { d: 2 }, 3: { d: 3 }, 4: { d: 3 }, 5: { d: 10, h: 'nota' } }),
    hojaDeMes(12, { 1: { d: 4 }, 2: { d: 0 } }),
  );
  const plan = planDeImportacion(estadoVacio(), r);
  assert.deepEqual(plan.dias.map((d) => [d.fecha, d.dia]), [
    ['2026-11-01', { nivel: 1, nivelOriginal: 1 }],
    ['2026-11-02', { nivel: 2, nivelOriginal: 2 }],
    ['2026-11-03', { nivel: 2, nivelOriginal: 3 }],
    ['2026-11-04', { nivel: 2, nivelOriginal: 3 }],
    ['2026-11-05', { nivel: 5, nivelOriginal: 10, comentario: 'nota' }],
    ['2026-12-01', { nivel: 4 }],
    ['2026-12-02', { nivel: 0 }],
  ]);
  assert.deepEqual(plan.recodificacion, [
    { antes: [1], ahora: 1, porValor: [1] },
    { antes: [2, 3], ahora: 2, porValor: [1, 2] },
    { antes: [4, 5], ahora: 3, porValor: [0, 0] },
    { antes: [6, 7], ahora: 4, porValor: [0, 0] },
    { antes: [8, 9, 10], ahora: 5, porValor: [0, 0, 1] },
  ]);
  assert.deepEqual(plan.escalaNueva, [1, 0, 0, 0, 1, 0]);
  assert.equal(plan.comentarios, 1);
  assert.equal(plan.desde, '2026-11-01');
  assert.equal(plan.hasta, '2026-12-02');
});

test('el plan: una toma por unidad, sin hora, contada por medicamento', () => {
  const r = leer(hojaDeMes(6, { 1: { e: 2, f: 1 }, 2: { d: 3, e: 1 } }));
  const plan = planDeImportacion(estadoVacio(), r);
  assert.deepEqual(plan.tomas, [
    { fecha: '2026-06-01', medicamento: 'Antiinflamatorios' },
    { fecha: '2026-06-01', medicamento: 'Antiinflamatorios' },
    { fecha: '2026-06-01', medicamento: 'Triptanes' },
    { fecha: '2026-06-02', medicamento: 'Antiinflamatorios' },
  ]);
  assert.deepEqual(plan.porMedicamento, [
    { medicamento: 'Antiinflamatorios', tomas: 3, dias: 2 },
    { medicamento: 'Triptanes', tomas: 1, dias: 1 },
  ]);
  assert.equal(plan.desde, '2026-06-01', 'el rango cuenta también las fechas con solo tomas');
});

test('lo que ya está en la app no se toca, y las tomas no se cuentan dos veces', () => {
  let e = anotarDia(estadoVacio(), '2026-12-01', { nivel: 2 }).estado;
  e = agregarToma(e, { fecha: '2026-12-02', hora: '10:00', medicamento: 'Remedio A' }).estado;
  const r = leer(hojaDeMes(12, { 1: { d: 5, e: 1 }, 2: { d: 3, e: 2 }, 3: { d: 1, e: 1 } }));
  const plan = planDeImportacion(e, r);
  assert.deepEqual(plan.dias.map((d) => d.fecha), ['2026-12-02', '2026-12-03']);
  assert.deepEqual(plan.yaAnotados, ['2026-12-01']);
  assert.deepEqual(plan.tomas.map((t) => t.fecha), ['2026-12-01', '2026-12-03'], 'el día anotado sin tomas sí recibe las suyas');
  assert.deepEqual(plan.yaConTomas, ['2026-12-02']);
});

test('un plan vacío no tiene rango', () => {
  const plan = planDeImportacion(estadoVacio(), leer(hojaDeMes(6, {})));
  assert.equal(plan.desde, null);
  assert.equal(plan.hasta, null);
});

// ── Escribir ──

test('importar deja un estado que se vuelve a leer sin una sola incidencia', () => {
  const r = leer(hojaDeMes(6, { 1: { d: 7, e: 2, h: 'nota' }, 2: { f: 1 } }), hojaDeMes(12, { 1: { d: 3 } }));
  const resultado = aplicarImportacion(estadoVacio(), r, HOY);
  assert.equal(resultado.ok, true);
  assert.equal(resultado.deshacer, true);
  assert.equal(resultado.aviso, 'Se importaron 2 días y 3 tomas del Excel.');
  const e = resultado.estado;
  assert.deepEqual(e.dias, {
    '2026-06-01': { nivel: 4, nivelOriginal: 7, comentario: 'nota' },
    '2026-12-01': { nivel: 3 },
  });
  assert.deepEqual(e.tomas.map((t) => [t.fecha, t.hora, t.medicamento, t.cantidad]), [
    ['2026-06-01', null, 'Antiinflamatorios', 1],
    ['2026-06-01', null, 'Antiinflamatorios', 1],
    ['2026-06-02', null, 'Triptanes', 1],
  ]);
  assert.deepEqual(new Set(e.tomas.map((t) => t.id)).size, 3);
  assert.equal(e.recodificadoEl, HOY, 'anota cuándo se convirtió la escala (RN-08)');
  const relectura = leerGuardado(JSON.parse(JSON.stringify(e)));
  assert.deepEqual(relectura.incidencias, []);
  assert.deepEqual(relectura.estado, e);
});

test('el aviso dice uno en singular', () => {
  const r = leer(hojaDeMes(6, { 1: { d: 7, e: 1 } }));
  assert.equal(aplicarImportacion(estadoVacio(), r, HOY).aviso, 'Se importaron 1 día y 1 toma del Excel.');
});

test('sin días de la escala vieja, no anota ninguna recodificación', () => {
  const r = leer(hojaDeMes(12, { 1: { d: 3 } }), hojaDeMes(6, { 1: { e: 1 } }));
  assert.equal(aplicarImportacion(estadoVacio(), r, HOY).estado.recodificadoEl, null);
});

test('importar dos veces el mismo archivo no duplica nada, y la fecha es la de la primera', () => {
  const r = leer(hojaDeMes(6, { 1: { d: 7, e: 2 } }));
  const primera = aplicarImportacion(estadoVacio(), r, '2026-12-10').estado;
  assert.deepEqual(aplicarImportacion(primera, r, HOY), {
    ok: false, errores: ['No hay nada nuevo para importar: lo que tiene el archivo ya está en la app.'],
  });
  const otro = leer(hojaDeMes(6, { 2: { d: 3 } }));
  assert.equal(aplicarImportacion(primera, otro, HOY).estado.recodificadoEl, '2026-12-10');
});

test('si una sola cosa no entra, no entra nada', () => {
  let e = agregarTratamiento(estadoVacio(), { medicamento: 'Triptanes', dosis: '1 u', inicio: '2026-01-01' }).estado;
  e = { ...e };
  const r = leer(hojaDeMes(6, { 1: { d: 7, e: 1 }, 2: { f: 1 } }));
  const resultado = aplicarImportacion(e, r, HOY);
  assert.equal(resultado.ok, false);
  assert.match(resultado.errores[0], /^No se importó nada\. Una toma del 2\/6\/2026: "Triptanes" está en el catálogo como medicamento crónico/);
});

test('un día que el modelo no acepta frena todo, con su fecha', () => {
  const r = leer(hojaDeMes(6, { 1: { d: 7 } }));
  r.filas[0].comentario = 42;
  const resultado = aplicarImportacion(estadoVacio(), r, HOY);
  assert.deepEqual(resultado, { ok: false, errores: ['No se importó nada. El 1/6/2026: El comentario tiene que ser texto.'] });
});

test('de punta a punta: un .xlsx inventado, leído, interpretado e importado', async () => {
  const bytes = crearXlsx([hojaDeMes(5, { 19: { d: 7, e: 1, f: 1, h: 'nota' } }, { hasta: 31 }), hojaDeMes(12, { 1: { d: 2 } })]);
  const libro = await leerLibro(bytes);
  const r = interpretarLibro(libro.hojas, HOY);
  assert.deepEqual(r.descartadas, []);
  assert.deepEqual(r.contraste.map((c) => c.diferencias), [[], []]);
  const e = aplicarImportacion(estadoVacio(), r, HOY).estado;
  assert.deepEqual(e.dias['2026-05-19'], { nivel: 4, nivelOriginal: 7, comentario: 'nota' });
  assert.deepEqual(e.dias['2026-12-01'], { nivel: 2 });
  assert.equal(e.tomas.length, 2);
});

// ── Lo que encontró la ronda de mutaciones ──

test('una cantidad o un nivel escrito como texto con algo más se rechaza, no se pierde', () => {
  const r = leer(hojaDeMes(6, { 1: { d: 3, g: '2 u' }, 2: { d: '7,5' }, 3: { d: ' 7 ', e: ' 2' } }));
  assert.deepEqual(r.descartadas.map((d) => d.motivo), [
    '"2 u" en Analgésicos u otro no es una cantidad de tomas.',
    'el dolor "7,5" no es un nivel de la escala 1 a 10, que es la que se usaba antes de diciembre.',
  ]);
  assert.deepEqual(filaDe(r, '2026-06-03').cantidades, [2, null, null], 'con espacios alrededor, sí');
});

test('un comentario de un día con nivel entra sin avisos', () => {
  const r = leer(hojaDeMes(6, { 1: { d: 3, h: 'nota' } }));
  assert.deepEqual(r.avisos, []);
});

test('una fila sin el mes en la columna A se ubica por la hoja', () => {
  const r = leer(hojaDeMes(6, { 1: { d: 3, mes: null }, 2: { d: 3, mes: '' } }));
  assert.deepEqual(r.filas.map((f) => f.fecha), ['2026-06-01', '2026-06-02']);
});

test('un promedio 0 del Excel sin nada leído no coincide', () => {
  const r = leer(hojaDeMes(12, { 1: { d: 0, semana: 'Lunes' } }));
  assert.deepEqual(r.contraste[0].diferencias, ['el promedio del Excel es 0 y el de lo leído es ninguno.']);
});

test('un total del pie escrito como texto no cuenta como coincidencia', () => {
  const r = leer(hojaDeMes(6, { 1: { d: 3, e: 1 } }, { pie: { dias: ['1'] } }));
  assert.deepEqual(r.contraste[0].diferencias, ['Antiinflamatorios: el Excel dice nada días y se leyeron 1.']);
});

test('un día sin tomas en el Excel no figura entre los que ya tenían tomas', () => {
  const e = agregarToma(estadoVacio(), { fecha: '2026-06-01', hora: '10:00', medicamento: 'Remedio A' }).estado;
  const plan = planDeImportacion(e, leer(hojaDeMes(6, { 1: { d: 3 } })));
  assert.deepEqual(plan.yaConTomas, []);
  assert.equal(plan.dias.length, 1);
});

test('se puede importar solo tomas, si los días ya estaban', () => {
  const e = anotarDia(estadoVacio(), '2026-06-01', { nivel: 2 }).estado;
  const resultado = aplicarImportacion(e, leer(hojaDeMes(6, { 1: { d: 3, e: 1 } })), HOY);
  assert.equal(resultado.ok, true);
  assert.equal(resultado.aviso, 'Se importaron 0 días y 1 toma del Excel.');
  assert.deepEqual(resultado.estado.dias, e.dias);
});

// ── Familias (T-024) ──

/** Una hoja con otros nombres en las columnas de medicamentos. */
function conOtrosNombres(hoja) {
  const [encabezado, ...resto] = hoja.filas;
  return { ...hoja, filas: [[...encabezado.slice(0, 4), 'Columna uno', 'Columna dos', 'Columna tres', encabezado[7]], ...resto] };
}

test('cada columna entra en su familia, por su lugar y no por lo que dice el encabezado', () => {
  const r = leer(conOtrosNombres(hojaDeMes(6, { 1: { e: 1, f: 1, g: 1 } })));
  assert.deepEqual(r.familias, { 'Columna uno': 'antiinflamatorios', 'Columna dos': 'triptanes', 'Columna tres': 'analgesicos' });
  const e = aplicarImportacion(estadoVacio(), r, HOY).estado;
  assert.deepEqual(e.medicamentos.map((m) => [m.nombre, m.familia]), [
    ['Columna uno', 'antiinflamatorios'], ['Columna dos', 'triptanes'], ['Columna tres', 'analgesicos'],
  ]);
});

test('el plan dice qué familia toma cada medicamento, y solo de los que entran', () => {
  const r = leer(hojaDeMes(6, { 1: { e: 2 }, 2: { g: 1 } }));
  assert.deepEqual(planDeImportacion(estadoVacio(), r).familias, [
    { medicamento: 'Antiinflamatorios', familia: 'antiinflamatorios' },
    { medicamento: 'Analgésicos u otro', familia: 'analgesicos' },
  ]);
});

test('la familia que el usuario eligió en la app no se toca al importar', () => {
  let e = agregarToma(estadoVacio(), { fecha: '2026-12-01', medicamento: 'Columna dos' }).estado;
  e = fijarFamilia(e, 'Columna dos', 'analgesicos').estado;
  const r = leer(conOtrosNombres(hojaDeMes(6, { 1: { f: 1 } })));
  assert.deepEqual(planDeImportacion(e, r).familias, []);
  assert.equal(buscarMedicamento(aplicarImportacion(e, r, HOY).estado, 'Columna dos').familia, 'analgesicos');
  // Uno que estaba sin familia, en cambio, toma la de su columna.
  const sinFamilia = agregarToma(estadoVacio(), { fecha: '2026-12-01', medicamento: 'Columna dos' }).estado;
  assert.equal(buscarMedicamento(aplicarImportacion(sinFamilia, r, HOY).estado, 'Columna dos').familia, 'triptanes');
});

