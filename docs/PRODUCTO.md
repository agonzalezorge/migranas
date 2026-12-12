# Producto — Migrañas

> Documento vivo. Se actualiza **en el mismo cambio** que agrega o modifica una
> función, nunca "después".

## 1. El problema

El usuario sufre migrañas y lleva desde mayo un registro en Excel. Ese registro
sirve para dos cosas que hoy cuestan trabajo:

1. **Entender su propia enfermedad**: si está mejor o peor que hace tres meses,
   si hay días de la semana peores, si un tratamiento nuevo cambió algo.
2. **Llevarle datos a su neurólogo**: cuántos días con dolor tuvo el mes pasado y
   cuántos días tomó medicación de rescate, que es el número que la consulta mira.

El Excel no contesta ninguna de las dos sin trabajo manual, y anotar en una
planilla desde el celular —justo el día que duele— es exactamente cuando no se
anota.

## 2. Qué es Migrañas

Una app que se abre **desde una dirección web**, sin instalar nada, que después
funciona **sin conexión**, guarda todo **en el dispositivo** y permite **bajar
un respaldo** en cualquier momento.

**Se publica en Vercel** (decidido por el usuario el 2026-12-11, D-013) para que
cada cambio llegue solo, sin volver a bajar un archivo. Lo que se publica es el
**programa**; lo que anotás nunca sale del teléfono. La misma app sigue
existiendo como **un solo archivo HTML** (`dist/migranas.html`) que se puede
abrir desde el disco, byte a byte igual al publicado.

## 3. Usuario

Una persona, en su propio celular (Android, Chrome). Sin cuentas, sin servidor,
sin compartir. Si eso cambia, cambia este documento primero.

## 4. Vocabulario

| Palabra | Qué es |
|---|---|
| **Día** | Un registro diario: el nivel de dolor, y opcionalmente uno o más horarios del dolor (inicio y fin), síntomas, etiquetas y comentario. Hay como mucho uno por fecha. |
| **Síntoma** | Una opción de una lista de botones que se tocan para marcarla. La lista crece: un síntoma escrito a mano pasa a ser un botón más. |
| **Nivel** | La intensidad del dolor ese día, de 1 a 5. El 0 es *sin dolor*. |
| **Toma** | Un evento: una vez que el usuario consumió un medicamento de rescate. Varias por día. Lleva hora, salvo las importadas del Excel, que no la tienen (RN-10). |
| **Tratamiento** | Un medicamento crónico **en una dosis**, con fecha de inicio y de fin (o abierto). Un cambio de dosis cierra un período y abre otro. |
| **Medicamento** | Una entrada del catálogo: nombre, si es de rescate o crónico, y su máximo de días por mes. |
| **Etiqueta** | Texto libre que agrupa días: `vino`, `dormí mal`, `menstruación`. Es el mecanismo de los posibles disparadores. |

## 5. Reglas de negocio

**RN-01 · La escala es 1 a 5, y el cero existe.** 1 es el dolor más leve que vale
la pena anotar y 5 el peor. **0 es un día sin dolor**, y es un dato: un mes con
veinte ceros anotados dice algo muy distinto de un mes con veinte días en blanco.

**RN-11 · Las cuentas van por umbral, no por "con dolor".** Decidido por el
usuario el 2026-12-12 (D-032): casi nunca anota un 0, así que "días con dolor"
y "días sin dolor" no separaban nada. Los días anotados se cuentan en **tres
grupos: menos de 3, 3 y más de 3**, en el mes, la evolución y el antes y
durante de un tratamiento. El 0 se sigue anotando y sigue entrando en los
promedios, dentro de "menos de 3". El umbral vive en un solo lugar
(`UMBRAL` en `core/escala.js`). En las pantallas no queda ninguna mención a
"sin dolor" o "con dolor".

**RN-12 · La medicación de rescate se cuenta por familia.** Decidido por el
usuario el 2026-12-12 (D-032): hay tres familias, **antiinflamatorios**,
**triptanes** y **analgésicos u otros**, las tres columnas del Excel. Cada marca
es un medicamento aparte, con su nombre, y las de una misma familia **suman
juntas** en las reglas y en los totales: dos marcas de triptán son dos
triptanes. La familia la elige el usuario; la app solo la pone sola cuando el
nombre del medicamento **es** el de una familia (el de cada columna del Excel),
nunca adivinando por una marca. Los crónicos no tienen familia.

**RN-13 · Las reglas de cada familia las fija el usuario, y la app solo cuenta.**
Decidido por el usuario el 2026-12-12 (D-032, D-042): cada familia puede tener
hasta cuatro reglas, todas opcionales y en este orden — **días con consumo en
los últimos 7 días** (el día y los seis anteriores), **días con consumo por
mes** (RN-07), **consumos por día** (muchos no la tienen) y **horas entre
tomas**. Las de días cuentan días, no consumos: tres pastillas en un día son un
día. Ninguna viene de fábrica.

Lo que más se ve en el Día de **hoy** son **los días de rescate disponibles**:
una tarjeta arriba de todo con, por familia, cuántos días quedan en los últimos
7 y en el mes, en números grandes. La tarjeta de tomas dice lo que queda de
consumos hoy y a qué hora se cumplen las horas desde la última toma con hora.
Un día pasado muestra lo usado ("1 de 2"), sin "quedan" ni tarjeta de
disponibles. El Mes en curso dice cuántos días quedan del mes y de los últimos
7. Pasarse no pinta nada de rojo ni frena nada (RN-05): dice "0" y cuántos se
anotaron. Ver D-038, D-042.

**RN-02 · Un día sin anotar no se cuenta como cero, nunca.** Dicho por el usuario
el 2026-12-11: *"quiero que se distinga un 0 de un NA al calcular promedios; los
días sin dato no deben incluirse en los denominadores"*.

Entonces, en todo cálculo:

- Un **0** (anotaste que no te dolió) **suma al numerador como 0 y cuenta en el
  denominador**. Es un dato.
- Un **día sin anotar** no entra en ninguno de los dos. No existe para el
  promedio.

Y **toda pantalla que muestre un promedio dice sobre cuántos días lo calculó y
cuántos faltan**. Es la regla más importante del proyecto: un promedio que se come
los días sin anotar le dice al usuario que está mejor de lo que está, y eso es
exactamente lo que no puede pasar en un dato que va a una consulta médica.

> Esto obliga a que las tres cosas sean distinguibles **en el dato, no solo en la
> pantalla**: sin dolor es `0`, sin anotar es la ausencia del registro. Si alguna
> vez se guarda un `0` por defecto al crear un día, la regla se rompe en silencio
> y ningún test la va a ver salvo que haya uno escrito para esto.

**RN-03 · Todo texto que agrupe se normaliza** antes de comparar: sin tildes, sin
mayúsculas, sin espacios de más. Vale para medicamentos, síntomas y etiquetas. Se
guarda como el usuario lo escribió, se compara normalizado.

**RN-04 · Ningún cálculo tiene un límite de filas escrito a mano.**

**RN-05 · La app cuenta, no interpreta — pero sí pinta.** Son dos cosas distintas
y conviene no confundirlas:

- **No diagnostica, no aconseja y no alarma.** No dice "esto es mucho", no pone
  un signo de exclamación rojo sobre un mes malo, no sugiere cambiar ninguna
  medicación. Quien interpreta es el usuario con su neurólogo.
- **Sí usa una escala de colores para que el dato se lea de un vistazo**, que es
  un pedido explícito del usuario (2026-12-11). El color codifica **cuánto
  dolor**, igual que la altura de una barra: es el dato, no un juicio. Un 5
  oscuro no es la app diciendo "mal", es la app diciendo "cinco".

La prueba para distinguirlos: si el color depende de **el valor**, va; si depende
de si ese valor es *bueno o malo según alguien*, no va.

**RN-06 · Cero red.** Acá hay datos de salud. No salen del dispositivo salvo que
el usuario baje un respaldo y decida qué hacer con él.

Publicar la app no cambia esta regla: lo que prohíbe es que **la app** le hable
a internet mientras se usa. Servir el programa desde algún lado es inevitable
en un teléfono; los datos siguen sin moverse. Y en la versión publicada la regla
tiene **dos defensas**: la guardia de construcción mira el código, y la política
de seguridad de `vercel.json` le prohíbe al navegador conectarse aunque el
código lo pidiera.

**RN-07 · El máximo mensual de cada familia lo fija el usuario.** Desde v0.25.0
es de la familia (RN-12) y no de cada medicamento, y es una de sus reglas
(RN-13). La app no
trae ninguno de fábrica, porque el número depende del fármaco y de lo que le dijo
su neurólogo. Se muestra como `9/10 días`: el número y su máximo, sin mensaje
interpretándolo. Ver RN-05 — colorear el nivel de dolor es mostrar el dato;
poner en rojo un mes porque pasó un umbral es juzgarlo, y eso es del médico.

**RN-08 · Los datos viejos se recodifican una sola vez, y se dice.** Los registros
de mayo a noviembre están en escala 1-10 y se convierten con la tabla de §7. El
resultado queda guardado ya convertido, y la app anota en qué fecha pasó, para que
nadie mire un promedio de junio pensando que es de la escala vieja.

**Diciembre no se recodifica.** Su hoja todavía dice "Dolor (1 - 10)" en el
encabezado, pero el usuario confirmó (2026-12-11) que desde el 1 de diciembre ya
anota en 1 a 5. Los valores de diciembre caben en las dos escalas, así que mirar
los números no alcanza para saberlo: **la regla es por fecha, no por valor**.
Recodificarlo por error bajaría el mes sin que nada falle.

**RN-09 · El repositorio es público; los datos no entran en él.** El código es
de todos, los datos son del usuario. Ningún archivo del repositorio —documentos,
tests, ejemplos, capturas, mensajes de commit— lleva un dato real: ni niveles,
ni conteos, ni medicamentos, ni dosis, ni comentarios. Los tests usan datos
inventados. `.gitignore` deja afuera `*.xlsx` y los respaldos, pero esa es la red
de abajo: la regla es no traerlos.

**RN-10 · Lo que no se sabe no se inventa.** Una toma importada del Excel no
tiene hora porque el Excel nunca la tuvo; queda **sin hora**, y la pantalla lo
muestra como "sin hora", no como 00:00. Una hora inventada es un dato falso que
después nadie distingue de uno real. Vale igual para cualquier campo que la
importación no pueda conocer.

## 6. Casos de uso

| # | Caso | Estado |
|---|---|---|
| CU-01 | Anotar el nivel de dolor del día | **Hecho** (v0.6.0; comentario y etiquetas, v0.16.0; varios horarios, v0.23.0) |
| CU-02 | Anotar una toma de medicación de rescate | **Hecho** (v0.8.0; familias, v0.24.0; reglas y lo disponible, v0.25.0; agregar una marca, v0.27.0; reglas de días y disponibles arriba, v0.29.0; editar una marca, v0.30.0; solo marcas, v0.31.1) |
| CU-03 | Marcar un tratamiento crónico por período | **Hecho** (v0.12.0) |
| CU-04 | Escribir el comentario del día | **Hecho** (v0.16.0) |
| CU-05 | Ver el mes: calendario y resumen | **Hecho** (v0.10.0; el bloque de medicación, v0.13.0; trama de rescate, v0.31.2) |
| CU-06 | Ver la evolución mes a mes | **Hecho** (v0.14.0; medicación de rescate, v0.26.0) |
| CU-07 | Ver el promedio por día de la semana | **Hecho** (v0.15.0) |
| CU-08 | Ver la medicación del mes, por familia | **Hecho** (v0.13.0; por familia, v0.26.0; calendario de consumos, v0.31.0) |
| CU-09 | Ver si un tratamiento cambió algo | **Hecho** (v0.17.0) |
| CU-10 | Cruzar etiquetas con el dolor | **Hecho** (v0.16.0; el día siguiente, v0.28.0; desde el primer día con etiqueta, v0.30.1) |
| CU-11 | Bajar un respaldo y volver a cargarlo | **Hecho** (v0.7.0) |
| CU-12 | Importar el Excel (una vez) | **Hecho** (v0.11.0) |
| CU-13 | Corregir y borrar lo anotado | **Hecho** (v0.9.0) |
| CU-14 | Entender la app sin que nadie la explique | **Hecho** (v0.19.0) |
| CU-15 | **La rejilla**: meses en columnas, alineados por día de la semana | **Hecho** (v0.18.0) |

**Las pantallas** (v0.20.0, D-033): una barra fija abajo con **Día**,
**Resumen** (el mes y la evolución, que se eligen arriba), **Tratamientos** y
**Datos** (el respaldo, la importación del Excel y las instrucciones). Las
notas de "Cómo quedó" de más abajo dicen dónde estaba cada cosa en su versión.

### CU-01 — Anotar el nivel de dolor del día

**Lo que tiene que ser rápido**: abrir la app y anotar el día en **un toque**.
Cinco botones grandes del 1 al 5, más uno de *sin dolor*. Todo lo demás
—horas, síntomas, etiquetas, comentario— es opcional y va debajo.

**Las horas del dolor** (decidido por el usuario el 2026-12-11): hora de inicio y
hora de fin. Se puede anotar solo el inicio —todavía duele, o no te acordás
cuándo paró— pero no solo el fin. Si el fin es más temprano que el inicio, el
dolor cruzó la medianoche y queda en el día en que empezó. Un día con 0 no
lleva horas.

**Varios horarios** (decidido por el usuario el 2026-12-12, D-032): si el dolor
para y vuelve, el día tiene **un solo nivel** y **varios horarios**, cada uno
con su inicio y, si se sabe, su fin. Cada horario muestra lo que duró, y con dos
o más se muestra el total del día, solo si todos tienen fin. Se guardan en el
orden en que se anotaron. Quitar un horario se puede deshacer.

**Los síntomas** (decidido por el usuario el 2026-12-11): **botones de opción
múltiple**, todos a la vista, que se tocan para marcar y desmarcar. Al lado, un
campo para escribir uno que no está: al guardarlo, **pasa a ser un botón más**
para siempre, aunque después se desmarque. Se comparan normalizados (RN-03):
escribir uno que ya existe con otras mayúsculas o tildes marca el que ya estaba.
La lista empieza vacía; la arma el usuario.

**Comentario y etiquetas** (v0.16.0, CU-04 y CU-10, D-028): van en la misma
tarjeta de detalle, debajo de los síntomas. Las etiquetas funcionan como los
síntomas —fichas que se tocan, y una escrita queda como ficha—. El comentario
es un campo de texto que se guarda al salir de él; vaciarlo lo saca, con
"Deshacer". En la pestaña "Evolución", la tarjeta "Por etiqueta" pone, para
cada etiqueta usada, el promedio de los días que la tienen, el de **los días
siguientes** (sin la etiqueta, después de uno anotado con ella; v0.28.0) y el
de los demás días anotados —**contando desde el primer día con alguna etiqueta**
(v0.30.1, D-044): los días de antes no las tenían—, cada uno con sus días, y dice que eso no muestra qué
causó qué.

La app abre en el día de hoy. Si hoy ya está anotado, lo muestra y deja
corregirlo. Si hay días anteriores sin anotar, lo dice sin regañar y deja saltar a
cualquiera de ellos: el día que peor duele es el día que no se anota, y el
registro se completa después.

### CU-02 — Anotar una toma de medicación de rescate

Un evento con fecha, hora, medicamento y cantidad. Varias por día. El medicamento
se elige del catálogo o se escribe (y queda en el catálogo).

**La hora importa** y por eso viene puesta en la de ahora: dos tomas el mismo día
a cuatro horas de distancia no son lo mismo que dos tomas juntas.

Las tomas que vienen del Excel **no tienen hora** (RN-10): el modelo de datos
tiene que aceptar una toma sin hora, y toda pantalla que ordene o agrupe por hora
tiene que saber qué hacer con ellas.

**Las familias** (RN-12): cada medicamento de rescate va en una familia, que se
elige en Tratamientos. Uno escrito por primera vez queda sin familia, y se avisa
en ese momento; en Tratamientos aparece primero, con la cuenta de cuántos no
tienen familia.

**Agregar una marca** (v0.27.0): en Tratamientos, cada familia tiene un campo
para agregar una marca sin anotar ninguna toma; desde ese momento es un botón
en el Día. Una que ya está no se duplica ni cambia de familia: se dice dónde
está.

**Editar una marca** (v0.30.0): en Tratamientos, debajo de cada marca,
"Editar" permite cambiarle el nombre —también en todas sus tomas— o quitarla de
la lista. El nombre de otra marca que ya está las junta en una (con
"Deshacer"), que es como se arregla una marca cargada dos veces. Una marca con
tomas no se quita: borraría tomas sin que se note.

**Solo marcas en el Día** (v0.31.1, T-033, decidido por el usuario el
2026-12-12): los medicamentos que se llaman como una familia ("Triptanes",
"Analgésicos u otro", los de las columnas del Excel) no son botones. Lo que se
toma es una marca; si la familia no tiene ninguna, se agrega en Tratamientos y
desde ahí aparece. Esos nombres siguen en el catálogo y en Tratamientos, porque
las tomas viejas los usan.

**Las reglas** (RN-13, v0.25.0): en Tratamientos, cada familia tiene sus reglas
y "Fijar las reglas". En el Día, la tarjeta de medicación de rescate muestra lo
disponible según esas reglas, familia por familia.

**Los consumos del día** (v0.26.0): debajo de las tomas, cuántos consumos hubo
ese día y de qué familia ("3 consumos este día: Antiinflamatorios 2 ·
Triptanes 1").

### CU-03 — Marcar un tratamiento crónico por período

Nombre, dosis, fecha de inicio y fecha de fin — o abierto, si lo sigue tomando.
Son períodos largos, se cargan de a uno y casi no se tocan.

**No genera eventos diarios.** Un tratamiento es un período, no 90 tomas: si se
modelara como tomas, el conteo de rescate del mes se contaminaría con el crónico y
el número que va a la consulta dejaría de significar lo que significa.

**Cada dosis es su propio período** (decidido 2026-12-11). Una subida de dosis
cierra el período anterior el día antes y abre uno nuevo. Así CU-09 puede contestar
"¿cambió algo cuando subí la dosis?"; si se guardara un solo período por
medicamento, esa pregunta dejaría de tener respuesta. Para que cargar una
titulación no sea tedioso, la pantalla ofrece "cambiar dosis" sobre un período
abierto, que hace las dos cosas de un toque.

**Cómo quedó** (v0.12.0, D-024): una pestaña "Tratamientos". Cada medicamento
muestra sus períodos en orden, con la dosis, las fechas, cuántos días lleva o
duró, y cuál está en curso. Sobre cada período: "Cambiar la dosis" (si sigue
abierto), "Terminó" o "Cambiar cuándo terminó" (vacío lo reabre), y "Quitar",
que se puede deshacer. Al pie, plegados, los comentarios anotados, para cargar
los períodos que estaban escritos en el Excel.

### CU-05 — Ver el mes

Un **calendario del mes** donde cada día es un cuadrito del color de su nivel
—la misma rampa de §8, de modo que un mes se compara con otro de un vistazo—, los
días sin anotar se distinguen a simple vista por no tener relleno, y los días con
medicación llevan una marca: desde v0.31.2 (T-034, pedido por el usuario), una
trama de rayas diagonales cruzadas encima del color del día, en vez de un
circulito en la esquina que se veía poco. Debajo:

- Promedio del mes, **con cuántos días lo calculó y cuántos faltan** (RN-02).
- Días con menos de 3, con 3 y con más de 3, y días sin anotar (RN-11; hasta
  v0.21 eran días con dolor y sin dolor).
- El bloque de medicación del CU-08.

### CU-06 — Evolución mes a mes

Una línea con el promedio de cada mes, y otra con los días con más de 3 (hasta
v0.21, los días con dolor; RN-11). Se toca un
punto y abajo dice de qué mes es y cuánto valía cada línea ahí.

**Un mes incompleto se marca como incompleto**, siempre (RN-02).

**Cómo quedó** (v0.14.0, D-026): una pestaña "Evolución" con dos gráficos
chicos, uno arriba del otro y con los mismos meses: el promedio (eje fijo de 0
a 5) y los días con dolor (desde 0). Desde el primer mes con algo anotado hasta
el de hoy. Un mes incompleto lleva el punto hueco y el tramo que llega a él
punteado; un mes sin ningún día anotado no tiene punto y corta la línea. Se toca
cerca de un mes, o se usan las flechas, y abajo dice su promedio, días con
dolor, sobre cuántos días anotados, cuántos faltan y si vino de la escala vieja,
con un botón al calendario de ese mes. Plegada, la tabla con todos los números.

### CU-07 — Promedio por día de la semana

Siete barras. Contesta "¿me duele más los lunes?", que es una de las preguntas que
el usuario no puede responder hoy. Cada barra dice sobre cuántos días se calculó.

**Cómo quedó** (v0.15.0, D-027): en la pestaña "Evolución", debajo de los
gráficos. Siete barras acostadas, de lunes a domingo, con el nombre a la
izquierda y el promedio con sus días a la derecha. El largo va de 0 a 5,
siempre. Con todo el registro, y dice de qué fecha a qué fecha. Un día de la
semana sin nada anotado dice "sin días anotados", sin barra ni cero.

### CU-08 — La medicación del mes, por familia

Por **cada** familia de rescate usada ese mes, dos números:

- **Días con medicación `#/X`**, por familia (RN-12, v0.26.0): todas sus
  marcas juntas, y X es la regla de días por mes de la familia (RN-07, RN-13).
  Si no tiene esa regla, se muestra solo el número. Un medicamento sin familia
  se cuenta solo, con su nombre.
- **Consumos**: cuántas unidades en total, que no es lo mismo que días — tres
  pastillas en un día son 1 día y 3 consumos, y la diferencia es información.
  **Es la suma de las cantidades** (decidido por el usuario el 2026-12-11): dos
  pastillas tomadas juntas son una toma de cantidad 2, y cuentan como dos
  consumos.

Los tratamientos crónicos se listan aparte, como períodos activos ese mes.

**Cómo quedó** (v0.13.0, D-025): una tarjeta "Medicación" debajo del resumen
del mes. Cada medicamento de rescate tiene sus dos números ("Días con
medicación" y "Consumos") y, plegado, el campo para fijar o cambiar su máximo
de días por mes; vacío, no hay máximo. Llegar al máximo se ve igual que no
llegar (RN-05). Un mes sin tomas dice "No hay tomas de rescate anotadas", no
"no tomaste nada". Debajo, los períodos crónicos que tocan el mes, aunque sea un
día.

**El calendario de cada familia** (v0.31.0, T-032, D-045, pedido por el
usuario): debajo de los números de cada familia con tomas ese mes (y de cada
medicamento sin familia), el mes entero en una grilla. Cada día con tomas va
pintado de azul según sus consumos, con el número en grande: cuatro pasos fijos
(1, 2, 3, 4 o más), del más claro al más oscuro. Un día sin tomas va sin color
y sin número: no es "0 consumos", es que no hay ninguna anotada. Azul, no la
rampa del dolor: es otro dato, y no se lee como alarma (RN-05).

### CU-14 — Entender la app sin que nadie la explique

Alguien que abre la app por primera vez tiene que poder entender, sin que se lo
expliquen, qué hace, dónde están sus datos y qué significa cada número. Sobre
todo, que un día sin anotar no es un día sin dolor (RN-02), y que la app cuenta
pero no interpreta (RN-05).

**Cómo quedó** (v0.19.0, D-031): un botón **Cómo se usa** en el encabezado,
visible en todas las pestañas, abre una pantalla con tres párrafos que siempre
se ven: qué es la app, que los datos están solo en el teléfono y que no
interpreta. Debajo, diez secciones plegables en el orden en que se necesitan:
anotar el día, sin dolor contra sin anotar, el detalle, la medicación de
rescate, los tratamientos, el mes, la evolución, el respaldo, el Excel e
instalarla. Mientras no haya nada anotado, la pestaña Día invita a leerlas.
Desde v0.20.0 están al final de la pantalla **Datos**, y la invitación lleva
ahí.

### CU-15 — La rejilla: todos los meses juntos, alineados por día de la semana

**Es el pedido central del usuario** (2026-12-11): *"una hoja en que cada mes sea
una columna y los días las filas, con el nivel de dolor en las celdas rellenas
por colores, pero con las filas hechas el join según el día de la semana […] para
ver en qué medida eso influye en mi dolor a simple vista"*.

**La regla de alineación elegida** (la decisión quedó delegada al agente):

- **Siete bloques, uno por día de la semana**, de lunes a domingo.
- Dentro de cada bloque, hasta **cinco filas**: el 1.º, 2.º, 3.º, 4.º y 5.º lunes
  del mes, y así con cada día.
- **Cada mes es una columna.**

Es decir, la fila `Lunes · 3.º` cruza el tercer lunes de cada mes, en todos los
meses a la vez.

**Por qué agrupar por día de la semana y no por semana del mes.** Las dos
alineaciones cruzan los mismos días; lo que cambia es qué salta a la vista. Si las
filas van en orden de calendario (1.º lunes, 1.º martes, …, 5.º domingo), los
lunes quedan repartidos de a uno cada siete filas y hay que ir a buscarlos. Con
los bloques, **los cinco lunes de todos los meses forman un rectángulo**: si ese
rectángulo es más rojo que los demás, la respuesta a "¿me duele más los lunes?"
está sin leer un solo número. Y la pregunta del usuario es exactamente ésa.

El precio: se pierde la noción de "principio o fin de mes". Si alguna vez importa,
se agrega como segunda vista en vez de cambiar ésta.

**Los tres vacíos, que no son el mismo vacío.** En esta rejilla hay tres razones
distintas para que una celda no tenga número, y confundirlas arruina la lectura:

| Qué pasó | Cómo se ve | Cuenta en los promedios |
|---|---|---|
| Sin dolor | Celda del paso 0 de la rampa, con su `0` | Sí |
| Sin anotar | **Sin relleno**, color de la superficie, borde tenue | No (RN-02) |
| Ese mes no tuvo ese día | Celda **tachada**, visiblemente distinta de un hueco | No existe |

La tercera es propia de esta vista: no todos los meses tienen cinco lunes. Una
celda vacía ahí no significa "no anotaste", significa "no hubo". Si se dibujan
iguales, febrero parece un mes con huecos de registro cuando está completo.

**Al pie de cada bloque**, el promedio de ese día de la semana por mes — que es
el CU-07 leído en la misma rejilla.

**En un celular no entra a lo ancho**, y está bien: la tabla se desliza en
horizontal con la primera columna fija, igual que la tabla de evolución de
Viajecor. Lo que no puede pasar es que la página entera se ensanche; ver L-007.

**Cómo quedó** (v0.18.0, D-030): en la pestaña "Evolución", entre el gráfico y
el promedio por día de la semana, la tarjeta "Todos los meses, por día de la
semana". Cada bloque abre con su propia fila de encabezado —el nombre del día
y los meses— para que el mes de una celda esté a la vista sin volver arriba.
Las columnas miden todas lo mismo. Un bloque tiene cinco filas si algún mes
tuvo cinco de ese día, y cuatro si no. Además de los tres vacíos, los días que
todavía no pasaron van vacíos y sin borde. La tabla arranca deslizada hasta los
meses más recientes, y redibujar la pantalla no la mueve.

### CU-09 — ¿Este tratamiento cambió algo?

Para cada tratamiento con fecha de inicio: el promedio de dolor y los días con
dolor **antes y durante**, sobre ventanas comparables, diciendo cuántos días tiene
cada lado.

**Y dice, con todas las letras, que esto no prueba causalidad**: pasaron otras
cosas en el medio, y una migraña cambia sola. Es un número para llevar a la
consulta, no una conclusión (RN-05).

**Cómo quedó** (v0.17.0, D-029): en la pestaña "Tratamientos", debajo de cada
período, una tabla de dos columnas —antes y durante— con el promedio, los días
con dolor y los días anotados de cada lado. "Durante" va del inicio hasta el
fin o hasta hoy; "antes", la misma cantidad de días justo antes del inicio.
Un cambio de dosis es un período más, así que su "antes" es la dosis anterior.
Arriba de todo, la aclaración de que no prueba causalidad.

### CU-11 — Bajar un respaldo y volver a cargarlo

Lo guardado en el teléfono es la única copia: el respaldo es la única red de
seguridad, y la app lo dice así, junto con lo que contestó el navegador cuando
se le pidió no borrar los datos.

- **Bajar** arma un archivo `migranas-AAAA-MM-DD.json` con **todo** el
  registro, legible con cualquier editor de texto, y lo deja en Descargas.
  La app anota el día y lo muestra ("el último respaldo lo bajaste hace 12
  días"), como dato, sin alarmas.
- **Cargar** primero muestra una previa: de qué día es el archivo, cuántos
  días trae, cuántos hay ahora, **cuáles se perderían** y cuáles cambiarían.
  Recién después de confirmar, **reemplaza** todo por lo del archivo (D-019).
- **Lo que había antes no se borra**: queda como copia apartada, y la lista de
  copias apartadas deja bajar cualquiera como archivo.
- Un archivo que no es un respaldo, o de una versión más nueva de la app, se
  rechaza con el motivo, sin tocar nada.

### CU-13 — Corregir y borrar lo anotado

- **Corregir** es tocar de nuevo: otro nivel, otra hora, otro síntoma. Una toma
  mal anotada se quita y se anota de nuevo.
- **Borrar lo anotado de un día** lo deja **sin anotar** (no "sin dolor"). Las
  tomas de ese día no se tocan: se quitan una por una.
- **Lo que saca algo se puede deshacer**: borrar un día, quitar una toma, las
  horas que se van al marcar "sin dolor", el nivel original de un día de la
  escala vieja. El botón "Deshacer" aparece junto al aviso que dice qué se
  sacó, y desaparece con el próximo toque o al cambiar de día (D-021).

### CU-12 — Importar el Excel (una vez)

Lectura única de mayo a hoy. Antes de tocar nada muestra **qué va a entrar**:
cuántos días, qué rango de fechas, cuántos de cada nivel, cuántas filas no se
pudieron leer y por qué. Recién entonces se confirma.

**La recodificación se muestra en esa misma pantalla**, con la tabla de §7 a la
vista y cuántos días caen en cada conversión.

El formato del archivo y las decisiones de importación están en §10.

**Cómo quedó** (v0.11.0, D-023): la sección "Importar el Excel" va al pie de la
pantalla del día. La previa dice además qué días ya estaban en la app (no se
tocan), qué fechas ya tenían tomas (las del Excel no entran, para no contarlas
dos veces) y si lo leído coincide con las filas de resumen de cada hoja. Lo que
había se aparta antes de importar, y queda "Deshacer". Después, cada día
convertido dice su número viejo, y el resumen de un mes viejo dice que el
promedio es de números convertidos y desde cuándo.

## 7. La escala, y la recodificación de los datos viejos

Desde diciembre de 2026 la escala es **1 a 5**. De mayo a noviembre se anotó en
**1 a 10**. La conversión, decidida por el usuario el 2026-12-11:

| 1-10 viejo | 1-5 nuevo |
|---|---|
| 1 | 1 |
| 2, 3 | 2 |
| 4, 5 | 3 |
| 6, 7 | 4 |
| 8, 9, 10 | 5 |

**El 1 viejo es dolor leve, no sin dolor** (confirmado 2026-12-11), y por eso
pasa a 1 y no a 0. El registro viejo no tiene ningún 0: no hay días sin dolor
anotados antes de diciembre, y la importación no crea ninguno.

> La primera versión de esta tabla que dio el usuario tenía el 3 en dos tramos a
> la vez (`2-3→2` y `3-5→3`). Se le preguntó antes de importar nada, porque un 3
> recodificado al azar contamina siete meses sin que nada falle. **Si aparece otra
> ambigüedad parecida, se pregunta igual.**

## 8. La escala de colores del dolor

**Desde v0.21.0 es un semáforo** (D-032), y desde v0.21.1 con los pasos que
fijó el usuario (D-034): tres verdes de oscuro a claro, y después amarillo,
naranja y rojo. La rampa azul anterior, de un solo tono, hacía que los pasos
vecinos se vieran casi iguales.

| Nivel | Color | Tinta del número | Contraste |
|---|---|---|---|
| 0 | `#145c2e` verde oscuro | blanca | 8,08:1 |
| 1 | `#237a3b` verde un poco más claro | blanca | 5,36:1 |
| 2 | `#8fd18f` verde claro | oscura | 9,73:1 |
| 3 | `#f2c200` amarillo | oscura | 10,40:1 |
| 4 | `#f07c10` naranja | oscura | 6,32:1 |
| 5 | `#d32f2f` rojo | blanca | 4,98:1 |
| sin anotar | — sin relleno, color de la superficie, borde punteado | — | — |

**Las reglas que siguen valiendo**, y por qué:

1. **Del 0 al 2, verdes; del 3 en adelante, amarillo, naranja y rojo.** El
   corte de color cae justo en el 3, el mismo umbral de las cuentas (T-022).
2. **Cada celda lleva su número, siempre.** Con el semáforo es más importante
   que antes: rojo y verde se confunden con el daltonismo más común, y el
   número es la única forma de leer un nivel que no depende de ver colores. El
   usuario eligió el semáforo puro sabiéndolo.
3. **El número se lee sobre cualquier paso**: cada nivel lleva la tinta,
   blanca u oscura, que mejor se lee sobre él, con 4,5:1 como mínimo.
   `test/colores.test.js` lo mide sobre el CSS de verdad; si se cambia un paso,
   el test vuelve a medir solo.
4. **No cambia con el modo oscuro**: un 3 es el mismo 3 de día y de noche.

**El "sin anotar" nunca usa un paso de la rampa.** Si fuera un color de la
escala, sería un valor; tiene que leerse como ausencia.

## 9. Lo que la app NO hace

- **No diagnostica ni aconseja.** Ver RN-05.
- **No tiene alarmas ni recordatorios.** Una app que vibra para preguntarte si te
  duele la cabeza es una app que se desinstala.
- **No sube nada a ningún lado.** Ver RN-06.
- **No predice.** Con un año de datos de una persona, cualquier "predicción" sería
  una casualidad presentada como ciencia.

## 10. El Excel de origen

Se describe la **forma** del archivo, que es lo que necesita el importador. Los
datos del usuario no van acá (RN-09); los muestra la previa de CU-12 en su
dispositivo.

**Una hoja por mes**, de `Mayo` a `Diciembre` (setiembre se escribe
`Setiembre`). Todas con las mismas columnas:

| Col. | Encabezado | Qué tiene | Cómo entra |
|---|---|---|---|
| A | Mes | El nombre del mes, repetido | Se usa para la fecha |
| B | Día | El día de la semana, escrito (`Martes`) | Se usa para **verificar** la fecha, no para armarla |
| C | Día # | El número del día, 1 a 31 | Se usa para la fecha |
| D | Dolor (1 - 10) | Entero. Vacío = sin anotar | Nivel; recodificado de mayo a noviembre (§7) |
| E | Antiinflamatorios | Cantidad de tomas ese día. **Vacío, no 0**, si no hubo | Una toma por unidad, sin hora |
| F | Triptanes | Igual | Igual |
| G | Analgésicos u otro | Igual | Igual |
| H | Comentarios | Texto libre; solo en algunas hojas | Comentario del día (CU-04) |

**Cosas que el importador tiene que saber:**

- **No hay columna de fecha ni de año.** La fecha se arma con la hoja, la
  columna C y el año 2026. La columna B sirve de control: si el día de la semana
  escrito no coincide con el del calendario, la fila se rechaza y se dice cuál.
  En el archivo real coinciden todas, lo que además confirma que no hay filas
  corridas.
- **Al pie de cada hoja hay filas de resumen** (`Promedio`, `Total días`,
  `Total consumos`) con la columna C vacía. No son días: se reconocen por eso y
  no se importan. Sirven para **contrastar**: los conteos de la previa tienen
  que coincidir con esas filas, hoja por hoja, y si no coinciden se dice.
- **Las filas de fechas futuras** tienen el nivel vacío: son días sin anotar y
  no se importan como nada (RN-02).
- **Los medicamentos son categorías, no fármacos.** Cada columna entra como un
  medicamento de rescate del catálogo con ese nombre (`Antiinflamatorios`,
  `Triptanes`, `Analgésicos u otro`). El usuario puede renombrarlos después.
- **Los tratamientos crónicos están escritos en los comentarios**, en texto
  libre y abreviado. **No se interpretan automáticamente**: el comentario entra
  tal cual como comentario del día, y los períodos se cargan con CU-03 mirando
  esos comentarios. Son pocos, y un error de lectura automática ahí falsea CU-09
  sin avisar.

