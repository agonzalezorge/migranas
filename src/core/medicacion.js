// La medicación de un mes (CU-08): cuánto se usó cada medicamento de rescate,
// y qué tratamientos crónicos estuvieron activos.
//
// Dos números por familia (T-026), que no son lo mismo (D-016):
//
//   · **días**: en cuántas fechas distintas hubo alguna toma.
//   · **consumos**: la suma de las cantidades. Tres pastillas en un día son
//     1 día y 3 consumos, y la diferencia es información.
//
// La app cuenta, no interpreta (regla 6): el máximo es un número que fijó el
// usuario, y lo que se devuelve es el número y su máximo, sin un "te pasaste".
//
// No toca el navegador (regla 2).

import {
  buscarMedicamento, sePisan, fijarFamilia, agregarMarca, renombrarMedicamento, quitarMedicamento, FAMILIAS, nombreDeFamilia,
} from './modelo.js';
import { normalizar } from './texto.js';
import { fechasDelMes } from './mes.js';

/**
 * El consumo de rescate entre dos fechas (inclusive), **por familia** (RN-12,
 * T-026): `[{ familia, nombre, dias, consumos, maximo }]`.
 *
 * Las familias van en su orden fijo y solo las que tienen alguna toma. Dos
 * marcas de una familia suman juntas: si las dos se tomaron el mismo día, es
 * un día. `maximo` es la regla de días por mes de la familia, o `null` (lo usa
 * el mes; la app no lo compara con nada, RN-05).
 *
 * **Un medicamento sin familia no se suma con otros**: no hay con qué. Va
 * solo, con su nombre y `familia: null`, al final y por nombre, para que se
 * vea qué falta elegir. Se reconoce por el nombre normalizado (regla 5).
 *
 * Con `{ porDia: true }`, cada grupo trae además `porDia`: los consumos de
 * cada fecha con alguna toma, `{ '2026-12-03': 2 }` (T-032, el calendario de
 * cada familia en el mes). Una fecha sin tomas no aparece: no es un cero.
 */
export function consumoPorFamilia(estado, desde, hasta, { porDia = false } = {}) {
  const grupos = new Map();
  for (const toma of estado.tomas) {
    if (toma.fecha < desde || toma.fecha > hasta) continue;
    const medicamento = buscarMedicamento(estado, toma.medicamento);
    const familia = medicamento?.familia ?? null;
    const clave = familia ?? `sin:${normalizar(toma.medicamento)}`;
    if (!grupos.has(clave)) {
      grupos.set(clave, {
        familia,
        nombre: familia ? nombreDeFamilia(familia) : (medicamento?.nombre ?? toma.medicamento),
        fechas: {},
      });
    }
    const grupo = grupos.get(clave);
    grupo.fechas[toma.fecha] = (grupo.fechas[toma.fecha] ?? 0) + toma.cantidad;
  }
  const resultado = (g) => ({
    familia: g.familia,
    nombre: g.nombre,
    dias: Object.keys(g.fechas).length,
    consumos: Object.values(g.fechas).reduce((suma, n) => suma + n, 0),
    maximo: g.familia ? (estado.reglas[g.familia]?.diasPorMes ?? null) : null,
    ...(porDia ? { porDia: g.fechas } : {}),
  });
  const conFamilia = FAMILIAS.filter((f) => grupos.has(f.clave)).map((f) => resultado(grupos.get(f.clave)));
  const sinFamilia = [...grupos.values()].filter((g) => g.familia === null).map(resultado)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  return [...conFamilia, ...sinFamilia];
}

/**
 * La medicación de un mes: el consumo de rescate por familia
 * (`consumoPorFamilia`), y los períodos crónicos que tocan el mes, ordenados
 * por medicamento y por fecha.
 */
export function medicacionDelMes(estado, mes) {
  const fechas = fechasDelMes(mes);
  const elMes = { inicio: fechas[0], fin: fechas[fechas.length - 1] };
  const rescate = consumoPorFamilia(estado, elMes.inicio, elMes.fin, { porDia: true });
  const cronicos = estado.tratamientos
    .filter((t) => sePisan(t, elMes))
    .sort((a, b) => a.medicamento.localeCompare(b.medicamento, 'es') || (a.inicio < b.inicio ? -1 : 1));

  return { rescate, cronicos };
}

// ── Familias (T-024) ─────────────────────────────────────────────────────────

/**
 * Los medicamentos de rescate agrupados por familia, para la pantalla de
 * tratamientos: `[{ familia, nombre, medicamentos: [nombre] }]`.
 *
 * **Los que no tienen familia van primero**, con `familia: null`, y solo si
 * hay alguno: son los que piden algo, y al final de la lista no se verían.
 * Después las tres familias en su orden, **siempre**, aunque no tengan
 * medicamentos: sus reglas se pueden fijar antes de anotar la primera toma.
 * Dentro de cada una, por nombre.
 */
export function rescatePorFamilia(estado) {
  const rescate = estado.medicamentos.filter((m) => m.tipo === 'rescate');
  const grupos = [{ familia: null, nombre: 'Sin familia' }, ...FAMILIAS.map((f) => ({ familia: f.clave, nombre: f.nombre }))];
  return grupos
    .map((g) => ({
      ...g,
      medicamentos: rescate
        .filter((m) => m.familia === g.familia)
        .map((m) => m.nombre)
        .sort((a, b) => normalizar(a).localeCompare(normalizar(b))),
    }))
    .filter((g) => g.familia !== null || g.medicamentos.length > 0);
}

/** Lo que pasa al agregar una marca desde Tratamientos (T-027), con su aviso. */
export function escribirMarca(estado, familia, texto) {
  const resultado = agregarMarca(estado, texto, familia);
  if (!resultado.ok) return resultado;
  const medicamento = buscarMedicamento(resultado.estado, texto);
  return {
    ok: true,
    estado: resultado.estado,
    aviso: `"${medicamento.nombre}" quedó en ${nombreDeFamilia(familia)}. Ya está entre los botones del Día.`,
  };
}

/**
 * Lo que pasa al cambiarle el nombre a una marca desde Tratamientos (T-030).
 * Juntar dos marcas saca una de la lista: lleva "Deshacer" (D-021).
 */
export function escribirNombre(estado, nombre, texto) {
  const resultado = renombrarMedicamento(estado, nombre, texto);
  if (!resultado.ok || resultado.estado === estado) return resultado;
  const viejo = buscarMedicamento(estado, nombre).nombre;
  if (resultado.juntadaCon) {
    return {
      ok: true,
      estado: resultado.estado,
      aviso: `"${viejo}" se juntó con "${resultado.juntadaCon}": sus tomas son ahora de "${resultado.juntadaCon}".`,
      deshacer: true,
    };
  }
  return { ok: true, estado: resultado.estado, aviso: `"${viejo}" ahora se llama "${texto.trim()}", también en sus tomas.` };
}

/** Lo que pasa al quitar una marca de la lista desde Tratamientos (T-030). */
export function quitarMarca(estado, nombre) {
  const resultado = quitarMedicamento(estado, nombre);
  if (!resultado.ok) return resultado;
  return { ok: true, estado: resultado.estado, aviso: `"${buscarMedicamento(estado, nombre).nombre}" salió de tu lista.`, deshacer: true };
}

/**
 * Lo que pasa al elegir la familia en la pantalla. `valor` es lo que vino del
 * selector: vacío es "sin familia". Avisa adónde fue, porque el renglón cambia
 * de grupo y deja de estar donde se lo tocó.
 */
export function elegirFamilia(estado, nombre, valor) {
  const familia = valor === '' ? null : valor;
  const resultado = fijarFamilia(estado, nombre, familia);
  if (!resultado.ok) return resultado;
  const medicamento = buscarMedicamento(resultado.estado, nombre);
  const aviso = familia === null
    ? `"${medicamento.nombre}" quedó sin familia.`
    : `"${medicamento.nombre}" pasó a ${nombreDeFamilia(familia)}.`;
  return { ok: true, estado: resultado.estado, aviso };
}

