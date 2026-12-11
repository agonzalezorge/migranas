// Arma un `.xlsx` inventado en memoria, para probar el importador sin el Excel
// real (RN-09, PLAN T-009 paso 8). No es parte de la app: la app nunca escribe
// un `.xlsx`, así que el escritor vive acá, al lado de los tests.
//
// Arma lo mismo que el Excel de origen (PRODUCTO §10): una hoja por mes, las
// columnas de la A a la H, y al pie las tres filas de resumen con su fórmula y
// su valor ya calculado, que es como las guarda Excel.

import { deflateRawSync } from 'node:zlib';
import { diaDeLaSemana } from '../src/core/fechas.js';

export const ENCABEZADO = ['Mes', 'Día', 'Día #', 'Dolor (1 - 10)', 'Antiinflamatorios', 'Triptanes', 'Analgésicos u otro', 'Comentarios'];
const SEMANA = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const NOMBRES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/**
 * Las filas de una hoja de mes, como listas de celdas de la A a la H.
 *
 * `dias` es `{ [númeroDeDía]: { d, e, f, g, h, semana, mes } }`; lo que no se
 * da queda vacío, y el día de la semana sale del calendario salvo que se pise
 * con `semana`. Agrega el pie con los valores que calcularía Excel, salvo que
 * se pisen con `pie` (para probar que un pie que no coincide se detecta) o se
 * pida `sinPie`.
 */
export function hojaDeMes(numeroDeMes, dias, { pie = {}, sinPie = false, hasta = null } = {}) {
  const nombre = NOMBRES[numeroDeMes - 1];
  const ultimo = hasta ?? new Date(Date.UTC(2026, numeroDeMes, 0)).getUTCDate();
  const filas = [ENCABEZADO];
  for (let dia = 1; dia <= ultimo; dia += 1) {
    const fecha = `2026-${String(numeroDeMes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    const c = dias[dia] ?? {};
    filas.push([c.mes ?? nombre, c.semana ?? SEMANA[diaDeLaSemana(fecha)], dia, c.d, c.e, c.f, c.g, c.h]);
  }
  if (!sinPie) {
    const datos = filas.slice(1);
    const numeros = (i) => datos.map((f) => f[i]).filter((v) => typeof v === 'number');
    const niveles = numeros(3);
    const promedio = niveles.length === 0 ? null : niveles.reduce((a, b) => a + b, 0) / niveles.length;
    const pieDe = (i, cual) => (cual === 'dias' ? numeros(i).length : numeros(i).reduce((a, b) => a + b, 0));
    const columna = (cual) => [4, 5, 6].map((i, k) => ({ formula: `X${k}`, valor: pie[cual]?.[k] ?? pieDe(i, cual) }));
    filas.push([nombre, 'Promedio', undefined, { formula: 'AVERAGE(D2:D9)', valor: 'promedio' in pie ? pie.promedio : promedio }]);
    filas.push([nombre, 'Total días', undefined, undefined, ...columna('dias')]);
    filas.push([nombre, 'Total consumos', undefined, undefined, ...columna('consumos')]);
  }
  return { nombre, filas };
}

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const escapar = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Arma el `.xlsx`. `hojas` es `[{ nombre, filas }]`, con cada fila una lista de
 * celdas: número, texto, `{ formula, valor }` o `undefined` (hueco).
 *
 * Opciones para probar el lector: `comprimir` (deflate, como Excel), `textoEnLinea`
 * (textos dentro de la celda en vez de compartidos), `alReves` (los archivos
 * de las hojas numerados al revés que las pestañas), `adelante` (bytes basura
 * antes del ZIP).
 */
export function crearXlsx(hojas, { comprimir = true, textoEnLinea = false, alReves = false, adelante = null } = {}) {
  const compartidos = [];
  const indice = new Map();
  const compartido = (texto) => {
    if (!indice.has(texto)) { indice.set(texto, compartidos.length); compartidos.push(texto); }
    return indice.get(texto);
  };

  const celda = (ref, valor) => {
    if (valor === undefined || valor === null) return `<c r="${ref}" s="2"/>`;
    if (typeof valor === 'object') {
      if (valor.valor === null) return `<c r="${ref}" t="e"><f>${escapar(valor.formula)}</f><v>#DIV/0!</v></c>`;
      return `<c r="${ref}"><f>${escapar(valor.formula)}</f><v>${valor.valor}</v></c>`;
    }
    if (typeof valor === 'number') return `<c r="${ref}" s="2"><v>${valor}</v></c>`;
    if (textoEnLinea) return `<c r="${ref}" t="inlineStr"><is><t>${escapar(valor)}</t></is></c>`;
    return `<c r="${ref}" s="2" t="s"><v>${compartido(valor)}</v></c>`;
  };

  const archivos = [];
  const rutas = hojas.map((_, i) => `worksheets/sheet${alReves ? hojas.length - i : i + 1}.xml`);
  hojas.forEach((hoja, i) => {
    const filas = hoja.filas.map((fila, r) => `<row r="${r + 1}">${fila.map((v, c) => celda(`${LETRAS[c]}${r + 1}`, v)).join('')}</row>`).join('');
    archivos.push({ nombre: `xl/${rutas[i]}`, contenido: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet><sheetData>${filas}</sheetData></worksheet>` });
  });

  archivos.push({
    nombre: 'xl/workbook.xml',
    contenido: `<?xml version="1.0"?><workbook><sheets>${hojas.map((h, i) => `<sheet name="${escapar(h.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
  });
  archivos.push({
    nombre: 'xl/_rels/workbook.xml.rels',
    contenido: `<?xml version="1.0"?><Relationships>${rutas.map((r, i) => `<Relationship Id="rId${i + 1}" Type="hoja" Target="${r}"/>`).join('')}</Relationships>`,
  });
  archivos.push({
    nombre: 'xl/sharedStrings.xml',
    contenido: `<?xml version="1.0"?><sst count="${compartidos.length}">${compartidos.map((t) => `<si><t>${escapar(t)}</t></si>`).join('')}</sst>`,
  });

  const zip = crearZip(archivos, comprimir);
  if (!adelante) return zip;
  const juntos = new Uint8Array(adelante.length + zip.length);
  juntos.set(adelante, 0);
  juntos.set(zip, adelante.length);
  return juntos;
}

/**
 * Un ZIP mínimo. Con `comprimir`, cada entrada va con deflate (método 8), que
 * es como las guarda Excel; sin, guardadas tal cual (método 0). Las dos formas
 * las tiene que leer el lector. `metodo` fuerza otro número, para probar que
 * uno desconocido se rechaza con un motivo.
 */
export function crearZip(entradas, comprimir = true, metodo = null) {
  const codificador = new TextEncoder();
  const locales = [];
  const central = [];
  let desplazamiento = 0;

  for (const entrada of entradas) {
    const nombre = codificador.encode(entrada.nombre);
    const crudo = typeof entrada.contenido === 'string' ? codificador.encode(entrada.contenido) : entrada.contenido;
    const datos = comprimir ? new Uint8Array(deflateRawSync(crudo)) : crudo;
    const elMetodo = metodo ?? (comprimir ? 8 : 0);

    const local = new Uint8Array(30 + nombre.length);
    const vl = new DataView(local.buffer);
    vl.setUint32(0, 0x04034b50, true);
    vl.setUint16(8, elMetodo, true);
    vl.setUint32(18, datos.length, true);
    vl.setUint32(22, crudo.length, true);
    vl.setUint16(26, nombre.length, true);
    local.set(nombre, 30);
    locales.push(local, datos);

    const indice = new Uint8Array(46 + nombre.length);
    const vi = new DataView(indice.buffer);
    vi.setUint32(0, 0x02014b50, true);
    vi.setUint16(10, elMetodo, true);
    vi.setUint32(20, datos.length, true);
    vi.setUint32(24, crudo.length, true);
    vi.setUint16(28, nombre.length, true);
    vi.setUint32(42, desplazamiento, true);
    indice.set(nombre, 46);
    central.push(indice);
    desplazamiento += local.length + datos.length;
  }

  const tamanoCentral = central.reduce((t, b) => t + b.length, 0);
  const cierre = new Uint8Array(22);
  const vc = new DataView(cierre.buffer);
  vc.setUint32(0, 0x06054b50, true);
  vc.setUint16(8, entradas.length, true);
  vc.setUint16(10, entradas.length, true);
  vc.setUint32(12, tamanoCentral, true);
  vc.setUint32(16, desplazamiento, true);

  const partes = [...locales, ...central, cierre];
  const total = partes.reduce((t, p) => t + p.length, 0);
  const juntos = new Uint8Array(total);
  let donde = 0;
  for (const p of partes) { juntos.set(p, donde); donde += p.length; }
  return juntos;
}

/** Una hoja ya leída, como la devuelve `leerLibro`, a partir de filas de celdas. */
export function hojaLeida({ nombre, filas }) {
  const mapa = new Map();
  filas.forEach((fila, r) => {
    const celdas = new Map();
    fila.forEach((v, c) => {
      if (v === undefined || v === null) return;
      const valor = typeof v === 'object' ? v.valor : v;
      if (valor !== null) celdas.set(LETRAS[c], valor);
    });
    if (celdas.size > 0) mapa.set(r + 1, celdas);
  });
  return { nombre, filas: mapa };
}
