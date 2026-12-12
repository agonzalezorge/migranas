# Cambios

Formato de versión: `MAYOR.MENOR.PARCHE`. MENOR sube con cada función nueva,
PARCHE con cada arreglo. La versión vive en el archivo `VERSION` y la app la
muestra arriba a la derecha.

## 0.31.2 — 2026-12-12

### Cambios
- En **Resumen → Mes**, los días con medicación de rescate llevan una trama
  de rayas diagonales cruzadas encima de su color, en vez del circulito de la
  esquina. Los números quedan sobre un parche liso y se leen igual.
- El número grande de cada día baja un poco, para no tocar la fecha chica en
  pantallas angostas.

## 0.31.1 — 2026-12-12

### Cambios
- En el **Día**, la medicación de rescate ya no ofrece la familia sola
  ("Triptanes", "Analgésicos u otro"): solo las marcas. Una familia sin marcas
  no tiene botón; la marca se agrega en **Tratamientos**. Las tomas viejas
  anotadas con el nombre de la familia quedan como estaban.

## 0.31.0 — 2026-12-12

### Nuevo
- En **Resumen → Mes**, cada familia de rescate con tomas tiene su calendario
  del mes entero: los días en que tomaste algo de esa familia van pintados de
  azul, más oscuro cuantos más consumos hubo ese día (1, 2, 3, 4 o más), con
  el número en grande. Tocar un día pintado lleva a ese día.

## 0.30.1 — 2026-12-12

### Cambios
- **Por etiqueta** cuenta desde el primer día con alguna etiqueta. Los días de
  antes (los del Excel, que no tenía etiquetas) ya no entran en "los demás
  días". La tarjeta dice desde qué fecha cuenta.

## 0.30.0 — 2026-12-12

### Nuevo
- **Editar una marca de rescate** en **Tratamientos**: debajo de cada una,
  "Editar" permite cambiarle el nombre (también en sus tomas) o quitarla de la
  lista.
- Si le ponés el nombre de otra marca que ya está, las dos se juntan en una,
  con "Deshacer".
- Una marca con tomas no se puede quitar; la app dice cuántas tiene y qué
  hacer.

## 0.29.0 — 2026-12-12

### Nuevo
- **Días de rescate disponibles**, arriba de todo en el **Día** de hoy: por
  familia, cuántos días te quedan en los últimos 7 y en el mes, en grande.
- Las reglas de cada familia ahora son: **días con consumo en los últimos 7
  días**, **días con consumo por mes**, **consumos por día** (opcional) y
  **horas entre tomas**.

### Cambios
- La regla de "consumos en 7 días" deja de existir, y con ella el tope de
  consumos del mes (7 días × 4,5). Si la tenías fijada, la app te avisa al
  abrir cuál era su número para que fijes la nueva en Tratamientos.
- El Mes en curso dice cuántos días quedan en los últimos 7, en lugar de
  consumos.
- Los datos guardados cambian de forma (versión 5).

## 0.28.0 — 2026-12-12

### Nuevo
- **Lo que queda de los últimos 7 días y del mes**, en el **Día** y en el
  **Mes**. No hay una regla de consumos por mes: se cuenta contra la de 7 días
  × 4,5 (con 4 en 7 días, 18 en el mes), y la app aclara que es aproximado.
- En el **Mes en curso**, cada familia dice cuánto queda del mes y de los
  últimos 7 días; aparecen también las familias con reglas que todavía no
  tienen tomas.
- **Por etiqueta**: además de los días con la etiqueta y los demás, **el día
  siguiente**. Sirve para lo que se nota al otro día, como el alcohol o el
  ejercicio.

## 0.27.0 — 2026-12-12

### Nuevo
- **Agregar una marca** desde **Tratamientos**: cada familia tiene su campo.
  La marca queda en esa familia y ya aparece como botón en el Día, sin tener
  que anotar una toma. Si ya estaba, la app dice dónde.

## 0.26.0 — 2026-12-12

### Nuevo
- **La medicación de rescate, por familia, en los resúmenes**:
  - **Día**: cuántos consumos y de qué familia ("3 consumos este día:
    Antiinflamatorios 2 · Triptanes 1").
  - **Mes**: días con medicación y consumos de cada familia, con todas sus
    marcas juntas. Si la familia tiene la regla de días por mes, se ve como
    **3/8**.
  - **Evolución**: un tercer gráfico, días con medicación de rescate por mes,
    y los consumos de cada familia en la lectura del mes y en la tabla.
- Un medicamento sin familia se cuenta solo, con su nombre, para que se vea
  qué falta elegir.

## 0.25.0 — 2026-12-12

### Nuevo
- **Las reglas de cada familia**: en **Tratamientos**, cada familia puede tener
  consumos por día, consumos en los últimos 7 días, horas entre tomas y días
  por mes. Las ponés vos, con lo que te indicó tu médico; una vacía no cuenta.
- En el **Día** de hoy, debajo de las tomas: cuánto queda de cada regla y a
  qué hora se cumplen las horas desde la última toma. En un día pasado, lo
  usado.

### Cambios
- El máximo de días por mes deja de ser de cada medicamento y pasa a ser de la
  familia. Si las marcas de una familia tenían el mismo máximo, pasa solo; si
  no, la app lo avisa al abrir y se fija en Tratamientos.
- El Mes deja de mostrar el máximo por medicamento; vuelve por familia en la
  próxima versión.
- Los datos guardados cambian de forma (versión 4) y se convierten solos.

## 0.24.0 — 2026-12-12

### Nuevo
- **Familias de la medicación de rescate**: antiinflamatorios, triptanes y
  analgésicos u otros. Cada marca se anota aparte y se elige su familia en
  **Tratamientos**, donde aparecen agrupadas; las de una misma familia van a
  sumar juntas en las reglas y los totales.
- Al anotar una toma de un medicamento nuevo, la app avisa que le falta la
  familia.
- Al importar el Excel, cada columna entra en su familia.

### Cambios
- Los datos guardados cambian de forma (versión 3). Lo anotado antes se lee
  solo: los medicamentos que se llaman como una familia (los de las columnas
  del Excel) quedan en ella, y los demás, sin familia hasta que elijas una.

## 0.23.0 — 2026-12-12

### Nuevo
- **Varios horarios en un mismo día**: si el dolor paró y volvió, "Agregar otro
  horario" suma un renglón de horas. Cada uno muestra lo que duró, y con dos o
  más se ve el total del día. Cada horario se puede quitar, y se puede
  deshacer.

### Cambios
- Los datos guardados cambian de forma (versión 2). Lo anotado antes, y los
  respaldos viejos, se convierten solos al abrirlos, sin perder nada.

## 0.22.0 — 2026-12-12

### Cambios
- **Fuera "sin dolor" y "con dolor"**: las cuentas del mes, de la evolución y
  del antes y durante de cada tratamiento separan los días en **menos de 3**,
  **3** y **más de 3**. El 0 se sigue pudiendo anotar.
- En la evolución, el segundo gráfico muestra los **días con más de 3**, y la
  tabla tiene una columna por grupo.

### Arreglos
- Con seis meses o más, los nombres de los meses debajo del gráfico de la
  evolución se pisaban en las puntas.

## 0.21.1 — 2026-12-12

### Cambios
- **Colores ajustados**: 0 verde oscuro, 1 verde un poco más claro, 2 verde
  claro, 3 amarillo, 4 naranja y 5 rojo.

## 0.21.0 — 2026-12-12

### Cambios
- **Los colores del dolor son de semáforo**: verde para 0 y 1, amarillo para
  2, naranja para 3, rojo para 4 y rojo oscuro para 5. Cada celda sigue
  llevando su número.

## 0.20.0 — 2026-12-12

### Cambios
- **Las pantallas pasan a una barra abajo**, como en Viajecor: Día, Resumen,
  Tratamientos y Datos.
- **Resumen** junta el Mes y la Evolución; arriba se elige cuál. Vuelve al que
  miraste la última vez.
- **Datos** junta el respaldo, la importación del Excel y las instrucciones
  ("Cómo se usa"), que salen del Día y del encabezado.

## 0.19.1 — 2026-12-12

### Arreglos
- En el celular, elegir el Excel para importarlo, o un respaldo para
  cargarlo, no hacía nada. Ahora muestra la previa, como en la computadora.

## 0.19.0 — 2026-12-11

### Nuevo
- **Cómo se usa**: un botón arriba, al lado de la versión, abre las
  instrucciones de la app, en secciones que se despliegan. Mientras no haya
  nada anotado, la pestaña Día invita a leerlas.

## 0.18.0 — 2026-12-11

### Nuevo
- **La rejilla**, en la pestaña Evolución: todos los meses en columnas, con los
  días agrupados de lunes a domingo (1.º lunes, 2.º lunes…). Cada celda tiene
  el color y el número del nivel. Los días sin anotar, los que ese mes no tuvo
  y los que todavía no pasaron se ven distintos. Al pie de cada bloque, el
  promedio de ese día en cada mes.

## 0.17.0 — 2026-12-11

### Nuevo
- **Antes y durante cada tratamiento**: debajo de cada período, el promedio,
  los días con dolor y los días anotados mientras lo tomabas y en la misma
  cantidad de días justo antes. Con la aclaración de que no prueba que el
  tratamiento haya causado el cambio.

## 0.16.0 — 2026-12-11

### Nuevo
- **Etiquetas** en el detalle del día: se escriben una vez y quedan como
  botón, como los síntomas.
- **Comentario** del día, que se guarda al salir del campo; vaciarlo se puede
  deshacer.
- **Por etiqueta**, en la pestaña Evolución: el promedio de los días con cada
  etiqueta al lado del de los demás días, cada uno con sobre cuántos días.

### Arreglos
- Al salir de un campo (las horas del dolor, ahora también el comentario)
  tocando directamente otro botón, ese toque se perdía. Ahora llega.

## 0.15.0 — 2026-12-11

### Nuevo
- **Por día de la semana**, en la pestaña Evolución: el promedio de dolor de
  cada día, de lunes a domingo, con sobre cuántos días se calculó.

## 0.14.0 — 2026-12-11

### Nuevo
- **Evolución**: una pestaña con el promedio de dolor y los días con dolor de
  cada mes, en dos gráficos alineados. Tocá un mes para ver sus números, sobre
  cuántos días anotados y cuántos faltan, y para ir a su calendario.
- Los meses incompletos van con el punto hueco y la línea punteada; un mes sin
  nada anotado no tiene punto (no es un mes sin dolor).
- Una tabla plegada con todos los números, mes por mes.

### Cambios
- Las pestañas ahora dicen **Día**, **Mes**, **Evolución** y **Tratamientos**.

## 0.13.0 — 2026-12-11

### Nuevo
- **La medicación del mes**, en la pantalla del mes debajo del resumen: por
  cada medicamento de rescate, **días con medicación** y **consumos** (la suma
  de las unidades).
- **Máximo de días por mes**, que fijás vos con lo que te dijo tu médico: los
  días se muestran como `3/10`. Vacío, no hay máximo; sacarlo se puede deshacer.
- Los **tratamientos crónicos** activos ese mes, listados aparte.

## 0.12.0 — 2026-12-11

### Nuevo
- **Tratamientos**: una pestaña nueva para los medicamentos que tomás todos
  los días. Cada dosis es un período, con sus fechas y cuántos días lleva.
  **Cambiar la dosis** cierra el período anterior y abre uno nuevo de un
  toque; **Terminó** fija el último día (vacío, lo reabre); **Quitar** se puede
  deshacer.
- Al pie de esa pestaña, **los comentarios anotados**, incluidos los que
  vinieron del Excel, para cargar los tratamientos mirándolos.
- Las fechas de los mensajes de tratamientos dicen "1/11/2026" en vez de
  "2026-11-01".

## 0.11.0 — 2026-12-11

### Nuevo
- **Importar el Excel**, al pie de la pantalla del día. Antes de guardar nada
  muestra qué va a entrar: cuántos días y tomas, de qué fecha a cuál, **la
  tabla de la conversión de la escala 1–10 a la 1–5 con cuántos días caen en
  cada tramo**, las filas que no se pudieron leer y por qué, y si lo leído
  coincide con el resumen del pie de cada hoja. Lo que ya anotaste en la app
  no se toca, y después se puede deshacer.
- Un día que vino de la escala vieja dice su número de entonces ("Era 7 en la
  escala de 1 a 10"), y el resumen de un mes viejo dice que su promedio es de
  números convertidos, y desde cuándo.

### Arreglado
- Se sacaron del repositorio siete capturas de prueba que habían entrado por
  error en la 0.5.0 (eran de datos inventados).

## 0.10.0 — 2026-12-11

### Nuevo
- **El mes**: una pestaña nueva arriba, con el calendario del mes. Cada día
  tiene el color y el número de su nivel; los días sin anotar quedan sin
  color, y los días con medicación llevan una marca. Tocás un día y vas a
  anotarlo.
- **El resumen del mes**: el promedio, **sobre cuántos días se calculó y
  cuántos faltan** (los días sin anotar no cuentan, ni como cero), y cuántos
  días con dolor, sin dolor y sin anotar.

## 0.9.0 — 2026-12-11

### Nuevo
- **Borrar lo anotado este día**, debajo de los niveles: el día vuelve a
  quedar sin anotar. Las tomas de ese día no se tocan.
- **Deshacer**: cuando algo se saca —un día borrado, una toma quitada, las
  horas que se van al marcar "sin dolor"— aparece un botón para volver atrás,
  junto al aviso que dice qué se sacó.

## 0.8.0 — 2026-12-11

### Nuevo
- **Medicación de rescate**, en la pantalla de cada día. Tocás el medicamento
  y la toma queda anotada con la hora de ahora; antes podés cambiar la hora o
  la cantidad (dos pastillas juntas son dos consumos).
- El primer medicamento se escribe una vez; desde ahí es un botón.
- En un día pasado la hora viene vacía: si no te acordás, la toma queda
  "sin hora", sin inventar una.
- Cada toma se puede **quitar**, y la app dice cuál quitó.

## 0.7.0 — 2026-12-11

### Nuevo
- **Tu respaldo**, al final de la pantalla. **Bajar un respaldo** deja un
  archivo con todo tu registro en Descargas; guardalo fuera del teléfono.
- **Cargar un respaldo** te muestra antes qué trae y qué días se perderían, y
  recién después reemplaza. Lo que había queda apartado.
- **Copias apartadas**: lo que la app guardó aparte por las dudas ahora se
  puede bajar como archivo.
- La app dice si el navegador aceptó no borrar tus datos, y cuándo bajaste el
  último respaldo.

## 0.6.0 — 2026-12-11

### Nuevo
- **Ya se puede anotar el dolor del día**, en un toque: seis botones grandes,
  de *sin dolor* (0) al 5, con los colores de la escala. Se guarda en el
  momento; no hay botón de guardar.
- **Debajo, si querés**: la hora en que empezó y la que terminó (con la
  duración calculada), y los síntomas como botones. Uno que escribís queda
  como botón para siempre.
- **Los días anteriores** se anotan con el mismo formulario: con las flechas,
  eligiendo una fecha, o tocando uno de los días que faltan anotar, que la app
  lista sin regañar.
- **Si guardar falla, lo dice**, y no muestra como anotado lo que no se
  guardó.

## 0.5.0 — 2026-12-11

### Nuevo
- **La app ya lee lo que hay guardado en el teléfono** y dice cuántos días
  tenés anotados. Todavía no se puede anotar: eso llega en la próxima versión.
- **Si algo de lo guardado está roto, te avisa** qué quedó afuera y por qué, y
  guarda aparte una copia intacta de lo original. Nunca borra lo que no
  entiende.
- **Si el navegador no está guardando** (por ejemplo, en una ventana de
  incógnito), lo dice arriba de todo, antes de que anotes algo.

## 0.4.0 — 2026-12-11

### Por dentro
- **El modelo de datos aprende tres cosas que contestaste**: la hora de inicio
  y de fin del dolor, los síntomas como una lista de botones que crece cuando
  escribís uno nuevo, y que dos pastillas juntas cuentan como dos consumos.
  Todavía no cambia nada en la pantalla.

## 0.3.0 — 2026-12-11

### Por dentro
- **El modelo de datos**: qué se guarda de cada día, de cada toma y de cada
  tratamiento, y qué no puede pasar. **Todavía no cambia nada en la pantalla**:
  es la base sobre la que se van a anotar los días. Lo más importante que
  garantiza: un día que no anotaste nunca se guarda como un día sin dolor.

## 0.2.0 — 2026-12-11

### Agregado
- **La app se puede publicar en Vercel** y abrirse desde una dirección web, en
  vez de bajar el archivo. Cada cambio nuevo llega solo: la próxima vez que la
  abrís con señal, ya es la última versión.
- **Abre sin conexión** una vez que la abriste con señal: el navegador guarda
  una copia y la usa cuando no hay red.
- **Se puede agregar a la pantalla de inicio** del celular, con su ícono y su
  nombre, y abre sin la barra del navegador.
- **El navegador tiene prohibido conectarse a internet** desde la app
  publicada: una cabecera de seguridad se lo impide aunque el código lo
  pidiera. Es una segunda defensa, del otro lado, de la regla de cero red.

### Sin cambios
- Tus datos siguen viviendo solo en tu teléfono. Lo que se publica es el
  programa, no lo que anotás.

## 0.1.0 — 2026-12-11

### Agregado
- **El esqueleto.** La app abre desde un solo archivo, sin conexión, y muestra
  la fecha de hoy y su versión. Todavía no se puede anotar nada.
- **Las guardias de construcción**, que frenan el `build` si el archivo
  generado podría hablar con internet, si no se puede leer, si un módulo de
  `src/core/` toca el navegador o si dos módulos declaran el mismo nombre.
- **Un test que frena cualquier dato real** (planillas, respaldos) que se cuele
  al repositorio.
