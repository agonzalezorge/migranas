// Las instrucciones de la app (CU-14): lo que alguien lee una vez, de arriba
// abajo, para entender la app sin que nadie se la explique.
//
// Van en el orden en que las cosas se necesitan —primero anotar el día, al
// final el respaldo y el Excel— y no en el de las pestañas. Cada sección dice
// para qué sirve antes de decir dónde se toca.
//
// Cada sección es un `<details>`: entero es largo, y una pared de texto en un
// teléfono no se lee. Así la primera pantalla es un índice que se recorre con
// el pulgar. El `<details>` es del navegador: anda sin JavaScript y el
// buscador del navegador encuentra el texto aunque esté cerrado. (Lo mismo que
// en Viajecor.)
//
// La app cuenta, no interpreta (RN-05): las instrucciones tampoco. Explican qué
// muestra cada número, nunca qué significa para la salud.
//
// Devuelve texto: no toca el navegador, así que se prueba con `node --test`.

/** Una sección plegable. El título se ve siempre; el cuerpo, al tocarlo. */
function seccion(titulo, cuerpo, abierta = false) {
  return `
      <details class="instruccion"${abierta ? ' open' : ''}>
        <summary>${titulo}</summary>
        ${cuerpo}
      </details>`;
}

export function dibujarInstrucciones() {
  return `
    <section class="tarjeta instrucciones" id="instrucciones">
      <h2>Cómo se usa</h2>
      <p>Un registro diario del dolor de cabeza: cuánto dolió cada día, qué
      tomaste y desde cuándo tomás cada tratamiento. Después, la app lo cuenta
      por mes, por día de la semana y por etiqueta, para llevar los números a
      la consulta.</p>
      <p><strong>Tus datos están solo en este teléfono.</strong> La app no tiene
      cuenta ni nube, y no se conecta a internet: tiene prohibido hacerlo. La
      contracara es que, si perdés el teléfono sin haber bajado un respaldo, los
      datos se van con él (ver <em>8 · El respaldo</em>, acá abajo).</p>
      <p><strong>La app cuenta, no interpreta.</strong> Muestra números y
      gráficos; no diagnostica, no aconseja y no te dice si algo está bien o mal.
      Eso lo hablás con tu médico.</p>
    </section>

    <section class="tarjeta instrucciones">
      ${seccion('1 · Anotar el día', `
        <p>Las pantallas están en la barra de abajo: <strong>Día</strong>,
        <strong>Resumen</strong>, <strong>Tratamientos</strong> y <strong>Datos</strong>.</p>
        <p><strong>Día</strong> abre en hoy. Tocá cuánto te dolió:
        del <strong>1</strong> (leve) al <strong>5</strong> (el más fuerte), o
        <strong>0</strong> si no te dolió. Con ese toque ya queda guardado.</p>
        <p>Para cambiarlo, tocá otro número. Para sacarlo del todo, <strong>Borrar
        lo anotado este día</strong>; el aviso trae <strong>Deshacer</strong>.</p>
        <p>Con las flechas <strong>‹ ›</strong> vas a otros días. Si hay días
        pasados sin anotar, abajo aparecen en una lista: tocá uno para anotarlo.
        Si no te acordás, dejalo en blanco.</p>
      `, true)}

      ${seccion('2 · Un 0 no es lo mismo que sin anotar', `
        <p>Es la regla más importante de la app. Un <strong>0</strong> dice "ese
        día no me dolió". Un día <strong>en blanco</strong> dice "ese día no lo
        anoté", y puede haber dolido o no.</p>
        <p>Por eso los días en blanco <strong>no entran en ningún promedio</strong>,
        ni como cero ni como nada, y cada promedio dice sobre cuántos días se
        calculó y cuántos faltan. Si contara los días en blanco como ceros, diría
        que estás mejor de lo que estás.</p>
        <p><strong>Los colores</strong> van de verde (0, 1 y 2) a amarillo (3),
        naranja (4) y rojo (5), siempre con su número. Un día sin anotar no tiene
        color, solo un borde punteado.</p>
        <p><strong>Las cuentas</strong> separan los días anotados en tres grupos:
        <strong>menos de 3</strong>, <strong>3</strong> y <strong>más de 3</strong>.</p>
      `)}

      ${seccion('3 · Más detalle del día', `
        <p>Después de anotar el nivel aparece la tarjeta <strong>Si querés, más
        detalle</strong>. Todo es opcional:</p>
        <p><strong>Horas</strong>: cuándo empezó y cuándo terminó. Podés poner
        solo el inicio si todavía duele. Si el dolor paró y volvió, tocá
        <strong>Agregar otro horario</strong>: el día sigue teniendo un solo
        nivel, con un renglón de horas por cada vez que dolió.</p>
        <p><strong>Síntomas</strong> y <strong>etiquetas</strong>: botones que se
        tocan para marcar y desmarcar. Escribí uno nuevo y queda como botón para
        los días siguientes. Las etiquetas son para lo que quieras cruzar después
        con el dolor: un viaje, una noche mala, una comida.</p>
        <p><strong>Comentario</strong>: texto libre. Se guarda al salir del
        campo.</p>
      `)}

      ${seccion('4 · La medicación de rescate', `
        <p>Lo que tomás cuando duele. En <strong>Medicación de rescate</strong>,
        en la pestaña Día: la hora viene puesta en la de ahora y la cantidad en 1;
        tocá el medicamento y queda anotada la toma. Uno nuevo se escribe una vez
        y después aparece como botón. Los botones son las marcas: la familia
        sola ("Triptanes") no aparece, porque lo que tomás es una marca.</p>
        <p>La hora importa: dos tomas el mismo día separadas por horas no son lo
        mismo que dos juntas. Si anotás un día pasado y no te acordás la hora,
        dejala vacía.</p>
        <p>Para sacar una toma, <strong>Quitar</strong>.</p>
        <p><strong>Las familias</strong>: cada medicamento va en una de tres,
        antiinflamatorios, triptanes o analgésicos u otros. Cada marca se anota
        aparte, y las de una misma familia suman juntas. Una marca nueva se
        agrega en la pestaña Tratamientos, en su familia, con <strong>Agregar
        una marca</strong>, y desde ahí ya es un botón en el Día. También se
        puede escribir en el Día al anotar la toma: ahí queda sin familia hasta
        que elijas una en Tratamientos, y la app te lo recuerda.</p>
        <p>Debajo de cada marca, <strong>Editar</strong>: cambiarle el nombre
        (también en sus tomas) o quitarla de la lista. Si le ponés el nombre de
        otra marca que ya está, las dos se juntan en una. Una marca con tomas
        no se puede quitar: primero quitá sus tomas en el Día, o juntala con
        otra.</p>
        <p><strong>Las reglas</strong>: en Tratamientos, cada familia tiene
        <strong>Fijar las reglas</strong>: en cuántos días de los últimos 7 y en
        cuántos días del mes podés tomar algo de esa familia, cuántos consumos
        por día (si tu médico no te dio un número, dejalo vacío) y cuántas horas
        entre tomas. Una regla vacía no cuenta.</p>
        <p>Con las reglas de días, el Día de hoy empieza por <strong>Días de
        rescate disponibles</strong>: cuántos días te quedan en los últimos 7 y
        en el mes. Cuenta días, no pastillas: tres en un día son un día. La app
        cuenta: no te avisa ni te frena.</p>
      `)}

      ${seccion('5 · Los tratamientos crónicos', `
        <p>Lo que tomás todos los días, aunque no duela. Va en la pestaña
        <strong>Tratamientos</strong>, como un período: medicamento, dosis, desde
        cuándo y, si lo dejaste, hasta cuándo. No se cuenta como medicación de
        rescate.</p>
        <p>Cuando cambia la dosis, tocá <strong>Cambiar la dosis</strong> sobre el
        período en curso: el anterior se cierra el día antes y empieza uno nuevo.</p>
        <p>Debajo de cada período, <strong>Antes / Durante</strong>: el promedio
        de dolor y los días de cada grupo mientras lo tomabas, y en la misma cantidad
        de días justo antes. <strong>No dice que el cambio lo haya hecho el
        tratamiento</strong>: pasan otras cosas, y el dolor cambia solo. Es un
        número para llevar a la consulta.</p>
      `)}

      ${seccion('6 · Resumen: el mes', `
        <p>En <strong>Resumen</strong>, arriba elegís <strong>Mes</strong> o
        <strong>Evolución</strong>.</p>
        <p><strong>Mes</strong> es un calendario con el color de cada
        día. Tocá un día para ir a anotarlo. Los días con medicación de rescate
        llevan rayas diagonales cruzadas encima de su color.</p>
        <p>Debajo, el <strong>Resumen</strong>: el promedio, cuántos días con
        menos de 3, con 3 y con más de 3, y cuántos sin anotar.</p>
        <p>Y la <strong>Medicación</strong> del mes, por familia: en cuántos días
        tomaste algo de esa familia y cuántas unidades en total, con todas sus
        marcas juntas, contra sus reglas: <strong>3/8</strong>. En el mes en
        curso, además, cuántos días quedan del mes y de los últimos 7. La app no
        te avisa ni te frena. Un medicamento sin familia se cuenta solo.</p>
        <p>Debajo de cada familia, su calendario del mes: los días en que
        tomaste algo de ella van en azul, más oscuro cuantos más consumos (1, 2,
        3, 4 o más), con el número escrito. Un día sin color no es cero: es que
        no hay tomas anotadas. Tocá un día pintado para ir a ese día.</p>
      `)}

      ${seccion('7 · Resumen: la evolución, todo junto', `
        <p><strong>Evolución mes a mes</strong>: tres gráficos, el promedio de
        cada mes, cuántos días tuvieron más de 3 y en cuántos días tomaste
        medicación de rescate. Debajo, los números de cada mes, con los tres
        grupos y el consumo de cada familia. Tocá un mes para ver sus números. Un punto
        hueco es un mes incompleto, como el actual: sus números son solo los de
        los días anotados.</p>
        <p><strong>Todos los meses, por día de la semana</strong>: una tabla con
        un mes por columna y los días agrupados de lunes a domingo. Del verde al rojo,
        más dolor. Una celda rayada es un día que ese mes no tuvo (no todos los
        meses tienen cinco lunes). Se desliza de costado.</p>
        <p><strong>Por día de la semana</strong>: el promedio de todos los lunes,
        todos los martes, y así. <strong>Por etiqueta</strong>: el promedio de los
        días con cada etiqueta, el de los días siguientes y el de los demás días.
        Sirve para lo que se nota al otro día, como el alcohol o el ejercicio.
        Cuenta desde el primer día con alguna etiqueta: los de antes no las
        tenían.</p>
        <p>Cada número dice sobre cuántos días se calculó: con pocos días, una
        diferencia grande puede ser casualidad.</p>
      `)}

      ${seccion('8 · El respaldo', `
        <p>En <strong>Datos</strong>, arriba de todo: <strong>Tu respaldo</strong>.
        <strong>Bajar un respaldo</strong> deja un archivo en Descargas con todo
        lo anotado. Guardalo fuera del teléfono: es la única garantía de no
        perder los datos si el teléfono se pierde, se rompe o el navegador borra
        el sitio por falta de espacio.</p>
        <p>Para pasar los datos a otro teléfono, abrí la app ahí y cargá el
        respaldo. <strong>Cargar reemplaza todo lo que hay</strong>; lo de antes
        queda en <strong>Copias apartadas</strong>.</p>
        <p>El archivo tiene datos de salud: antes de mandárselo a alguien,
        pensalo.</p>
      `)}

      ${seccion('9 · Importar el Excel viejo', `
        <p>Si llevabas el registro en una planilla, <strong>Importar el
        Excel</strong>, en Datos, la trae una sola vez. Antes de
        guardar nada muestra qué va a entrar, y lo que ya anotaste en la app no se
        toca. Los días anotados en la escala vieja de 1 a 10 se convierten a la de
        1 a 5, y las pantallas avisan cuando un número viene de ahí.</p>
      `)}

      ${seccion('10 · Instalarla y la versión', `
        <p>En Android, desde Chrome: tres puntos → <strong>Agregar a la pantalla
        de inicio</strong> → <strong>Instalar</strong>. Así abre como una app,
        también sin señal.</p>
        <p>El número de arriba a la derecha es la versión. Cuando hay una nueva,
        llega sola la próxima vez que abrís la app con señal.</p>
      `)}
    </section>`;
}
