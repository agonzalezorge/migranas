# Arquitectura

> Cómo está armado el código hoy. Las decisiones con su porqué están en
> `DECISIONES.md`; acá está el resultado. Se actualiza en el mismo cambio que
> modifica la estructura.

## La forma

```
src/
  plantilla.html   el HTML con dos huecos: estilos y guión
  estilos.css
  core/            lógica pura, sin navegador. Se prueba con node --test.
    fechas.js      fechas de calendario, día de la semana, sumar días
    texto.js       normalizar texto para comparar (RN-03)
    escala.js      la escala 0-5 y la recodificación de la escala vieja
    html.js        escapar texto para las pantallas
    modelo.js      qué se guarda, con qué forma, y las operaciones sobre eso
    lectura.js     revisar un estado guardado registro por registro (D-017)
    anotar.js      qué cambia con cada toque del formulario del día y de las tomas (D-018, D-020)
    respaldo.js    armar y leer el archivo del respaldo, y la previa (D-019)
    mes.js         las cuentas de un mes: cada día y el resumen (D-022)
    importar.js    del Excel viejo a días y tomas: filas, contraste, plan y escritura (D-023)
    tratamientos.js  qué cambia con cada toque de la pantalla de tratamientos, y cómo se listan (D-024)
    medicacion.js  el consumo de rescate por familia entre dos fechas, crónicos activos del mes (D-025, D-039)
    reglas.js      lo usado de cada familia contra sus reglas: día, 7 días, mes, horas (D-038)
    evolucion.js   un punto por mes, del primero anotado al de hoy, con las cuentas del mes (D-026)
    semana.js      el promedio de cada día de la semana, con sobre cuántos días (D-027)
    etiquetas.js   cada etiqueta cruzada con el dolor: los días con ella y los demás (D-028)
    comparar.js    el antes y el durante de un período de tratamiento, del mismo largo (D-029)
    rejilla.js     la rejilla: cada mes en columna, por día de la semana, con sus vacíos (D-030)
  datos/           lo que toca el navegador sin dibujar
    instalacion.js trabajador de servicio, manifiesto, almacenamiento permanente
    almacenamiento.js  la única puerta a localStorage: leer, guardar, apartar
    xml.js         un lector de XML mínimo, lo justo para un .xlsx (de Viajecor)
    zip.js         abrir un ZIP con DecompressionStream (de Viajecor, solo leer)
    libro.js       las hojas de un .xlsx, con sus celdas
  servicio.js      el trabajador de servicio (va solo en la versión publicada)
  ui/
    app.js         arranca la app y dibuja la pantalla
    pantallas/
      inicio.js    el armazón (encabezado, barra de abajo, qué pantalla va) y el formulario del día
      mensaje.js   un aviso, con "Deshacer" si corresponde; lo usan varias pantallas
      datos.js     la sección del respaldo, como texto
      importar.js  la sección para importar el Excel, con su previa
      tratamientos.js  los períodos de cada medicamento crónico, su antes y durante, y cargar uno
      mes.js       el calendario del mes, su resumen y su medicación
      evolucion.js los dos gráficos de la evolución, su lectura y la tabla (SVG como texto)
      semana.js    las siete barras del promedio por día de la semana
      etiquetas.js la tarjeta del cruce de etiquetas con el dolor
      rejilla.js   la tabla de la rejilla, un bloque por día de la semana
      instrucciones.js  "Cómo se usa": secciones plegables, como texto fijo
tools/
  build.mjs        concatena src/ en dist/migranas.html, con las guardias
  privacidad.mjs   guardia: cero red
  sintaxis.mjs     guardia: el guión se puede leer
  navegador.mjs    guardia: core/ no toca el navegador
  datos-reales.mjs comprobación: ningún dato real en el repositorio
  icono.mjs        dibuja el ícono (PNG armado a mano)
  manifiesto.mjs   el manifiesto de la app publicada
test/              node --test
  ayuda-xlsx.js    arma .xlsx inventados en memoria (la app nunca escribe uno)
dist/
  migranas.html    la app en un solo archivo (se commitea)
public/            lo que publica Vercel (NO se commitea; lo arma el build)
  index.html       la misma app, byte a byte
  sw.js, manifest.webmanifest, icono.png
vercel.json        cómo construye Vercel, y la política de seguridad
```

## Cómo se construye

`tools/build.mjs` lee los módulos **en el orden de la lista `MODULOS`**, les
saca `import` y `export`, y los pega dentro de una función en la plantilla. En
el camino, y antes de escribir nada, frena si:

1. un módulo importa otro que no está en la lista, o que está después;
2. dos módulos declaran el mismo nombre;
3. un archivo de `src/core/` usa `document`, `window`, `localStorage`, etc.;
4. el guión resultante no se puede leer;
5. el HTML resultante tiene cualquier forma de salir a internet.

La versión sale del archivo `VERSION` y queda en `__MIGRANAS_VERSION__`.

Después escribe `dist/migranas.html` y `public/`. Cada archivo se escribe a uno
temporal y se renombra, para que un test que lee en paralelo nunca vea un
archivo a medio escribir.

## Cómo se publica

Vercel está conectado al repositorio. Cada vez que algo llega a `main`, corre
`node tools/build.mjs` —con todas sus guardias: si una falla, no se publica y
queda la versión anterior— y sirve `public/` con las cabeceras de
`vercel.json`. Ver D-013 y `USO.md`.

## Por qué así

- **Un solo HTML**: se abre desde el disco del celular, sin servidor y sin
  instalar nada. Es lo que permite "cero red" sin esfuerzo.
- **Por qué hay que construir**: el navegador bloquea los módulos de
  JavaScript abiertos desde `file://`. Para tener el código partido en archivos
  y a la vez un solo archivo final, se pegan al construir.
- **`core/` sin navegador**: lo que calcula promedios se prueba con
  `node --test` sin simular un navegador. Los cálculos son lo que no puede
  mentir (RN-02), así que son lo que más tests tiene que tener.
- **Concatenar en vez de usar un empaquetador**: cero dependencias. El precio es
  que el constructor verifica a mano lo que un empaquetador verificaría: esas
  son las guardias.
- **`package.json` sin dependencias**: existe solo para decirle a Node que los
  `.js` son módulos (`"type": "module"`). No hace falta `npm install`.

## El modelo de datos

```js
{
  version: 3,
  dias: {
    '2026-12-10': { nivel: 0 },                               // nivel 0
    '2026-12-11': { nivel: 3,
                    horarios: [{ inicio: '09:15', fin: '13:45' }, { inicio: '20:00' }],
                    sintomas: ['…'], comentario: '…', etiquetas: ['…'] },
    '2026-06-15': { nivel: 3, nivelOriginal: 5 },              // escala vieja
    // una fecha que no está es un día sin anotar
  },
  tomas:        [{ id, fecha, hora: 'HH:MM' | null, medicamento, cantidad }],
  tratamientos: [{ id, medicamento, dosis, inicio, fin: fecha | null }],
  medicamentos: [{ nombre, tipo: 'rescate' | 'crónico',
                  familia: 'antiinflamatorios' | 'triptanes' | 'analgesicos' | null }],
  reglas:       { triptanes: { diasPorSemana, diasPorMes, porDia, horasEntreTomas } }, // todas opcionales
  sintomas:     ['…'],                 // el catálogo de botones (D-016)
  siguienteId:  n,
}
```
**La forma 2 (T-023)**: hasta la versión 1, un día tenía dos horas sueltas,
`horaInicio` y `horaFin`. Desde la 2 tiene `horarios`, una lista. La lectura
(`core/lectura.js`, `horariosDeLaVersion1`) convierte cada día viejo al leerlo
—del teléfono o de un respaldo—, y el par viejo pasa a ser el único horario.
La conversión vive en la lectura y no en un paso aparte: así hay un solo camino
por el que entra cualquier dato guardado.

**La forma 3 (T-024)**: cada medicamento tiene `familia` (las tres de
`FAMILIAS`, en `core/modelo.js`, o `null`; los crónicos siempre `null`). Uno
guardado antes no la trae y se lee como sin familia, salvo que su nombre sea el
de una familia. La versión sube aunque la conversión sea agregar un campo: una
app de la forma 2 no lo conoce, y al guardar lo borraría (D-037).

**La forma 4 (T-025)**: aparece `reglas`, por familia, y los medicamentos
pierden `maximoMensual`. Si lo guardado no trae `reglas`, la lectura arma la
`diasPorMes` de cada familia con los máximos viejos de sus medicamentos de
rescate, solo cuando hay uno solo distinto; si hay dos distintos, o el
medicamento no tiene familia, no inventa nada y lo dice en una incidencia
(D-038).

**La forma 5 (T-029)**: la regla `porSemana` (consumos en 7 días) se
reemplaza por `diasPorSemana` (días con consumo en 7 días). Una no se
convierte en la otra, así que la lectura de la forma 4 saca `porSemana` y deja
una incidencia con el número que tenía (D-042).


Las operaciones (`anotarDia`, `agregarToma`, `cambiarDosis`, …) reciben un
estado y devuelven `{ ok: true, estado }` con uno nuevo, o
`{ ok: false, errores }`. Nunca modifican el que reciben. Ver D-015.

