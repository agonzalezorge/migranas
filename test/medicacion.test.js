// La medicación del mes (T-011, CU-08). Datos inventados (RN-09): "Remedio A",
// "Otro C", "Crónico B" y sus dosis no son de nadie.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { estadoVacio, agregarToma, agregarTratamiento, fijarFamilia, fijarReglas } from '../src/core/modelo.js';
import { medicacionDelMes, consumoPorFamilia, rescatePorFamilia, elegirFamilia, escribirMarca, escribirNombre, quitarMarca } from '../src/core/medicacion.js';
import { dibujarMes } from '../src/ui/pantallas/mes.js';

const HOY = '2026-12-11';
const tomas = (...lista) => lista.reduce((e, [fecha, medicamento, cantidad = 1]) => {
  const r = agregarToma(e, { fecha, medicamento, cantidad });
  assert.equal(r.ok, true, r.errores?.join(' '));
  return r.estado;
}, estadoVacio());
const tratamientos = (e, ...lista) => lista.reduce((x, t) => agregarTratamiento(x, t).estado, e);

// ── Las cuentas ──

const familias = (e, pares) => Object.entries(pares).reduce((x, [nombre, familia]) => fijarFamilia(x, nombre, familia).estado, e);

test('días son fechas distintas; consumos, la suma de las cantidades; marcas de una familia suman juntas', () => {
  let e = tomas(
    ['2026-11-03', 'Marca X'], ['2026-11-03', 'Marca Y', 2], ['2026-11-10', 'Marca X'],
    ['2026-11-10', 'Remedio A', 3], ['2026-11-12', 'Analgésicos u otro'],
  );
  e = familias(e, { 'Marca X': 'triptanes', 'Marca Y': 'triptanes', 'Remedio A': 'antiinflamatorios' });
  assert.deepEqual(medicacionDelMes(e, '2026-11').rescate, [
    { familia: 'antiinflamatorios', nombre: 'Antiinflamatorios', dias: 1, consumos: 3, maximo: null, porDia: { '2026-11-10': 3 } },
    { familia: 'triptanes', nombre: 'Triptanes', dias: 2, consumos: 4, maximo: null, porDia: { '2026-11-03': 3, '2026-11-10': 1 } },
    { familia: 'analgesicos', nombre: 'Analgésicos u otros', dias: 1, consumos: 1, maximo: null, porDia: { '2026-11-12': 1 } },
  ], 'en el orden de las familias; el 3 de noviembre es un día aunque haya dos marcas, y sus consumos suman');
});

test('sin pedirlo, el consumo por familia no trae el detalle por día', () => {
  const e = tomas(['2026-11-03', 'Remedio A', 2]);
  assert.deepEqual(consumoPorFamilia(e, '2026-11-01', '2026-11-30'),
    [{ familia: null, nombre: 'Remedio A', dias: 1, consumos: 2, maximo: null }]);
});

test('el máximo es la regla de días por mes de la familia', () => {
  let e = familias(tomas(['2026-11-03', 'Marca X'], ['2026-11-04', 'Remedio A']), { 'Marca X': 'triptanes', 'Remedio A': 'antiinflamatorios' });
  e = fijarReglas(e, 'triptanes', { diasPorMes: 8, porDia: 2 }).estado;
  e = fijarReglas(e, 'antiinflamatorios', { porDia: 3 }).estado;
  assert.deepEqual(medicacionDelMes(e, '2026-11').rescate.map((g) => [g.familia, g.maximo]), [['antiinflamatorios', null], ['triptanes', 8]]);
});

test('los sin familia van al final, cada uno solo y por nombre', () => {
  const e = familias(tomas(['2026-11-03', 'zeta'], ['2026-11-03', 'Árbol', 2], ['2026-11-04', 'Marca X'], ['2026-11-05', 'Beta']),
    { 'Marca X': 'triptanes' });
  assert.deepEqual(medicacionDelMes(e, '2026-11').rescate, [
    { familia: 'triptanes', nombre: 'Triptanes', dias: 1, consumos: 1, maximo: null, porDia: { '2026-11-04': 1 } },
    { familia: null, nombre: 'Árbol', dias: 1, consumos: 2, maximo: null, porDia: { '2026-11-03': 2 } },
    { familia: null, nombre: 'Beta', dias: 1, consumos: 1, maximo: null, porDia: { '2026-11-05': 1 } },
    { familia: null, nombre: 'zeta', dias: 1, consumos: 1, maximo: null, porDia: { '2026-11-03': 1 } },
  ]);
});

test('solo cuentan las tomas de ese mes, con los bordes adentro', () => {
  const e = tomas(['2026-10-31', 'Remedio A'], ['2026-11-01', 'Remedio A'], ['2026-11-30', 'Remedio A'], ['2026-12-01', 'Remedio A']);
  assert.deepEqual(medicacionDelMes(e, '2026-11').rescate.map((m) => m.dias), [2]);
  assert.deepEqual(medicacionDelMes(e, '2026-09').rescate, []);
  assert.deepEqual(consumoPorFamilia(e, '2026-11-01', '2026-11-01').map((m) => m.dias), [1], 'un rango de un día');
});

test('el mismo medicamento escrito distinto es uno solo, con el nombre del catálogo (regla 5)', () => {
  const e = tomas(['2026-11-03', 'Remedio A'], ['2026-11-04', 'remedio a ']);
  // Una toma vieja que quedó escrita distinto en un respaldo editado a mano.
  // Va primera a propósito: el nombre que se muestra es el del catálogo, no el
  // de la primera toma que aparece.
  const editado = { ...e, tomas: [{ ...e.tomas[0], id: 99, fecha: '2026-11-05', medicamento: 'REMEDIO A' }, ...e.tomas] };
  assert.deepEqual(medicacionDelMes(editado, '2026-11').rescate, [{ familia: null, nombre: 'Remedio A', dias: 3, consumos: 3, maximo: null, porDia: { '2026-11-03': 1, '2026-11-04': 1, '2026-11-05': 1 } }]);
  const conFamilia = familias(editado, { 'Remedio A': 'analgesicos' });
  assert.deepEqual(medicacionDelMes(conFamilia, '2026-11').rescate.map((g) => [g.familia, g.dias]), [['analgesicos', 3]]);
});

test('una toma de un medicamento que no está en el catálogo se cuenta igual, sin familia', () => {
  const e = { ...estadoVacio(), tomas: [{ id: 1, fecha: '2026-11-02', hora: null, medicamento: 'Suelto', cantidad: 2 }] };
  assert.deepEqual(medicacionDelMes(e, '2026-11').rescate, [{ familia: null, nombre: 'Suelto', dias: 1, consumos: 2, maximo: null, porDia: { '2026-11-02': 2 } }]);
});

test('los crónicos activos ese mes: los que lo tocan aunque sea un día, por nombre y fecha', () => {
  const e = tratamientos(estadoVacio(),
    { medicamento: 'Crónico B', dosis: '2 u', inicio: '2026-11-30' },
    { medicamento: 'Crónico B', dosis: '1 u', inicio: '2026-10-01', fin: '2026-11-01' },
    { medicamento: 'Antes A', dosis: '1 u', inicio: '2026-09-01', fin: '2026-10-31' },
    { medicamento: 'Último Z', dosis: '3 u', inicio: '2026-12-01' },
    { medicamento: 'Abierto D', dosis: '1 u', inicio: '2026-11-15' });
  const nov = medicacionDelMes(e, '2026-11').cronicos.map((t) => `${t.medicamento} ${t.dosis}`);
  assert.deepEqual(nov, ['Abierto D 1 u', 'Crónico B 1 u', 'Crónico B 2 u']);
});

// ── La pantalla ──

test('la tarjeta: días y consumos de cada familia, con su máximo si lo tiene, sin color (T-026)', () => {
  let e = tomas(['2026-11-03', 'Marca X', 2], ['2026-11-05', 'Marca Y'], ['2026-11-05', 'Otro C']);
  e = familias(e, { 'Marca X': 'triptanes', 'Marca Y': 'triptanes' });
  e = fijarReglas(e, 'triptanes', { diasPorMes: 2 }).estado;
  const html = dibujarMes({ hoy: HOY, mes: '2026-11', estado: e });
  const triptanes = html.slice(html.indexOf('<h3>Triptanes</h3>'));
  assert.match(triptanes, /Días con medicación<\/span><strong>2\/2<\/strong>/);
  assert.match(triptanes, /Consumos<\/span><strong>3<\/strong>/);
  assert.doesNotMatch(html, /Marca X|Marca Y/, 'las marcas no aparecen: es la familia');
  assert.match(html, /<h3>Otro C <span class="suave">\(sin familia\)<\/span><\/h3>[\s\S]*Días con medicación<\/span><strong>1<\/strong>/);
  assert.match(html, /Un medicamento sin familia se cuenta solo/);
  assert.doesNotMatch(html, /name="maximo"|alerta|peligro/);
  const sinSueltos = dibujarMes({ hoy: HOY, mes: '2026-11', estado: familias(e, { 'Otro C': 'analgesicos' }) });
  assert.doesNotMatch(sinSueltos, /sin familia/i);
});

test('un mes sin tomas no dice que no se tomó nada; los crónicos van aparte', () => {
  const vacio = dibujarMes({ hoy: HOY, mes: '2026-11', estado: estadoVacio() });
  assert.match(vacio, /No hay tomas de rescate anotadas este mes\./);
  assert.match(vacio, /Ningún tratamiento crónico cargado para este mes\./);
  const e = tratamientos(estadoVacio(), { medicamento: 'Crónico B', dosis: '1 u', inicio: '2026-11-10' });
  const html = dibujarMes({ hoy: HOY, mes: '2026-11', estado: e });
  assert.match(html, /<h3>Tratamientos crónicos<\/h3>[\s\S]*<strong>Crónico B<\/strong> 1 u · desde el 10\/11\/2026, sigue/);
  assert.doesNotMatch(html, /Ningún tratamiento/);
});

test('los nombres se escapan', () => {
  const e = tomas(['2026-11-03', '<b>"x"</b>']);
  const html = dibujarMes({ hoy: HOY, mes: '2026-11', estado: e });
  assert.doesNotMatch(html, /<b>"x"/);
  assert.match(html, /<h3>&lt;b&gt;&quot;x&quot;&lt;\/b&gt; <span class="suave">\(sin familia\)/);
});

// ── Familias (T-024) ──

test('el rescate por familia: primero los sin familia, después las familias en su orden, por nombre', () => {
  let e = tomas(['2026-12-01', 'Remedio Z'], ['2026-12-01', 'Triptanes'], ['2026-12-01', 'remedio b'], ['2026-12-01', 'Remedio A']);
  e = agregarTratamiento(e, { medicamento: 'Crónico B', dosis: '1', inicio: '2026-12-01' }).estado;
  e = fijarFamilia(e, 'Remedio Z', 'antiinflamatorios').estado;
  e = fijarFamilia(e, 'Remedio A', 'triptanes').estado;
  assert.deepEqual(rescatePorFamilia(e), [
    { familia: null, nombre: 'Sin familia', medicamentos: ['remedio b'] },
    { familia: 'antiinflamatorios', nombre: 'Antiinflamatorios', medicamentos: ['Remedio Z'] },
    { familia: 'triptanes', nombre: 'Triptanes', medicamentos: ['Remedio A', 'Triptanes'] },
    { familia: 'analgesicos', nombre: 'Analgésicos u otros', medicamentos: [] },
  ], 'las tres familias siempre, aunque estén vacías; sin el crónico');
  assert.deepEqual(rescatePorFamilia(estadoVacio()).map((g) => g.familia), ['antiinflamatorios', 'triptanes', 'analgesicos'],
    'sin "Sin familia" si no hay ninguno');
  // Por nombre como se lee, sin que las mayúsculas o las tildes manden.
  const orden = tomas(['2026-12-01', 'Ñandú'], ['2026-12-01', 'beta'], ['2026-12-01', 'Ácido'], ['2026-12-01', 'Cero']);
  assert.deepEqual(rescatePorFamilia(orden)[0].medicamentos, ['Ácido', 'beta', 'Cero', 'Ñandú']);
});

test('elegir la familia dice adónde fue; vacío es sin familia', () => {
  const e = tomas(['2026-12-01', 'Remedio A']);
  const r = elegirFamilia(e, 'remedio a', 'triptanes');
  assert.equal(r.aviso, '"Remedio A" pasó a Triptanes.');
  assert.equal(r.estado.medicamentos[0].familia, 'triptanes');
  const sin = elegirFamilia(r.estado, 'Remedio A', '');
  assert.equal(sin.aviso, '"Remedio A" quedó sin familia.');
  assert.equal(sin.estado.medicamentos[0].familia, null);
  assert.equal(elegirFamilia(e, 'Remedio A', 'opioides').ok, false);
});


// ── Agregar una marca (T-027) ──

test('una marca nueva entra al catálogo en su familia, sin ninguna toma', () => {
  const r = escribirMarca(estadoVacio(), 'triptanes', '  Marca X ');
  assert.equal(r.ok, true);
  assert.deepEqual(r.estado.medicamentos, [{ nombre: 'Marca X', tipo: 'rescate', familia: 'triptanes' }]);
  assert.deepEqual(r.estado.tomas, []);
  assert.equal(r.aviso, '"Marca X" quedó en Triptanes. Ya está entre los botones del Día.');
  assert.deepEqual(rescatePorFamilia(r.estado).find((g) => g.familia === 'triptanes').medicamentos, ['Marca X']);
});

test('una marca que ya estaba no se duplica ni cambia de familia: se dice dónde está', () => {
  const e = escribirMarca(estadoVacio(), 'triptanes', 'Marca X').estado;
  assert.deepEqual(escribirMarca(e, 'analgesicos', 'marca x').errores,
    ['"Marca X" ya está en tu lista, en Triptanes. Para cambiarle la familia, usá su selector.']);
  const suelto = tomas(['2026-11-03', 'Suelto']);
  assert.deepEqual(escribirMarca(suelto, 'triptanes', 'Suelto').errores,
    ['"Suelto" ya está en tu lista, sin familia. Para cambiarle la familia, usá su selector.']);
  const cronico = tratamientos(estadoVacio(), { medicamento: 'Crónico B', dosis: '1 u', inicio: '2026-11-01' });
  assert.equal(escribirMarca(cronico, 'triptanes', 'Crónico B').ok, false, 'un crónico no pasa a ser de rescate');
});

test('sin nombre, o con una familia que no existe, no se agrega nada', () => {
  assert.deepEqual(escribirMarca(estadoVacio(), 'triptanes', '   ').errores, ['Escribí el nombre de la marca.']);
  assert.deepEqual(escribirMarca(estadoVacio(), 'otra', 'Marca X').errores, ['"otra" no es una familia.']);
  assert.deepEqual(escribirMarca(estadoVacio(), null, 'Marca X').errores, ['"null" no es una familia.']);
});

// ── Lo que queda en el mes en curso (T-028, T-029) ──

test('el mes en curso: días del mes y de los últimos 7 contra su regla, con lo que queda; consumos sin tope', () => {
  let e = tomas(['2026-12-02', 'Marca X', 3], ['2026-12-09', 'Marca X'], ['2026-12-10', 'Marca X', 2]);
  e = familias(e, { 'Marca X': 'triptanes' });
  e = fijarReglas(e, 'triptanes', { diasPorMes: 8, diasPorSemana: 3 }).estado;
  const html = dibujarMes({ hoy: HOY, mes: '2026-12', estado: e }).replace(/\s+/g, ' ');
  assert.match(html, /Días con medicación<\/span><strong>3\/8 · quedan 5<\/strong>/);
  assert.match(html, /Días en los últimos 7<\/span><strong>2\/3 · quedan 1<\/strong>/, 'el 9 y el 10');
  assert.match(html, /Consumos<\/span><strong>6<\/strong>/);
  assert.doesNotMatch(html, /aproximada/);
});

test('un mes que ya pasó: contra la regla, sin "quedan" ni últimos 7 días', () => {
  let e = familias(tomas(['2026-11-02', 'Marca X', 20], ['2026-11-03', 'Marca X']), { 'Marca X': 'triptanes' });
  e = fijarReglas(e, 'triptanes', { diasPorMes: 1, diasPorSemana: 4 }).estado;
  const html = dibujarMes({ hoy: HOY, mes: '2026-11', estado: e }).replace(/\s+/g, ' ');
  assert.match(html, /Días con medicación<\/span><strong>2\/1<\/strong>/, 'pasarse no se colorea ni se corta');
  assert.doesNotMatch(html, /quedan|últimos 7/);
});

test('el mes en curso muestra también las familias con reglas y sin tomas', () => {
  let e = familias(tomas(['2026-12-03', 'Marca X', 9]), { 'Marca X': 'triptanes' });
  e = fijarReglas(e, 'triptanes', { diasPorSemana: 2 }).estado;
  e = fijarReglas(e, 'analgesicos', { diasPorMes: 4 }).estado;
  const html = dibujarMes({ hoy: HOY, mes: '2026-12', estado: e }).replace(/\s+/g, ' ');
  assert.match(html, /<h3>Triptanes<\/h3>[^]*Días en los últimos 7<\/span><strong>0\/2 · quedan 2<\/strong>[^]*<h3>Analgésicos u otros<\/h3>[^]*Días con medicación<\/span><strong>0\/4 · quedan 4<\/strong>/);
  assert.doesNotMatch(html, /Antiinflamatorios/, 'sin reglas y sin tomas, no aparece');
  const sinTomas = dibujarMes({ hoy: HOY, mes: '2026-12', estado: fijarReglas(estadoVacio(), 'triptanes', { porDia: 2 }).estado });
  assert.match(sinTomas, /No hay tomas de rescate anotadas este mes\.[^]*<h3>Triptanes<\/h3>/);
  const noviembre = dibujarMes({ hoy: HOY, mes: '2026-11', estado: e });
  assert.doesNotMatch(noviembre, /Analgésicos/, 'en un mes pasado, solo las que tuvieron tomas');
});

test('el mes en curso: cada familia una sola vez, en su orden, los sin familia al final; pasarse no da negativo', () => {
  let e = familias(tomas(['2026-12-03', 'Marca X', 9], ['2026-12-04', 'Marca X'], ['2026-12-04', 'Suelto']), { 'Marca X': 'triptanes' });
  e = fijarReglas(e, 'triptanes', { diasPorMes: 1 }).estado;
  e = fijarReglas(e, 'antiinflamatorios', { porDia: 2 }).estado;
  const html = dibujarMes({ hoy: HOY, mes: '2026-12', estado: e }).replace(/\s+/g, ' ');
  const titulos = [...html.matchAll(/<li> <h3>([^<]*)/g)].map((m) => m[1].trim());
  assert.deepEqual(titulos, ['Antiinflamatorios', 'Triptanes', 'Suelto']);
  assert.match(html, /Días con medicación<\/span><strong>2\/1 · quedan 0<\/strong>/);
});

// ── Editar una marca: nombre y quitarla (T-030) ──

test('cambiarle el nombre a una marca lo cambia también en sus tomas, y no toca las demás', () => {
  let e = familias(tomas(['2026-11-03', 'Marca X', 2], ['2026-11-04', 'Otra Y']), { 'Marca X': 'triptanes' });
  const r = escribirNombre(e, 'marca x', '  Marca Z ');
  assert.equal(r.ok, true);
  assert.deepEqual(r.estado.medicamentos.map((m) => [m.nombre, m.familia]), [['Marca Z', 'triptanes'], ['Otra Y', null]]);
  assert.deepEqual(r.estado.tomas.map((t) => t.medicamento), ['Marca Z', 'Otra Y']);
  assert.equal(r.aviso, '"Marca X" ahora se llama "Marca Z", también en sus tomas.');
  assert.equal(r.deshacer, undefined, 'cambiar un nombre no saca nada');
  e = r.estado;
  assert.equal(escribirNombre(e, 'Marca Z', 'Marca Z').estado, e, 'el mismo nombre no cambia nada');
  assert.deepEqual(escribirNombre(e, 'Marca Z', 'marca z').estado.medicamentos[0].nombre, 'marca z', 'cambiar solo mayúsculas se puede');
});

test('el nombre de otra marca las junta: las tomas pasan a esa, con su familia, y se puede deshacer', () => {
  let e = familias(tomas(['2026-11-03', 'MarcaX'], ['2026-11-04', 'Marca X', 2]), { 'Marca X': 'triptanes' });
  const r = escribirNombre(e, 'MarcaX', 'marca x');
  assert.deepEqual(r.estado.medicamentos, [{ nombre: 'Marca X', tipo: 'rescate', familia: 'triptanes' }]);
  assert.deepEqual(r.estado.tomas.map((t) => t.medicamento), ['Marca X', 'Marca X']);
  assert.equal(r.aviso, '"MarcaX" se juntó con "Marca X": sus tomas son ahora de "Marca X".');
  assert.equal(r.deshacer, true);
  assert.deepEqual(medicacionDelMes(r.estado, '2026-11').rescate.map((g) => [g.nombre, g.dias, g.consumos]), [['Triptanes', 2, 3]]);
});

test('cambiar el nombre: vacío, de un crónico, o al de un crónico, no se puede', () => {
  let e = tratamientos(tomas(['2026-11-03', 'Marca X']), { medicamento: 'Crónico B', dosis: '1 u', inicio: '2026-11-01' });
  assert.deepEqual(escribirNombre(e, 'Marca X', '  ').errores, ['Escribí el nombre nuevo.']);
  assert.deepEqual(escribirNombre(e, 'Marca X', undefined).errores, ['Escribí el nombre nuevo.']);
  assert.match(escribirNombre(e, 'Marca X', 'crónico b').errores[0], /"Crónico B" es un medicamento crónico: una marca de rescate no puede llamarse igual/);
  assert.match(escribirNombre(e, 'Crónico B', 'Otro').errores[0], /se cambia en su tratamiento/);
  assert.match(escribirNombre(e, 'Nada', 'Otro').errores[0], /"Nada" no está en el catálogo/);
});

test('quitar una marca: sin tomas sale de la lista, con deshacer; con tomas no, y se dice por qué', () => {
  const e = escribirMarca(tomas(['2026-11-03', 'Marca X'], ['2026-11-04', 'Marca X']), 'triptanes', 'Marca Y').estado;
  const r = quitarMarca(e, 'marca y');
  assert.deepEqual(r.estado.medicamentos.map((m) => m.nombre), ['Marca X']);
  assert.equal(r.aviso, '"Marca Y" salió de tu lista.');
  assert.equal(r.deshacer, true);
  assert.deepEqual(quitarMarca(e, 'Marca X').errores,
    ['"Marca X" tiene 2 tomas anotadas, y quitarla las borraría. Si es la misma que otra marca, cambiale el nombre al de esa y se juntan.']);
  assert.match(quitarMarca(tomas(['2026-11-03', 'Marca X']), 'Marca X').errores[0], /tiene 1 toma anotada,/);
  const cronico = tratamientos(estadoVacio(), { medicamento: 'Crónico B', dosis: '1 u', inicio: '2026-11-01' });
  assert.match(quitarMarca(cronico, 'Crónico B').errores[0], /se quita con su tratamiento/);
  assert.match(quitarMarca(estadoVacio(), 'Nada').errores[0], /no está en el catálogo/);
});

test('una toma escrita distinto (de un respaldo editado) también cambia de nombre y también cuenta para quitar', () => {
  const e = tomas(['2026-11-03', 'Marca X']);
  const editado = { ...e, tomas: [...e.tomas, { id: 99, fecha: '2026-11-04', hora: null, medicamento: 'MARCA X ', cantidad: 1 }] };
  assert.deepEqual(escribirNombre(editado, 'Marca X', 'Marca Z').estado.tomas.map((t) => t.medicamento), ['Marca Z', 'Marca Z']);
  const soloLaEditada = { ...editado, tomas: [editado.tomas[1]] };
  assert.equal(quitarMarca(soloLaEditada, 'Marca X').ok, false, 'tiene una toma, aunque esté escrita distinto');
  assert.equal(escribirNombre(e, 'Marca X', 'Marca X').aviso, undefined, 'sin cambio no hay aviso');
});

// ── El calendario de consumos de cada familia (T-032) ──

/** El calendario de una familia: desde su título hasta el cierre de su grilla. */
const calendarioDe = (html, titulo) => {
  const desde = html.indexOf(`<h3>${titulo}`);
  assert.ok(desde >= 0, `falta ${titulo}`);
  const resto = html.slice(desde);
  return resto.slice(0, resto.indexOf('</div>'));
};
/** Las celdas de un calendario: `[clase, número grande o null]` por día, sin las vacías. */
const dias = (calendario) => [...calendario.matchAll(/class="celda ([^"]*)"[^>]*>(?:<span class="fecha-celda">(\d+)<\/span>(?:<span class="nivel-celda">(\d+)<\/span>)?)?/g)]
  .filter((m) => m[1] !== 'vacia').map((m) => [Number(m[2]), m[1], m[3] === undefined ? null : Number(m[3])]);

test('cada familia con tomas tiene el mes entero, con cada día pintado según sus consumos', () => {
  let e = tomas(
    ['2026-12-01', 'Marca X'], ['2026-12-03', 'Marca X', 2], ['2026-12-03', 'Marca Y'],
    ['2026-12-05', 'Marca X', 5], ['2026-12-07', 'Marca Y', 2], ['2026-12-03', 'Remedio A'],
  );
  e = familias(e, { 'Marca X': 'triptanes', 'Marca Y': 'triptanes', 'Remedio A': 'antiinflamatorios' });
  const html = dibujarMes({ hoy: HOY, mes: '2026-12', estado: e });

  const triptanes = calendarioDe(html, 'Triptanes</h3>');
  assert.match(triptanes, /<div class="calendario consumos" role="group" aria-label="Consumos de Triptanes por día">/);
  assert.equal(triptanes.match(/celda vacia/g).length, 1, 'el 1 de diciembre de 2026 es martes');
  const celdas = dias(triptanes);
  assert.deepEqual(celdas.map(([n]) => n), Array.from({ length: 31 }, (_, i) => i + 1), 'el mes entero, en orden');
  const delDia = (n) => celdas.find(([d]) => d === n).slice(1);
  assert.deepEqual(delDia(1), ['consumos-1', 1]);
  assert.deepEqual(delDia(3), ['consumos-3', 3], 'dos marcas el mismo día suman');
  assert.deepEqual(delDia(7), ['consumos-2', 2]);
  assert.deepEqual(delDia(5), ['consumos-4', 5], 'de 4 para arriba, el azul más oscuro, con el número de verdad');
  assert.deepEqual(delDia(2), ['sin-tomas', null], 'un día sin tomas no tiene número: no es un cero');
  assert.deepEqual(delDia(11), ['sin-tomas hoy', null]);
  assert.deepEqual(delDia(12), ['futuro', null]);
  assert.match(triptanes, /data-accion="ir-a-fecha"\s+data-fecha="2026-12-03" aria-label="jueves 3 de diciembre de 2026: 3 consumos"/);
  assert.match(triptanes, /data-fecha="2026-12-01" aria-label="martes 1 de diciembre de 2026: 1 consumo"/);

  const antiinflamatorios = dias(calendarioDe(html, 'Antiinflamatorios</h3>'));
  assert.deepEqual(antiinflamatorios.filter(([, clase]) => clase.startsWith('consumos')), [[3, 'consumos-1', 1]], 'cada familia, sus días');
  assert.match(html, /Consumos en el día:[^]*consumos-1[^]*consumos-4"><\/span> 4 o más/);
});

test('hoy lleva su contorno también en el calendario de consumos, tenga tomas o no', () => {
  const html = dibujarMes({ hoy: HOY, mes: '2026-12', estado: tomas([HOY, 'Remedio A', 2]) });
  assert.deepEqual(dias(calendarioDe(html, 'Remedio A')).find(([d]) => d === 11), [11, 'consumos-2 hoy', 2]);
});

test('un medicamento sin familia tiene su calendario; una familia sin tomas y un mes sin tomas, no', () => {
  let e = tomas(['2026-11-04', 'Suelto', 2]);
  const noviembre = dibujarMes({ hoy: HOY, mes: '2026-11', estado: e });
  assert.deepEqual(dias(calendarioDe(noviembre, 'Suelto')).filter(([, c]) => c !== 'sin-tomas'), [[4, 'consumos-2', 2]],
    'un mes que ya pasó: ningún día apagado');
  e = fijarReglas(e, 'triptanes', { diasPorMes: 4 }).estado;
  const diciembre = dibujarMes({ hoy: HOY, mes: '2026-12', estado: e });
  assert.match(diciembre, /<h3>Triptanes<\/h3>/);
  assert.doesNotMatch(diciembre, /calendario consumos|Consumos en el día/, 'sin tomas, nada que pintar');
});
