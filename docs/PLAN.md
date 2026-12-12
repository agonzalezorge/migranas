# Plan — Migrañas

> Qué hay que hacer, en qué orden y por qué ese orden. Sin instrucción específica
> del usuario, este archivo manda.

## Dónde estamos

**2026-12-11** — Excel leído y contado; las cinco dudas de la importación,
respondidas por el usuario (ver `DECISIONES.md`, D-001 a D-006). Documentos
escritos.

**2026-12-11 · v0.1.0** — T-001 hecha: build, guardias y un HTML que abre.
44 tests, ronda de mutaciones limpia, recorrido en el navegador a 390×900 en
claro y oscuro.

**2026-12-11 · v0.2.0** — T-018 hecha: la app queda lista para publicarse en
Vercel, abre sin conexión y se puede agregar a la pantalla de inicio. Falta que
el usuario cree el proyecto en Vercel (pasos en `docs/USO.md`).

**2026-12-11** — Publicada en `https://migranas-three.vercel.app/` y comprobada
con las cabeceras reales. Desde ahora el agente sube a `main` (D-014).

**2026-12-11 · v0.3.0** — T-002 hecha: `core/modelo.js`, `core/escala.js` y
`core/texto.js`, 123 tests, ronda de mutaciones limpia.

**2026-12-11 · v0.4.0** — El modelo suma las horas del dolor, los síntomas
como catálogo de botones y la cantidad como consumos (D-016).

**2026-12-11 · v0.5.0** — T-003 hecha: la app lee lo guardado en el teléfono,
registro por registro, y lo que no entiende lo deja afuera **con aviso** y con
una copia apartada sin tocar (D-017). 189 tests, ronda de mutaciones limpia,
recorrido con datos rotos, de una versión futura y con el almacenamiento
bloqueado.

**2026-12-11 · v0.6.0** — T-004 hecha: la app abre en hoy y se anota el nivel
en un toque; debajo, horas y síntomas como botones. Los días anteriores se
anotan con el mismo formulario, y los que faltan se listan para saltar a ellos
(D-018). 227 tests, ronda de mutaciones limpia, recorrido con guardado que
falla y con la medianoche pasando con la app abierta.

**2026-12-11 · v0.7.0** — T-005 hecha: bajar el respaldo, cargarlo con previa
de lo que se perdería, y bajar las copias apartadas (D-019). La sección dice
lo que contestó el navegador sobre conservar los datos. 263 tests, ronda de
mutaciones limpia, recorrido con las cabeceras de Vercel.

**2026-12-11 · v0.8.0** — T-006 hecha: tomas de rescate en la pantalla del
día, con hora puesta en la de ahora (solo hoy), cantidad, y un toque en el
medicamento para anotarla; se pueden quitar (D-020). 286 tests, ronda de
mutaciones limpia.

**2026-12-11 · v0.9.0** — T-007 hecha: borrar lo anotado de un día, y
"Deshacer" junto a cada aviso de algo que se sacó (D-021). 296 tests, ronda
de mutaciones limpia, recorrido con deshacer que falla por falta de espacio.


**2026-12-11 · v0.10.0** — T-008 hecha: pestañas "El día" y "El mes"; el
mes es un calendario con la rampa del dolor, con marca en los días con
medicación, y un resumen cuyo promedio dice sobre cuántos días se calculó y
cuántos faltan (D-022). El bloque de medicación por medicamento queda para
T-011, con el máximo mensual. 318 tests, ronda de mutaciones limpia,
recorrido a 390 y a 320 px. **Lo próximo es T-009** (importar el Excel): con
el calendario hecho, los siete meses viejos ya se pueden ver.

**2026-12-11 · v0.11.0** — T-009 hecha: importar el Excel con previa (rango,
tabla de la recodificación con sus conteos, tomas por categoría, filas
descartadas con su motivo, contraste con el pie de cada hoja), sin tocar lo
que ya está en la app (D-023). Lector de `.xlsx` traído de Viajecor, sin la
parte de escribir; ahora no tira con un archivo dañado (L-020). El mes y el
día dicen cuándo un nivel viene de la escala vieja (RN-08). Probado con el
archivo real **en este entorno, sin guardar nada**: todas las hojas se leen y
coinciden con su resumen. 399 tests, ronda de mutaciones limpia, recorrido a
390 y 320 px. **Lo próximo es T-010** (tratamientos crónicos por período).

**2026-12-11 · v0.12.0** — T-010 hecha: pestaña "Tratamientos" con los
períodos de cada medicamento crónico, agregar uno, cambiar la dosis (cierra
el anterior), terminarlo o reabrirlo, y quitarlo con deshacer (D-024). Al pie,
los comentarios del registro, para cargar los períodos mirando lo que se
anotaba en el Excel (D-006). 429 tests, ronda de mutaciones limpia, recorrido
a 390 y 320 px. **Lo próximo es T-011** (la medicación del mes, con el máximo
mensual).

**2026-12-11 · v0.13.0** — T-011 hecha: la tarjeta "Medicación" del mes, con
días y consumos de cada medicamento de rescate, el máximo mensual que fija el
usuario (`2/10`, sin color ni aviso al llegar) y los crónicos activos ese mes
(D-025). La paleta de Viajecor no se trajo: acá cada número va con su nombre
escrito, y el color no agrega nada. 447 tests, ronda de mutaciones limpia,
recorrido a 390 y 320 px. **Lo próximo es T-012** (la evolución mes a mes).

**2026-12-11 · v0.14.0** — T-012 hecha: pestaña "Evolución" con el promedio y
los días con dolor de cada mes, en dos gráficos alineados; tocar un mes dice
sus números y lleva a su calendario; tabla plegada con todo (D-026). El mes en
curso va hueco y con el tramo punteado (L-025). Las pestañas pasaron a "Día",
"Mes", "Evolución" y "Tratamientos" para entrar en 320 px. 469 tests, ronda de
mutaciones limpia, recorrido a 390 y 320 px. **Lo próximo es T-013** (el
promedio por día de la semana).

**2026-12-11 · v0.15.0** — T-013 hecha: siete barras con el promedio de cada
día de la semana, sobre todo el registro, cada una con sobre cuántos días se
calculó (D-027). Va en "Evolución", debajo de los gráficos. 482 tests, ronda
de mutaciones limpia, recorrido a 390 y 320 px (L-026). **Lo próximo es
T-014** (comentarios y etiquetas del día).

**2026-12-11 · v0.16.0** — T-014 hecha: comentario y etiquetas en el detalle
del día; las etiquetas con un catálogo, como los síntomas, que un respaldo
viejo reconstruye desde sus días. En "Evolución", el cruce de cada etiqueta
con el dolor (D-028). Arreglado de paso un toque que se perdía al salir de un
campo —comentario u horas— tocando otro botón (L-027). 502 tests, ronda de
mutaciones limpia, todos los recorridos anteriores de nuevo. **Lo próximo es
T-015** (¿este tratamiento cambió algo?).

**2026-12-11 · v0.17.0** — T-015 hecha: debajo de cada período de
tratamiento, el dolor antes y durante, sobre ventanas del mismo largo, con los
días anotados de cada lado y la aclaración de que no prueba causalidad
(D-029). 511 tests, ronda de mutaciones limpia, recorrido a 390 y 320 px.
**Lo próximo es T-016** (la rejilla por día de la semana).

**2026-12-11 · v0.18.0** — T-016 hecha: la rejilla en "Evolución", un mes por
columna y siete bloques de lunes a domingo, con la rampa y el número en cada
celda, los vacíos distinguibles y el promedio al pie de cada bloque (D-030).
La tabla recuerda hasta dónde se deslizó cuando la pantalla se redibuja
(L-029). 526 tests, ronda de mutaciones limpia, recorrido a 390 y 320 px.
**Lo próximo es T-017** (las instrucciones de la app).

**2026-12-11 · v0.19.0** — T-017 hecha: la pantalla "Cómo se usa", con un
botón en el encabezado y una invitación en la pestaña Día mientras no haya
nada anotado (D-031). Un test ata cada botón que nombran a su rótulo en la app
(L-030). 531 tests, ronda de mutaciones limpia, recorrido a 390 y 320 px.
**Con esto están hechas todas las tareas del plan.** Lo que sigue lo decide el
usuario.

**2026-12-12** — Segunda tanda de pedidos del usuario, ordenada en T-019 a
T-026 (ver "La segunda tanda", abajo). Las dudas de producto, respondidas por
el usuario el mismo día (D-032).

**2026-12-12 · v0.19.1** — T-019 hecha: en el celular, elegir el Excel **o un
respaldo** no hacía nada. El selector de archivos manda la app a segundo
plano, y al volver un redibujo reemplazaba el campo antes de que llegara la
elección (L-031). Reproducido con un recorrido que simula al teléfono, y
arreglado. **Lo próximo es T-020** (la barra de abajo).

**2026-12-12 · v0.20.0** — T-020 hecha: barra fija abajo con Día, Resumen
(Mes y Evolución), Tratamientos y Datos (respaldo, Excel y cómo se usa)
(D-033). El recorrido encontró un nombre de clase repetido en el CSS (L-032).
532 tests, recorrido a 390 y 320 px. **Lo próximo es T-021** (los colores).

**2026-12-12 · v0.21.0** — T-021 hecha: la rampa pasa a semáforo, de verde
fuerte a rojo fuerte, con la tinta de cada número elegida por contraste. Un
test nuevo mide el contraste sobre el CSS (PRODUCTO §8). 535 tests.
**Lo próximo es T-022** (fuera "sin dolor"; menos de 3, 3 y más de 3).

**2026-12-12 · v0.21.1** — Los pasos del semáforo, como los pidió el usuario
(D-034): tres verdes, amarillo, naranja y rojo.

**2026-12-12 · v0.22.0** — T-022 hecha: las cuentas pasan a tres grupos
(menos de 3, 3, más de 3) en el mes, la evolución y el antes y durante; el 0
se sigue anotando, sin el rótulo "sin dolor" (RN-11). El segundo gráfico de la
evolución pasa a ser "días con más de 3". De paso, arreglado que las etiquetas
del eje se pisaran con seis meses (L-033). 536 tests, ronda de mutaciones
limpia, recorrido a 390 y 320 px.

**2026-12-12 · v0.23.0** — T-023 hecha: un día puede tener varios horarios de
dolor. Cambia la forma de los datos (versión 2): las dos horas sueltas pasan a
ser una lista, y lo guardado y los respaldos viejos se convierten al leerlos,
sin perder nada (D-036). 552 tests, ronda de mutaciones limpia (una
equivalente, explicada en D-036), recorrido a 390 y 320 px con datos de la
forma 1.

**2026-12-12 · v0.24.0** — T-024 hecha: cada medicamento de rescate va en una
familia (antiinflamatorios, triptanes, analgésicos u otros; RN-12), que se elige
en Tratamientos. El Excel pone cada columna en la suya, y lo guardado antes
toma la familia cuando el nombre es el de una (D-037). La forma de los datos
sube a la 3. 570 tests, ronda de mutaciones limpia, recorrido a 390 y 320 px.
**Lo próximo es T-025** (las reglas de cada familia).

**2026-12-12 · v0.25.0** — T-025 hecha: cada familia tiene sus reglas (por día,
en 7 días, horas entre tomas, días por mes; RN-13), que se fijan en
Tratamientos, y el Día de hoy muestra cuánto queda de cada una. El máximo de
días por mes deja de ser de cada medicamento: la forma de los datos sube a la 4
y el máximo viejo pasa a la familia cuando no hay dudas (D-038). 590 tests,
ronda de mutaciones limpia, recorrido a 390 y 320 px con datos de la forma 3.
**Lo próximo es T-026** (el consumo por familia en Día, Mes y Evolución).

**2026-12-12 · v0.26.0** — T-026 hecha: el consumo de rescate se cuenta por
familia en el Día, en el Mes (con `días/máximo` de la familia) y en la
Evolución, que suma un tercer gráfico, días con medicación de rescate, y el
consumo de cada familia en la lectura y la tabla (D-039). 595 tests, ronda de
mutaciones limpia, recorrido a 390 y 320 px. **Con esto queda hecha la
segunda tanda** (T-019 a T-026).

**2026-12-12 · v0.27.0** — T-027 hecha, pedida por el usuario al probar la
v0.26.0: no había cómo ingresar una marca sin anotar una toma. Ahora cada
familia tiene "Agregar una marca" en Tratamientos (D-040). 600 tests, ronda de
mutaciones limpia, recorrido a 390 y 320 px.

**2026-12-12 · v0.28.0** — T-028 hecha, pedida por el usuario: lo que queda
de los últimos 7 días y del mes, en el Día y en el Mes, con el tope de
consumos del mes sacado de la regla de 7 días × 4,5; y en las etiquetas, el
día siguiente además de los días con la etiqueta y los demás (D-041). 609
tests, ronda de mutaciones limpia, recorrido a 390 y 320 px.

**2026-12-12 · v0.29.0** — T-029 hecha, pedida por el usuario: las reglas
pasan a ser días con consumo en 7 días, días con consumo por mes, consumos por
día y horas entre tomas; la de consumos en 7 días y el tope del mes × 4,5 se
van. Arriba del Día de hoy, los días de rescate disponibles en grande. La
forma de los datos sube a la 5 (D-042). 610 tests, ronda de mutaciones limpia,
recorrido a 390 y 320 px con datos de la forma 4.

**2026-12-12 · v0.30.0** — T-030 hecha, pedida por el usuario: no se podían
editar las marcas de rescate ya agregadas. Ahora cada una tiene "Editar" en
Tratamientos: cambiar el nombre (también en sus tomas; al de otra marca, las
junta) y quitarla de la lista si no tiene tomas (D-043). 618 tests, ronda de
mutaciones limpia, recorrido a 390 y 320 px.

**2026-12-12 · v0.30.1** — T-031 hecha, pedida por el usuario: el cruce de
etiquetas cuenta solo desde el primer día con alguna etiqueta; los días de
antes (los del Excel) no entran en ningún grupo (D-044). 621 tests, ronda de
mutaciones limpia, recorrido a 390 y 320 px.

**2026-12-12 · v0.31.0** — T-032 hecha, pedida por el usuario: en el mes, cada
familia de rescate con tomas tiene su calendario, con los días pintados en una
escala de azules según los consumos (D-045). 627 tests, ronda de mutaciones
(quedan dos mutaciones equivalentes, explicadas en D-045), recorrido a 390 y
320 px, claro y oscuro.

**2026-12-12 · v0.31.1** — T-033 hecha, pedida por el usuario: en el Día, los
medicamentos que se llaman como una familia ya no son botones; solo las
marcas (D-046).

**2026-12-12 · v0.31.2** — T-034 hecha, pedida por el usuario: en el
calendario del mes, los días con rescate llevan una trama de diagonales
cruzadas en vez del circulito (D-047). 630 tests, ronda de mutaciones limpia,
recorrido a 390 y 320 px, claro y oscuro.

## El orden, y su motivo

Primero lo que hace que los datos existan y no se pierdan (T-001 a T-005).
Después lo que los explica (T-006 en adelante). Un gráfico lindo sobre datos que
se pierden al recargar no sirve de nada.

| # | Tarea | Estado | Depende de |
|---|---|---|---|
| T-000 | Leer el Excel, resolver dudas, escribir los documentos | **Hecha** | — |
| T-001 | El esqueleto: build, tests, guardia de red, un HTML que abre | **Hecha** (v0.1.0) | — |
| T-018 | Publicar en Vercel, abrir sin conexión, ícono | **Hecha** (v0.2.0) | T-001 |
| T-002 | El modelo de datos y sus validaciones (`core/modelo.js`) | **Hecha** (v0.3.0) | T-001 |
| T-003 | Guardar y leer del dispositivo, con migración e incidencias | **Hecha** (v0.5.0) | T-002 |
| T-004 | **CU-01**: anotar el dolor del día, en un toque | **Hecha** (v0.6.0) | T-003 |
| T-005 | **CU-11**: bajar un respaldo y volver a cargarlo | **Hecha** (v0.7.0) | T-003 |
| T-006 | **CU-02**: tomas de rescate | **Hecha** (v0.8.0) | T-004 |
| T-007 | **CU-13**: corregir y borrar, con deshacer | **Hecha** (v0.9.0) | T-004 |
| T-008 | **CU-05**: el mes, con calendario | **Hecha** (v0.10.0) | T-004 |
| T-009 | **CU-12**: importar el Excel, con previa y recodificación | **Hecha** (v0.11.0) | T-005 |
| T-010 | **CU-03**: tratamientos crónicos por período | **Hecha** (v0.12.0) | T-006 |
| T-011 | **CU-08**: la medicación del mes, por medicamento | **Hecha** (v0.13.0) | T-006, T-010 |
| T-012 | **CU-06**: evolución mes a mes | **Hecha** (v0.14.0) | T-008 |
| T-013 | **CU-07**: promedio por día de la semana | **Hecha** (v0.15.0) | T-008 |
| T-014 | **CU-04** y **CU-10**: comentarios y etiquetas | **Hecha** (v0.16.0) | T-004 |
| T-015 | **CU-09**: ¿este tratamiento cambió algo? | **Hecha** (v0.17.0) | T-010, T-012 |
| T-016 | **CU-15**: la rejilla por día de la semana | **Hecha** (v0.18.0) | T-012, T-013 |
| T-017 | **CU-14**: instrucciones de la app | **Hecha** (v0.19.0) | T-011 |
| T-019 | Arreglo: elegir un archivo en el celular no hacía nada | **Hecha** (v0.19.1) | — |
| T-020 | La barra de abajo: Día, Resumen, Tratamientos, Datos | **Hecha** (v0.20.0) | — |
| T-021 | Los colores del dolor, de semáforo | **Hecha** (v0.21.0) | — |
| T-022 | Fuera "sin dolor" de las cuentas; menos de 3, 3 y más de 3 | **Hecha** (v0.22.0) | T-020 |
| T-023 | Varios horarios de dolor en un mismo día | **Hecha** (v0.23.0) | — |
| T-024 | Familias de rescate, y marcas dentro de una familia | **Hecha** (v0.24.0) | — |
| T-025 | Las reglas de cada familia, y lo disponible ahora en el Día | **Hecha** (v0.25.0) | T-020, T-024 |
| T-026 | El consumo de rescate en el Día, el Mes y la Evolución | **Hecha** (v0.26.0) | T-024, T-025 |
| T-027 | Agregar una marca desde Tratamientos | **Hecha** (v0.27.0) | T-024 |
| T-028 | Lo que queda en 7 días y en el mes, en Día y Mes; el día siguiente de cada etiqueta | **Hecha** (v0.28.0) | T-025, T-014 |
| T-029 | Reglas de días (en 7 y por mes), y los días disponibles arriba del Día | **Hecha** (v0.29.0) | T-028 |
| T-030 | Editar una marca de rescate en Tratamientos: nombre y quitarla | **Hecha** (v0.30.0) | T-027 |
| T-031 | Las etiquetas se cruzan desde el primer día con alguna | **Hecha** (v0.30.1) | T-028 |
| T-032 | En el mes, el calendario de consumos de cada familia, en azules | **Hecha** (v0.31.0) | T-026 |
| T-033 | En el Día, solo las marcas: sin la familia sola como botón | **Hecha** (v0.31.1) | T-027 |
| T-034 | En el mes, la medicación de rescate como trama cruzada | **Hecha** (v0.31.2) | T-021 |

## La segunda tanda (2026-12-12)

El orden, y su motivo:

1. **T-019 primero, porque es un error**: la importación del Excel no anda en
   el celular, y es por donde entran los datos viejos. Un arreglo no espera
   detrás de funciones nuevas.
2. **T-020, la estructura, antes que lo nuevo**: casi todo lo que sigue agrega
   cosas a pantallas (Resumen, Datos). Construirlas en la estructura vieja y
   después mudarlas es hacer el trabajo dos veces.
3. **T-021, los colores**: cambia una sola cosa —la rampa— y se ve en todas las
   pantallas. Conviene tenerla antes de mirar las demás tareas en el navegador.
4. **T-022, las cuentas por umbral**: cambia qué se cuenta en el mes, la
   evolución, el día de la semana, las etiquetas y el antes y durante. Va antes
   de agregar indicadores nuevos para que esos ya nazcan con la regla nueva.
5. **T-023, varios horarios**: cambia el modelo de datos de un día. Necesita
   migrar lo guardado (`horaInicio`/`horaFin` → lista de horarios), con su
   prueba de que un respaldo viejo se sigue leyendo.
6. **T-024 a T-026, la medicación**, en el orden en que se apoyan: primero las
   familias (sin ellas no hay a qué ponerle reglas), después las reglas y lo
   disponible en el Día, al final los consumos en los resúmenes.

Lo que respondió el usuario (D-032):

- **Excel en el celular**: lo elige y no pasa nada.
- **El umbral de 3**: tres grupos (menos de 3, exactamente 3, más de 3).
- **El 0 se sigue pudiendo anotar**; lo que desaparece son "días sin dolor" y
  "días con dolor" de todas las cuentas.
- **Varios horarios**: un nivel por día, con uno o más rangos de horas.
- **Las reglas de rescate son por familia**: todas las marcas de triptán
  suman para el mismo límite.
- **"Por semana" son los últimos 7 días**, una ventana que se corre.
- **El máximo de días por mes queda**, junto con los nuevos (consumos por día,
  por 7 días, horas entre tomas), y pasa a cargarse en Tratamientos.
- **Colores de semáforo puro**, de verde fuerte (0) a rojo fuerte (5), a
  sabiendas de que cuida menos el daltonismo. Cada celda sigue llevando su
  número.

### T-001 · El esqueleto

Lo mismo que en Viajecor y por el mismo motivo: `src/` partido en módulos,
`tools/build.mjs` que los concatena en `dist/migranas.html`, y **las guardias
desde el primer día**:

- **Privacidad**: ninguna URL, ningún `fetch`, ningún recurso externo en el
  resultado. Es la regla 1 y es la única que, si se rompe, no se puede arreglar
  "después".
- **Sintaxis**: que el archivo generado al menos se pueda leer.
- **Módulos**: que no haya dos exports con el mismo nombre y que todo lo que se
  importe esté en la lista del constructor.

Que esto esté antes que cualquier función es deliberado: una guardia que se
agrega el día 40 encuentra 40 días de errores ya repartidos.

**Qué traer de Viajecor** (`agonzalezorge/viajecor`, sin dependencias, archivos
sueltos que se copian y andan). Para leerlo, este chat tiene que agregar ese
repositorio a la sesión; hoy solo ve `migranas`.

| Archivo | Para qué | Cuándo |
|---|---|---|
| `tools/build.mjs` | El constructor | T-001 |
| `tools/privacidad.mjs` | Guardia de cero red | T-001 |
| `tools/sintaxis.mjs` | Guardia de sintaxis | T-001 |
| `src/core/formato.js` | Fechas y números en español | T-002 |
| `src/datos/almacenamiento.js` | **El patrón** de leer con validación e incidencias, no el contenido | T-003 |
| `src/datos/exportar.js` / `importar.js` | Respaldo JSON con previa | T-005 |
| `src/estilos.css` | Base móvil con modo oscuro | T-004 |
| `src/datos/zip.js` + `xml.js` + `xlsx.js` | Lector de Excel propio (≈1.000 líneas) | T-009 |
| `src/core/paleta.js` | Colores categóricos — para medicamentos, **no** para el dolor | No hizo falta todavía (D-025, D-026) |
| `src/ui/pantallas/series.js` + `src/ui/series-interaccion.js` | Gráfico de líneas recorrible | No se trajo: se escribió uno más chico, sin zoom (D-026) |

**No traer** nada de dinero: `dinero.js`, `cambio.js`, `monedas.js`,
`rubros.js`, `viajes.js`, `base.js`. Arrastrarlos es arrastrar conceptos que acá
no existen.

**Agregar en T-001** una guardia propia de este repositorio: que no haya ningún
`.xlsx` ni respaldo `.json` versionado (RN-09).

**Cómo quedó** (2026-12-11): se trajeron `build.mjs`, `privacidad.mjs` y
`sintaxis.mjs`, sin lo que en Viajecor es de la versión publicada en la web. Se
agregaron dos guardias propias: `navegador.mjs` (regla 2, `core/` sin navegador)
y `datos-reales.mjs` (RN-09). `formato.js` y `estilos.css` no se copiaron
enteros: de `formato.js` solo hacían falta las fechas, y se escribieron en
`core/fechas.js` sin la parte de dinero; de los estilos, solo la base.

### T-018 · Publicar en Vercel — **Hecha** (2026-12-11)

Pedido por el usuario: actualizar la app sin volver a bajar un archivo, como en
Viajecor. Se trajo lo de Viajecor (ADR-043 a 045 allá): el build escribe además
`public/` con la app, el trabajador de servicio, el manifiesto y el ícono, y
`vercel.json` fija cómo se construye y la política de seguridad. Ver D-013.

Lo que queda para otras tareas:

- **T-005** tiene que mostrar si el navegador aceptó no borrar los datos
  (`pedirPersistencia` ya lo pregunta y devuelve `sí`, `no` o `no se sabe`), y
  decir con todas las letras que el respaldo es la única red de seguridad.

### T-002 · El modelo de datos — **Hecha** (2026-12-11)

Lo que este modelo tiene que poder decir, y que se decidió antes de escribirlo:

- Un día **sin anotar** es la ausencia del registro; nunca se crea un día con `0`
  por defecto (RN-02). Test obligatorio para esto.
- Una toma **sin hora** es válida (RN-10).
- Un tratamiento es un período **por dosis** (CU-03).
- La recodificación es por **fecha** (mayo a noviembre), no por valor (RN-08).

**Cómo quedó**: ver D-015. Las horas del dolor, los síntomas y la cantidad de
las tomas se agregaron con las respuestas del usuario (D-016, v0.4.0).

### T-004 · Anotar el dolor del día

**El caso que define la app.** Abrir y anotar en un toque, con el pulgar, un día
que duele. Si esto sale mal, no importa lo bueno que sea el resto.

Lo que hay que cuidar: que el día de hoy esté puesto, que se vea de entrada si ya
anotaste, y que anotar un día viejo no sea una pantalla aparte sino el mismo
formulario con otra fecha.

### T-016 · La rejilla

Va al final a propósito: es la vista que más datos cruza, y hasta que la
importación (T-009) no haya entrado los siete meses viejos, se vería casi vacía y
no se podría juzgar si la alineación elegida sirve.

Cuidar las tres cosas de CU-15: los tres vacíos distinguibles, la rampa de §8 con
el número en cada celda, y que la tabla se deslice sin ensanchar la página.

### T-009 · Importar el Excel — **Hecha** (2026-12-11)

Riesgo real: es la única carga masiva del proyecto y **recodifica** datos. Por eso
va después del respaldo (T-005), no antes: si la importación sale mal, el usuario
tiene que poder volver a un estado bueno.

Pasos obligatorios: leer el archivo, **mostrar la previa con los números**,
confirmar, y recién ahí escribir.

En detalle (el formato del archivo está en PRODUCTO §10):

1. **Leer y contar, sin escribir nada.** Días por nivel, antes y después de
   recodificar; tomas por categoría; filas descartadas y por qué.
2. **Las fechas son el campo que más se rompe.** Se arman con hoja + día + 2026 y
   se verifican contra el día de la semana escrito; una fila que no coincide se
   rechaza con su nombre, no se adivina.
3. **Los blancos no son ceros** (RN-02).
4. **La recodificación se muestra con la tabla a la vista**, y solo afecta mayo a
   noviembre.
5. **Contrastar con las filas de resumen del propio Excel**: días y consumos por
   categoría, hoja por hoja. Si no coinciden, se dice antes de confirmar (L-008).
6. **Una fila ilegible no detiene la importación**: se descarta, se cuenta y se
   dice cuál y por qué.
7. **Se hace una sola vez**, después de que el respaldo (T-005) funcione.
8. Los tests del importador usan un `.xlsx` **inventado**, armado por el propio
   test o guardado como fixture sintético; nunca el archivo real (RN-09).

**Cómo quedó**: los ocho pasos, más lo que decidió el agente en D-023 (lo que
ya está en la app no se toca; una toma por unidad; la fecha de la conversión
queda guardada). El `.xlsx` de los tests lo arma `test/ayuda-xlsx.js` en
memoria. El paso 7 ("una sola vez") no se impone con un bloqueo: volver a
importar el mismo archivo no agrega nada, porque todo ya está, y la previa lo
dice.
