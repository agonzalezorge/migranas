// La evolución mes a mes (T-012, CU-06). Datos inventados (RN-09).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { estadoVacio } from '../src/core/modelo.js';
import { evolucion, mesesConRegistro } from '../src/core/evolucion.js';
import {
  dibujarEvolucion, dibujarGrafico, indicesConEtiqueta, escalaDeDias, tramos, mesElegido, mesCorto, posicionX, ANCHO,
  SEPARACION_ETIQUETAS,
} from '../src/ui/pantallas/evolucion.js';
import { dibujarInicio } from '../src/ui/pantallas/inicio.js';
import { fechasDelMes } from '../src/core/mes.js';

const HOY = '2026-12-11';
const conDias = (dias) => ({ ...estadoVacio(), dias: Object.fromEntries(Object.entries(dias).map(([f, n]) => [f, { nivel: n }])) });
/** Un mes entero anotado con el mismo nivel, salvo los que se saltean. */
const mesEntero = (mes, nivel, saltear = 0) => Object.fromEntries(
  fechasDelMes(mes).slice(saltear).map((f) => [f, nivel]),
);

// ── Las cuentas ──

test('los meses van del primero con algo anotado hasta el de hoy, también los vacíos', () => {
  assert.deepEqual(mesesConRegistro(estadoVacio(), HOY), []);
  assert.deepEqual(mesesConRegistro(conDias({ '2026-09-30': 1 }), HOY), ['2026-09', '2026-10', '2026-11', '2026-12']);
  assert.deepEqual(mesesConRegistro(conDias({ '2026-12-01': 1 }), HOY), ['2026-12']);
  assert.deepEqual(mesesConRegistro(conDias({ '2025-11-15': 1 }), HOY).length, 14, 'cruza el año');
  // Un día con fecha futura (un respaldo editado a mano) no estira la serie.
  assert.deepEqual(mesesConRegistro(conDias({ '2027-03-01': 1 }), HOY), ['2026-12']);
});

test('cada mes trae lo mismo que el resumen del mes, y un mes vacío no tiene ceros (RN-02)', () => {
  const e = conDias({ ...mesEntero('2026-10', 2), '2026-11-01': 0, '2026-11-02': 4 });
  const [, , oct, nov, dic] = evolucion({ ...e, dias: { ...e.dias, '2026-08-05': { nivel: 1 } } }, HOY);
  assert.deepEqual(oct, {
    mes: '2026-10', promedio: 2, grupos: { debajo: 31, tres: 0, encima: 0 }, anotados: 31, sinAnotar: 0, completo: true, enCurso: false, convertidos: 0,
    diasConRescate: 0, rescate: [],
  });
  assert.equal(nov.promedio, 2);
  assert.deepEqual(nov.grupos, { debajo: 1, tres: 0, encima: 1 }, 'el 0 cuenta, en menos de 3');
  assert.equal(nov.anotados, 2);
  assert.equal(nov.sinAnotar, 28);
  assert.equal(nov.completo, false);
  assert.equal(dic.promedio, null);
  assert.equal(dic.grupos, null, 'sin días anotados no hay "0 días" de nada');
  assert.equal(dic.enCurso, true);
  const sep = evolucion({ ...e, dias: { ...e.dias, '2026-08-05': { nivel: 1 } } }, HOY)[1];
  assert.equal(sep.mes, '2026-09');
  assert.equal(sep.grupos, null);
});

test('un mes con un día convertido de la escala vieja lo cuenta', () => {
  const e = { ...estadoVacio(), dias: { '2026-11-01': { nivel: 3, nivelOriginal: 5 }, '2026-11-02': { nivel: 1 } } };
  assert.equal(evolucion(e, HOY)[0].convertidos, 1);
});

// ── El dibujo, por partes ──

test('mes corto: "nov 26", "set 26"', () => {
  assert.equal(mesCorto('2026-11'), 'nov 26');
  assert.equal(mesCorto('2026-09'), 'set 26');
  assert.equal(mesCorto('2027-01'), 'ene 27');
});

test('las posiciones: con uno solo va al medio; si no, de punta a punta en orden', () => {
  assert.equal(posicionX(0, 1), (posicionX(0, 2) + posicionX(1, 2)) / 2);
  assert.ok(posicionX(0, 5) < posicionX(1, 5));
  assert.ok(posicionX(4, 5) < ANCHO);
  assert.equal(posicionX(0, 5), posicionX(0, 9), 'el primero siempre en el mismo lugar');
  assert.equal(posicionX(4, 5), posicionX(8, 9), 'y el último');
});

test('las etiquetas del eje: el primero y el último siempre, y sin pisarse', () => {
  assert.deepEqual(indicesConEtiqueta(0), []);
  assert.deepEqual(indicesConEtiqueta(1), [0]);
  assert.deepEqual(indicesConEtiqueta(2), [0, 1]);
  assert.deepEqual(indicesConEtiqueta(3), [0, 1, 2]);
  // 36 de una etiqueta apoyada en la punta + 18 de la mitad de su vecina.
  assert.ok(SEPARACION_ETIQUETAS >= 54);
  for (const n of [4, 5, 6, 7, 12, 25, 60, 240]) {
    const indices = indicesConEtiqueta(n);
    assert.equal(indices[0], 0, `${n}`);
    assert.equal(indices.at(-1), n - 1, `${n}`);
    for (let k = 1; k < indices.length; k += 1) {
      assert.ok(posicionX(indices[k], n) - posicionX(indices[k - 1], n) >= SEPARACION_ETIQUETAS, `${n}: ${indices}`);
    }
  }
  assert.ok(indicesConEtiqueta(240).length >= 4, 'con muchos meses siguen habiendo varias');
});

test('el eje de los días con más de 3 arranca en 0 y termina en un número redondo', () => {
  assert.deepEqual(escalaDeDias(0), { techo: 5, marcas: [0, 5] });
  assert.deepEqual(escalaDeDias(3), { techo: 5, marcas: [0, 5] });
  assert.deepEqual(escalaDeDias(5), { techo: 5, marcas: [0, 5] });
  assert.deepEqual(escalaDeDias(6), { techo: 10, marcas: [0, 5, 10] });
  assert.deepEqual(escalaDeDias(20), { techo: 20, marcas: [0, 5, 10, 15, 20] });
  assert.deepEqual(escalaDeDias(21), { techo: 30, marcas: [0, 10, 20, 30] });
  assert.deepEqual(escalaDeDias(31), { techo: 40, marcas: [0, 10, 20, 30, 40] });
});

test('los tramos se cortan en los meses sin valor', () => {
  assert.deepEqual(tramos([]), []);
  assert.deepEqual(tramos([1, 2, null, 3, null, null, 4, 5]), [[0, 1], [3], [6, 7]]);
  assert.deepEqual(tramos([null, 0, 0]), [[1, 2]], 'un 0 es un valor');
});

test('el mes elegido: el pedido si existe; si no, el último con algo anotado', () => {
  const puntos = [{ mes: '2026-10', anotados: 3 }, { mes: '2026-11', anotados: 5 }, { mes: '2026-12', anotados: 0 }];
  assert.equal(mesElegido(puntos, '2026-10'), 0);
  assert.equal(mesElegido(puntos, '2026-12'), 2, 'un mes vacío también se puede elegir');
  assert.equal(mesElegido(puntos, null), 1);
  assert.equal(mesElegido(puntos, '2020-01'), 1);
  assert.equal(mesElegido([{ mes: '2026-12', anotados: 0 }], null), 0);
});

const puntosDe = (...completos) => completos.map((completo, i) => ({ mes: `2026-0${i + 1}`, completo }));

test('el gráfico: un punto por mes con valor, hueco si está incompleto', () => {
  const svg = dibujarGrafico({ clave: 'x', puntos: puntosDe(true, false, true), valores: [1, 2, null], techo: 5, marcas: [0, 5], elegido: null });
  assert.equal(svg.match(/<circle class="punto"/g).length, 1);
  assert.equal(svg.match(/<circle class="punto incompleto"/g).length, 1);
  assert.equal(svg.match(/class="zona"/g).length, 3, 'todos los meses se pueden tocar, también el vacío');
  assert.doesNotMatch(svg, /guia-elegido/);
});

test('el gráfico: el 0 va abajo de todo, el techo arriba, y un mes sin valor no baja a 0', () => {
  const svg = dibujarGrafico({ clave: 'x', puntos: puntosDe(true, true, true), valores: [0, 5, null], techo: 5, marcas: [0, 5], elegido: null });
  const ys = [...svg.matchAll(/<circle[^>]*cy="([\d.]+)"/g)].map((m) => Number(m[1]));
  assert.deepEqual(ys, [118, 8]);
  assert.equal(svg.match(/<line class="traza/g).length, 1, 'un tramo entre los dos con valor, ninguno hacia el vacío');
});

test('el gráfico: el tramo que toca un mes incompleto va punteado', () => {
  const svg = dibujarGrafico({ clave: 'x', puntos: puntosDe(true, true, false), valores: [1, 2, 3], techo: 5, marcas: [0], elegido: null });
  const lineas = svg.match(/<line class="traza[^"]*"/g);
  assert.deepEqual(lineas, ['<line class="traza"', '<line class="traza incompleta"']);
  const alReves = dibujarGrafico({ clave: 'x', puntos: puntosDe(false, true), valores: [1, 2], techo: 5, marcas: [0], elegido: null });
  assert.match(alReves, /<line class="traza incompleta"/);
});

test('el gráfico: el elegido lleva su guía y un punto más grande', () => {
  const svg = dibujarGrafico({ clave: 'x', puntos: puntosDe(true, true), valores: [1, 2], techo: 5, marcas: [0], elegido: 1 });
  assert.match(svg, /guia-elegido/);
  assert.match(svg, /class="punto elegido"\s+cx="[\d.]+" cy="[\d.]+" r="5"/);
  assert.match(svg, /class="punto"\s+cx="[\d.]+" cy="[\d.]+" r="3.5"/);
});

test('el gráfico: las etiquetas de las puntas van pegadas a su lado; con un mes, al medio', () => {
  const svg = dibujarGrafico({ clave: 'x', puntos: puntosDe(true, true, true), valores: [1, 2, 3], techo: 5, marcas: [0], elegido: null });
  assert.match(svg, /marca-eje mes inicio" [^>]*>ene 26/);
  assert.match(svg, /marca-eje mes medio" [^>]*>feb 26/);
  assert.match(svg, /marca-eje mes fin" [^>]*>mar 26/);
  const uno = dibujarGrafico({ clave: 'x', puntos: puntosDe(true), valores: [1], techo: 5, marcas: [0], elegido: 0 });
  assert.match(uno, /marca-eje mes medio" [^>]*>ene 26/);
  assert.match(uno, /<rect class="zona"[^>]*x="28" y="0"\s+width="244"/, 'con un mes, la zona ocupa todo el ancho');
});

test('el gráfico: las zonas no se salen del dibujo', () => {
  const svg = dibujarGrafico({ clave: 'x', puntos: puntosDe(true, true, true), valores: [1, 2, 3], techo: 5, marcas: [0], elegido: null });
  const zonas = [...svg.matchAll(/x="([\d.]+)" y="0"\s+width="([\d.]+)"/g)].map((m) => [Number(m[1]), Number(m[2])]);
  assert.equal(zonas[0][0], 28);
  assert.ok(Math.abs(zonas[2][0] + zonas[2][1] - 272) < 0.02);
  assert.ok(Math.abs(zonas[0][0] + zonas[0][1] - zonas[1][0]) < 0.02, 'una empieza donde termina la otra');
});

// ── La pantalla ──

test('sin días anotados lo dice, y no dibuja nada', () => {
  const html = dibujarEvolucion({ hoy: HOY, estado: estadoVacio() });
  assert.match(html, /Todavía no hay días anotados/);
  assert.doesNotMatch(html, /<svg/);
});

test('la pantalla: dos gráficos, la lectura del último mes con datos y la tabla', () => {
  const e = conDias({ ...mesEntero('2026-10', 2), '2026-11-01': 0, '2026-11-02': 4 });
  const html = dibujarEvolucion({ hoy: HOY, estado: e });
  assert.match(html, /<svg class="grafico promedio"/);
  assert.match(html, /<svg class="grafico mas-de-tres"/);
  assert.match(html, /<h3>Días con más de 3<\/h3>/);
  assert.match(html, /<h3>Noviembre de 2026<\/h3>/, 'diciembre no tiene nada: se abre en noviembre');
  assert.match(html, /<span>Promedio<\/span><strong>2,0<\/strong>/);
  assert.match(html, /<span>Días con menos de 3<\/span><strong>1<\/strong><\/li>\s*<li><span>Días con 3<\/span><strong>0<\/strong><\/li>\s*<li><span>Días con más de 3<\/span><strong>1<\/strong>/);
  assert.match(html, /<span>Días anotados<\/span><strong>2<\/strong>/);
  assert.match(html, /Mes incompleto\. Faltan 28 días, que no entran/);
  assert.match(html, /data-accion="ver-mes" data-mes="2026-11"/);
  // Mes, promedio, menos de 3, 3, más de 3, anotados, faltan.
  assert.match(html, /<th scope="row">oct 26<\/th>\s*<td>2,0<\/td>\s*<td>31<\/td>\s*<td>0<\/td>\s*<td>0<\/td>\s*<td>31<\/td>\s*<td>0<\/td>/);
  assert.match(html, /<th scope="row">nov 26 \*<\/th>\s*<td>2,0<\/td>\s*<td>1<\/td>\s*<td>0<\/td>\s*<td>1<\/td>\s*<td>2<\/td>\s*<td>28<\/td>/);
  assert.match(html, /<th scope="row">dic 26 \*<\/th>\s*<td>—<\/td>\s*<td>—<\/td>\s*<td>—<\/td>\s*<td>—<\/td>\s*<td>0<\/td>/);
});

test('las flechas de la lectura llevan al vecino, y se apagan en las puntas', () => {
  const e = conDias({ '2026-10-01': 1, '2026-11-01': 2 });
  const nov = dibujarEvolucion({ hoy: HOY, estado: e, mesEvolucion: '2026-11' });
  assert.match(nov, /data-flecha="evolucion-anterior" data-mes="2026-10" aria-label="Mes anterior">/);
  assert.match(nov, /data-flecha="evolucion-siguiente" data-mes="2026-12" aria-label="Mes siguiente">/);
  const oct = dibujarEvolucion({ hoy: HOY, estado: e, mesEvolucion: '2026-10' });
  assert.match(oct, /data-flecha="evolucion-anterior" data-mes="" aria-label="Mes anterior" disabled>/);
  const dic = dibujarEvolucion({ hoy: HOY, estado: e, mesEvolucion: '2026-12' });
  assert.match(dic, /data-flecha="evolucion-siguiente" data-mes="" aria-label="Mes siguiente" disabled>/);
});

test('un mes vacío elegido dice que no es un mes de ceros', () => {
  const e = conDias({ '2026-10-01': 1, '2026-12-01': 2 });
  const html = dibujarEvolucion({ hoy: HOY, estado: e, mesEvolucion: '2026-11' });
  assert.match(html, /Sin días anotados: no hay promedio ni cuentas\. No es un mes de ceros\./);
  assert.doesNotMatch(html.slice(html.indexOf('class="lectura"')), /<span>Promedio/);
  assert.doesNotMatch(html.slice(html.indexOf('class="lectura"'), html.indexOf('tabla-evolucion')), /Faltan/);
});

test('la lectura: mes completo, en curso, un día que falta, y los convertidos', () => {
  const completo = dibujarEvolucion({ hoy: HOY, estado: conDias(mesEntero('2026-11', 1)), mesEvolucion: '2026-11' });
  assert.match(completo, /Mes completo: todos los días anotados\.<\/p>/);
  const enCurso = dibujarEvolucion({ hoy: HOY, estado: conDias({ '2026-12-01': 1 }), mesEvolucion: '2026-12' });
  assert.match(enCurso, /Mes en curso: incompleto\. Faltan 10 días/);
  const unoFalta = dibujarEvolucion({ hoy: HOY, estado: conDias(mesEntero('2026-11', 1, 1)), mesEvolucion: '2026-11' });
  assert.match(unoFalta, /Mes incompleto\. Falta 1 día,/);
  const viejo = { ...estadoVacio(), dias: { '2026-11-01': { nivel: 3, nivelOriginal: 5 }, '2026-11-02': { nivel: 1 } } };
  assert.match(dibujarEvolucion({ hoy: HOY, estado: viejo }), /1 día de este mes se anotó en la escala de 1 a 10/);
  const todoViejo = { ...estadoVacio(), dias: { '2026-11-01': { nivel: 3, nivelOriginal: 5 }, '2026-11-02': { nivel: 1, nivelOriginal: 2 } } };
  assert.match(dibujarEvolucion({ hoy: HOY, estado: todoViejo }), /Este mes se anotó en la escala de 1 a 10/);
  assert.doesNotMatch(completo, /escala de 1 a 10/);
});

test('la escala de los días con más de 3 sale del mes con más', () => {
  const html = dibujarEvolucion({ hoy: HOY, estado: conDias({ ...mesEntero('2026-10', 4), '2026-11-01': 1 }) });
  const masDeTres = html.slice(html.indexOf('grafico mas-de-tres'), html.indexOf('grafico rescate'));
  assert.match(masDeTres, />40<\/text>/);
  assert.doesNotMatch(masDeTres, />5<\/text>/);
});

test('la pestaña Evolución muestra la pantalla y lleva el mes elegido', () => {
  const e = conDias({ '2026-10-01': 1, '2026-11-01': 2 });
  const html = dibujarInicio({
    version: '0', hoy: HOY, ahora: '10:00', fecha: HOY, estado: e, guarda: true,
    lectura: { incidencias: [], puedeGuardar: true }, respaldo: { ultimoRespaldo: null, persistencia: null, carga: null, copias: [] }, pantalla: 'evolucion', mesEvolucion: '2026-10',
  });
  assert.match(html, /data-pantalla="evolucion"\s+aria-current="page">Evolución/);
  assert.match(html, /<h3>Octubre de 2026<\/h3>/);
  assert.doesNotMatch(html, /Nivel de dolor|class="calendario"/);
  const dia = dibujarInicio({
    version: '0', hoy: HOY, ahora: '10:00', fecha: HOY, estado: e, guarda: true,
    lectura: { incidencias: [], puedeGuardar: true }, respaldo: { ultimoRespaldo: null, persistencia: null, carga: null, copias: [] },
  });
  assert.doesNotMatch(dia, /id="evolucion"/);
});

// ── La medicación de rescate (T-026) ──

const conTomas = (e, ...lista) => ({
  ...e,
  tomas: lista.map(([fecha, medicamento, cantidad = 1], i) => ({ id: i + 1, fecha, hora: null, medicamento, cantidad })),
  medicamentos: [
    { nombre: 'Marca X', tipo: 'rescate', familia: 'triptanes' },
    { nombre: 'Marca Y', tipo: 'rescate', familia: 'triptanes' },
    { nombre: 'Remedio A', tipo: 'rescate', familia: 'antiinflamatorios' },
    { nombre: 'Suelto', tipo: 'rescate', familia: null },
  ],
});

test('cada mes trae los días con rescate y el consumo por familia; un mes sin anotar no tiene cero de días', () => {
  const e = conTomas(conDias({ '2026-10-01': 2, '2026-11-01': 3 }),
    ['2026-10-01', 'Marca X'], ['2026-10-01', 'Marca Y', 2], ['2026-10-31', 'Remedio A'],
    ['2026-11-30', 'Suelto'], ['2026-12-02', 'Marca X']);
  const [oct, nov, dic] = evolucion(e, HOY);
  assert.equal(oct.diasConRescate, 2, 'el 1 de octubre es un día aunque haya dos marcas');
  assert.deepEqual(oct.rescate.map((g) => [g.nombre, g.dias, g.consumos]), [['Antiinflamatorios', 1, 1], ['Triptanes', 1, 3]]);
  assert.equal(nov.diasConRescate, 1);
  assert.equal(dic.diasConRescate, null, 'diciembre no tiene días anotados: no es un cero');
  assert.deepEqual(dic.rescate.map((g) => g.consumos), [1], 'pero sus tomas están');
  assert.equal(evolucion(conDias({ '2026-12-01': 1 }), HOY)[0].diasConRescate, 0, 'con días anotados y sin tomas, sí es 0');
});

test('el tercer gráfico: días con rescate, con un hueco en el mes sin anotar', () => {
  const e = conTomas(conDias({ '2026-10-01': 2, '2026-12-01': 3 }), ['2026-10-01', 'Marca X'], ['2026-10-02', 'Marca X']);
  const html = dibujarEvolucion({ hoy: HOY, estado: e });
  assert.match(html, /<h3>Días con medicación de rescate<\/h3>\s*<svg class="grafico rescate"/);
  const rescate = html.slice(html.indexOf('grafico rescate'), html.indexOf('</svg>', html.indexOf('grafico rescate')));
  assert.equal((rescate.match(/<circle/g) ?? []).length, 2, 'octubre y diciembre; noviembre es un hueco');
  assert.match(rescate, />5<\/text>/);
  const muchosDias = dibujarEvolucion({ hoy: HOY, estado: conTomas(conDias(mesEntero('2026-10', 4)), ['2026-10-01', 'Marca X']) });
  const suya = muchosDias.slice(muchosDias.indexOf('grafico rescate'));
  assert.match(suya, />5<\/text>/, 'su propia escala, no la de los días con más de 3');
  assert.doesNotMatch(suya, />40<\/text>/);
});

const soloLectura = (html) => html.slice(html.indexOf('class="lectura"'), html.indexOf('class="tabla-evolucion"'));

test('la lectura del mes: días con rescate y cada familia; los sin familia, dichos', () => {
  const e = conTomas(conDias({ '2026-11-01': 2 }), ['2026-11-01', 'Marca X', 2], ['2026-11-03', 'Suelto']);
  const html = dibujarEvolucion({ hoy: HOY, estado: e, mesEvolucion: '2026-11' });
  const lectura = soloLectura(html);
  assert.match(lectura, /<h4>Medicación de rescate<\/h4>/);
  assert.match(lectura, /Días con medicación<\/span><strong>2<\/strong>/);
  assert.match(lectura, /<span>Triptanes<\/span><strong>1 día · 2 consumos<\/strong>/);
  assert.match(lectura, /<span>Suelto \(sin familia\)<\/span><strong>1 día · 1 consumo<\/strong>/);
  const sinTomas = dibujarEvolucion({ hoy: HOY, estado: conDias({ '2026-11-01': 2 }), mesEvolucion: '2026-11' });
  assert.match(sinTomas, /Ninguna toma de rescate anotada este mes\./);
  const vacio = dibujarEvolucion({ hoy: HOY, estado: conTomas(conDias({ '2026-10-01': 2 }), ['2026-11-03', 'Marca X']), mesEvolucion: '2026-11' });
  const lecturaVacia = soloLectura(vacio);
  assert.doesNotMatch(lecturaVacia, /Ninguna toma|Días con medicación/, 'sin días anotados no se dice cuántos días con rescate');
  assert.match(lecturaVacia, /<span>Triptanes<\/span><strong>1 día · 1 consumo<\/strong>/, 'las tomas que hay, sí');
  const sinNada = dibujarEvolucion({ hoy: HOY, estado: conDias({ '2026-10-01': 2 }), mesEvolucion: '2026-11' });
  assert.doesNotMatch(soloLectura(sinNada), /rescate/i);
});

test('la tabla: días con rescate y una columna por familia con tomas en el período', () => {
  const e = conTomas(conDias({ '2026-10-01': 2, '2026-12-01': 3 }), ['2026-10-01', 'Marca X', 2], ['2026-12-01', 'Suelto']);
  const tabla = dibujarEvolucion({ hoy: HOY, estado: e }).match(/<table>[\s\S]*<\/table>/)[0];
  assert.match(tabla, /<abbr title="Días con medicación de rescate">Rescate<\/abbr>/);
  assert.match(tabla, /<abbr title="Consumos de Triptanes">Tript\.<\/abbr>/);
  assert.doesNotMatch(tabla, /Antiinf\.|Analg\.|Suelto/, 'sin tomas, o sin familia, no hay columna');
  const filas = tabla.match(/<tr>\s*<th scope="row">[\s\S]*?<\/tr>/g);
  const celdas = (fila) => [...fila.matchAll(/<td>([^<]*)<\/td>/g)].map((m) => m[1]);
  assert.deepEqual(celdas(filas[0]).slice(-2), ['1', '2'], 'octubre');
  assert.deepEqual(celdas(filas[1]).slice(-2), ['—', '0'], 'noviembre, sin anotar');
  assert.deepEqual(celdas(filas[2]).slice(-2), ['1', '0'], 'diciembre: la toma sin familia cuenta en los días, no en la columna');
});
