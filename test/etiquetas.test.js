// Comentario y etiquetas del día (T-014, CU-04 y CU-10). Datos inventados
// (RN-09): "Viaje", "Noche mala" y los comentarios no son de nadie.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { estadoVacio, anotarDia } from '../src/core/modelo.js';
import { leerGuardado } from '../src/core/lectura.js';
import {
  alternarEtiqueta, escribirEtiqueta, escribirComentario, escribirSintoma, alternarSintoma,
} from '../src/core/anotar.js';
import { cruceDeEtiquetas, inicioDeLasEtiquetas } from '../src/core/etiquetas.js';
import { dibujarEtiquetas } from '../src/ui/pantallas/etiquetas.js';
import { dibujarInicio } from '../src/ui/pantallas/inicio.js';

const HOY = '2026-12-11';
const con = (dias, estado = estadoVacio()) => Object.entries(dias).reduce((e, [fecha, dia]) => {
  const r = anotarDia(e, fecha, dia);
  assert.equal(r.ok, true, r.errores?.join(' '));
  return r.estado;
}, estado);
const ida = (estado) => JSON.parse(JSON.stringify(estado));

// ── El catálogo de etiquetas ──

test('el estado vacío trae el catálogo de etiquetas vacío', () => {
  assert.deepEqual(estadoVacio().etiquetas, []);
});

test('una etiqueta nueva de un día entra al catálogo; una escrita distinto usa la del catálogo', () => {
  const e = con({ '2026-12-10': { nivel: 2, etiquetas: ['Viaje'] }, '2026-12-11': { nivel: 3, etiquetas: [' viaje', 'Noche mala'] } });
  assert.deepEqual(e.etiquetas, ['Viaje', 'Noche mala']);
  assert.deepEqual(e.dias['2026-12-11'].etiquetas, ['Viaje', 'Noche mala']);
  assert.deepEqual(e.sintomas, [], 'los dos catálogos no se mezclan');
});

test('un respaldo de antes de las etiquetas se lee sin incidencias, y el catálogo sale de los días', () => {
  const viejo = ida(estadoVacio());
  delete viejo.etiquetas;
  viejo.dias = { '2026-12-10': { nivel: 2, etiquetas: ['Viaje'] }, '2026-12-11': { nivel: 1, etiquetas: ['VIAJE', 'Otra'] } };
  const { estado, incidencias, descartados } = leerGuardado(viejo);
  assert.deepEqual(incidencias, []);
  assert.equal(descartados, 0);
  assert.deepEqual(estado.etiquetas, ['Viaje', 'Otra']);
});

test('el catálogo guardado se lee, sin vacías ni repetidas, y una etiqueta sin usar se queda', () => {
  const guardado = ida(estadoVacio());
  guardado.etiquetas = ['Viaje', 'viaje', ' ', 7, 'Sin usar'];
  const { estado, descartados, incidencias } = leerGuardado(guardado);
  assert.deepEqual(estado.etiquetas, ['Viaje', 'Sin usar']);
  assert.equal(descartados, 3);
  assert.match(incidencias[0], /etiquetas/);
  assert.match(incidencias[0], /"viaje" está repetido/);
});

test('un catálogo de etiquetas que no es una lista se avisa', () => {
  const guardado = { ...ida(estadoVacio()), etiquetas: 'Viaje' };
  assert.ok(leerGuardado(guardado).incidencias.some((t) => /lista de etiquetas guardada no era una lista/.test(t)));
});

// ── Marcar y escribir ──

test('tocar una etiqueta la marca y la desmarca; sigue en el catálogo', () => {
  const e = con({ '2026-12-11': { nivel: 2, etiquetas: ['Viaje'] } });
  const sin = alternarEtiqueta(e, HOY, 'viaje');
  assert.equal(sin.ok, true);
  assert.equal(sin.estado.dias[HOY].etiquetas, undefined);
  assert.deepEqual(sin.estado.etiquetas, ['Viaje'], 'queda como botón aunque se desmarque');
  assert.deepEqual(alternarEtiqueta(sin.estado, HOY, 'Viaje').estado.dias[HOY].etiquetas, ['Viaje']);
  assert.deepEqual(alternarEtiqueta(estadoVacio(), HOY, 'Viaje').errores, ['Primero elegí el nivel de dolor.']);
});

test('escribir una etiqueta: nueva, ya marcada, o del catálogo con otra forma', () => {
  const e = con({ '2026-12-10': { nivel: 1, etiquetas: ['Noche mala'] }, '2026-12-11': { nivel: 2 } });
  const nueva = escribirEtiqueta(e, HOY, '  Viaje ');
  assert.deepEqual(nueva.estado.dias[HOY].etiquetas, ['Viaje']);
  assert.deepEqual(nueva.estado.etiquetas, ['Noche mala', 'Viaje']);
  assert.equal(nueva.aviso, null);
  assert.equal(escribirEtiqueta(nueva.estado, HOY, 'VIAJE').aviso, '"Viaje" ya estaba marcada.');
  const delCatalogo = escribirEtiqueta(e, HOY, 'NOCHE MALA');
  assert.deepEqual(delCatalogo.estado.dias[HOY].etiquetas, ['Noche mala']);
  assert.equal(delCatalogo.aviso, 'Ya estaba en la lista como "Noche mala": se marcó esa.');
  assert.equal(escribirEtiqueta(e, HOY, 'Noche mala').aviso, null, 'igual a la del catálogo: no hay nada que avisar');
  assert.deepEqual(escribirEtiqueta(e, HOY, '   ').errores, ['Escribí la etiqueta antes de agregarla.']);
  assert.deepEqual(escribirEtiqueta(e, HOY, undefined).errores, ['Escribí la etiqueta antes de agregarla.']);
  assert.deepEqual(escribirEtiqueta(estadoVacio(), HOY, 'Viaje').errores, ['Primero elegí el nivel de dolor.']);
});

test('los síntomas siguen diciendo lo suyo, en masculino', () => {
  const e = con({ '2026-12-11': { nivel: 2, sintomas: ['Náusea'] } });
  assert.equal(escribirSintoma(e, HOY, 'náusea').aviso, '"Náusea" ya estaba marcado.');
  assert.deepEqual(escribirSintoma(e, HOY, '').errores, ['Escribí el síntoma antes de agregarlo.']);
  const otro = con({ '2026-12-10': { nivel: 1, sintomas: ['Mareo'] } }, e);
  assert.equal(escribirSintoma(otro, HOY, 'MAREO').aviso, 'Ya estaba en la lista como "Mareo": se marcó ese.');
  assert.equal(alternarSintoma(e, HOY, 'Náusea').estado.dias[HOY].sintomas, undefined);
});

// ── El comentario (CU-04) ──

test('el comentario se guarda tal cual, sin los espacios de los bordes', () => {
  const e = con({ '2026-12-11': { nivel: 2 } });
  const r = escribirComentario(e, HOY, '  Primera línea\nsegunda línea  ');
  assert.equal(r.ok, true);
  assert.equal(r.estado.dias[HOY].comentario, 'Primera línea\nsegunda línea');
  assert.equal(r.aviso, null);
  assert.equal(r.deshacer, undefined);
});

test('vaciar el comentario lo saca, con deshacer; dejarlo igual no cambia nada', () => {
  const e = con({ '2026-12-11': { nivel: 2, comentario: 'Algo' } });
  const vacio = escribirComentario(e, HOY, '  ');
  assert.equal('comentario' in vacio.estado.dias[HOY], false);
  assert.equal(vacio.aviso, 'Se sacó el comentario.');
  assert.equal(vacio.deshacer, true);
  assert.equal(escribirComentario(e, HOY, ' Algo ').estado, e, 'el mismo texto no es un cambio');
  const sinComentario = con({ '2026-12-11': { nivel: 2 } });
  assert.equal(escribirComentario(sinComentario, HOY, '').estado, sinComentario, 'vaciar uno que no había no avisa nada');
  assert.equal(escribirComentario(sinComentario, HOY, undefined).estado, sinComentario);
  assert.deepEqual(escribirComentario(estadoVacio(), HOY, 'Algo').errores, ['Primero elegí el nivel de dolor.']);
});

// ── El cruce (CU-10) ──

test('cada etiqueta: los días con ella, los días siguientes y los demás días anotados (T-028)', () => {
  const e = con({
    '2026-12-01': { nivel: 4, etiquetas: ['Viaje'] },
    '2026-12-02': { nivel: 2, etiquetas: ['Viaje', 'Noche mala'] },
    '2026-12-03': { nivel: 0 },
    '2026-12-04': { nivel: 1 },
    '2026-12-05': { nivel: 5 },
  });
  const [viaje, noche] = cruceDeEtiquetas(e, HOY);
  assert.deepEqual(viaje, {
    etiqueta: 'Viaje',
    con: { anotados: 2, promedio: 3 },
    siguiente: { anotados: 1, promedio: 0 },
    demas: { anotados: 2, promedio: 3 },
  }, 'el 2 tiene la etiqueta y va en "con", aunque venga después de otro con ella');
  assert.deepEqual(noche, {
    etiqueta: 'Noche mala',
    con: { anotados: 1, promedio: 2 },
    siguiente: { anotados: 1, promedio: 0 },
    demas: { anotados: 3, promedio: 10 / 3 },
  });
});

test('el día siguiente: solo si el anterior está anotado con la etiqueta; cruza meses', () => {
  const e = con({
    '2026-11-30': { nivel: 1, etiquetas: ['Alcohol'] },
    '2026-12-01': { nivel: 4 },
    '2026-12-03': { nivel: 3 },
    '2026-12-05': { nivel: 1, etiquetas: ['Alcohol'] },
    '2026-12-07': { nivel: 2 },
  });
  const [alcohol] = cruceDeEtiquetas(e, HOY);
  assert.deepEqual(alcohol.siguiente, { anotados: 1, promedio: 4 }, 'el 1 de diciembre, después del 30 de noviembre');
  assert.deepEqual(alcohol.demas, { anotados: 2, promedio: 2.5 }, 'el 7 va en demás: el 6 no está anotado');
});

test('el orden: de la más usada a la menos, y a igual uso por nombre', () => {
  const e = con({
    '2026-12-01': { nivel: 1, etiquetas: ['b', 'c'] },
    '2026-12-02': { nivel: 1, etiquetas: ['c', 'a'] },
    '2026-12-03': { nivel: 1, etiquetas: ['Á2'] },
  });
  assert.deepEqual(cruceDeEtiquetas(e, HOY).map((c) => c.etiqueta), ['c', 'a', 'Á2', 'b']);
});

test('una etiqueta en todos los días no tiene "demás días"; una sin usar no aparece', () => {
  let e = con({ '2026-12-01': { nivel: 3, etiquetas: ['Viaje'] } });
  e = { ...e, etiquetas: [...e.etiquetas, 'Sin usar'] };
  const cruces = cruceDeEtiquetas(e, HOY);
  assert.equal(cruces.length, 1);
  assert.deepEqual(cruces[0].siguiente, { anotados: 0, promedio: null });
  assert.deepEqual(cruces[0].demas, { anotados: 0, promedio: null });
});

test('se compara normalizado, con el nombre del catálogo, y sin los días futuros', () => {
  const e = {
    ...estadoVacio(),
    etiquetas: ['Viaje'],
    // Un respaldo editado a mano: otra forma de escribirla, y un día futuro.
    dias: {
      '2026-12-01': { nivel: 4, etiquetas: ['VIAJE '] },
      '2026-12-02': { nivel: 2, etiquetas: ['viaje'] },
      '2026-12-20': { nivel: 5, etiquetas: ['Viaje'] },
      '2026-12-21': { nivel: 5 },
    },
  };
  assert.deepEqual(cruceDeEtiquetas(e, HOY), [{
    etiqueta: 'Viaje', con: { anotados: 2, promedio: 3 }, siguiente: { anotados: 0, promedio: null }, demas: { anotados: 0, promedio: null },
  }]);
  const sinCatalogo = { ...e, etiquetas: [] };
  assert.equal(cruceDeEtiquetas(sinCatalogo, HOY)[0].etiqueta, 'VIAJE ', 'sin catálogo, la primera forma que aparece');
});

// ── Las pantallas ──

const base = {
  version: '0', hoy: HOY, ahora: '10:00', fecha: HOY, guarda: true,
  lectura: { incidencias: [], puedeGuardar: true }, respaldo: { ultimoRespaldo: null, persistencia: null, carga: null, copias: [] },
};

test('el detalle del día: fichas de etiquetas, marcadas las del día, y el comentario', () => {
  let e = con({ '2026-12-10': { nivel: 1, etiquetas: ['Viaje'] }, '2026-12-11': { nivel: 2, etiquetas: ['Noche mala'], comentario: 'Un <b>texto</b>' } });
  e = { ...e, sintomas: ['Mareo'] };
  const html = dibujarInicio({ ...base, estado: e });
  assert.match(html, /<legend>Etiquetas<\/legend>/);
  assert.match(html, /data-accion="etiqueta" data-etiqueta="Viaje"\s+aria-pressed="false">Viaje</);
  assert.match(html, /data-accion="etiqueta" data-etiqueta="Noche mala"\s+aria-pressed="true">Noche mala</);
  assert.match(html, /data-formulario="etiqueta">\s*<input type="text" name="etiqueta" placeholder="Otra etiqueta"/);
  assert.match(html, /data-accion="sintoma" data-sintoma="Mareo"\s+aria-pressed="false">Mareo</, 'los síntomas siguen igual');
  assert.match(html, /<textarea data-cambio="comentario" rows="3">Un &lt;b&gt;texto&lt;\/b&gt;<\/textarea>/);
  assert.ok(html.indexOf('<legend>Síntomas') < html.indexOf('<legend>Etiquetas'));
});

test('sin etiquetas en la lista lo dice; sin comentario, el campo vacío', () => {
  const html = dibujarInicio({ ...base, estado: con({ '2026-12-11': { nivel: 2 } }) });
  assert.match(html, /Lo que quieras cruzar con el dolor: un viaje, una comida, una noche mala\./);
  assert.match(html, /<textarea data-cambio="comentario" rows="3"><\/textarea>/);
});

test('si no se puede guardar, etiquetas y comentario van apagados', () => {
  const e = con({ '2026-12-11': { nivel: 2, etiquetas: ['Viaje'] } });
  const html = dibujarInicio({ ...base, estado: e, lectura: { incidencias: [], puedeGuardar: false } });
  assert.match(html, /data-etiqueta="Viaje"\s+aria-pressed="true" disabled>/);
  assert.match(html, /name="etiqueta" placeholder="Otra etiqueta" aria-label="Otra etiqueta"\s+autocomplete="off" enterkeyhint="done" disabled>/);
  assert.match(html, /<textarea data-cambio="comentario" rows="3" disabled>/);
});

test('la tarjeta del cruce: con, el día siguiente y los demás, cada uno con sus días', () => {
  const e = con({
    '2026-12-01': { nivel: 4, etiquetas: ['Viaje'] }, '2026-12-02': { nivel: 1 }, '2026-12-03': { nivel: 3, etiquetas: ['<i>x</i>'] },
    '2026-12-05': { nivel: 2 },
  });
  const html = dibujarEtiquetas({ hoy: HOY, estado: e });
  assert.match(html, /Que sean distintos no dice qué causó qué\./);
  const viaje = html.slice(html.indexOf('<h3>Viaje</h3>'));
  assert.match(viaje, /Días con la etiqueta<\/span><span class="valor-cruce"><strong>4,0<\/strong> <span class="suave">1 día<\/span>[\s\S]*El día siguiente<\/span><span class="valor-cruce"><strong>1,0<\/strong> <span class="suave">1 día<\/span>[\s\S]*Los demás días<\/span><span class="valor-cruce"><strong>2,5<\/strong> <span class="suave">2 días<\/span>/);
  assert.match(html, /<h3>&lt;i&gt;x&lt;\/i&gt;<\/h3>/);
});

test('la tarjeta del cruce: sin días no aparece; sin etiquetas lo dice; todos con la etiqueta, "sin días"', () => {
  assert.equal(dibujarEtiquetas({ hoy: HOY, estado: estadoVacio() }), '');
  assert.match(dibujarEtiquetas({ hoy: HOY, estado: con({ '2026-12-01': { nivel: 1 } }) }), /Ningún día tiene etiquetas todavía/);
  const todos = dibujarEtiquetas({ hoy: HOY, estado: con({ '2026-12-01': { nivel: 1, etiquetas: ['Viaje'] } }) });
  assert.match(todos, /El día siguiente<\/span><span class="valor-cruce"><span class="suave">sin días<\/span>/);
  assert.match(todos, /Los demás días<\/span><span class="valor-cruce"><span class="suave">sin días<\/span>/);
});

test('el cruce va en Evolución, debajo del día de la semana', () => {
  const e = con({ '2026-12-01': { nivel: 1, etiquetas: ['Viaje'] } });
  const html = dibujarInicio({ ...base, estado: e, pantalla: 'evolucion' });
  assert.ok(html.indexOf('id="semana"') < html.indexOf('id="etiquetas"'));
  assert.ok(html.indexOf('id="semana"') > 0);
  assert.doesNotMatch(dibujarInicio({ ...base, estado: e }), /id="etiquetas"/);
});

// ── Desde el primer día con etiqueta (T-031) ──

test('los días anteriores al primero con alguna etiqueta no entran en ningún grupo', () => {
  const e = con({
    '2026-11-20': { nivel: 5 },
    '2026-12-01': { nivel: 5 },
    '2026-12-04': { nivel: 2, etiquetas: ['Ejercicio'] },
    '2026-12-05': { nivel: 3, etiquetas: ['Alcohol'] },
    '2026-12-06': { nivel: 4 },
    '2026-12-07': { nivel: 1 },
  });
  assert.equal(inicioDeLasEtiquetas(e, HOY), '2026-12-04', 'el primero con cualquier etiqueta, no con cada una');
  const alcohol = cruceDeEtiquetas(e, HOY).find((c) => c.etiqueta === 'Alcohol');
  assert.deepEqual(alcohol.demas, { anotados: 2, promedio: 1.5 }, 'el 4 y el 7; no el 20 ni el 1');
  assert.deepEqual(alcohol.siguiente, { anotados: 1, promedio: 4 });
});

test('sin etiquetas no hay desde; una etiqueta en un día futuro no cuenta como inicio', () => {
  assert.equal(inicioDeLasEtiquetas(con({ '2026-12-01': { nivel: 1 } }), HOY), null);
  const listaVacia = { ...estadoVacio(), dias: { '2026-12-01': { nivel: 1, etiquetas: [] }, '2026-12-03': { nivel: 1, etiquetas: ['Viaje'] } } };
  assert.equal(inicioDeLasEtiquetas(listaVacia, HOY), '2026-12-03', 'una lista vacía (de un respaldo editado) no es una etiqueta');
  const desordenado = { ...estadoVacio(), dias: { '2026-12-08': { nivel: 1, etiquetas: ['B'] }, '2026-12-02': { nivel: 1, etiquetas: ['A'] } } };
  assert.equal(inicioDeLasEtiquetas(desordenado, HOY), '2026-12-02', 'el primero por fecha, no por orden de guardado');
  const futuro = con({ '2026-12-01': { nivel: 1 }, '2026-12-20': { nivel: 1, etiquetas: ['Viaje'] } });
  assert.equal(inicioDeLasEtiquetas(futuro, HOY), null);
  assert.deepEqual(cruceDeEtiquetas(futuro, HOY), []);
});

test('la tarjeta dice desde qué fecha cuenta', () => {
  const e = con({ '2026-11-20': { nivel: 5 }, '2026-12-04': { nivel: 2, etiquetas: ['Viaje'] } });
  assert.match(dibujarEtiquetas({ hoy: HOY, estado: e }), /Cuenta desde el 4\/12\/2026, el primer día con alguna\s+etiqueta: los días de antes no las tenían, y no entran\./);
  assert.doesNotMatch(dibujarEtiquetas({ hoy: HOY, estado: con({ '2026-12-01': { nivel: 1 } }) }), /Cuenta desde/);
});
