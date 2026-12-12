// Cruzar etiquetas con el dolor (CU-10): para cada etiqueta, cómo fueron los
// días que la tienen, los días siguientes y los demás (T-028).
//
// El **día siguiente** importa para cosas como el alcohol o el ejercicio,
// cuyo efecto puede llegar al otro día. Cada día va en un solo grupo:
//
//   · **con**: el día tiene la etiqueta. Gana siempre: el segundo de dos días
//     seguidos con alcohol es un día con alcohol (decidido por el usuario).
//   · **siguiente**: no la tiene, y el día anterior, anotado, sí.
//   · **demás**: el resto de los días anotados.
//
// Son promedios puestos uno al lado del otro, cada uno con sobre cuántos días
// se calculó (RN-02). **No dicen que la etiqueta cause nada** (RN-05): una
// noche mala puede venir por el dolor, y no al revés. La app pone los
// números; qué significan se habla en la consulta.
//
// Se compara contra **los demás días anotados**, no contra todos: un día sin
// anotar no tiene nivel, y no entra en ningún promedio (regla 3). Si el día
// anterior no está anotado, no se sabe si tuvo la etiqueta: el día va a
// "demás".
//
// No toca el navegador (regla 2).

import { normalizar } from './texto.js';
import { sumarDias } from './fechas.js';

const vacio = () => ({ anotados: 0, suma: 0 });
const cerrar = ({ suma, ...g }) => ({ ...g, promedio: g.anotados === 0 ? null : suma / g.anotados });

/**
 * Desde cuándo se cruzan las etiquetas: **el primer día con alguna etiqueta**
 * (hasta `hoy`), o `null` si ninguno tiene (T-031).
 *
 * Los días de antes no se cuentan, ni siquiera en "demás": son días de antes
 * de empezar a usar etiquetas (los del Excel, que no las tenía), y no tener
 * una no dice nada. Contarlos llenaría "los demás días" de días en que nadie
 * se fijó. Se calcula y no se escribe a mano: así no hace falta guardar una
 * fecha del usuario, y vale para cualquiera.
 */
export function inicioDeLasEtiquetas(estado, hoy) {
  const fechas = Object.entries(estado.dias)
    .filter(([fecha, dia]) => fecha <= hoy && (dia.etiquetas ?? []).length > 0)
    .map(([fecha]) => fecha)
    .sort();
  return fechas[0] ?? null;
}

/**
 * Una entrada por etiqueta usada en algún día: `{ etiqueta, con, siguiente,
 * demas }`, cada uno `{ anotados, promedio }`. Ordenadas por cuántos
 * días la tienen, de más a menos, y después por nombre. Una etiqueta del
 * catálogo que ningún día usa no aparece: no hay nada que cruzar.
 *
 * Solo entran los días desde `inicioDeLasEtiquetas` hasta `hoy`: ni los de
 * antes de empezar a usar etiquetas, ni los de fecha posterior a `hoy` (de un
 * respaldo editado a mano).
 */
export function cruceDeEtiquetas(estado, hoy) {
  const desde = inicioDeLasEtiquetas(estado, hoy);
  const dias = Object.entries(estado.dias).filter(([fecha]) => fecha >= desde && fecha <= hoy);
  const nombres = new Map(estado.etiquetas.map((e) => [normalizar(e), e]));
  const suyas = (dia) => new Set((dia?.etiquetas ?? []).map(normalizar));
  const usadas = new Map();
  for (const [, dia] of dias) {
    for (const e of dia.etiquetas ?? []) {
      const clave = normalizar(e);
      if (!usadas.has(clave)) usadas.set(clave, { etiqueta: nombres.get(clave) ?? e, con: vacio(), siguiente: vacio(), demas: vacio() });
    }
  }
  for (const [fecha, dia] of dias) {
    const hoyTiene = suyas(dia);
    const ayerTenia = suyas(estado.dias[sumarDias(fecha, -1)]);
    for (const [clave, cruce] of usadas) {
      let grupo = cruce.demas;
      if (hoyTiene.has(clave)) grupo = cruce.con;
      else if (ayerTenia.has(clave)) grupo = cruce.siguiente;
      grupo.anotados += 1;
      grupo.suma += dia.nivel;
    }
  }
  return [...usadas.values()]
    .map((c) => ({ etiqueta: c.etiqueta, con: cerrar(c.con), siguiente: cerrar(c.siguiente), demas: cerrar(c.demas) }))
    .sort((a, b) => b.con.anotados - a.con.anotados || a.etiqueta.localeCompare(b.etiqueta, 'es'));
}
