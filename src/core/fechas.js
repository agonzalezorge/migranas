// Fechas, sin zonas horarias de por medio.
//
// Toda la app trabaja con fechas de calendario escritas `AAAA-MM-DD`: un día de
// dolor es "el 11 de diciembre", no un instante. Guardar instantes obligaría a
// decidir en qué zona horaria se mira cada uno, y un viaje o un cambio de hora
// movería días de lugar sin que nadie toque nada.

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre',
];

// Lunes primero: es el orden de la rejilla (CU-15) y el de la semana en español.
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

const PATRON_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * La fecha de calendario, `AAAA-MM-DD`, de un instante **en la hora del
 * dispositivo**.
 *
 * No usa `toISOString()`, que da la fecha en UTC: a las 22 h en una zona tres
 * horas atrás de UTC ya diría "mañana", y el día anotado caería en la fecha
 * equivocada sin que nada falle. El test que lo comprueba corre en esa zona.
 */
export function fechaLocalISO(instante) {
  const anio = String(instante.getFullYear()).padStart(4, '0');
  const mes = String(instante.getMonth() + 1).padStart(2, '0');
  const dia = String(instante.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

/**
 * Comprueba que un texto sea una fecha real (`2026-02-30` no lo es) y la
 * devuelve como números. Lanza un error que dice qué texto recibió.
 */
export function partesDeFecha(iso) {
  const encontrado = PATRON_ISO.exec(String(iso));
  if (!encontrado) throw new Error(`"${iso}" no es una fecha AAAA-MM-DD`);

  const [anio, mes, dia] = encontrado.slice(1).map(Number);
  // `Date.UTC` acepta el 30 de febrero y lo corre al 2 de marzo. Basta mirar el
  // mes: un día que no existe (el 0, el 31 de abril) siempre cae en otro mes, y
  // un mes que no existe (el 0, el 13) también. Comprobar además el día o el año
  // sería código que ningún caso puede hacer fallar.
  if (new Date(Date.UTC(anio, mes - 1, dia)).getUTCMonth() !== mes - 1) {
    throw new Error(`"${iso}" no es una fecha que exista`);
  }
  return { anio, mes, dia };
}

/** El día de la semana, con el lunes como 0 y el domingo como 6. */
export function diaDeLaSemana(iso) {
  const { anio, mes, dia } = partesDeFecha(iso);
  // `getUTCDay` cuenta desde el domingo; se corre para que el lunes sea el 0.
  return (new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay() + 6) % 7;
}

/** El nombre del día `n`, con el lunes como 0: `nombreDelDia(0)` → `lunes`. */
export const nombreDelDia = (n) => DIAS[n];

/** `2026-12-11` → `viernes 11 de diciembre de 2026`. */
export function formatearFechaLarga(iso) {
  const { anio, mes, dia } = partesDeFecha(iso);
  return `${DIAS[diaDeLaSemana(iso)]} ${dia} de ${MESES[mes - 1]} de ${anio}`;
}

/**
 * La hora `HH:MM` de un instante, en la hora del dispositivo. Es la hora que
 * trae puesta una toma nueva (CU-02).
 */
export function horaLocal(instante) {
  return `${String(instante.getHours()).padStart(2, '0')}:${String(instante.getMinutes()).padStart(2, '0')}`;
}

/** "diciembre de 2026", a partir de `AAAA-MM`. */
export function formatearMes(mes) {
  const { anio, mes: numero } = partesDeFecha(`${mes}-01`);
  return `${MESES[numero - 1]} de ${anio}`;
}

/**
 * La fecha en corto, para un botón: "mié 9/12". El año no va: en una lista de
 * días que faltan anotar, son días cercanos.
 */
export function formatearFechaCorta(iso) {
  const { mes, dia } = partesDeFecha(iso);
  return `${DIAS[diaDeLaSemana(iso)].slice(0, 3)} ${dia}/${mes}`;
}

/**
 * La fecha en números, con año: "1/11/2026". Para un período o un motivo, donde
 * el año sí importa y el día de la semana no.
 */
export function formatearFechaNumerica(iso) {
  const { anio, mes, dia } = partesDeFecha(iso);
  return `${dia}/${mes}/${anio}`;
}

/**
 * Cuántos días hay de `desde` a `hasta`: positivo si `hasta` es después.
 * Las dos son fechas de calendario, así que se cuentan en UTC, donde todos los
 * días duran lo mismo (un cambio de hora no hace que un día "dure" 23 horas).
 */
export function diasEntre(desde, hasta) {
  const a = partesDeFecha(desde);
  const b = partesDeFecha(hasta);
  // En UTC todos los días duran exactamente 86.400.000 ms: la división da un
  // entero justo, sin redondear.
  return (Date.UTC(b.anio, b.mes - 1, b.dia) - Date.UTC(a.anio, a.mes - 1, a.dia)) / 86_400_000;
}

/**
 * La fecha `n` días después (o antes, con `n` negativo). Hace falta para cerrar
 * un período de tratamiento el día anterior a que empiece el siguiente.
 */
export function sumarDias(iso, n) {
  const { anio, mes, dia } = partesDeFecha(iso);
  // Acá `toISOString()` sí está bien: la fecha se armó en UTC, así que leerla
  // en UTC devuelve el mismo día. El problema de `fechaLocalISO` era leer en
  // UTC un instante armado en hora local.
  const resultado = new Date(Date.UTC(anio, mes - 1, dia + n));
  return resultado.toISOString().slice(0, 10);
}

/** ¿Es un texto `AAAA-MM-DD` que corresponde a un día que existe? */
export function esFecha(iso) {
  try {
    partesDeFecha(iso);
    return true;
  } catch {
    return false;
  }
}

