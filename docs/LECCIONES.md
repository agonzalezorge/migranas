# Lecciones

> Se agregan al final. Una lección entra acá cuando costó un bug de verdad.
> Las primeras siete son heredadas de Viajecor, el proyecto hermano.

## L-001 · Un cálculo con un límite de filas escrito a mano miente en silencio

El Excel original sumaba rangos fijos (`$G$8:$G$1027`). El día que el registro
pasa de esa fila, los totales dan mal **sin ningún aviso**. No falla: miente. Por
eso ningún cálculo de este proyecto tiene un tope escrito a mano.

## L-002 · Agrupar texto sin normalizar parte un total en dos

`Ibuprofeno` e `ibuprofeno ` se ven iguales en la pantalla y son dos
medicamentos distintos para el conteo. Se guarda como se escribió, se compara
normalizado, y el autocompletado está para que la segunda vez elijas la forma que
ya existe.

## L-003 · Un parámetro nuevo con valor por defecto no migra el código: lo deja atrás en silencio

Agregar un parámetro con un default parece compatible. Lo que hace es dejar todas
las llamadas viejas pasando el valor viejo, sin fallar y sin decirlo — y el día
que ese parámetro empieza a importar, el daño ya está repartido por toda la app.
Si algo así es inevitable, la contramedida es una **guardia de construcción que
cuente las llamadas**, no la buena memoria.

## L-004 · Una guardia hay que probarla rompiendo algo real, en el lugar donde el error ocurre

Una guardia que no encuentra lo que busca es peor que ninguna: da la tranquilidad
sin dar la garantía. En Viajecor hubo tres que parecían funcionar y no veían nada
—una blanqueaba las plantillas, donde vive toda la interfaz; otra era ciega en el
archivo más grande del proyecto por una comilla dentro de una expresión regular—.
Se probaron en fragmentos inventados, que es donde el código no vive.

**Y la herramienta de la guardia también necesita sus propios tests.**

## L-005 · Un fallback que no avisa convierte un bug en una nada

Una defensa silenciosa —"si la pantalla pedida no es válida, mostrar la de
inicio"— no distingue un caso raro de un botón que alguien puso a propósito. En
Viajecor dejó tres botones mudos: no fallaban, no avisaban, no pasaba nada al
tocarlos. Si el destino era alcanzable y la app decidió no ir, lo correcto es ir.

## L-006 · Un test que nombra un caso no cubre el segundo caso que llega después

Los tests decían "los ahorros conjuntos avisan cuántos movimientos esconden". Al
día siguiente apareció una segunda pestaña que no avisaba nada, y **los tests
siguieron pasando**: comprobaban lo que comprobaban, y seguía siendo cierto.
Cuando la app tiene una lista de cosas que deben comportarse igual, el test
recorre la lista, no nombra un elemento.

## L-007 · Un elemento que no entra a lo ancho no se corta: ensancha la página

Una fila de botones en `display: flex` **sin `flex-wrap`** no se corta ni se
apila: desborda. Y un navegador de celular, ante una página más ancha que la
pantalla, no muestra scroll horizontal — **achica la página entera**. En Viajecor
eso hizo que toda la app se viera un 12 % más chica y que la barra de abajo
quedara fuera de la pantalla, y el error no se parecía en nada a su causa.

Vale doble acá, donde hay una tabla de doce columnas (CU-15): **la tabla se
desliza, la página no se ensancha**. Se comprueba midiendo `window.innerWidth`
en el navegador: si no da 390, algo desbordó.

Y la nota general: **ningún test de este proyecto mira el CSS**, a propósito —
testear hojas de estilo es caro y frágil. El precio es que los errores de estilo
**solo los encuentra el navegador**, y por eso el recorrido no es opcional.

## L-008 · Un conteo hecho a mano se equivoca; el archivo trae con qué contrastarlo

La primera lectura del Excel (2026-12-11, en el chat de Viajecor) informó mal dos
de las tres categorías de medicación: tomas de más en una, y fechas
corridas un día en otra. El resumen se armó a mano a partir de una lectura
correcta, y ahí se rompió. Se descubrió al releer el archivo desde cero en este
repositorio y **sumar las filas de resumen que el propio Excel trae al pie de
cada hoja**.

La contramedida va en el importador (T-009): la previa se contrasta sola contra
esos totales, hoja por hoja, y si no coinciden lo dice. Y la regla general: un
número que va a una consulta médica no se transcribe, se calcula y se contrasta.

## L-009 · Un `assert.doesNotThrow` con una función `async` aprueba siempre

En T-001 se escribió `assert.doesNotThrow(async () => armar(...))`. Una función
`async` **no lanza**: devuelve una promesa rechazada. `doesNotThrow` la llama,
no ve ninguna excepción y aprueba — aunque `armar` explote. El test no podía
fallar, y era justamente el control de que los demás tests de la guardia
fallaran por el motivo correcto.

Se encontró leyendo el test antes de la ronda de mutaciones. La regla: los
datos asíncronos se preparan **antes** (`const entrada = await ...`), y lo que
se pasa a `throws` o `doesNotThrow` es una función común. Para algo que de
verdad es asíncrono existen `assert.rejects` y `assert.doesNotReject`.

Y una de propina, del mismo día: el test de la fecha larga esperaba "jueves 11
de diciembre de 2026" porque el agente lo **supuso**. El código decía viernes y
tenía razón. Un dato que se escribe como esperado en un test se verifica con
otra herramienta, no de memoria.

## L-010 · Un archivo generado que quedó de antes hace pasar un test que tendría que fallar

En la ronda de mutaciones de T-018 se sacó la línea del build que escribe
`public/icono.png`, y **ningún test se quejó**: el test leía `public/icono.png`,
y el archivo estaba ahí, escrito por el build anterior. Comprobaba que el
archivo existiera, no que este build lo hubiera escrito.

La contramedida: los tests que leen lo que genera el build **borran la carpeta
antes de construir**. Vale para cualquier archivo generado que no esté en el
repositorio: si el test no parte de cero, está probando la historia de la
carpeta.

## L-011 · Una ronda de mutaciones que no reconstruye mata todo, y no prueba nada

En T-002 la primera ronda dio **todas las mutaciones muertas**, y era mentira.
El script corría los tests sin reconstruir `dist/`, y el test "`dist/` está al
día con `src/`" se pone en rojo ante **cualquier** cambio de `src/`. Cada
mutación moría por el motivo equivocado. Repetida reconstruyendo, sobrevivieron
cinco, entre ellas una que importa: si el nivel 1 contara como "sin dolor",
ningún test lo veía.

La regla: **una ronda donde no sobrevive nada es sospechosa**. Antes de
celebrarla, mirar *qué* test mató cada mutación. Y el script de mutaciones
reconstruye antes de correr los tests, siempre.


## L-012 · Apartar una copia "por las dudas" cada vez que se abre llena el teléfono

En T-003, al encontrar un dato roto, la app apartaba una copia intacta antes de
seguir. Los tests lo probaban abriendo **una** vez, y pasaban. El recorrido en
el navegador recargó varias veces y apareció el problema: mientras nadie guarde
encima, cada apertura encuentra el mismo dato roto y aparta **otra copia
igual**. Abrir la app todos los días durante meses habría llenado el
almacenamiento con copias idénticas, hasta que guardar fallara — es decir, la
protección contra perder datos habría terminado haciéndolos perder.

Ahora, si ya hay una copia apartada idéntica, se reusa esa. La regla: **todo lo
que la app hace al abrir tiene que poder hacerse mil veces seguidas sin dejar
rastro nuevo**. Un test que abre una sola vez no lo ve; hay que probar la
segunda apertura.

## L-013 · Una app instalada no se cierra: "hoy" puede ser ayer

Una página web se piensa como algo que se abre y se cierra. Instalada en el
teléfono, no: queda en segundo plano y vuelve tal como estaba. Si al abrirla
se calculó "hoy" una sola vez, la mañana siguiente muestra el día anterior
como "hoy", y el dolor de hoy se anota en la fecha de ayer sin que nada falle.

En T-004 se recalcula "hoy" cada vez que la app vuelve a verse
(`visibilitychange`), y si estaba en "hoy" pasa al día nuevo. Se probó en el
navegador adelantando el reloj de 23:58 a 00:05. La regla: **todo lo que se
calcula "al abrir" hay que preguntarse si vale también "al volver"**.

## L-014 · En Playwright, `fill` ya dispara el `change`

El primer recorrido de T-004 decía que un error de horas no se mostraba. El
error estaba en el guión de prueba: después de `fill` (que ya dispara `input`
y `change`) mandaba otro `change`, y ese segundo cambio —que ningún usuario
hace— borraba el mensaje. Antes de arreglar la app por lo que dice un
recorrido, confirmar que el recorrido hace lo mismo que haría una persona.

## L-015 · Una guardia que frena un cambio legítimo se afina, no se apaga

En T-005 el build se negó a construir: la guardia de privacidad buscaba
`url(` de CSS sin distinguir mayúsculas, y encontró `URL(` dentro de
`URL.createObjectURL(`, que arma el respaldo en la memoria del teléfono y no
sale a ningún lado. La tentación es sacar la regla. Lo que se hizo: que no
cuente un `url(` pegado a otra palabra, un test por cada lado (sigue frenando
`URL("x")` y `none,url(x)`; deja pasar `createObjectURL`), y probarla rompiendo
`estilos.css` de verdad. Una guardia que se apaga la primera vez que molesta
no estaba guardando nada.

## L-016 · Lo que ningún test ve: botones sin estilo

El primer recorrido de T-005 mostró los botones del respaldo y el selector de
archivo con el aspecto crudo del navegador: las clases estaban en el HTML pero
nunca se habían escrito en `estilos.css`. Los 263 tests pasaban. Es el caso que
CLAUDE.md pone como ejemplo del recorrido en el navegador, y pasó igual: **cada
clase nueva en una pantalla es un estilo por escribir**, y solo una captura lo
confirma.

## L-017 · Un valor por defecto calculado al dibujar envejece con la pantalla

La toma nueva trae puesta la hora de ahora. Pero "ahora" se calculaba al
dibujar, y una app instalada puede quedar horas en segundo plano con la
pantalla dibujada: abrirla a las 9, volver a las 14 y tocar el medicamento
anotaba la toma a las 9. Es la misma familia que L-013. Se arregló de los dos
lados: al volver a verse, la app redibuja; y si la hora no se tocó, la toma
lleva la hora del momento del toque.

La regla: **un valor por defecto que depende del reloj se toma en el momento
de usarlo, no en el de mostrarlo**.

## L-018 · Una regla de orden que "anda" por casualidad

La ronda de mutaciones de T-006 mostró que borrar la regla "las tomas sin hora
van al final" no rompía nada. La razón: en JavaScript, `null < "15:00"` y
`null > "15:00"` dan los dos `false`, y la comparación caía justo del lado
correcto. Funcionaba por un accidente del lenguaje que nadie elegiría a
propósito. Se reescribió con una clave de orden explícita, y ahora cada
mutación la rompe. Una mutación que sobrevive no siempre señala código de
más: a veces señala código que acierta sin saber por qué.

## L-019 · `toFixed` redondea mal los números que parecen exactos

El promedio se muestra con un decimal. `(29/20).toFixed(1)` da `"1.4"`, no
`"1.5"`: 1,45 no se puede guardar exacto en binario y queda como 1,4499…, que
`toFixed` redondea para abajo. Con promedios —siempre una división— pasa más
seguido de lo que parece. Se redondea antes con `Math.round(x * 10) / 10`, y
hay un test con ese caso. Lo encontró la ronda de mutaciones: sacar el
redondeo no rompía ningún test, porque ninguno usaba un número de los que
fallan.

## L-020 · "Nunca tira" escrito en un comentario no es una garantía

El lector de ZIP de Viajecor promete en su comentario que nunca tira: ante un
archivo mal formado devuelve `{ error }` con el motivo. Al escribir los tests de
T-009 con un ZIP roto a propósito —un desplazamiento que apunta afuera del
archivo— tiró `RangeError`. Nadie lo había probado con un archivo roto **así**:
los tests de allá rompían otras partes. Se agregaron dos guardas (el
encabezado tiene que caer dentro del archivo, y los datos también) y tests que
rompen cada una. Una promesa sobre el comportamiento ante errores se prueba
rompiendo el archivo de cada forma que el código lee, no una.

## L-021 · Una guarda que parece de más puede estar cuidando la regla 3

La ronda de mutaciones de T-009 marcó como "sobrevivientes" las líneas que
dejan como texto una celda de texto y como booleano una de VERDADERO/FALSO:
sin ellas, el texto se pasaba por `Number()` y los tests seguían en verde. Pero
`Number(' ')` es `0`: una celda del dolor con un espacio escrito se habría
leído como **sin dolor**, que es justo lo que la regla 3 prohíbe. Y un
VERDADERO se habría leído como nivel 1. No eran de más: faltaba el test que lo
dijera. Ante una mutación que sobrevive, antes de borrar la línea, preguntarse
qué entrada la necesitaría.

## L-022 · Una captura en la raíz termina en un commit

En T-003, un recorrido guardó siete capturas en la raíz del repositorio y
entraron en el commit sin que nadie lo notara. Eran de datos inventados, pero
la regla 7 dice que una captura de datos reales nunca entra, y el día que el
recorrido use un respaldo real la misma costumbre la sube. Se borraron en
T-009 y `.gitignore` ahora deja afuera `/*.png`. Las capturas van al
directorio de trabajo temporal, nunca al repositorio.

## L-023 · "Redundante" depende de por qué puerta entra el dato

En T-010, la ronda de mutaciones marcó dos cosas que parecían iguales y no lo
eran. Convertir la dosis a texto antes de pasársela al modelo sobraba: el
modelo ya rechaza una dosis que no es texto, en la misma puerta, y se borró.
Filtrar los comentarios en blanco también parecía sobrar, porque al anotar el
modelo ya los limpia. Pero un día también entra por otra puerta —un respaldo
editado a mano, que la lectura no limpia—, y por ahí un comentario de puros
espacios sí llega. Ese filtro se quedó, con un test que entra por esa puerta.
Antes de borrar una guarda "repetida", mirar todas las puertas por las que
llega el dato, no solo la del formulario.

## L-024 · Una mutación sobrevive cuando el dato del test coincide por casualidad

En T-011 sobrevivieron dos mutaciones con tests que parecían cubrirlas. Sacar
el orden por nombre de los crónicos no rompía nada porque, en el test, el
orden por nombre y el orden por fecha daban lo mismo. Mostrar el nombre de la
primera toma en vez del del catálogo tampoco, porque la toma mal escrita del
test iba última. El código estaba bien y el test pasaba por las razones
equivocadas. Al armar los datos de un test que prueba un orden o una
preferencia, elegirlos para que **la respuesta incorrecta dé otra cosa**:
si dos criterios coinciden en el ejemplo, el ejemplo no distingue entre ellos.

## L-025 · El mes en curso parece una mejora

En el primer recorrido de T-012, la línea de días con dolor bajaba de 26 a 6
en diciembre. Los números eran correctos: diciembre iba por el día 11. Pero
una línea llena que baja se lee como "este mes estoy mejor", y el punto hueco
solo no alcanzaba para frenar esa lectura. Por eso el tramo que llega a un mes
incompleto va punteado. Ningún test lo iba a ver: el dato estaba bien, lo que
mentía era el dibujo. **Todo gráfico se mira con el mes en curso adentro**,
que es como lo va a abrir el usuario casi siempre.

Y una de método: en el mismo recorrido, tocar el gráfico "no hacía nada". Era
el script, que hacía clic por coordenadas en una parte de la página que no se
veía. Antes de arreglar la app, confirmar que la prueba toca lo que cree que
toca (acá, `elementFromPoint`).

## L-026 · Una captura con el mismo nombre puede mostrar la versión vieja

En T-013 se corrigió un estilo, se volvió a sacar la captura con el mismo
nombre de archivo, y la captura "no cambiaba". El navegador sí tenía el estilo
nuevo (se comprobó con `getComputedStyle`); lo viejo era la imagen que mostraba
el visor, que no volvía a leer un archivo reescrito con el mismo nombre. Es
probable que lo mismo haya pasado en T-012 con una captura que "todavía tenía"
un error ya arreglado. **Cada ronda de capturas, con nombres nuevos.** Y si
una captura contradice lo que dice el navegador, creerle al navegador y
revisar la captura.

## L-027 · Guardar al salir de un campo se come el toque siguiente

Se escribe un comentario y, sin cerrar el teclado, se toca el nivel "4". El
nivel no cambiaba. Salir del campo dispara el guardado (`change`) y el
guardado redibuja; el redibujo reemplaza el botón "4" por uno nuevo entre que
el dedo baja y que sube, y el `click` no llega a ningún botón. Le pasaba igual
a las horas del dolor desde T-004, y ningún recorrido lo había visto porque
todos salían de un campo tocando un lugar vacío.

El arreglo es general (`app.js`): mientras dura un toque, el redibujo espera.
"Mientras dura" es **hasta el `click`**, no hasta levantar el dedo: en un
teléfono el foco se mueve recién después de levantarlo, justo antes del
`click`. Con el mouse alcanzaba esperar al `pointerup`; con el dedo, no. Por
eso el recorrido prueba los dos (`tap` y `click`).

Y la de método: **un recorrido tiene que salir de cada campo tocando el botón
siguiente**, no el título de la página.

## L-028 · Escribir el test con las palabras exactas encuentra la gramática rota

En T-015 la leyenda de un período de un día decía "el día anteriores": la
frase se armaba como "${cuántos} anteriores", y "anteriores" estaba fuera de la
parte que cambiaba con el número. Ningún recorrido lo vio porque los datos de
prueba no tenían un período de un día. Lo encontró escribir el test del caso
borde **con la frase entera esperada**, no con un pedazo. Cuando un texto
cambia con un número, la palabra que concuerda va adentro de la parte que
cambia, y el test del 1 se escribe completo.

## L-029 · Redibujar todo manda las tablas deslizables al principio

La app dibuja reemplazando todo el HTML de la pantalla. Eso hace que una tabla
que se deslizó de costado vuelva al principio con cualquier toque, aunque sea
en otra tarjeta. Con la tabla de la evolución casi no se notaba, pero la
rejilla se desliza siempre. Pasa lo mismo que con el foco (T-004): **todo
estado que vive en el navegador y no en `vista` se pierde al redibujar**, y
hay que guardarlo y devolverlo a mano. El arreglo está en `app.js`: las tablas
con `data-desliza` recuerdan su posición. Ningún test de Node lo puede ver;
lo prueba el recorrido, deslizando la tabla y tocando otra cosa.

## L-030 · Las instrucciones envejecen en silencio

Un texto que dice "tocá **Cambiar la dosis**" sigue diciéndolo cuando el botón
pasa a llamarse de otra forma, y ningún test de la pantalla se entera. En T-017
se agregó un test con la lista de rótulos que nombran las instrucciones: cada
uno tiene que estar en el texto **y** en alguna pantalla. La ronda de
mutaciones lo probó cambiando el rótulo en la pantalla, no en el texto. Ese
mismo test encontró de entrada un falso negativo: un rótulo cortado por un
salto de línea en el texto. Por eso se compara con los espacios normalizados.
Si se agrega a las instrucciones un botón nuevo, va también en esa lista.

## L-031 · En el teléfono, elegir un archivo saca la app de la pantalla

En la computadora, el selector de archivos es una ventana encima de la página.
En un teléfono es otra pantalla: la app pasa a segundo plano y, al volver,
llega `visibilitychange`. La app lo usa para redibujar (por si cambió el día),
y redibujar reemplaza el campo de archivo **antes** de que el navegador avise
qué se eligió. El aviso le llegaba al campo viejo, que ya no estaba en la
página, y como la app lo escuchaba en la página, se perdía sin un error. Pasaba
con el Excel y con el respaldo desde v0.7.0, y nadie lo vio porque todo se
probó en una computadora.

El arreglo es escuchar el campo mismo desde que se toca, y no solo la página.
La lección general: **todo lo que el navegador entrega después de un rato** (un
archivo, un permiso, una respuesta) **puede llegar a un elemento que un
redibujo ya reemplazó**. Y un recorrido en el navegador de la computadora no
es un recorrido en el teléfono: el de T-019 simula el segundo plano a mano.

## L-032 · Los nombres de clase del CSS son de todos

La barra de abajo se llamó primero `.barra`, que ya era el nombre de la barra
de cada día de la semana (T-013). La regla nueva —`position: fixed`— se aplicó
también a esas siete barras, que quedaron flotando sobre la pantalla y
tapando botones. Ningún test de Node lo podía ver, porque el HTML era correcto;
lo vio el recorrido, cuando un toque no llegó a su botón. La guardia de
nombres repetidos del build cubre el JavaScript, no el CSS. **Antes de usar un
nombre de clase nuevo, buscarlo** (`grep -n "\.nombre\b" src/estilos.css`).

## L-033 · Un caso que no estaba en los datos de prueba: seis meses

Las etiquetas del eje de la evolución se pisaban con seis meses: la primera y
la última se apoyan hacia adentro y quedaban encima de su vecina. El test
comprobaba una separación mínima de 44 **entre centros**, que no es lo mismo
que "no se pisan": para las de las puntas hace falta más. Pasó desde T-012 sin
que nadie lo viera porque los recorridos usaban cuatro o cinco meses. El test
ahora prueba también 5 y 6 meses, y la separación sale de medir una etiqueta.

Y la de método: **al cambiar un color, buscar las frases que lo describen.**
"Más oscuro es más dolor" quedó falsa con el semáforo (el 0 es el más oscuro)
en tres lugares, y ningún test lo podía ver.

## L-034 · Copiar con `{ ...x }` cambia el tipo si `x` es una lista

Al limpiar los horarios, cada uno se copiaba con `{ ...h }` antes de sacarle
los campos vacíos. Si lo guardado traía una lista donde iba un horario
(`[['09:00']]`), la copia la convertía en `{ 0: '09:00' }`, y el error que
llegaba al usuario era "campo desconocido: 0" en lugar de "no tiene forma de
horario". Lo vio un test de datos rotos, no el uso normal.

La regla: **una función que limpia no arregla la forma**. Lo que no tiene la
forma esperada se deja pasar sin tocar, para que la validación lo diga con su
nombre. Mirar si es objeto no alcanza: una lista también es un objeto.

## L-035 · El primer `select` de la app llegó sin los estilos de todos

La app no tenía ningún `<select>` hasta T-024. Las reglas de base (la letra que
se hereda, el alto mínimo de 44 px, el borde) nombraban uno por uno los
controles que existían —`input`, `button`, `textarea`— y el selector salió con
la letra del sistema, más chica que todo lo demás. Ningún test lo podía ver; lo
mostró la captura del recorrido.

La regla: **al agregar un tipo de control nuevo, buscar las reglas que nombran
a los otros** y sumarlo ahí. Y de paso: los recorridos viejos (T-009) se
rompieron con la barra de abajo de T-020 porque buscaban la sección de
importar en la pantalla de inicio; se adaptaron para tocar antes la pestaña.


## L-036 · Un test que dependía de la hora que el ayudante dice que es "ahora"

En T-025 un test anotó una toma a las 13:30 y esperaba "se cumplen a las
17:30", sin mirar que el ayudante de los tests fija "ahora" a las 14:20: el
test pasaba por la razón equivocada en un caso y fallaba en otro. Con las horas
de un reloj, **el test tiene que decir explícitamente qué hora es**, o leerla
del mismo lugar que el código. Y la ronda de mutaciones encontró algo que los
tests no: un día pasado con una familia que solo tenía regla de horas dibujaba
un título sin nada debajo. Un bloque que puede quedar vacío necesita su test
del caso vacío.

## L-037 · Un test que recorta el HTML tiene que recortarlo de los dos lados

Los tests de la Evolución recortaban la pantalla "desde la lectura hasta el
final". Con T-026 la tabla de abajo empezó a decir "Días con medicación de
rescate", y un test que pedía que la lectura *no* lo dijera falló, aunque la
lectura estaba bien. El mismo problema, al revés, pasó con el gráfico de días
con más de 3: el recorte se llevaba el gráfico nuevo, que tiene otras marcas.
**Un recorte que solo dice dónde empieza crece con la pantalla**; un
`doesNotMatch` sobre él es el primero en mentir. Recortar entre dos marcas.
Y la ronda de mutaciones mostró que el gráfico nuevo podía usar la escala del
otro sin que nadie se quejara: dos gráficos parecidos necesitan un test que
los distinga.

## L-038 · Una mutación por texto puede caer en otra función con el mismo texto

En la ronda de T-027, la mutación "sacar la guarda de familia inválida" buscaba
la línea por su texto, y ese texto estaba igual en dos funciones. El script lo
vio dos veces y no aplicó nada; la segunda prueba, a mano, borró la de
`fijarReglas` en vez de la de `agregarMarca`, y los tests que fallaron eran de
otra cosa. **Una mutación hay que verificar que cayó donde se quería**: con un
texto que sea único, o con el número de línea mirado antes de borrar.

## L-039 · Un test con una sola familia no ve una familia repetida

En el Mes de T-028 se suman, al mes en curso, las familias con reglas que no
tienen tomas. La ronda de mutaciones mostró que sacar el "que no tenga tomas"
no rompía nada: la familia con tomas aparecía dos veces y el test, que buscaba
"Triptanes" con una expresión, la encontraba igual. Lo mismo con el orden: si
cada test tiene una sola familia, cualquier orden da bien. **Cuando una lista
se arma juntando dos fuentes, el test tiene que mirar la lista entera** —qué
títulos y en qué orden—, no buscar que cada cosa esté.

## L-040 · Una guarda de forma que ningún test hace falta… hasta que llega un texto

La lectura de la forma 4 mira si unas reglas guardadas tienen la regla vieja
con `'porSemana' in reglas`. La ronda de mutaciones mostró que sacar la guarda
"¿es un objeto?" no rompía ningún test: todos los casos de prueba eran objetos
o `null`. Con un respaldo editado a mano donde las reglas de una familia son
un texto, `in` tira una excepción y **la lectura entera se cae**, no solo esa
regla. Las guardas de forma se prueban con los tipos que no son el esperado:
`null`, un texto, un número.

## L-041 · Un formulario en línea a 320 px se come el campo

El campo para cambiar el nombre de una marca usó el mismo formulario en línea
que "Agregar una marca" (campo + botón). Con un botón de texto largo
("Cambiar el nombre"), a 320 px el campo quedó de cuatro letras: el nombre que
se quería corregir no se podía leer. Ningún test lo ve; lo mostró la captura.
**Un campo que trae un valor para corregir necesita espacio para leerlo**: si
no entra al lado del botón, el botón baja (`flex-wrap` y un ancho base para el
campo).

## L-042 · Un ayudante de test que limpia los datos esconde el caso que se quiere probar

Para probar que una lista de etiquetas vacía no marca el inicio, el test armó
el día con el mismo ayudante de siempre, que pasa por `anotarDia`, y
`anotarDia` saca las listas vacías: el caso nunca llegaba a la función. La
mutación lo mostró. **Los casos raros —los de un respaldo editado a mano— se
arman a mano**, sin pasar por las funciones que los limpian.

## L-043 · Lo que entra en una celda grande se pisa en una chica, y solo la captura lo ve

El calendario de consumos reusa las celdas del calendario del dolor: fecha
chica en la esquina, número grande al medio. Dentro de una tarjeta, a 320 px,
la celda mide 32 px en vez de 42, y el "10" de la fecha quedó pegado al número.
Los tests pasaban y el ancho de la página daba bien: **ninguna medida lo
detecta, solo mirar la captura**. Al reusar un componente en un lugar más
chico, mirar la captura en el ancho más angosto, no solo los números.

## L-044 · Darle fondo a un texto deja ver lo que antes se pisaba sin que se notara

A 320 px, la fecha chica de la esquina y el número grande de cada día ya se
tocaban, pero sin fondo no se notaba. Al darles un parche liso para que la
trama no los cruzara, uno tapó al otro: primero la fecha cortaba el número,
después el número tapaba la fecha. El arreglo no era cuál va encima sino
separarlos (el número baja medio rem). **Antes de darle fondo a un elemento,
mirar si ya se superponía con otro.**
