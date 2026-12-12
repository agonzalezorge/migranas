// La medicación del mes (T-011, CU-08). Datos inventados (RN-09): "Remedio A",
// "Otro C", "Crónico B" y sus dosis no son de nadie.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { estadoVacio, agregarToma, agregarTratamiento, fijarMaximoMensual, fijarFamilia } from '../src/core/modelo.js';
import { medicacionDelMes, fijarElMaximo, rescatePorFamilia, elegirFamilia } from '../src/core/medicacion.js';
import { dibujarMes } from '../src/ui/pantallas/mes.js';
import { dibujarInicio } from '../src/ui/pantallas/inicio.js';

const HOY = '2026-12-11';
const tomas = (...lista) => lista.reduce((e, [fecha, medicamento, cantidad = 1]) => {
  const r = agregarToma(e, { fecha, medicamento, cantidad });
  assert.equal(r.ok, true, r.errores?.join(' '));
  return r.estado;
}, estadoVacio());
const tratamientos = (e, ...lista) => lista.reduce((x, t) => agregarTratamiento(x, t).estado, e);

// ── Las cuentas ──

test('días son fechas distintas; consumos, la suma de las cantidades', () => {
  const e = tomas(
    ['2026-11-03', 'Remedio A'], ['2026-11-03', 'Remedio A', 2], ['2026-11-10', 'Remedio A'],
    ['2026-11-10', 'Otro C', 3],
  );
  assert.deepEqual(medicacionDelMes(e, '2026-11').rescate, [
    { nombre: 'Otro C', dias: 1, consumos: 3, maximoMensual: null },
    { nombre: 'Remedio A', dias: 2, consumos: 4, maximoMensual: null },
  ]);
});

test('solo cuentan las tomas de ese mes, con los bordes adentro', () => {
  const e = tomas(['2026-10-31', 'Remedio A'], ['2026-11-01', 'Remedio A'], ['2026-11-30', 'Remedio A'], ['2026-12-01', 'Remedio A']);
  assert.deepEqual(medicacionDelMes(e, '2026-11').rescate.map((m) => m.dias), [2]);
  assert.deepEqual(medicacionDelMes(e, '2026-09').rescate, []);
});

test('el mismo medicamento escrito distinto es uno solo, con el nombre del catálogo (regla 5)', () => {
  const e = tomas(['2026-11-03', 'Remedio A'], ['2026-11-04', 'remedio a ']);
  // Una toma vieja que quedó escrita distinto en un respaldo editado a mano.
  // Va primera a propósito: el nombre que se muestra es el del catálogo, no el
  // de la primera toma que aparece.
  const editado = { ...e, tomas: [{ ...e.tomas[0], id: 99, fecha: '2026-11-05', medicamento: 'REMEDIO A' }, ...e.tomas] };
  assert.deepEqual(medicacionDelMes(editado, '2026-11').rescate, [{ nombre: 'Remedio A', dias: 3, consumos: 3, maximoMensual: null }]);
});

test('una toma de un medicamento que no está en el catálogo se cuenta igual, sin máximo', () => {
  const e = { ...estadoVacio(), tomas: [{ id: 1, fecha: '2026-11-02', hora: null, medicamento: 'Suelto', cantidad: 2 }] };
  assert.deepEqual(medicacionDelMes(e, '2026-11').rescate, [{ nombre: 'Suelto', dias: 1, consumos: 2, maximoMensual: null }]);
});

test('el máximo viene del catálogo', () => {
  const e = fijarMaximoMensual(tomas(['2026-11-03', 'Remedio A']), 'Remedio A', 10).estado;
  assert.equal(medicacionDelMes(e, '2026-11').rescate[0].maximoMensual, 10);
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

// ── Fijar el máximo ──

test('fijar el máximo desde el campo', () => {
  const e = tomas(['2026-11-03', 'Remedio A']);
  const r = fijarElMaximo(e, 'Remedio A', ' 10 ');
  assert.equal(r.ok, true);
  assert.equal(r.estado.medicamentos[0].maximoMensual, 10);
  assert.equal(r.aviso, 'Máximo de Remedio A: 10 días por mes.');
  assert.equal(r.deshacer, undefined, 'fijarlo no saca nada');
  assert.equal(fijarElMaximo(e, 'Remedio A', '1').aviso, 'Máximo de Remedio A: 1 día por mes.');
  assert.equal(fijarElMaximo(e, 'Remedio A', '31').ok, true);
});

test('vaciar el campo saca el máximo, con deshacer', () => {
  const e = fijarElMaximo(tomas(['2026-11-03', 'Remedio A']), 'Remedio A', '8').estado;
  const r = fijarElMaximo(e, 'Remedio A', '  ');
  assert.equal(r.ok, true);
  assert.equal(r.estado.medicamentos[0].maximoMensual, null);
  assert.equal(r.aviso, 'Remedio A ya no tiene máximo por mes.');
  assert.equal(r.deshacer, true);
  assert.equal(fijarElMaximo(e, 'Remedio A', undefined).estado.medicamentos[0].maximoMensual, null);
});

test('un máximo que no es un número de días entre 1 y 31 no se guarda', () => {
  const e = tomas(['2026-11-03', 'Remedio A']);
  for (const malo of ['0', '32', '2,5', '-3', 'diez', '1e1', '10 días']) {
    assert.deepEqual(fijarElMaximo(e, 'Remedio A', malo).errores,
      ['El máximo es un número de días, entre 1 y 31. Para sacarlo, dejá el campo vacío.'], malo);
  }
});

test('un medicamento que no está en el catálogo no recibe máximo', () => {
  assert.equal(fijarElMaximo(estadoVacio(), 'Remedio A', '10').ok, false);
  assert.equal(fijarElMaximo(estadoVacio(), 'Remedio A', '').ok, false);
});

// ── La pantalla ──

test('la tarjeta: días con su máximo, consumos, y sin máximo solo el número', () => {
  let e = tomas(['2026-11-03', 'Remedio A', 2], ['2026-11-05', 'Remedio A'], ['2026-11-05', 'Otro C']);
  e = fijarMaximoMensual(e, 'Remedio A', 10).estado;
  const html = dibujarMes({ hoy: HOY, mes: '2026-11', estado: e });
  const remedio = html.slice(html.indexOf('<h3>Remedio A</h3>'));
  assert.match(remedio, /Días con medicación<\/span><strong>2\/10<\/strong>/);
  assert.match(remedio, /Consumos<\/span><strong>3<\/strong>/);
  assert.match(remedio, /Cambiar el máximo de días por mes/);
  assert.match(remedio, /name="maximo"\s+value="10"/);
  const otro = html.slice(html.indexOf('<h3>Otro C</h3>'), html.indexOf('<h3>Remedio A</h3>'));
  assert.match(otro, /Días con medicación<\/span><strong>1<\/strong>/);
  assert.match(otro, /Fijar un máximo de días por mes/);
  assert.match(otro, /name="maximo"\s+value=""/);
  assert.match(otro, /data-enviar="maximo-otro c"/);
});

test('llegar al máximo se ve igual que no llegar: sin clase ni aviso (RN-05)', () => {
  let e = tomas(['2026-11-03', 'Remedio A'], ['2026-11-04', 'Remedio A']);
  e = fijarMaximoMensual(e, 'Remedio A', 2).estado;
  const html = dibujarMes({ hoy: HOY, mes: '2026-11', estado: e });
  assert.match(html, /<li><span>Días con medicación<\/span><strong>2\/2<\/strong><\/li>/);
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
  assert.match(html, /data-nombre="&lt;b&gt;&quot;x&quot;&lt;\/b&gt;"/);
});

test('el mensaje va en la tarjeta de medicación solo si es su lugar', () => {
  const e = tomas(['2026-11-03', 'Remedio A']);
  const aviso = { tipo: 'aviso', texto: 'Máximo de Remedio A: 9 días por mes.', lugar: 'medicacion' };
  assert.match(dibujarMes({ hoy: HOY, mes: '2026-11', estado: e, mensaje: aviso }), /id="medicacion">[\s\S]*Máximo de Remedio A: 9 días/);
  assert.doesNotMatch(dibujarMes({ hoy: HOY, mes: '2026-11', estado: e, mensaje: { ...aviso, lugar: 'dia' } }), /9 días por mes/);
});

test('un máximo con error vuelve abierto y con lo escrito', () => {
  const e = tomas(['2026-11-03', 'Remedio A']);
  const html = dibujarMes({
    hoy: HOY, mes: '2026-11', estado: e, formulario: { cual: 'maximo-remedio a', valores: { maximo: '40' } },
  });
  assert.match(html, /<details class="accion-periodo" open>/);
  assert.match(html, /value="40"/);
  const otro = dibujarMes({ hoy: HOY, mes: '2026-11', estado: e, formulario: { cual: 'maximo-otro', valores: { maximo: '40' } } });
  assert.doesNotMatch(otro, / open>/);
  assert.doesNotMatch(otro, /value="40"/);
});

test('si no se puede guardar, el formulario del máximo va apagado', () => {
  const e = tomas(['2026-11-03', 'Remedio A']);
  const html = dibujarMes({ hoy: HOY, mes: '2026-11', estado: e, editable: false });
  assert.match(html, /name="maximo"\s+value="" autocomplete="off" disabled>/);
  assert.match(html, /data-enviar="maximo-remedio a" disabled>/);
});

test('la pantalla del mes recibe el mensaje, el formulario y si se puede editar', () => {
  const e = tomas(['2026-11-03', 'Remedio A']);
  const html = dibujarInicio({
    version: '0', hoy: HOY, ahora: '10:00', fecha: '2026-11-03', estado: e, guarda: true,
    lectura: { incidencias: [], puedeGuardar: false }, respaldo: {}, pantalla: 'mes', mes: '2026-11',
    mensaje: { tipo: 'aviso', texto: 'Aviso de prueba.', lugar: 'medicacion' },
    formulario: { cual: 'maximo-remedio a', valores: { maximo: '77' } },
  });
  assert.match(html, /id="medicacion">[\s\S]*Aviso de prueba\./);
  assert.match(html, /value="77"/);
  assert.match(html, /data-enviar="maximo-remedio a" disabled>/);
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
  ], 'sin grupos vacíos, y sin el crónico');
  assert.deepEqual(rescatePorFamilia(estadoVacio()), []);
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

