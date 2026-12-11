// Lo que pasa cuando se toca algo en la pantalla de tratamientos (CU-03).
//
// Un tratamiento crónico es un **período**, no una lista de tomas: un
// medicamento, en una dosis, desde una fecha y hasta otra —o abierto, si se
// sigue tomando—. Cada cambio de dosis es un período nuevo (D-005), y por eso
// "cambiar la dosis" cierra uno y abre otro en un solo toque.
//
// Como en `anotar.js`, cada función devuelve `{ ok, estado, aviso }` o
// `{ ok: false, errores }`; `deshacer: true` marca lo que saca algo (D-021).
// Sin navegador: se prueba con `node --test`.

import {
  agregarTratamiento, cambiarDosis, fijarFinDeTratamiento, borrarTratamiento,
} from './modelo.js';
import { formatearFechaNumerica, diasEntre } from './fechas.js';
import { normalizar } from './texto.js';

const noSePuede = (errores) => ({ ok: false, errores });

/** Un campo de fecha vacío es "sin fecha", no una fecha inválida. */
const fechaONull = (valor) => (valor === undefined || valor === null || String(valor).trim() === '' ? null : String(valor).trim());

/** `Crónico B 1 u`. */
const nombreYDosis = (t) => `${t.medicamento} ${t.dosis}`;

/**
 * Agrega un período. `fin` vacío es "lo sigo tomando".
 *
 * El aviso confirma lo que se cargó: el formulario se vacía, y sin el aviso no
 * queda a la vista qué se guardó.
 */
export function anotarTratamiento(estado, { medicamento, dosis, inicio, fin }) {
  if (typeof medicamento !== 'string' || medicamento.trim() === '') {
    return noSePuede(['Escribí el medicamento, o elegilo de la lista.']);
  }
  if (fechaONull(inicio) === null) return noSePuede(['Falta desde cuándo lo tomás.']);
  const resultado = agregarTratamiento(estado, {
    medicamento, dosis, inicio: fechaONull(inicio), fin: fechaONull(fin),
  });
  if (!resultado.ok) return resultado;
  const t = resultado.estado.tratamientos.find((x) => x.id === resultado.id);
  return { ok: true, estado: resultado.estado, aviso: `Se agregó ${nombreYDosis(t)}, ${describirRango(t)}.` };
}

/**
 * Cambia la dosis desde una fecha: el período de antes queda cerrado el día
 * anterior, y el nuevo sigue hasta donde seguía el viejo (D-005).
 */
export function cambiarLaDosis(estado, id, { dosis, desde }) {
  if (fechaONull(desde) === null) return noSePuede(['Falta desde cuándo es la dosis nueva.']);
  const resultado = cambiarDosis(estado, id, { dosis, desde: fechaONull(desde) });
  if (!resultado.ok) return resultado;
  const viejo = resultado.estado.tratamientos.find((t) => t.id === id);
  const nuevo = resultado.estado.tratamientos.find((t) => t.id === resultado.id);
  return {
    ok: true,
    estado: resultado.estado,
    aviso: `Desde el ${formatearFechaNumerica(nuevo.inicio)}: ${nombreYDosis(nuevo)}. ` +
      `El período de ${viejo.dosis} quedó cerrado el ${formatearFechaNumerica(viejo.fin)}.`,
  };
}

/** Fija cuándo terminó un período. Vacío lo vuelve a abrir. */
export function terminarTratamiento(estado, id, fin) {
  const resultado = fijarFinDeTratamiento(estado, id, fechaONull(fin));
  if (!resultado.ok) return resultado;
  const t = resultado.estado.tratamientos.find((x) => x.id === id);
  return {
    ok: true,
    estado: resultado.estado,
    aviso: t.fin === null ? `${nombreYDosis(t)} vuelve a estar en curso.` : `${nombreYDosis(t)} terminó el ${formatearFechaNumerica(t.fin)}.`,
  };
}

/** Quita un período mal cargado. Saca algo, así que se puede deshacer. */
export function quitarTratamiento(estado, id) {
  const resultado = borrarTratamiento(estado, id);
  if (!resultado.ok) return resultado;
  const t = resultado.tratamiento;
  return { ok: true, estado: resultado.estado, aviso: `Se quitó ${nombreYDosis(t)}, ${describirRango(t)}.`, deshacer: true };
}

/** `desde el 1/11/2026, sigue` o `del 1/10/2026 al 31/10/2026`. */
export function describirRango(t) {
  if (t.fin === null) return `desde el ${formatearFechaNumerica(t.inicio)}, sigue`;
  return `del ${formatearFechaNumerica(t.inicio)} al ${formatearFechaNumerica(t.fin)}`;
}

/**
 * Los períodos agrupados por medicamento, cada grupo en orden de fechas: la
 * historia de cada uno, de la primera dosis a la última. Cada período dice
 * cuántos días lleva (o duró), contando el primero y el último, y si está en
 * curso hoy.
 */
export function tratamientosPorMedicamento(estado, hoy) {
  const grupos = new Map();
  for (const t of estado.tratamientos) {
    const clave = normalizar(t.medicamento);
    if (!grupos.has(clave)) grupos.set(clave, { medicamento: t.medicamento, periodos: [] });
    const hasta = t.fin !== null && t.fin < hoy ? t.fin : hoy;
    grupos.get(clave).periodos.push({
      ...t,
      enCurso: t.inicio <= hoy && (t.fin === null || t.fin >= hoy),
      porEmpezar: t.inicio > hoy,
      dias: t.inicio > hoy ? 0 : diasEntre(t.inicio, hasta) + 1,
    });
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'es'))
    .map(([, grupo]) => ({ ...grupo, periodos: grupo.periodos.sort((a, b) => a.inicio.localeCompare(b.inicio)) }));
}

/** Los medicamentos crónicos del catálogo, para ofrecerlos al cargar uno. */
export function medicamentosCronicos(estado) {
  return estado.medicamentos.filter((m) => m.tipo === 'crónico').map((m) => m.nombre);
}

/**
 * Los días que tienen comentario, del más nuevo al más viejo. Los que vinieron
 * del Excel tienen ahí los tratamientos en texto libre (D-006): se muestran
 * para cargar los períodos mirándolos, no se interpretan solos.
 */
export function comentariosDelRegistro(estado) {
  return Object.entries(estado.dias)
    .filter(([, dia]) => typeof dia.comentario === 'string' && dia.comentario.trim() !== '')
    .map(([fecha, dia]) => ({ fecha, comentario: dia.comentario }))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}
