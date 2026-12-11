// Leer un ZIP — la mitad de abajo de un `.xlsx` (T-009, CU-12).
//
// Un `.xlsx` es un ZIP con archivos XML adentro. Para leerlo hace falta abrir el
// ZIP, y el navegador no trae ninguna función para eso: trae
// `DecompressionStream` para descomprimir, pero recorrer el contenedor es
// cuenta propia. Traído de Viajecor, donde ya leyó planillas reales, sin la
// parte de escribir: acá nunca se arma un `.xlsx`, y código que nadie llama es
// código que nadie prueba.
//
// Son unas cien líneas y no cambian nunca: el formato ZIP está congelado desde
// 1989. Es menos código que la línea de `<script src>` que haría falta para
// traer una librería, y esa línea rompería la regla 1 (cero red).
//
// La descompresión la hace `DecompressionStream('deflate-raw')`, que también
// está en Node: el lector se prueba con `node --test`, sin abrir un navegador.
//
// **Se lee de atrás para adelante**, que es como se lee un ZIP: al final del
// archivo hay un índice que dice dónde empieza cada entrada. Recorrerlo desde el
// principio también "funciona", y es lo que hace que un ZIP con algo pegado
// adelante se lea mal.

/** La firma del cierre: "PK\5\6". Marca el final del índice. */
const FIRMA_CIERRE = 0x06054b50;
const FIRMA_ENTRADA = 0x02014b50;

/**
 * Abre un ZIP y devuelve sus entradas como texto: `Map` de nombre a contenido.
 *
 * Es asíncrona porque descomprimir lo es. **Nunca tira por un archivo mal
 * formado**: devuelve `{ error }` con el motivo, porque quien la llama es alguien
 * eligiendo un archivo de su teléfono y puede haber elegido cualquier cosa.
 */
export async function leerZip(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 22) {
    return { error: 'El archivo está vacío o es demasiado chico para ser un .xlsx.' };
  }

  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const cierre = buscarCierre(vista, bytes.length);
  if (cierre === -1) {
    return {
      error: 'Este archivo no es un .xlsx: no tiene la estructura de un archivo comprimido. ' +
        '¿Puede ser que sea un .xls viejo, o un archivo de otro programa?',
    };
  }

  const cuantas = vista.getUint16(cierre + 10, true);
  const tamanoCentral = vista.getUint32(cierre + 12, true);
  const inicioCentral = vista.getUint32(cierre + 16, true);

  // Los desplazamientos que guarda un ZIP son desde el principio **del ZIP**, no
  // del archivo. Si hay algo pegado adelante —un ejecutable autoextraíble, o
  // basura—, todos quedan corridos por ese tanto. La diferencia entre dónde
  // debería empezar el índice y dónde empieza de verdad es exactamente ese
  // corrimiento, y se lo suma a todo.
  const corrimiento = (cierre - tamanoCentral) - inicioCentral;
  let donde = inicioCentral + corrimiento;
  const entradas = new Map();

  for (let i = 0; i < cuantas; i += 1) {
    if (donde + 46 > bytes.length || vista.getUint32(donde, true) !== FIRMA_ENTRADA) {
      return { error: 'El archivo está incompleto o dañado: su índice interno no cierra.' };
    }

    const metodo = vista.getUint16(donde + 10, true);
    const comprimido = vista.getUint32(donde + 20, true);
    const largoNombre = vista.getUint16(donde + 28, true);
    const largoExtra = vista.getUint16(donde + 30, true);
    const largoComentario = vista.getUint16(donde + 32, true);
    const local = vista.getUint32(donde + 42, true) + corrimiento;
    const nombre = new TextDecoder().decode(bytes.subarray(donde + 46, donde + 46 + largoNombre));

    // Los tamaños del encabezado local pueden mentir (hay programas que los
    // dejan en cero y los ponen después de los datos), así que los que valen son
    // los del índice. Del encabezado local solo se usa dónde empiezan los datos.
    // Un desplazamiento que cae fuera del archivo es un archivo cortado o
    // dañado. Sin esta guarda, leer ahí no devuelve un error: lo tira, y esta
    // función promete no tirar nunca.
    if (local < 0 || local + 30 > bytes.length) {
      return { error: 'El archivo está incompleto o dañado: una de sus partes apunta afuera del archivo.' };
    }
    const largoNombreLocal = vista.getUint16(local + 26, true);
    const largoExtraLocal = vista.getUint16(local + 28, true);
    const empiezan = local + 30 + largoNombreLocal + largoExtraLocal;
    // `subarray` no se queja si se pide de más: devuelve lo que hay. Un archivo
    // cortado se leería entonces a medias y en silencio, y no es lo mismo.
    if (empiezan + comprimido > bytes.length) {
      return { error: `El archivo está incompleto: "${nombre}" termina después del final del archivo.` };
    }
    const datos = bytes.subarray(empiezan, empiezan + comprimido);

    try {
      entradas.set(nombre, await descomprimir(datos, metodo));
    } catch (error) {
      return { error: `No se pudo leer "${nombre}" de adentro del archivo: ${error.message}` };
    }

    donde += 46 + largoNombre + largoExtra + largoComentario;
  }

  return { entradas };
}

/**
 * Busca el cierre desde el final.
 *
 * No se busca la firma desde el principio: un ZIP puede tener datos adelante
 * —hay instaladores que son un ejecutable con un ZIP pegado atrás— y la primera
 * coincidencia sería basura. Se retrocede hasta 64 kB, que es lo máximo que
 * puede ocupar el comentario final del formato.
 */
function buscarCierre(vista, largo) {
  const hasta = Math.max(0, largo - 22 - 0xffff);
  for (let i = largo - 22; i >= hasta; i -= 1) {
    if (vista.getUint32(i, true) === FIRMA_CIERRE) return i;
  }
  return -1;
}

/** Descomprime una entrada según su método. Solo los dos que existen de verdad. */
async function descomprimir(datos, metodo) {
  if (metodo === 0) return new TextDecoder().decode(datos);  // guardada tal cual
  if (metodo !== 8) throw new Error(`está comprimida de una forma que no se conoce (método ${metodo})`);

  const flujo = new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(flujo).text();
}
