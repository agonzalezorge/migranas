// La medicación de un mes (CU-08): cuánto se usó cada medicamento de rescate,
// y qué tratamientos crónicos estuvieron activos.
//
// Dos números por medicamento, que no son lo mismo (D-016):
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
  buscarMedicamento, sePisan, fijarFamilia, FAMILIAS, nombreDeFamilia,
} from './modelo.js';
import { normalizar } from './texto.js';
import { mesDe, fechasDelMes } from './mes.js';

/**
 * Los medicamentos de rescate usados en el mes, ordenados por nombre, cada uno
 * con `{ nombre, dias, consumos }`; y los períodos crónicos que
 * tocan el mes, ordenados por medicamento y por fecha.
 *
 * Se agrupa por el nombre normalizado (regla 5): si una toma vieja quedó
 * escrita distinto, sigue siendo el mismo medicamento.
 */
export function medicacionDelMes(estado, mes) {
  const grupos = new Map();
  for (const toma of estado.tomas) {
    if (mesDe(toma.fecha) !== mes) continue;
    const clave = normalizar(toma.medicamento);
    if (!grupos.has(clave)) grupos.set(clave, { nombre: toma.medicamento, fechas: new Set(), consumos: 0 });
    const grupo = grupos.get(clave);
    grupo.fechas.add(toma.fecha);
    grupo.consumos += toma.cantidad;
  }

  const rescate = [...grupos.values()].map((g) => {
    const delCatalogo = buscarMedicamento(estado, g.nombre);
    return {
      nombre: delCatalogo?.nombre ?? g.nombre,
      dias: g.fechas.size,
      consumos: g.consumos,
    };
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

  const fechas = fechasDelMes(mes);
  const elMes = { inicio: fechas[0], fin: fechas[fechas.length - 1] };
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

