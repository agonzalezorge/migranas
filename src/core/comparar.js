// ¿Este tratamiento cambió algo? (CU-09): el dolor antes y durante cada
// período, sobre ventanas comparables.
//
// **Comparables quiere decir del mismo largo**: si un período lleva 40 días,
// se compara con los 40 días de calendario justo antes de que empezara. Con
// largos distintos, un lado tendría más chances de juntar días malos solo por
// ser más largo. Un cambio de dosis es un período más, así que su "antes" es
// la dosis anterior (D-005).
//
// Cada lado dice **sobre cuántos días anotados** se calculó, y cuántos días
// tiene la ventana (RN-02): el "antes" puede caer en meses que no se anotaron,
// y entonces el promedio es de pocos días, o no hay.
//
// **No dice qué causó qué** (RN-05): pasaron otras cosas en el medio, y una
// migraña cambia sola. La pantalla lo dice con todas las letras.
//
// No toca el navegador (regla 2).

import { sumarDias, diasEntre } from './fechas.js';
import { contarGrupos } from './escala.js';

/** Las cuentas de una ventana de fechas, `desde` y `hasta` incluidos. */
export function cuentasDeVentana(estado, desde, hasta) {
  const niveles = [];
  const dias = diasEntre(desde, hasta) + 1;
  for (let fecha = desde; fecha <= hasta; fecha = sumarDias(fecha, 1)) {
    const dia = estado.dias[fecha];
    if (dia) niveles.push(dia.nivel);
  }
  const anotados = niveles.length;
  const suma = niveles.reduce((total, n) => total + n, 0);
  return { desde, hasta, dias, anotados, grupos: contarGrupos(niveles), promedio: anotados === 0 ? null : suma / anotados };
}

/**
 * El antes y el durante de un período, o `null` si todavía no empezó. El
 * durante va del inicio hasta el fin o hasta hoy, lo que venga primero; el
 * antes, la misma cantidad de días justo antes del inicio.
 */
export function antesYDurante(estado, periodo, hoy) {
  if (periodo.inicio > hoy) return null;
  const hasta = periodo.fin !== null && periodo.fin < hoy ? periodo.fin : hoy;
  const durante = cuentasDeVentana(estado, periodo.inicio, hasta);
  const antes = cuentasDeVentana(estado, sumarDias(periodo.inicio, -durante.dias), sumarDias(periodo.inicio, -1));
  return { antes, durante };
}
