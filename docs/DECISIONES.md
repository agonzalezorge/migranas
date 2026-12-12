# Decisiones

> Se agregan al final. Una decisión entra acá cuando no es obvia: qué se eligió,
> qué se descartó y por qué. Quien la tomó, entre paréntesis.

## D-001 · La escala es 1 a 5 con 0 = sin dolor, y sin anotar no es 0 (usuario)

Ver RN-01 y RN-02. Descartado: guardar el día sin anotar como `null` dentro de
un registro. Sin anotar es **no tener registro**, para que no haya un tercer
valor que algún cálculo trate como cero por accidente.

## D-002 · Mayo a noviembre se recodifican; diciembre no (usuario, 2026-12-11)

Tabla `1→1, 2-3→2, 4-5→3, 6-7→4, 8-10→5`. Diciembre ya está en 1-5 aunque su
encabezado diga 1-10. La regla es **por fecha**: los valores de diciembre caben
en las dos escalas, así que no se puede decidir mirándolos. Ver RN-08.

## D-003 · El 1 viejo es dolor leve y pasa a 1, no a 0 (usuario, 2026-12-11)

El registro viejo no tiene ningún 0. La importación no crea días sin dolor que
no estaban anotados como tales.

## D-004 · Las tomas del Excel entran sin hora, una por unidad (usuario, 2026-12-11)

Cada columna de medicación es un medicamento del catálogo con el nombre de la
categoría; un `2` en la celda son dos tomas ese día. **Sin hora**: se descartó
ponerles una hora fija (mediodía, 00:00) porque sería un dato falso que después
no se distingue de uno real. Las tomas nuevas sí llevan hora. Ver RN-10.

## D-005 · Un cambio de dosis es un período nuevo (usuario, 2026-12-11)

Descartado: un período por medicamento con la dosis como texto. Con eso CU-09 no
puede comparar antes y después de una subida de dosis. Ver CU-03.

## D-006 · Los tratamientos de los comentarios se cargan a mano (agente, 2026-12-11)

Los comentarios del Excel tienen los tratamientos en texto abreviado y libre. Se
descartó interpretarlos automáticamente: son pocos períodos, y un error de
lectura ahí falsea CU-09 sin avisar. El comentario entra como comentario del día
y los períodos se cargan con CU-03. **Decisión delegada: el usuario puede
cambiarla.**

## D-007 · Repositorio público, datos afuera (usuario eligió público; regla del agente, 2026-12-11)

El repositorio se creó público. Consecuencia: ningún dato real entra en él
(RN-09, regla 7 de `CLAUDE.md`). Los documentos describen la **forma** del Excel,
no su contenido; los tests usan datos inventados; `.gitignore` excluye `*.xlsx`
y respaldos. La alternativa —hacerlo privado— sigue abierta y no cambiaría
ninguna regla: los datos de salud igual no van en un repositorio.

## D-008 · La rejilla agrupa por día de la semana (agente, por delegación del usuario)

Siete bloques de lunes a domingo, hasta cinco filas cada uno, un mes por columna.
Ver CU-15, donde está el porqué completo.

## D-009 · El esqueleto trae de Viajecor solo lo que sirve sin red (agente, 2026-12-11)

De `build.mjs` se sacó todo lo de la versión publicada en la web (trabajador de
servicio, manifiesto, ícono, carpeta `public/`): esta app **no se publica**, se
abre desde el disco. De `privacidad.mjs` se sacó la lista de excepciones para
los espacios de nombres de `.xlsx`, que allá hace falta para *escribir*
planillas: una excepción que no hace falta es una puerta abierta sin motivo. Si
la importación (T-009) la necesita, vuelve con su propia decisión.

En cambio, la guardia de privacidad **se amplió**: ahora también frena
`@import` y `url()` en los estilos, `iframe`, `Worker` y direcciones sin
protocolo (`//sitio.com`). Cuestan una línea cada una, y son formas de salir que
el archivo de Viajecor no miraba.

## D-010 · El constructor separa "armar" de "escribir" (agente, 2026-12-11)

`armar()` recibe los textos y devuelve el HTML; `construir()` lee el disco y
escribe. Así los tests rompen los módulos reales **en memoria** y comprueban
que cada guardia frena, sin dejar un archivo roto en el disco mientras otros
tests lo leen (en Viajecor eso obligaba a conformarse con un test "de humo" que
solo miraba que la guardia estuviera nombrada en el constructor).

## D-011 · Las fechas son de calendario, no instantes (agente, 2026-12-11)

Un día de dolor es `2026-12-11`, texto, sin hora ni zona. "Hoy" se calcula con
la hora del dispositivo (`fechaLocalISO`), nunca con `toISOString()`, que da la
fecha en UTC y a la noche diría "mañana". La semana empieza el lunes (= 0), que
es el orden de la rejilla (CU-15).

## D-012 · `dist/migranas.html` se commitea, y un test exige que esté al día (agente, 2026-12-11)

Es lo que el usuario baja al celular, así que tiene que estar en el
repositorio. El riesgo es cambiar `src/` y olvidarse de construir: el test
`dist/migranas.html está al día con src/` arma el HTML en memoria y lo compara
byte a byte con el commiteado.

## D-013 · La app se publica en Vercel (usuario, 2026-12-11)

**Contexto.** D-009 había sacado todo lo de publicar: la app iba a ser un archivo
que se baja. El usuario preguntó si así se podían recibir cambios sin volver a
bajarlo, como en Viajecor. No: un archivo bajado es una copia que no se entera
de nada. Prefirió publicarla.

**Decisión.** Se trae lo que Viajecor ya resolvió y probó (sus ADR-043, 044 y
045):

- El build escribe la app **dos veces**: `dist/migranas.html` (se commitea, se
  puede bajar) y `public/index.html` (no se commitea; lo arma Vercel al
  desplegar). Son el **mismo archivo, byte a byte**, y un test lo comprueba.
- **Un trabajador de servicio** para que abra sin conexión. **Primero la red**,
  la copia guardada solo si no hay red: la alternativa abre medio segundo más
  rápido y a cambio te puede dejar anotando en una versión vieja sin saberlo.
- **Un manifiesto y un ícono**, para agregarla a la pantalla de inicio. El
  manifiesto lo cuelga la app al arrancar y solo en la web, para que el archivo
  bajado no lo pida.
- **`vercel.json`** con una política de seguridad que prohíbe al navegador
  conectarse a internet (`connect-src 'none'`). Es la diferencia entre "la app
  promete no mandar nada" y "el navegador no la deja aunque quisiera". El
  trabajador de servicio tiene la suya, que solo le permite hablar con el mismo
  sitio.

**Lo que se descartó de D-009 y lo que no.** Vuelve todo lo de publicar. Sigue
afuera la lista de excepciones de la guardia de privacidad para escribir
`.xlsx`.

**Lo que cambia y hay que tomar en serio**, escrito también en `USO.md`:

- **Los datos quedan atados a la dirección**, no al programa. Si un día la app
  cambia de dirección, los datos no se mudan solos: hace falta el respaldo.
  Conviene elegir la dirección una vez y no cambiarla.
- **Cada rama que no es `main` publica una vista previa en otra dirección**, y
  ahí los datos son otros. Para anotar, se usa siempre la dirección principal.
- **Vercel ve las visitas**: la dirección IP y la hora de cada vez que se abre
  la app, como cualquier sitio. No ve lo que se anota.
- **El navegador puede borrar los datos de un sitio** si falta espacio. Se le
  pide que no (`storage.persist()`), y Chrome lo concede sobre todo a las apps
  agregadas a la pantalla de inicio. El respaldo sigue siendo la única garantía.

## D-014 · El agente publica: sube a `main` cuando la tarea está terminada (usuario, 2026-12-11)

Igual que en Viajecor. El usuario no mergea: el agente trabaja en su rama y,
cuando la tarea cumple todo lo de "Al terminar una tarea" en `CLAUDE.md`, la
sube a `main`, y Vercel la publica.

**El riesgo, dicho:** no hay una persona revisando antes de que el cambio llegue
al teléfono. Lo que lo reemplaza es lo que ya está: las guardias del build (si
una falla, Vercel no publica y queda la versión anterior), los tests, la ronda
de mutaciones y el recorrido en el navegador. Desde T-003 va a haber datos
guardados: un cambio que rompa su lectura puede afectarlos, y por eso el
respaldo (T-005) está antes que casi todo lo demás.

## D-015 · La forma del modelo de datos (agente, 2026-12-11)

Decisiones de T-002, todas en `src/core/modelo.js`:

- **Los días son un objeto con la fecha como clave**, no una lista. "Como mucho
  un día por fecha" deja de ser una regla que hay que cuidar: es la forma del
  dato y no se puede romper.
- **El nivel es obligatorio y no tiene valor por defecto.** Un día sin nivel no
  se guarda: ni siquiera un día con solo un comentario. Si se aceptara, habría
  un cuarto estado ("anotado sin nivel") que algún cálculo terminaría tratando
  como 0. *Si el usuario quiere comentar un día sin decir el nivel, esto se
  revisa.*
- **Solo enteros de 0 a 5.** Un `"0"` de texto, un `false` o un `''` no pasan:
  son la forma más fácil de que se cuele un 0 que nadie anotó.
- **Los días de la escala vieja guardan su `nivelOriginal`** (1-10) junto al
  convertido. La recodificación es lo más riesgoso del proyecto (RN-08); así no
  destruye el dato, y si algún día la tabla se corrige, el historial se vuelve a
  convertir sin el Excel. Una validación exige que el original se convierta en
  el guardado, y que solo lo tengan fechas anteriores a diciembre.
- **Un campo desconocido se rechaza**, en vez de guardarse callado: un `nivell`
  mal escrito tiene que fallar, no perderse.
- **Las operaciones no modifican el estado: devuelven uno nuevo**, como
  `{ ok, estado }` o `{ ok: false, errores }`. Una operación que falla no deja
  nada a medio cambiar, y deshacer (CU-13) es volver al estado anterior.
- **Los ids son un contador del estado** (`siguienteId`), no números al azar:
  los tests pueden decir qué id esperan, y no se repiten entre tomas y
  tratamientos.
- **Un medicamento es de rescate o crónico, no las dos cosas.** Anotar como toma
  uno que está en el catálogo como crónico falla: si no, el conteo de rescate —el
  número que va a la consulta— se contaminaría.
- **Dos períodos del mismo medicamento no se pisan.** Un cambio de dosis se hace
  con `cambiarDosis`, que cierra el anterior el día antes.
- **Duración y síntomas no se modelaron todavía**: ningún caso de uso dice qué
  son. Preguntado al usuario (ver PLAN, T-002).

## D-016 · Horas, síntomas y consumos (usuario, 2026-12-11)

Las respuestas a las dos preguntas que dejó abiertas D-015:

- **La duración son dos horas: inicio y fin** (`horaInicio`, `horaFin`, en
  `HH:MM`). *Decidido por el agente sobre eso:* se puede anotar solo el inicio,
  no solo el fin; un fin más temprano que el inicio quiere decir que el dolor
  cruzó la medianoche, y queda en el día en que empezó; inicio y fin iguales se
  rechazan; un día sin dolor no lleva horas. La duración no se guarda: se
  calcula (`duracionEnMinutos`), para que nunca pueda contradecir a las horas.
- **Los síntomas son botones de opción múltiple** con un catálogo que crece: uno
  escrito a mano entra al catálogo (`estado.sintomas`) y queda como botón aunque
  después se desmarque. Es un catálogo guardado y no la lista de los síntomas
  usados, justamente para eso. *Decidido por el agente:* la lista empieza vacía
  —no se traen síntomas de fábrica, por RN-05—, y un día sin dolor sí puede
  tener síntomas.
- **Dos pastillas juntas son dos consumos.** Una toma tiene cantidad; los
  consumos de CU-08 son la suma de las cantidades.
- **Un `2` en el Excel son dos tomas separadas en el día.** Confirma D-004: se
  importan como dos tomas de cantidad 1, sin hora.

La versión del modelo sigue en 1: todavía no hay ningún dato guardado en ningún
lado (eso llega con T-003), así que no hay nada que migrar.


## D-017 · Cómo se lee lo guardado (agente, 2026-12-11)

Lo guardado en el teléfono es la única copia de los datos. La lectura sigue una
regla, heredada de Viajecor: **ante la duda, no se escribe**.

- **Dos archivos, no uno.** `core/lectura.js` revisa un estado ya leído y no
  toca el navegador, así que cada caso raro se prueba con `node --test`.
  `datos/almacenamiento.js` es lo único que habla con `localStorage`. Así la
  parte difícil —qué hacer con un dato roto— no depende del navegador.
- **Cada registro se revisa por separado.** Un día, una toma o un tratamiento
  que no pasa la validación del modelo queda afuera **con aviso**; el resto
  entra. Tirar todo por un registro roto pierde lo bueno; dejarlo afuera en
  silencio cambia un promedio sin explicación (RN-02). Un día roto nunca se
  convierte en otra cosa: ni en 0, ni en "sin dolor".
- **Si algo quedó afuera, lo original se aparta antes de cualquier guardado**,
  entero, en `migranas:rescate:<fecha y hora>`. Si no se puede apartar, la app
  abre pero **no guarda** (`puedeGuardar: false`). Si ya hay una copia
  apartada idéntica, se reusa (L-012).
- **Lo que falta del catálogo se reconstruye desde los datos**: una toma de un
  medicamento que no está en el catálogo entra y el medicamento se agrega; lo
  mismo con los síntomas de un día. El registro es el dato; el catálogo es un
  índice.
- **Datos de una versión más nueva** no se leen ni se pisan. `guardarEstado` lo
  vuelve a mirar antes de escribir, por si quien llama se olvidó.
- **El próximo id** es siempre mayor que todos los que hay, diga lo que diga lo
  guardado: un id repetido haría que borrar una toma borre otra.
- **Un navegador que no guarda se dice primero**, en la pantalla de inicio,
  antes de que el usuario anote algo que se va a perder.

La migración de versiones del modelo tiene su lugar (antes de `leerGuardado`),
pero todavía no hay ninguna: el modelo sigue en la versión 1.

## D-018 · Cómo se anota el día (agente, 2026-12-11)

CU-01 dejó el qué; esto es el cómo. Todo es del agente salvo lo que dice
CU-01, y se puede cambiar.

- **Un toque guarda.** Tocar un nivel anota el día y lo guarda en el momento,
  sin botón de "Guardar". Un botón más es un paso más el día que duele, y un
  formulario sin guardar se pierde si el teléfono cierra la app.
- **Primero se guarda, después se muestra.** Si guardar falla, la pantalla
  sigue mostrando lo que sí está guardado y dice por qué. Mostrar un día como
  anotado cuando no se guardó es la peor mentira posible para esta app.
- **Horas y síntomas aparecen recién cuando el día tiene nivel.** Sin nivel no
  hay día (regla 3), y así el primer toque no compite con nada.
- **"Sin dolor" saca las horas, con aviso.** El modelo no admite horas en un
  día sin dolor (D-016); preguntar antes sería un paso más en el caso común.
  El aviso dice qué horas se sacaron. Lo mismo al borrar la hora de inicio
  con una de fin puesta: se saca también la de fin.
- **Corregir un día de la escala vieja saca su nivel original**, con aviso: lo
  que vale ahora es lo que dice el usuario, no la conversión de un número
  viejo.
- **No se anota el futuro**: la flecha y el campo de fecha llegan hasta hoy.
- **Los días que faltan** son los que no tienen registro entre el primer día
  anotado y ayer. Antes del primer día no hay registro que completar; sin ese
  límite, el primer día de uso diría que faltan todos los días de la historia.
  Se listan todos, sin tope (RN-04), y el texto no regaña.
- **Si la lectura dijo que no se puede guardar** (D-017), los controles se
  apagan: anotar algo que no se va a guardar es peor que no poder. Moverse
  entre días sí se puede, porque mirar no pisa nada.
- **Si el navegador no guarda** (incógnito), sí se deja anotar —se avisa
  arriba y en cada día anotado—, porque puede servir para probar la app.
- **El mensaje va en la tarjeta donde se tocó**: un error de horas que
  aparece arriba de todo no se ve si se está mirando las horas.
- **La medianoche**: instalada, la app no se cierra; si quedó en "hoy" y al
  volver ya es otro día, pasa al día nuevo (L-013).

## D-019 · El respaldo: bajar todo, cargar reemplazando (agente, 2026-12-11)

CU-11 no decía cómo; esto lo decidió el agente, y se puede cambiar.

- **Cargar un respaldo reemplaza; no mezcla.** Viajecor ofrece las dos cosas.
  Acá mezclar obliga a decidir qué pasa cuando el mismo día está en los dos
  lados con niveles distintos, y cualquier respuesta automática puede pisar un
  dato bueno en silencio. El uso real es pasar a un teléfono nuevo, donde
  reemplazar es lo que se quiere. Si aparece la necesidad de mezclar (anotar
  en dos teléfonos), se agrega con una pregunta por cada día en conflicto.
- **Reemplazar no destruye**: lo que había se aparta entero antes de escribir,
  y si no se puede apartar, no se carga nada. La previa dice, fecha por fecha,
  **qué días se perderían** y cuáles cambiarían, sin tope.
- **Las copias apartadas se pueden bajar.** Hasta T-004, "quedó apartado" era
  una promesa sin forma de cumplirse desde la app. Una copia bajada es un
  archivo que, si era un respaldo válido, se vuelve a cargar.
- **El respaldo pasa por la misma puerta que lo guardado** (`leerGuardado`):
  un archivo editado a mano no puede meter nada que la app no aceptaría.
- **El día del último respaldo va en una clave aparte**
  (`migranas:ultimo-respaldo`), no en el registro: es un dato del teléfono, y
  así cargar un respaldo viejo no hace decir "el último respaldo es de hace
  tres meses" justo después de cargarlo.
- **Se dice lo que contestó el navegador** sobre conservar los datos, y en
  cualquier caso que el respaldo es la única copia fuera del teléfono.
- **Bajar no sale a internet**: el archivo se arma en la memoria del navegador
  (`URL.createObjectURL`) y queda en Descargas. La guardia de privacidad se
  afinó para no confundir eso con un `url()` de estilos (L-015).

## D-020 · Cómo se anota una toma (agente, 2026-12-11)

CU-02 dejó el qué; esto es el cómo, y se puede cambiar.

- **Un toque en el medicamento anota la toma**, con la hora y la cantidad que
  estén puestas arriba. El caso común (una pastilla, ahora) es un solo toque.
  Un medicamento nuevo se escribe una vez y desde ahí es un botón con "+".
- **La hora viene puesta en la de ahora solo si el día es hoy.** En un día
  pasado, la hora de ahora sería inventada (RN-10): queda vacía, y una toma
  sin hora se muestra "sin hora" y va al final de la lista.
- **Si la hora no se tocó, va la del momento del toque**, no la que quedó
  escrita al dibujar la pantalla: la app pudo haber estado horas en segundo
  plano (L-017). Lo que sí se escribió a mano se respeta, incluso después de
  un error o de otro toque que redibuja la pantalla.
- **La tarjeta está aunque el día no tenga nivel**: una toma no dice cuánto
  dolió, y no anota el día (D-015).
- **Las tomas se pueden quitar ya**, sin esperar a T-007, con un aviso que
  dice cuál se quitó: una toma anotada por error y que no se puede sacar
  ensucia la cuenta de consumos del mes. El deshacer llega con T-007.
- Se muestra **cuántos consumos** hay en el día (la suma de las cantidades,
  D-016). La cuenta del mes contra el máximo es CU-08 (T-011).

## D-021 · Deshacer en vez de preguntar (agente, 2026-12-11)

CU-13 no decía cómo; esto lo decidió el agente, y se puede cambiar.

- **Borrar no pide confirmación; se puede deshacer.** Un "¿Seguro?" se
  contesta sin leer, porque aparece siempre; y no sirve en el momento en que
  hace falta, que es cuando uno se da cuenta *después*. El deshacer sí.
- **Deshacer aparece solo junto a lo que sacó algo**: borrar un día, quitar
  una toma, horas que se van con "sin dolor", el nivel original de la escala
  vieja, la hora de fin que se va con la de inicio. Lo demás se corrige con
  otro toque, y un botón de deshacer en cada toque sería ruido.
- **Un solo paso, y mientras el aviso está a la vista.** El próximo toque o
  cambiar de día lo olvidan: deshacer algo que no se está viendo cambiaría
  otro día sin que se note. Una pila de deshaceres es para un editor de texto,
  no para anotar un número por día.
- **Deshacer vuelve al estado entero de antes**, no aplica una "operación
  inversa". Como los estados no se modifican (D-015), el de antes sigue
  intacto: volver a él no puede salir a medias. Se guarda igual que cualquier
  cambio, y si guardar falla, el botón queda para reintentar.
- **Corregir una toma** es quitarla y anotarla de nuevo; no hay edición en el
  lugar. Si hace falta seguido, se agrega.

## D-022 · Cómo se ve el mes (agente, 2026-12-11)

CU-05 dejó el qué; esto es el cómo, y se puede cambiar.

- **Dos pestañas siempre a la vista**, "El día" y "El mes", en vez de un menú:
  una pantalla escondida es una pantalla que nadie encuentra. Las que vengan
  (evolución, rejilla) se suman ahí.
- **En cada celda, el número grande es el nivel** (PRODUCTO §8, regla 3); la
  fecha va chica en la esquina. Un día sin anotar muestra solo la fecha, sin
  relleno y con borde punteado: nunca un paso de la rampa.
- **Los días que todavía no pasaron no son "sin anotar"**: van apagados y no se
  cuentan. Hoy sí cuenta como faltante mientras no se anote.
- **El promedio nunca va solo**: dice sobre cuántos días se calculó y, si
  faltan, cuántos y que no entran ni como cero (RN-02). Sin días anotados no
  hay promedio, que no es lo mismo que promedio 0. El mes dice si está
  completo, incompleto o en curso.
- **Tocar un día del calendario lleva a anotarlo**, con el mismo formulario
  de siempre (T-004).
- **La semana empieza el lunes**, como la rejilla (CU-15).
- **El bloque de medicación por medicamento (CU-08) no está todavía**: va con
  T-011, que trae el máximo mensual. Por ahora, la marca en el calendario.

## D-023 · Cómo entra el Excel (agente, 2026-12-11)

PRODUCTO §10 y el plan de T-009 dejaron el qué; esto es lo que el agente tuvo
que decidir al escribirlo. Se puede cambiar.

- **Lo que ya está en la app no se toca.** Un día ya anotado queda como está,
  aunque el Excel diga otra cosa: lo anotado en la app es más nuevo y más
  completo. Si una fecha ya tiene tomas en la app, **las del Excel para esa
  fecha no entran**: las de la app tienen hora y medicamento con nombre, las
  del Excel son una cuenta por categoría, y sumar las dos contaría dos veces
  la misma pastilla. Las dos cosas se miran por separado: un día con tomas en
  la app y sin nivel recibe el nivel del Excel. La previa nombra cada fecha.
- **"Una sola vez" sin bloqueo.** Por la regla anterior, volver a importar el
  mismo archivo no agrega nada, y la previa lo dice. No hizo falta prohibirlo,
  y prohibirlo impediría completar después lo que faltó la primera vez.
- **Una toma por unidad**, sin hora (§10, RN-10): un 2 en la columna son dos
  tomas de cantidad 1. Los consumos dan lo mismo (D-016); los días también.
- **Una fila con una celda ilegible se descarta entera**, con su hoja, su fila
  y el motivo. Importar el nivel y descartar la toma de la misma fila sería
  una fila a medias que nadie ve.
- **Si una sola cosa no entra al escribir, no entra nada.** Una importación a
  medias es peor que ninguna: no se sabe qué falta.
- **El contraste se hace como lo hace el Excel**: el promedio antes de
  convertir, y los días con `CONTAR` (que cuenta un 0 escrito como día). Si no
  coincide, la previa lo dice en rojo, antes del botón; no se impide importar,
  porque la diferencia puede ser una fila descartada que ya está nombrada.
- **La fecha de la conversión queda guardada** en `recodificadoEl` (RN-08). Es
  un campo nuevo y opcional: lo guardado antes lo lee como "nunca", así que
  **no sube la versión del modelo**. Los días convertidos guardan además su
  `nivelOriginal` (D-002), que es el dato; la fecha es solo cuándo pasó.
- **El lector de `.xlsx` es el de Viajecor, sin la parte de escribir**, en
  `datos/`: usa `DecompressionStream`, que también está en Node, así que se
  prueba sin navegador. El que escribe `.xlsx` vive en los tests
  (`test/ayuda-xlsx.js`): la app nunca escribe uno.
- **Lo importado se aparta antes de escribir** (`reemplazarConRespaldo`, como al
  cargar un respaldo) **y queda "Deshacer"** (D-021). Si no se puede apartar, no
  se importa.

## D-024 · Cómo se cargan los tratamientos (agente, 2026-12-11)

CU-03 y D-005 dejaron el qué; esto es el cómo, y se puede cambiar.

- **Una pestaña propia**, "Tratamientos", al lado de "El día" y "El mes". Un
  período se carga una vez y casi no se toca: no tiene que ocupar lugar en la
  pantalla de todos los días.
- **Agrupados por medicamento, en orden de fechas**: cada grupo se lee como la
  historia de ese medicamento, dosis por dosis, que es lo que CU-09 va a
  comparar.
- **Las acciones de cada período van plegadas** ("Cambiar la dosis", "Terminó",
  "Quitar"). "Cambiar la dosis" aparece solo en el período abierto: es el caso
  de una titulación. Corregir otra cosa de un período viejo es quitarlo y
  cargarlo de nuevo, como con las tomas (D-021).
- **"Terminó" también corrige y reabre**: un fin vacío vuelve a dejar el
  período en curso. Se revisa igual que al agregarlo: no puede terminar antes de
  empezar ni pisarse con otro período del mismo medicamento.
- **Quitar se puede deshacer**; agregar, cambiar la dosis y terminar dicen lo
  que hicieron en un aviso, y se corrigen con otro toque.
- **Un formulario que da error vuelve abierto y con lo escrito**: volver a
  escribir tres campos por un error en uno es la forma más rápida de que no se
  cargue nada (L-013).
- **No hay límite de fechas contra hoy**: un período puede empezar mañana (el
  médico lo indicó) o terminar en el futuro (un ciclo de diez días). La lista
  dice "todavía no empezó" en vez de contarlo.
- **Los comentarios del registro van al pie, plegados**: los del Excel tienen
  los tratamientos en texto libre, y no se interpretan solos (D-006). Se
  muestran para cargar los períodos mirándolos.

## D-025 · La medicación del mes y el máximo (agente, 2026-12-11)

CU-08 y RN-07 dejaron el qué; esto es el cómo, y se puede cambiar.

- **Va en la pantalla del mes, debajo del resumen**, en su propia tarjeta: es
  el bloque que CU-05 dejó para después, y se lee mes por mes igual que el
  promedio.
- **El máximo se fija ahí mismo**, plegado debajo de cada medicamento. Es el
  lugar donde se lo mira: no hace falta una pantalla de "catálogo" para un
  número que se escribe una vez. Solo aparecen los medicamentos usados ese mes;
  uno que no se usó no necesita máximo todavía.
- **Vacío saca el máximo, con "Deshacer"** (D-021): sacarlo es borrar algo que
  el usuario escribió con lo que le dijo su médico. Fijarlo o cambiarlo no
  saca nada y se corrige con otro toque.
- **`10/10` se ve igual que `3/10`**: ni color, ni negrita distinta, ni aviso
  (RN-05). La app cuenta; qué significa lo dice el médico.
- **Los crónicos se listan aparte**, con su dosis y su rango, todos los que
  tocan el mes aunque sea un día: un cambio de dosis a mitad de mes muestra los
  dos períodos.
- **No se trajo la paleta de Viajecor.** En Viajecor el color identifica un
  pedazo de torta que no tiene texto; acá cada número va con su nombre escrito
  al lado, y un color por medicamento no agrega información. Se trae cuando un
  gráfico lo necesite (T-012), no antes.

## D-026 · Cómo se dibuja la evolución (agente, 2026-12-11)

CU-06 dejó el qué; esto es el cómo, y se puede cambiar.

- **Dos gráficos chicos, uno arriba del otro, no dos líneas en uno.** El
  promedio va de 0 a 5 y los días con dolor de 0 a 31: juntos hacen falta dos
  escalas, y dónde se cruzan las líneas pasa a depender de las escalas, no de
  los datos. Con los meses alineados se ve igual si suben juntas.
- **Ejes desde 0**, el del promedio fijo de 0 a 5. Un eje que se ajusta a los
  datos hace que pasar de 2,3 a 2,6 parezca un salto.
- **Tramos rectos, no la curva de Viajecor**: un promedio mensual es un número
  por mes; una curva dibuja valores entre meses que no existen.
- **Mes incompleto: punto hueco y tramo punteado. Mes sin anotar: sin punto y
  la línea cortada** (RN-02, regla 3). Nunca baja a 0.
- **Sin zoom.** El gráfico recorrible de Viajecor (≈600 líneas) se pensó para
  cientos de días; acá hay un punto por mes. Las etiquetas del eje se ralean
  solas, así que no hay tope de meses (regla 4). Si algún día hay tantos años
  que no se leen, se agrega.
- **Se toca cerca de un mes, no sobre el punto**: cada mes tiene una franja
  invisible de mitad a mitad. Y hay flechas, que también sirven con teclado.
- **El dibujo va oculto para un lector de pantalla**: lo mismo está en
  palabras en la lectura y en la tabla.
- **Se abre mostrando el último mes con algo anotado**, no en blanco.
- **Una pestaña propia, "Evolución"**, donde van a ir también el día de la
  semana y la rejilla. Para que cuatro entren en 320 px, "El día" y "El mes"
  pasaron a "Día" y "Mes"; si algún día no entran, bajan a una segunda fila en
  vez de ensanchar la página.
- **La tabla se desliza en 320 px con el mes quieto**, como prevé CU-15. A
  390 px entra entera.
- **Sin colores nuevos**: cada gráfico tiene su título, el color no distingue
  nada. La paleta de Viajecor sigue sin hacer falta.

## D-027 · Cómo se muestra el promedio por día de la semana (agente, 2026-12-11)

CU-07 dejó el qué; esto es el cómo, y se puede cambiar.

- **Con todo el registro**, sin elegir período. La pregunta ("¿me duele más
  los lunes?") es sobre una costumbre, y cortar el período deja menos días en
  cada barra. La tarjeta dice de qué fecha a qué fecha. Si hace falta mirar un
  período, se agrega después.
- **Barras acostadas**: en un teléfono, siete barras paradas quedan angostas y
  el nombre del día no entra abajo.
- **El largo va de 0 a 5, siempre**, como el eje del promedio en la evolución
  (D-026): si la barra más larga llenara el ancho, 2,6 contra 2,3 parecería
  mucho.
- **Al lado de cada barra, sobre cuántos días** (RN-02). Un día de la semana
  sin nada anotado dice "sin días anotados": sin barra y sin 0,0, que sí
  aparece cuando todos los días anotados fueron sin dolor.
- **En la pestaña "Evolución", debajo de los gráficos**: es otra forma de
  mirar lo mismo, y ahí va a ir también la rejilla (CU-15).
- **Sin color por valor**: un solo tono, el acento. El largo y el número ya
  dicen cuánto; la rampa del dolor queda para las celdas del calendario y la
  rejilla.
- **No muestra los días con dolor por día de la semana**: CU-07 pide el
  promedio. El conteo se calcula (`conDolor`) para la rejilla, pero no se
  muestra todavía.

## D-028 · Comentario y etiquetas (agente, 2026-12-11)

CU-04 y CU-10 dejaron el qué; esto es el cómo, y se puede cambiar.

- **Las etiquetas funcionan como los síntomas** (D-016): fichas que se tocan,
  y una escrita a mano queda como ficha para siempre, aunque se desmarque. Dos
  formas distintas de hacer lo mismo en la misma tarjeta serían dos cosas que
  aprender. El código es uno solo para los dos (`anotar.js`).
- **Por eso el estado tiene un catálogo `etiquetas`**, igual que `sintomas`.
  No hizo falta subir la versión del modelo: un respaldo de antes no lo trae, se
  lee como vacío y se completa con las etiquetas de sus días.
- **El comentario se guarda al salir del campo**, como las horas, sin botón.
  Vaciarlo lo saca, con "Deshacer": puede ser un párrafo borrado de un toque.
- **El cruce compara contra los demás días anotados**, no contra todos: un día
  sin anotar no tiene nivel (regla 3). Dos promedios, cada uno con sus días,
  sin color ni flecha, y la tarjeta dice que distintos no quiere decir que uno
  cause el otro (RN-05).
- **El mismo día, no el siguiente.** Una etiqueta como "dormí mal" puede pesar
  en el dolor de mañana; el cruce mira el día en que se anotó. Si hace falta
  "el día después", se agrega como otra columna.
- **Solo las etiquetas usadas**, de la más usada a la menos.
- **En la pestaña "Evolución"**, debajo del día de la semana.

## D-029 · Antes y durante un tratamiento (agente, 2026-12-11)

CU-09 dejó el qué ("ventanas comparables"); esto es el cómo, y se puede
cambiar.

- **Comparables quiere decir del mismo largo.** "Durante" va del inicio hasta
  el fin, o hasta hoy si sigue; "antes", la misma cantidad de días de
  calendario justo antes del inicio. Con largos distintos, el lado más largo
  junta más días malos solo por ser más largo.
- **Cada período por separado, también los cambios de dosis**: el "antes" de
  una dosis nueva es la anterior, que es justo la pregunta de una titulación.
- **Todo el período, no un recorte fijo** (por ejemplo, 30 días). Un recorte
  dejaría afuera días que sí pasaron con el tratamiento, y el número que se
  lleva a la consulta tiene que poder explicarse en una frase.
- **Cada lado dice "N de M días anotados"**: el "antes" puede caer en meses que
  no se anotaron. Sin días anotados antes, lo dice, con rayas en vez de ceros
  (regla 3).
- **En la pestaña "Tratamientos", debajo de cada período**: es donde se está
  mirando ese tratamiento. Sin colores ni flechas (RN-05), y la aclaración de
  que no prueba causalidad va una vez, arriba, en negrita.
- **Un período que todavía no empezó no tiene tabla.**

## D-030 · Cómo se dibuja la rejilla (agente, 2026-12-11)

CU-15 fijó la alineación (bloques por día de la semana, un mes por columna);
esto es lo demás, y se puede cambiar.

- **Un encabezado por bloque**, con el nombre del día y los meses. La tabla
  tiene más de cuarenta filas: un solo encabezado arriba se pierde al bajar, y
  uno fijo arriba no se puede hacer dentro de una tabla que se desliza de
  costado.
- **Cuatro o cinco filas por bloque**, según si algún mes tuvo cinco de ese
  día. Una fila que no existió en ningún mes sería una fila entera tachada que
  no dice nada.
- **Un cuarto vacío: lo que todavía no pasó.** Los días que faltan del mes en
  curso no son "sin anotar" (no se pueden anotar) ni "no existió". Van vacíos y
  sin borde, como en el calendario.
- **El pie es solo el número**, sin color: un promedio no es un nivel, y
  pintarlo con la rampa sería redondearlo. Sin días anotados, una raya, no un
  0. No dice sobre cuántos días se calculó porque los días están justo arriba,
  a la vista.
- **Las celdas no se tocan.** Serían cientos de botones en el orden del
  teclado. Para ir a un día está el calendario del mes.
- **Arranca mostrando los meses más recientes**, y vuelve a donde estaba
  después de redibujar. Los meses viejos quedan a un deslizamiento.
- **En "Evolución", entre el gráfico y el promedio por día**: el gráfico dice
  cómo viene cada mes, la rejilla lo abre día por día y la tarjeta siguiente
  lo resume por día de la semana.

## D-031 · Dónde van las instrucciones y cómo se escriben (agente, 2026-12-11)

- **Un botón en el encabezado, no una quinta pestaña.** Cuatro pestañas ya
  llenan la fila a 320 px, y las instrucciones se leen una vez: no merecen el
  mismo lugar que lo que se usa todos los días. El botón se ve en todas las
  pestañas, y se rellena cuando la pantalla está abierta.
- **Una invitación en la pestaña Día mientras no haya nada anotado**, que
  desaparece con el primer día. Al que abre por primera vez le dice que alcanza
  con un toque. Al que ya usa la app no le ocupa lugar.
- **En el orden en que se necesitan, no en el de las pestañas**, cada sección
  plegable y solo la primera abierta (lo mismo que en Viajecor). Tres cosas van
  siempre a la vista, fuera de los plegables: dónde están los datos, que sin
  anotar no es sin dolor (también tiene sección propia) y que la app no
  interpreta.
- **Nombran los botones y tarjetas con su rótulo exacto**, en negrita, para
  que se encuentren en la pantalla. Un test lo controla (L-030).
- **No dicen nada sobre salud.** Explican qué cuenta cada número, nunca qué
  significa (RN-05). Lo único que aconsejan es guardar el respaldo fuera del
  teléfono, y eso es sobre los datos.

## D-032 · La segunda tanda: lo que decidió el usuario (usuario, 2026-12-12)

Las respuestas a las dudas de la segunda tanda de pedidos, con lo que cambian
de decisiones anteriores:

- **El umbral de 3, en tres grupos**: menos de 3, exactamente 3 y más de 3.
  Reemplaza a "con dolor" y "sin dolor" en todas las cuentas. **El 0 se sigue
  pudiendo anotar** y sigue contando en los promedios. La regla 3 no cambia:
  un día sin anotar sigue sin ser un 0.
- **Un nivel por día, con varios horarios.** El día sigue siendo una fila con
  un número; lo que se multiplica son los rangos de horas.
- **Reglas de rescate por familia** (antiinflamatorios, triptanes,
  analgésicos), con "semana" como los **últimos 7 días**. El máximo de días
  por mes (RN-07) se mantiene y se suma a los nuevos.
- **Colores de semáforo puro**, de verde fuerte a rojo fuerte. Esto deja sin
  efecto la regla 1 de PRODUCTO §8 ("un solo tono"). El agente avisó que rojo y
  verde se confunden con daltonismo y propuso un semáforo que además oscurece
  paso a paso; el usuario eligió el puro. El número en cada celda pasa a ser
  la única forma segura de leer un nivel, y por eso no se saca nunca.

## D-033 · La barra de abajo (usuario y agente, 2026-12-12)

El usuario pidió la estructura de Viajecor: cuatro pantallas en una barra
abajo, **Día, Resumen, Tratamientos y Datos**; Resumen con el mes y la
evolución, y Datos con las instrucciones. El cómo lo eligió el agente:

- **Barra fija abajo, con ícono y nombre**, como Viajecor. Los íconos son
  símbolos de texto (●, ▦, ℞, ⇅): no hay archivos que bajar (regla 1).
- **Resumen tiene arriba dos botones, Mes y Evolución**, con el mismo estilo
  que tenían las pestañas. Tocar Resumen vuelve al último que se miró: quien
  está siguiendo la evolución no quiere caer en el calendario cada vez.
- **Datos, en este orden: el respaldo, el Excel y "Cómo se usa"**. Lo que se
  hace seguido va arriba; las instrucciones, que se leen una vez, al final.
  La invitación del Día lleva directo a ellas.
- **El encabezado vuelve a ser solo el nombre y la versión.**

## D-034 · Los pasos del semáforo (usuario, 2026-12-12)

Después de ver el semáforo de v0.21.0, el usuario fijó los pasos: **0 verde
oscuro, 1 verde un poco más claro, 2 verde claro, 3 amarillo, 4 naranja,
5 rojo**. Los tonos exactos y la tinta de cada número los eligió el agente por
contraste (PRODUCTO §8); el test de colores los mide.

## D-035 · Cómo se muestran los tres grupos (agente, 2026-12-12)

El usuario eligió los tres grupos (D-032, RN-11); lo demás lo eligió el agente:

- **El segundo gráfico de la evolución es "días con más de 3"**: un gráfico
  muestra una sola serie, y de los tres grupos es el que más dice del mes.
  Los otros dos van en la lectura de cada mes y en la tabla.
- **En las tablas angostas, "< 3", "3" y "> 3"**, con el nombre completo al
  pasar por encima. En las listas de cuentas, el nombre completo ("Días con
  más de 3").
- **El botón 0 pierde el rótulo "sin dolor"**: es un número más. El estado del
  día dice "nivel 0".
- **Los cruces por día de la semana y por etiqueta no muestran grupos**: ya
  mostraban solo el promedio y sobre cuántos días; se quitó la cuenta "con
  dolor" que calculaban sin mostrar.

## D-036 · Varios horarios: la forma de los datos pasa a la versión 2 (agente, 2026-12-12)

El usuario eligió "un nivel por día, varios horarios" (D-032). Cómo quedó:

- **`horarios: [{ inicio, fin? }]`** reemplaza a `horaInicio` y `horaFin`. Cada
  horario sigue las reglas de antes (D-016): inicio obligatorio, fin opcional,
  inicio y fin distintos, y un fin más temprano que el inicio cruza la
  medianoche. Un día con 0 no lleva horarios, y una lista vacía no se guarda:
  el día queda sin el campo, para que haya una sola forma de decir "sin horas".
- **`VERSION_DEL_MODELO` pasa a 2**, y la conversión vive en la lectura
  (`horariosDeLaVersion1`): el par viejo pasa a ser el único horario. Se aplica
  a cualquier día que traiga las horas viejas, diga la versión que diga. Es
  la primera vez que la forma cambia de verdad: lo guardado en el teléfono del
  usuario estaba en la forma 1. Por eso la prueba es con datos de la forma 1,
  en los tests y en el recorrido, y no solo con datos nuevos.
- **Una app vieja no pisa datos nuevos**: la guardia que ya existía (un estado
  de una versión más nueva no se lee ni se pisa) es la que hace que abrir la
  versión 0.22 con datos de la 0.23 no los rompa.
- **No se ordenan ni se rechazan si se pisan.** Ordenar haría saltar el renglón
  que se está escribiendo; rechazar dos que se pisan trabaría una corrección a
  mitad de camino. Se guardan como se anotaron.
- **En la pantalla**: sin horarios hay un renglón vacío, porque el primero es lo
  común y no tiene que costar un toque. "Agregar otro horario" dibuja otro
  renglón vacío, que vive en la vista y no en los datos hasta que tiene inicio.
  Borrar el inicio de un horario lo quita entero (antes se llevaba el fin);
  si tenía fin, se avisa y se puede deshacer, igual que "Quitar".
- **El total del día** aparece con dos horarios o más, y solo si todos tienen
  fin: un total que suma uno sin terminar parece completo y no lo es.
- **La mutación que sobrevive**: en `cruzaLaMedianoche`, `<` por `<=` no cambia
  nada, porque un horario con inicio igual al fin ya se rechaza antes. Se
  dejó `<`, que es lo que dice la regla.
- **Comparar días en la previa del respaldo** ordena los campos también
  adentro de cada horario: `{ fin, inicio }` dice lo mismo que `{ inicio, fin }`.

## D-037 · Las familias de rescate (agente, 2026-12-12)

El usuario pidió familias (antiinflamatorios, triptanes, analgésicos) con las
marcas cargadas aparte y sumadas por familia, y reglas por familia (D-032).
T-024 hace la primera parte; las reglas son T-025. Cómo quedó:

- **Tres familias fijas**, las tres columnas del Excel y en su orden. La
  tercera se llama **"Analgésicos u otros"**, como la columna ("Analgésicos u
  otro"), para que lo que no es ni antiinflamatorio ni triptán tenga dónde ir.
  Si el usuario quiere una cuarta, o que la tercera sea solo analgésicos, es
  un cambio chico: viven en una lista (`FAMILIAS`).
- **La familia es un campo del medicamento**, no de la toma: una marca es de
  una familia siempre. Cambiarla cambia todas sus tomas, pasadas y futuras.
- **La app no adivina marcas.** Solo pone la familia sola cuando el nombre del
  medicamento es el de la familia ("Triptanes", "Analgésicos u otro"): son los
  que vienen de las columnas del Excel. Una marca escrita a mano queda sin
  familia, se avisa en el momento ("es nuevo en tu lista, elegí su familia en
  Tratamientos") y en Tratamientos aparece primero, con la cuenta.
- **Al importar, cada columna va a su familia por su posición**, no por lo que
  dice el encabezado. Si el medicamento ya tenía una familia elegida en la app,
  no se toca (como todo lo que ya está, D-023). La previa dice en qué familia
  entra cada columna.
- **La forma de los datos sube a la 3**, aunque lo viejo se lea sin convertir
  nada: la lectura arma cada medicamento solo con los campos que conoce, así
  que una app de la forma 2 que abriera datos de la 3 borraría las familias al
  guardar. Con la versión arriba, esa app no los lee ni los pisa (la guardia de
  D-017).
- **Se eligen con un selector por medicamento**, agrupados por familia, y no
  con botones: son pocas veces en la vida de cada marca, y un selector ocupa
  un renglón. Al elegir, el renglón cambia de grupo; el aviso dice adónde fue.


## D-038 · Las reglas de cada familia (agente, 2026-12-12)

El usuario pidió reglas por familia —máximo por día, por 7 días, horas entre
tomas— y que el máximo de días por mes pase a la familia (D-032). Cómo quedó:

- **Cuatro reglas, todas opcionales**, en `estado.reglas[familia]`. Un número
  entero; vacío quiere decir "sin esa regla". Los topes (50 por día, 350 en 7
  días, 168 horas, 31 días) solo atajan un error de tipeo, no juzgan.
- **"7 días" es el día y los seis anteriores**, una ventana que corre, no la
  semana del calendario: es como se cuenta "no más de N en una semana".
- **El máximo de cada medicamento se mueve a la familia una sola vez**, al
  leer datos de la forma 3, y solo si no hay dudas: si todas las marcas de una
  familia tenían el mismo máximo (o una sola lo tenía), ese es el de la
  familia. Si había dos distintos, o la marca no tenía familia, la app no
  elige: deja la incidencia que lo dice y el usuario lo fija en Tratamientos.
  Elegir el menor o el mayor sería decidir algo médico.
- **"Quedan" solo hoy.** Un día pasado muestra lo usado contra la regla
  ("1 de 2"), porque "queda" algo solo para el día que todavía se puede
  tomar. Las horas entre tomas, también solo hoy: es "¿puedo tomar ahora?".
- **Las horas cuentan desde la última toma con hora, hasta ahora.** Una toma
  sin hora (las del Excel, o una cargada después) no sirve para medir horas,
  y si es de hoy se dice debajo. Una toma con una hora que todavía no pasó
  (anotada a futuro por error) no cuenta como la última.
- **Pasarse no se colorea** (RN-05): "quedan 0 de 2 · anotadas 3".
- **El Mes pierde el `#/X` hasta T-026**, que lo trae por familia. Es una
  versión con un hueco chico, a cambio de que el modelo no tenga dos máximos
  conviviendo.
- **La forma de los datos sube a la 4**: una app de la forma 3 no conoce
  `reglas` y la borraría al guardar (como en D-037).
- La mutación que da vuelta `>` por `>=` al buscar la última toma antes de
  ahora sobrevive y es equivalente: una toma a la hora exacta de ahora da 0
  minutos cumplidos con cualquiera de las dos.

## D-039 · El consumo de rescate en los resúmenes (agente, 2026-12-12)

El usuario pidió ver la medicación consumida en el Día, el Mes y la
Evolución, "porque es un proxy del dolor también", y que en los resúmenes las
marcas de una familia sean siempre la familia (D-032). Cómo quedó:

- **Un solo cálculo**, `consumoPorFamilia(estado, desde, hasta)`: días
  (fechas distintas) y consumos (la suma de las cantidades) de cada familia
  con alguna toma en el rango. El Día lo usa con un día, el Mes con el mes, la
  Evolución con cada mes. Dos marcas el mismo día son un día.
- **Las marcas no aparecen en los resúmenes**, como pidió el usuario: el Mes
  dice "Triptanes", no cada marca. Las marcas se ven en la lista de tomas del
  Día y en Tratamientos.
- **Un medicamento sin familia se cuenta solo**, con su nombre, al final y con
  "(sin familia)": sumarlo con otros sin familia mezclaría cosas que no tienen
  nada que ver, y esconderlo haría desaparecer tomas. La tabla de la Evolución
  no le da columna (serían una por nombre); sí entra en los días con rescate.
- **El Mes muestra `días/máximo`** con la regla de días por mes de la familia,
  sin color (RN-05), y el formulario de máximo por medicamento no vuelve: las
  reglas se fijan en Tratamientos (D-038).
- **La Evolución suma un tercer gráfico, días con medicación de rescate** de
  cualquier familia, con su propia escala desde 0. Días y no consumos: un
  consumo de triptán y uno de antiinflamatorio no son la misma unidad, y un
  día con rescate sí se compara con un día con más de 3. Los consumos de cada
  familia van en la lectura del mes y en la tabla.
- **Un mes sin días anotados no tiene "0 días con rescate"**: es un hueco,
  como el promedio (RN-02). Las tomas que sí estén se muestran en la lectura.
  En un mes con días anotados y sin tomas, el 0 sí se dice: quien anota el
  dolor anota también lo que toma.
- Se sacó el mensaje de la tarjeta de medicación del Mes: era del formulario
  de máximo, que se fue en T-025, y ya nadie lo mandaba.

## D-040 · Agregar una marca desde Tratamientos (agente, 2026-12-12)

Al probar la v0.26.0 el usuario notó que no había cómo ingresar una marca:
solo aparecía escribiéndola en el Día al anotar una toma, y quedaba sin
familia. Cómo quedó:

- **Un campo por familia**, debajo de sus marcas, y no uno general con un
  selector de familia: se agrega donde se va a ver, y no hay un paso más.
  El grupo "Sin familia" no tiene campo: nadie quiere crear algo sin familia.
- **No anota ninguna toma.** La marca entra al catálogo con su familia, y por
  eso ya es un botón en el Día.
- **Una que ya está no se duplica ni se mueve**, aunque se escriba distinto
  (regla 5): se dice en qué familia está y que para moverla está su selector.
  Mover en silencio una marca con tomas cambiaría las cuentas de meses pasados
  sin que nadie lo decida.
- Escribirla en el Día sigue andando como antes, para el día que aparece una
  marca nueva en la mano.

## D-041 · Lo que queda del mes, y el día siguiente de cada etiqueta (usuario y agente, 2026-12-12)

El usuario pidió ver lo que queda por semana y por mes en el Día y en el Mes,
y en las etiquetas comparar los días con la etiqueta, el día siguiente y los
demás días. Lo que respondió a las dudas, y cómo quedó:

- **El tope de consumos del mes es el de 7 días × 4,5** (respuesta del
  usuario: "calculalos basado en el límite por semana, con un proxy (tipo
  semana x 4,5)"). No es una regla nueva: se calcula, **redondeado hacia
  abajo** porque un consumo es una unidad entera, y cada pantalla que lo usa
  dice que es una cuenta aproximada y no una regla del médico (RN-05). Sin
  regla de 7 días, no hay tope del mes. 4,5 vive en `SEMANAS_POR_MES`.
- **En el Día**, "Consumos este mes" cuenta del 1 hasta ese día; un día pasado
  dice lo que había ese día, no lo que vino después.
- **En el Mes**, cada familia muestra días y consumos contra su tope (`3/8`,
  `6/18`). **Solo el mes en curso** dice "quedan" y suma "Últimos 7 días",
  porque solo ahí queda algo; ahí aparecen también las familias con reglas y
  sin tomas, porque lo que queda de ellas es todo. Pasarse dice "quedan 0", sin
  color.
- **Cada día va en un solo grupo de cada etiqueta** (respuesta del usuario): si
  tiene la etiqueta, es "con", aunque el anterior también la tenga; si no la
  tiene y el anterior, anotado, sí, es "día siguiente"; si no, "demás". Un día
  anterior sin anotar no se sabe si tuvo la etiqueta: el día va a "demás".

## D-042 · Reglas de días, y los días disponibles arriba del Día (usuario y agente, 2026-12-12)

El usuario pidió que las reglas sean: máximo de días con consumo en los últimos
7 días ("distinto de consumos en los 7 días"), máximo de días por mes con
consumo, máximo de consumos por día ("puede quedar en blanco") y horas entre
tomas; y que en el Día lo que más aparezca sean los días de consumo
disponibles en el mes y en los últimos 7 días. Cómo quedó:

- **Cuatro reglas, en el orden que las dijo**: `diasPorSemana` (1 a 7),
  `diasPorMes` (1 a 31), `porDia` y `horasEntreTomas`. Las de días cuentan
  fechas con alguna toma de la familia, de cualquier marca.
- **La regla de consumos en 7 días se va**, y con ella el tope de consumos del
  mes (× 4,5) de D-041, que salía de ella. El Mes sigue mostrando los consumos,
  sin tope.
- **Lo guardado con la regla vieja no se convierte**: cuatro consumos pueden
  ser uno, dos o cuatro días, y elegir sería inventar una regla médica. La
  lectura la saca y deja una incidencia con el número, para que el usuario
  fije la nueva. No cuenta como dato roto: era válida cuando se guardó. La
  forma de los datos sube a la 5, para que una app de la 4 no lea
  `diasPorSemana` como una regla desconocida y la descarte al guardar.
- **"Lo que más aparezca"**: una tarjeta **arriba de todo** en el Día de hoy,
  antes del nivel de dolor, con dos números grandes por familia: días que
  quedan en los últimos 7 y en el mes. Arriba porque es lo primero que se ve
  al abrir; con números grandes porque es lo que se busca de un vistazo. Solo
  hoy y solo las familias con alguna de esas dos reglas. La tarjeta de tomas
  ya no las repite: dice los consumos de hoy y las horas.
- Pasarse da 0 y dice cuántos se anotaron, sin color (RN-05).

## D-043 · Editar una marca de rescate (agente, 2026-12-12)

El usuario pidió poder editar las marcas de rescate en Tratamientos después de
agregarlas. La familia ya se cambiaba; faltaban el nombre y sacarlas. Cómo
quedó:

- **"Editar", plegado debajo de cada marca**, con el nombre para cambiar y
  "Quitar de la lista". Plegado porque se usa poco y la lista tiene que seguir
  leyéndose de un vistazo.
- **Cambiar el nombre lo cambia en todas sus tomas.** Las tomas guardan el
  nombre; si no se cambiaran, quedarían con un nombre que no está en la lista
  y sin familia, y las cuentas del mes se partirían en dos.
- **El nombre de otra marca que ya está las junta**: las tomas pasan a esa, que
  conserva su nombre y su familia, y la otra sale de la lista. Es como se
  arregla la misma marca cargada dos veces ("MarcaX" y "Marca X"). Saca algo,
  así que lleva "Deshacer" (D-021). No se puede llamar como un crónico.
- **Una marca con tomas no se quita.** Quitarla tendría que borrar sus tomas,
  y es un borrado grande para un botón chico. La app dice cuántas tiene y qué
  hacer: quitarlas en el Día, o juntarla con otra. Sin tomas, sale con
  "Deshacer".
- Los crónicos no se editan acá: tienen su tratamiento.

## D-044 · Las etiquetas se cruzan desde el primer día con alguna (agente, 2026-12-12)

El usuario pidió que la comparación por etiqueta empiece el día que empezó a
usar la app y a anotar etiquetas: los días de antes no tienen ninguna, y
contarlos en "los demás días" mezcla días en que nadie se fijó.

- **El inicio se calcula, no se escribe**: es el primer día (hasta hoy) con
  alguna etiqueta, cualquiera. El repositorio es público y no lleva fechas del
  usuario (regla 7), y así vale para cualquiera que empiece después.
- Es el primero con **cualquier** etiqueta, no con cada una: una etiqueta
  nueva que se empieza a usar en marzo tiene "demás días" desde el inicio
  general, porque desde entonces el usuario ya anotaba etiquetas y no ponerla
  sí dice algo.
- La tarjeta dice desde qué fecha cuenta, para que se pueda revisar.
- Si el primer día de uso no tuvo ninguna etiqueta, el inicio es el primero que
  sí; son días de diferencia, y el usuario lo ve en la tarjeta.

## D-045 · El calendario de consumos de cada familia (agente, 2026-12-12)

El usuario pidió, en el mes, un calendario por cada familia de rescate con los
días pintados en azules según cuántos consumos hubo. Lo que decidió el agente:

- **Cuatro pasos fijos: 1, 2, 3, y 4 o más.** No relativos al día con más
  consumos del mes: así el mismo azul dice lo mismo en cualquier mes y en
  cualquier familia, y se pueden comparar a ojo. El número de verdad va
  escrito en la celda, así que un 6 se lee como 6 aunque tenga el azul del 4.
- **Azul, no la rampa del dolor.** Es otro dato, y un azul oscuro no se lee
  como alarma (RN-05). Del más claro al más oscuro; un test controla que cada
  paso sea más oscuro que el anterior y que el número se lea con 4,5:1.
- **Un día sin tomas va sin color y sin número**, con borde lleno: no es "0
  consumos" (la misma idea que la regla 3), y no es "sin anotar" (que tiene
  borde punteado en el calendario del dolor).
- **Solo las familias con tomas ese mes** tienen calendario: el de una familia
  sin tomas estaría vacío. También cada medicamento sin familia, que se cuenta
  solo.
- **Tocar un día pintado lleva a ese día**, como en el calendario del dolor;
  los días sin tomas no son botones.
- **Los consumos por día salen del mismo cálculo** que los días y los consumos
  del mes (`consumoPorFamilia` con `{ porDia: true }`), para que el calendario
  y los números de arriba no puedan contar distinto. Sin la opción, la salida
  es la de antes.
- En la ronda de mutaciones sobreviven dos **equivalentes**: preguntar
  `consumos === undefined` o `!consumos` (un día que aparece siempre tiene al
  menos un consumo), y dibujar el calendario si hay `porDia` o si hay consumos
  (una familia sin tomas no trae ninguno de los dos). No falta un test: las dos
  formas dicen lo mismo.

## D-046 · En el Día, solo las marcas (usuario y agente, 2026-12-12)

El usuario pidió que en el Día no aparezca "Triptanes" como opción si ya
están sus marcas, y que una familia sin marcas no tenga ninguna: la marca se
agrega en Tratamientos. Con su propio ejemplo (analgésicos sin marcas: "nada"),
la regla queda simple: **un medicamento que se llama como una familia nunca es
botón**, tenga marcas o no su familia.

- Se reconoce por el nombre, con `familiaPorNombre`: la misma regla que le
  puso la familia al nacer (los nombres de las columnas del Excel).
- **No se borra del catálogo**: las tomas del Excel lo nombran, y en
  Tratamientos sigue a la vista con sus tomas.
- El campo para escribir otro medicamento queda como está: escribir
  "Triptanes" a mano todavía anota esa toma. Es una salida, no la forma de
  anotar, y cerrarla sería decidir por el usuario qué puede escribir.

## D-047 · La medicación de rescate en el mes, como trama cruzada (usuario y agente, 2026-12-12)

El usuario pidió reemplazar el circulito de la esquina, que se veía poco, por
una trama de diagonales —de ser posible cruzadas— en el fondo del día. Lo que
decidió el agente:

- **Diagonales cruzadas del color de la tinta de la celda**, al 45 %: blancas
  sobre los colores oscuros y oscuras sobre los claros, así se ven sobre
  cualquier paso de la rampa. El color del día no cambia: sigue siendo el del
  dolor.
- **Los números van sobre un parche liso del color del día**
  (`background-color: inherit`), así las rayas no los cruzan y el contraste
  que controla `test/colores.test.js` sigue valiendo.
- Un día sin anotar con tomas también lleva la trama: hubo rescate aunque no
  se haya anotado el dolor.
- En Evolución, la tabla por día de la semana ya usa una raya diagonal simple
  para "este mes no tuvo ese día". Es otra pantalla y otro dibujo (una sola
  dirección, sin color de fondo), así que no se confunden.
