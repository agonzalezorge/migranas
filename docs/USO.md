# Uso — Migrañas

> Cómo se abre, se publica y se cuida la app. Para el usuario, no para el código.

## Dónde se abre

La app vive en una dirección web, publicada en Vercel:

```
https://migranas-three.vercel.app/
```

**Lo que se publica es el programa, no tus datos.** Lo que anotás vive solo en
tu teléfono, y la app no le habla a internet una vez abierta: el navegador
tiene prohibido conectarse desde ella.

**En Android:** abrila en Chrome, tres puntos → *Agregar a la pantalla de
inicio* → **Instalar**, no *Crear acceso directo*. Instalar la trata como una
app: abre sin la barra del navegador, aparece en la lista de apps del teléfono,
y Chrome es más propenso a no borrar sus datos cuando falte espacio. Un acceso
directo es un marcador con ícono que abre una pestaña común.

**Abre sin conexión.** La primera vez necesita señal; después el navegador
guarda una copia y la app abre igual sin red. Cuando hay señal, siempre trae la
última versión.

**Las pantallas** están en la barra de abajo: **Día** (anotar), **Resumen**
(arriba elegís **Mes** o **Evolución**), **Tratamientos** y **Datos** (el
respaldo, el Excel y **Cómo se usa**, las instrucciones de la app).

## Cómo llegan los cambios

Cada cambio que se hace en un chat queda en una rama. **Se publica cuando llega
a `main`**: Vercel lo construye solo, en menos de un minuto, y la próxima vez
que abras la app con señal ya lo tenés. El número arriba a la derecha te dice
qué versión estás usando.

## Los tres riesgos que hay que conocer

> **Tus datos están atados a la dirección.** Para el navegador, cada dirección es
> un cajón distinto. Si un día la app cambia de dirección, los datos no se
> mudan solos: hay que bajar el respaldo en la vieja y cargarlo en la nueva.
> Por eso conviene elegir la dirección una vez y no tocarla.

> **Las vistas previas de Vercel son otro cajón.** Cuando una rama que no es
> `main` se sube, Vercel puede publicar una vista previa en otra dirección. Sirve
> para mirar un cambio antes de que llegue; **no anotes ahí**, porque esos
> datos no están en tu app de siempre.

> **El navegador puede borrar los datos de un sitio si le falta espacio.** La app
> le pide que no lo haga, y Chrome suele aceptar en las apps agregadas a la
> pantalla de inicio. Igual, **el respaldo es la única garantía**: bajalo cada
> tanto y guardalo fuera del teléfono.

## El respaldo

En la pantalla **Datos**, arriba de todo, en **Tu respaldo**:

- **Bajar un respaldo** deja un archivo `migranas-AAAA-MM-DD.json` en la carpeta
  **Descargas** del teléfono. Pasalo a la computadora o a donde guardes tus
  documentos: un respaldo que queda solo en el teléfono se pierde con el
  teléfono. Tiene datos de salud; antes de mandárselo a alguien, pensalo.
- **Cargar un respaldo** (por ejemplo, en un teléfono nuevo) te muestra antes
  qué trae y qué se perdería. **Reemplaza todo** lo que hay; lo de antes queda
  en **Copias apartadas**, de donde se puede volver a bajar.

## Los tratamientos crónicos

En la pestaña **Tratamientos** se carga lo que tomás todos los días, aunque no
duela: medicamento, dosis, desde cuándo y —si ya lo dejaste— hasta cuándo.
Cuando el médico cambia la dosis, tocá **Cambiar la dosis** sobre el período
que está en curso: la app cierra el anterior el día antes y abre uno nuevo. No
se cuentan como tomas de rescate. Al pie están los comentarios que anotaste
(los del Excel también), por si tenías ahí escritos los cambios de dosis.

Debajo de cada período hay una tabla **Antes / Durante**: el promedio de dolor,
los días con menos de 3, con 3 y con más de 3, y los días anotados mientras lo tomabas, y en la misma
cantidad de días justo antes. Sirve para llevar a la consulta; no dice que el
cambio lo haya hecho el tratamiento.

## La medicación del mes

En **Resumen → Mes**, debajo del resumen, la tarjeta **Medicación** dice, por cada
medicamento de rescate, en cuántos días lo tomaste y cuántas unidades en total
(dos pastillas juntas son dos). Si tu médico te dio un máximo de días por mes,
tocá **Fijar un máximo** debajo del medicamento y escribilo: el número pasa a
verse como `3/10`. Para sacarlo, dejá el campo vacío. Debajo están los
tratamientos crónicos que tomaste ese mes.

## Comentario y etiquetas

En la tarjeta **Si querés, más detalle** de cada día, debajo de los síntomas:

- **Etiquetas**: lo que quieras cruzar después con el dolor (un viaje, una
  comida, una noche mala). Escribí una y queda como botón para los días
  siguientes; se toca para marcarla o desmarcarla.
- **Comentario**: texto libre. Se guarda cuando salís del campo. Si lo vaciás,
  se saca, y el aviso trae **Deshacer**.

## La evolución

En **Resumen → Evolución** hay dos gráficos, uno arriba del otro: el promedio de dolor
de cada mes y cuántos días tuvieron más de 3. Tocá cerca de un mes, o usá las flechas,
y abajo aparecen sus números, sobre cuántos días anotados y cuántos faltan. Un
punto hueco es un mes incompleto (el actual, casi siempre): sus números son
los de los días anotados, y la línea que llega a él va punteada. Un mes sin
nada anotado no tiene punto. **Ver los números en una tabla** muestra todo
junto, para llevar a la consulta.

Debajo, **Todos los meses, por día de la semana**: una tabla con un mes por
columna. Las filas de "Lunes" son el primer lunes de cada mes, el segundo, y
así; después vienen los martes, y así hasta el domingo. Cada celda tiene el
nivel con su color: del verde al rojo, más dolor.
Una celda con borde punteado es un día sin anotar; una rayada, un día que ese
mes no tuvo (no todos los meses tienen cinco lunes). Al pie de cada bloque va
el promedio de ese día en cada mes. La tabla se desliza de costado y arranca
en los meses más recientes.

Más abajo, **Por día de la semana**: el promedio de todos los lunes, todos los
martes, etcétera, con todo lo anotado. Al lado de cada barra dice sobre
cuántos días se calculó: con pocos días, una barra larga puede ser casualidad.

Y al final, **Por etiqueta**: para cada etiqueta que usaste, el promedio de
los días que la tienen al lado del de los demás días.

## Importar el Excel viejo (una vez)

En **Datos**, debajo del respaldo, en **Importar el Excel**:

1. Pasá el Excel al teléfono (por ejemplo, desde el mail o el Drive, a
   **Descargas**). Conviene **bajar un respaldo antes**.
2. Tocá **Elegir el Excel** y elegilo. **Todavía no se guarda nada**: la app
   te muestra qué va a entrar —cuántos días, de qué fecha a cuál, la tabla de
   la conversión de 1–10 a 1–5 con cuántos días caen en cada tramo, las tomas
   por columna— y si lo que leyó coincide con las filas de resumen del pie de
   cada hoja. Si una fila no se pudo leer, dice cuál y por qué.
3. Si está bien, **Importar**. Lo que ya anotaste en la app no se toca. Si algo
   no te cierra, **Deshacer**; lo de antes queda también en **Copias
   apartadas**.

El archivo no sale del teléfono: se lee ahí mismo, sin internet.

## Cómo se publica en Vercel (una sola vez)

1. Entrá a **vercel.com** con la misma cuenta que usás para Viajecor.
2. **Add New… → Project.** Si Vercel solo tiene permiso para ver `viajecor`,
   te va a ofrecer ajustar los permisos de GitHub: agregale **`migranas`**.
3. Al lado de `agonzalezorge/migranas`, tocá **Import**.
4. **El nombre del proyecto es la dirección** (`<nombre>.vercel.app`). Elegilo
   pensando en que va a ser para siempre (ver el primer riesgo).
5. **No toques nada más.** *Framework Preset* queda en **Other**; lo demás lo
   decide `vercel.json`, que manda sobre lo que muestre la pantalla.
6. **Deploy.** Anotá la dirección arriba de todo en este documento.
7. Comprobá que publique desde `main`: **Settings → Environments → Production
   → Branch Tracking** tiene que decir `main`. (En versiones viejas de Vercel
   estaba en *Settings → Git → Production Branch*; ya no.) Al crear el
   proyecto, Vercel elige `main` solo si existe.

Desde ahí, cada cambio que llegue a `main` se publica solo.

## Lo que dice `vercel.json`, y por qué está en el repositorio

**Cómo se arma la app:** Vercel corre `node tools/build.mjs` y publica la
carpeta `public`. Que la arme Vercel tiene una ventaja: ese build pasa por
todas las guardias, así que **un error no llega a publicarse** — el despliegue
falla y queda la versión anterior.

**Una política de seguridad:** le prohíbe al navegador conectarse a internet
desde la app, enviar formularios y traer nada de afuera. La regla de cero red
ya se comprobaba en el código; esto la hace cumplir del otro lado.
