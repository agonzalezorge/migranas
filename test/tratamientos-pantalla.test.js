// La pantalla de tratamientos, como texto. Datos inventados (RN-09).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { dibujarTratamientos } from '../src/ui/pantallas/tratamientos.js';
import { dibujarInicio } from '../src/ui/pantallas/inicio.js';
import { estadoVacio, agregarTratamiento, anotarDia, agregarToma, fijarFamilia, fijarReglas } from '../src/core/modelo.js';

const HOY = '2026-12-11';
const dibujar = (cambios = {}) => dibujarTratamientos({ hoy: HOY, estado: estadoVacio(), editable: true, ...cambios });
const con = (...periodos) => periodos.reduce((e, p) => agregarTratamiento(e, { medicamento: 'Crónico B', ...p }).estado, estadoVacio());
const plano = (html) => html.replace(/\s+/g, ' ');
const periodos = (html) => html.match(/<li class="periodo[\s\S]*?<\/li>/g) ?? [];

test('sin tratamientos, lo dice y deja cargar uno', () => {
  const html = dibujar();
  assert.match(html, /Todavía no cargaste ningún tratamiento\./);
  assert.match(html, /<form data-formulario="tratamiento" class="formulario">/);
  for (const nombre of ['medicamento', 'dosis', 'inicio', 'fin']) assert.match(html, new RegExp(`name="${nombre}"`));
  assert.match(html, /<input type="date" name="inicio" value="">/);
  assert.match(html, /data-enviar="tratamiento">Agregar</);
  assert.doesNotMatch(html, /<datalist/, 'sin crónicos no hay lista que ofrecer');
  assert.doesNotMatch(html, /Comentarios anotados/, 'sin comentarios no hay sección');
});

test('cada período: dosis, rango, días y si está en curso', () => {
  const e = con({ dosis: '1 u', inicio: '2026-10-01', fin: '2026-10-31' }, { dosis: '2 u', inicio: '2026-11-01' });
  const html = dibujar({ estado: e });
  assert.match(html, /<h3>Crónico B<\/h3>/);
  const [viejo, nuevo] = periodos(html);
  assert.match(plano(viejo), /<li class="periodo"> <p><strong>1 u<\/strong> · del 1\/10\/2026 al 31\/10\/2026 · 31 días<\/p>/);
  assert.match(plano(nuevo), /<li class="periodo en-curso"> <p><strong>2 u<\/strong> · desde el 1\/11\/2026, sigue · 41 días, en curso<\/p>/);
});

test('uno que todavía no empezó, y uno de un solo día', () => {
  const e = con({ dosis: '1 u', inicio: '2026-12-20' }, { dosis: '2 u', inicio: '2026-12-01', fin: '2026-12-01' });
  const html = plano(dibujar({ estado: e }));
  assert.match(html, /del 1\/12\/2026 al 1\/12\/2026 · 1 día</);
  assert.match(html, /desde el 20\/12\/2026, sigue · todavía no empezó</);
});

test('"Cambiar la dosis" solo en el período abierto; "Terminó" o "Cambiar cuándo terminó" en todos', () => {
  const e = con({ dosis: '1 u', inicio: '2026-10-01', fin: '2026-10-31' }, { dosis: '2 u', inicio: '2026-11-01' });
  const [viejo, nuevo] = periodos(dibujar({ estado: e }));
  assert.doesNotMatch(viejo, /cambiar-dosis/);
  assert.match(viejo, /<summary>Cambiar cuándo terminó<\/summary>/);
  assert.match(viejo, /<input type="date" name="fin" value="2026-10-31">/, 'trae puesta la fecha que tiene');
  assert.match(nuevo, /<form data-formulario="cambiar-dosis" data-id="2">/);
  assert.match(nuevo, /<summary>Terminó<\/summary>/);
  assert.match(nuevo, /<input type="date" name="fin" value="">/);
  assert.match(nuevo, /data-accion="quitar-tratamiento" data-id="2">Quitar este período</);
  assert.doesNotMatch(nuevo, / open/, 'las acciones van plegadas');
});

test('un formulario que dio error vuelve abierto y con lo escrito', () => {
  const e = con({ dosis: '1 u', inicio: '2026-11-01' });
  const dosis = periodos(dibujar({ estado: e, formulario: { cual: 'dosis-1', valores: { dosis: '<2 u>', desde: '2026-10-01' } } }))[0];
  assert.match(dosis, /<details class="accion-periodo" open>\s*<summary>Cambiar la dosis/);
  assert.match(dosis, /name="dosis" value="&lt;2 u&gt;"/);
  assert.match(dosis, /name="desde" value="2026-10-01"/);
  assert.match(dosis, /<details class="accion-periodo">\s*<summary>Terminó/, 'el otro sigue plegado');

  const fin = periodos(dibujar({ estado: e, formulario: { cual: 'fin-1', valores: { fin: '2026-10-01' } } }))[0];
  assert.match(fin, /<details class="accion-periodo" open>\s*<summary>Terminó/);
  assert.match(fin, /name="fin" value="2026-10-01"/);
  const finVacio = periodos(dibujar({ estado: con({ dosis: '1 u', inicio: '2026-10-01', fin: '2026-10-31' }), formulario: { cual: 'fin-1', valores: { fin: '' } } }))[0];
  assert.match(finVacio, /name="fin" value=""/, 'lo escrito gana aunque sea vacío');

  const nuevo = dibujar({ formulario: { cual: 'tratamiento', valores: { medicamento: 'X', dosis: '3 u', inicio: '2026-11-01', fin: '2026-11-02' } } });
  for (const [nombre, valor] of [['medicamento', 'X'], ['dosis', '3 u'], ['inicio', '2026-11-01'], ['fin', '2026-11-02']]) {
    assert.match(nuevo, new RegExp(`name="${nombre}"[^>]*value="${valor}"|value="${valor}"[^>]*name="${nombre}"`), nombre);
  }
});

test('cada mensaje va en su lugar', () => {
  const e = con({ dosis: '1 u', inicio: '2026-11-01' });
  const arriba = dibujar({ estado: e, mensaje: { tipo: 'aviso', texto: 'Se quitó algo.', lugar: 'tratamientos', deshacer: true } });
  assert.match(arriba, /id="tratamientos">[\s\S]*Se quitó algo\.[\s\S]*data-accion="deshacer"[\s\S]*<div class="grupo">/);
  const enPeriodo = periodos(dibujar({ estado: e, mensaje: { tipo: 'error', texto: 'Mal.', lugar: 'periodo-1' } }))[0];
  assert.match(enPeriodo, /role="alert">Mal\./);
  const enNuevo = dibujar({ mensaje: { tipo: 'error', texto: 'Falta.', lugar: 'nuevo-tratamiento' } });
  assert.match(enNuevo, /id="nuevo-tratamiento">[\s\S]*role="alert">Falta\.[\s\S]*Agregar/);
  assert.doesNotMatch(dibujar({ mensaje: { tipo: 'error', texto: 'Otro.', lugar: 'dia' } }), /Otro\./);
});

test('la lista de crónicos para elegir, sin los de rescate', () => {
  let e = agregarToma(estadoVacio(), { fecha: HOY, medicamento: 'Remedio A' }).estado;
  e = agregarTratamiento(e, { medicamento: 'Crónico B', dosis: '1 u', inicio: '2026-11-01' }).estado;
  const html = dibujar({ estado: e });
  assert.match(html, /<datalist id="cronicos"><option value="Crónico B"><\/option><\/datalist>/);
  assert.match(html, /name="medicamento" list="cronicos"/);
});

test('sin poder guardar, todo está apagado', () => {
  const html = dibujar({ estado: con({ dosis: '1 u', inicio: '2026-11-01' }), editable: false });
  const campos = html.match(/<(input|button)[^>]*>/g);
  assert.ok(campos.length > 5);
  for (const campo of campos) assert.match(campo, / disabled>$/, campo);
});

test('los comentarios del registro, plegados, todos y escapados', () => {
  let e = anotarDia(estadoVacio(), '2026-06-01', { nivel: 3, nivelOriginal: 5, comentario: 'nota <vieja>' }).estado;
  e = anotarDia(e, '2026-11-01', { nivel: 2, comentario: 'nota nueva' }).estado;
  const html = plano(dibujar({ estado: e }));
  assert.match(html, /<details> <summary>Comentarios anotados \(2\)<\/summary>/);
  assert.match(html, /<li><span class="fecha-comentario">1\/11\/2026<\/span> nota nueva<\/li> <li><span class="fecha-comentario">1\/6\/2026<\/span> nota &lt;vieja&gt;<\/li>/);
});

test('la pestaña Tratamientos muestra esta pantalla y no las otras', () => {
  const lectura = { estado: estadoVacio(), incidencias: [], puedeGuardar: true };
  const base = { version: '9.9.9', hoy: HOY, ahora: '10:00', fecha: HOY, estado: estadoVacio(), lectura, guarda: true,
    respaldo: { ultimoRespaldo: null, persistencia: null, carga: null, copias: [] } };
  const html = dibujarInicio({ ...base, pantalla: 'tratamientos' });
  assert.match(html, /data-pantalla="tratamientos"\s+aria-current="page">[\s\S]{0,80}Tratamientos</);
  assert.match(html, /id="tratamientos"/);
  assert.doesNotMatch(html, /id="respaldo"|class="calendario"|data-accion="nivel"/);
  assert.doesNotMatch(dibujarInicio({ ...base, pantalla: 'dia' }), /id="tratamientos"/);
  assert.doesNotMatch(dibujarInicio({ ...base, pantalla: 'mes' }), /id="tratamientos"|id="respaldo"/);
  assert.match(dibujarInicio({ ...base, pantalla: 'tratamientos', editable: true, lectura: { ...lectura, puedeGuardar: false } }), /name="dosis"[^>]* disabled>/);
});

// ── Medicación de rescate por familia (T-024) ──

const conTomas = (...nombres) => nombres.reduce((e, medicamento) => agregarToma(e, { fecha: HOY, medicamento }).estado, estadoVacio());
const rescate = (html) => html.match(/<section class="tarjeta rescate"[\s\S]*?<\/section>/)[0];

test('la tarjeta de rescate va primero, con las tres familias aunque no tengan marcas', () => {
  const html = dibujar();
  assert.ok(html.indexOf('tarjeta rescate') < html.indexOf('tarjeta tratamientos'));
  const tarjeta = plano(rescate(html));
  assert.match(tarjeta, /<h3>Antiinflamatorios<\/h3>[^]*<h3>Triptanes<\/h3>[^]*<h3>Analgésicos u otros<\/h3>/);
  assert.equal((tarjeta.match(/Ninguna marca todavía/g) ?? []).length, 3);
  assert.doesNotMatch(tarjeta, /<select|no tiene familia|Sin familia<\/h3>/);
});

// ── Las reglas de cada familia (T-025) ──

const grupoDe = (html, familia) => plano(html.match(new RegExp(`<div class="grupo" id="familia-${familia}">[\\s\\S]*?</details>`))[0]);

test('una familia sin reglas lo dice, con su formulario plegado y vacío', () => {
  const grupo = grupoDe(dibujar(), 'triptanes');
  assert.match(grupo, /<p class="reglas">Sin reglas\.<\/p>/);
  assert.match(grupo, /<details class="accion-periodo"> <summary>Fijar las reglas<\/summary>/);
  assert.match(grupo, /data-formulario="reglas" data-familia="triptanes"/);
  const campos = [...grupo.matchAll(/name="(\w+)" value="" autocomplete="off">/g)].map((m) => m[1]);
  assert.deepEqual(campos.slice(0, 4), ['diasPorSemana', 'diasPorMes', 'porDia', 'horasEntreTomas'], 'en el orden que pidió el usuario');
  assert.match(grupo, /Días con consumo en los últimos 7 días/);
  assert.match(grupo, /Consumos por día \(si no tenés, vacío\)/);
  assert.match(grupo, /data-enviar="reglas-triptanes">Guardar/);
});

test('una familia con reglas las dice en palabras, y el formulario las trae puestas', () => {
  const estado = fijarReglas(estadoVacio(), 'triptanes', { porDia: 2, diasPorMes: 8 }).estado;
  const grupo = grupoDe(dibujar({ estado }), 'triptanes');
  assert.match(grupo, /Reglas: 8 días por mes · 2 por día\./);
  assert.match(grupo, /<summary>Cambiar las reglas<\/summary>/);
  assert.match(grupo, /name="porDia" value="2"/);
  assert.match(grupo, /name="diasPorSemana" value=""/);
  assert.match(grupo, /name="diasPorMes" value="8"/);
  assert.match(grupoDe(dibujar({ estado }), 'analgesicos'), /Sin reglas/);
});

test('un formulario de reglas con error vuelve abierto y con lo escrito; el mensaje va en su familia', () => {
  const formulario = { cual: 'reglas-triptanes', valores: { porDia: 'dos', diasPorSemana: '', horasEntreTomas: '4', diasPorMes: '' } };
  const mensaje = { tipo: 'error', texto: 'Algo mal.', lugar: 'reglas-triptanes' };
  const html = dibujar({ formulario, mensaje });
  const grupo = grupoDe(html, 'triptanes');
  assert.match(grupo, /<details class="accion-periodo" open>/);
  assert.match(grupo, /name="porDia" value="dos"/);
  assert.match(grupo, /name="horasEntreTomas" value="4"/);
  assert.match(grupo, /Algo mal\./);
  assert.doesNotMatch(grupoDe(html, 'analgesicos'), / open>|Algo mal/);
});

test('sin poder guardar, el formulario de reglas va apagado', () => {
  const grupo = grupoDe(dibujar({ editable: false }), 'triptanes');
  assert.match(grupo, /name="porDia" value="" autocomplete="off" disabled>/);
  assert.match(grupo, /data-enviar="reglas-triptanes" disabled>/);
});

test('cada marca en su familia, con un selector que la marca elegida', () => {
  let e = conTomas('Remedio A', 'Triptanes', 'Remedio <C>');
  e = fijarFamilia(e, 'Remedio A', 'triptanes').estado;
  const html = plano(rescate(dibujar({ estado: e })));
  assert.match(html, /<h3>Sin familia<\/h3> <ul class="marcas"> <li> <span class="nombre">Remedio &lt;C&gt;<\/span>/);
  assert.match(html, /<h3>Triptanes<\/h3>[^]*?<ul class="marcas"> <li> <span class="nombre">Remedio A<\/span>[^]*?<option value="triptanes" selected>Triptanes<\/option>[^]*?<span class="nombre">Triptanes<\/span>/);
  assert.match(html, /data-cambio="familia" data-nombre="Remedio &lt;C&gt;" aria-label="Familia de Remedio &lt;C&gt;"><option value="" selected>Sin familia<\/option>/);
  assert.equal((html.match(/<option value="analgesicos"/g) ?? []).length, 3, 'las tres familias en cada selector');
  assert.equal((html.match(/ selected>/g) ?? []).length, 3, 'una elegida por selector');
});

test('los que no tienen familia se cuentan, en singular y en plural', () => {
  assert.match(plano(rescate(dibujar({ estado: conTomas('Remedio A') }))), /Uno no tiene familia: elegí una, así suma con las otras marcas\./);
  assert.match(plano(rescate(dibujar({ estado: conTomas('Remedio A', 'Remedio B', 'Triptanes') }))), /2 no tienen familia: elegí una, así suman con las otras marcas\./);
  assert.doesNotMatch(rescate(dibujar({ estado: conTomas('Triptanes') })), /no tiene familia|no tienen familia/);
});

test('sin poder guardar, los selectores se apagan; el aviso de la familia va en su tarjeta', () => {
  const e = conTomas('Remedio A');
  assert.match(rescate(dibujar({ estado: e, editable: false })), /aria-label="Familia de Remedio A" disabled>/);
  const html = dibujar({ estado: e, mensaje: { tipo: 'aviso', texto: 'Movido.', lugar: 'familias' } });
  assert.match(rescate(html), /Movido\./);
});


// ── Agregar una marca desde Tratamientos (T-027) ──

const grupoEntero = (html, familia) => {
  const desde = html.indexOf(`id="familia-${familia}"`);
  const hasta = html.indexOf('<div class="grupo"', desde + 1);
  return plano(html.slice(desde, hasta === -1 ? undefined : hasta));
};

test('cada familia tiene su campo para agregar una marca; los sin familia, no', () => {
  const html = dibujar({ estado: conTomas('Suelto') });
  for (const familia of ['antiinflamatorios', 'triptanes', 'analgesicos']) {
    assert.match(grupoEntero(html, familia), new RegExp(`<form class="agregar" data-formulario="marca" data-familia="${familia}">`));
  }
  assert.doesNotMatch(grupoEntero(html, 'ninguna'), /data-formulario="marca"/);
  assert.match(grupoEntero(html, 'triptanes'), /aria-label="Agregar una marca a Triptanes"/);
  assert.match(grupoEntero(html, 'triptanes'), /data-enviar="marca-triptanes"/);
  assert.match(rescate(html), /Agregala acá, o escribila la primera vez/);
});

test('el campo de la marca: con lo escrito si dio error, con su mensaje, y apagado si no se puede editar', () => {
  const html = dibujar({
    formulario: { cual: 'marca-triptanes', valores: { nombre: '<b>x' } },
    mensaje: { tipo: 'error', texto: 'Error de prueba.', lugar: 'marca-triptanes' },
  });
  assert.match(grupoEntero(html, 'triptanes'), /name="nombre" value="&lt;b&gt;x"/);
  assert.match(grupoEntero(html, 'triptanes'), /Error de prueba\./);
  assert.doesNotMatch(grupoEntero(html, 'analgesicos'), /value="&lt;b&gt;x"|Error de prueba/);
  const apagado = dibujar({ editable: false });
  assert.match(grupoEntero(apagado, 'triptanes'), /enterkeyhint="done" disabled>/);
});

// ── Editar una marca (T-030) ──

test('cada marca tiene, plegado, su nombre para cambiar y su botón para quitarla', () => {
  const html = plano(dibujar({ estado: conTomas('Marca "X"') }));
  assert.match(html, /<details class="editar-marca"> <summary aria-label="Editar Marca &quot;X&quot;">Editar<\/summary>/);
  assert.match(html, /data-formulario="nombre" data-nombre="Marca &quot;X&quot;"> <input type="text" name="nombre" value="Marca &quot;X&quot;" aria-label="Nombre nuevo de Marca &quot;X&quot;"/);
  assert.match(html, /data-enviar="nombre-Marca &quot;X&quot;">Cambiar el nombre/);
  assert.match(html, /data-accion="quitar-marca" data-nombre="Marca &quot;X&quot;">Quitar de la lista/);
});

test('un nombre con error vuelve abierto y con lo escrito, solo en su marca; sin poder guardar, apagado', () => {
  const html = plano(dibujar({ estado: conTomas('Marca X', 'Otra Y'), formulario: { cual: 'nombre-Marca X', valores: { nombre: 'mal <' } } }));
  assert.match(html, /<details class="editar-marca" open> <summary aria-label="Editar Marca X">/);
  assert.match(html, /name="nombre" value="mal &lt;"/);
  assert.match(html, /<details class="editar-marca"> <summary aria-label="Editar Otra Y">[^]*?name="nombre" value="Otra Y"/);
  const apagado = plano(dibujar({ estado: conTomas('Marca X'), editable: false }));
  assert.match(apagado, /data-accion="quitar-marca" data-nombre="Marca X" disabled>/);
  assert.match(apagado, /aria-label="Nombre nuevo de Marca X" autocomplete="off" enterkeyhint="done" disabled>/);
});

test('un nombre borrado que dio error vuelve abierto y vacío', () => {
  const html = plano(dibujar({ estado: conTomas('Marca X'), formulario: { cual: 'nombre-Marca X', valores: { nombre: '' } } }));
  assert.match(html, /<details class="editar-marca" open>/);
  assert.match(html, /name="nombre" value="" aria-label="Nombre nuevo de Marca X"/);
});
