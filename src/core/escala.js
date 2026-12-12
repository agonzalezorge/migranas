// La escala de dolor y la recodificación de los datos viejos — RN-01, RN-08, §7.

/** El nivel más bajo: sin dolor. Es un dato, no la falta de uno (RN-01). */
export const SIN_DOLOR = 0;

/** El nivel más alto de la escala actual. */
export const NIVEL_MAXIMO = 5;

/**
 * El umbral de las cuentas (D-032): los días anotados se cuentan en tres
 * grupos, **menos de 3**, **3** y **más de 3**. Reemplaza a "con dolor" y "sin
 * dolor", que no servían porque el 0 casi no se anota. Los días sin anotar no
 * entran en ningún grupo (regla 3).
 */
export const UMBRAL = 3;

/** El grupo de un nivel anotado: `'debajo'`, `'tres'` o `'encima'`. */
export function grupoDelNivel(nivel) {
  if (nivel < UMBRAL) return 'debajo';
  return nivel === UMBRAL ? 'tres' : 'encima';
}

/** Cuántos niveles caen en cada grupo: `{ debajo, tres, encima }`. */
export function contarGrupos(niveles) {
  const grupos = { debajo: 0, tres: 0, encima: 0 };
  for (const nivel of niveles) grupos[grupoDelNivel(nivel)] += 1;
  return grupos;
}

/**
 * El primer día anotado en la escala 1 a 5. Todo lo anterior está en 1 a 10.
 *
 * **La regla es por fecha, no por valor** (RN-08, D-002): los valores de
 * diciembre caben en las dos escalas, así que mirarlos no alcanza para saber
 * en cuál están.
 */
export const INICIO_ESCALA_NUEVA = '2026-12-01';

/** ¿Es un nivel válido de la escala actual? Solo enteros de 0 a 5. */
export function esNivel(valor) {
  return Number.isInteger(valor) && valor >= SIN_DOLOR && valor <= NIVEL_MAXIMO;
}

/** ¿Un día de esta fecha se anotó en la escala vieja? */
export function esEscalaVieja(fecha) {
  // Las fechas AAAA-MM-DD se ordenan bien como texto: es una de las razones de
  // escribirlas así.
  return fecha < INICIO_ESCALA_NUEVA;
}

/**
 * Pasa un nivel de la escala 1-10 a la 1-5, con la tabla que decidió el usuario
 * (§7): 1→1, 2-3→2, 4-5→3, 6-7→4, 8-10→5.
 *
 * El 1 viejo es dolor leve y pasa a 1, no a 0 (D-003): la escala vieja no tenía
 * cero, así que la recodificación nunca crea un día sin dolor.
 *
 * Lanza un error ante cualquier cosa que no sea un entero de 1 a 10, en vez de
 * adivinar: un valor raro recodificado a ojo contamina el historial sin que
 * nada falle.
 */
export function recodificar(nivelViejo) {
  if (!Number.isInteger(nivelViejo) || nivelViejo < 1 || nivelViejo > 10) {
    throw new Error(`"${nivelViejo}" no es un nivel de la escala 1 a 10`);
  }
  // La tabla sale de una cuenta: la mitad, hacia abajo, más uno, con 5 de techo.
  // El 1 da 1 por la misma cuenta, sin caso aparte. El test compara contra la
  // tabla escrita entera, no contra la fórmula.
  return Math.min(5, Math.floor(nivelViejo / 2) + 1);
}
