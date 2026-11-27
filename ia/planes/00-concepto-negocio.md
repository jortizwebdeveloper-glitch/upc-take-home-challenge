# 00 · Concepto del negocio

> Prueba técnica: Catálogo de Productos UPC.
> En este punto solo se describe el negocio. Todavía no hay lógica, entidades ni decisiones técnicas.

---

## 1. La situación

### Quién

Una empresa que maneja un catálogo de productos. Cada producto se identifica con un **código UPC**: el código de barras de 12 dígitos que traen los productos en el empaque.

### Cómo están hoy

Todo el catálogo de productos vive en **un archivo CSV**. Ese archivo es la **fuente oficial** del negocio: lo que dice el archivo es lo que la empresa considera su catálogo.

### Qué problemas trae eso

El enunciado no los lista, pero se deducen de lo que la empresa pide:

- **Cualquiera que tenga el archivo puede cambiarlo.** Nada impide que alguien sin permiso lo vea o lo edite.
- **Se daña con facilidad.** Un código repetido, un producto mal clasificado o una fila borrada por error, y nadie se entera.
- **No hay certeza de quién cambió qué ni cuándo**, más allá de lo que alguien haya escrito a mano.
- **Para modificar el catálogo dependen de alguien técnico**, o de que quien maneje el archivo lo haga con cuidado.
- **Gerencia no puede revisar el catálogo con tranquilidad**, porque para consultarlo tiene que abrir el mismo archivo que se puede modificar.

### Qué quieren

Pasar de **un archivo que se edita a mano** a **un sistema donde el catálogo está protegido, ordenado y se administra desde una pantalla**.

Hay dos condiciones que no se negocian:

1. **No perder nada en el cambio.** Arrancan con la información que ya tienen en el CSV, sin volver a capturarla a mano.
2. **No todos pueden hacer lo mismo.** Hay quien administra el catálogo y hay quien solo lo consulta, sin riesgo de dañarlo.

### En una frase

> La empresa quiere dejar de depender de un archivo frágil y pasar a un catálogo centralizado, controlado y con acceso según el rol de cada persona, sin perder la información que ya tiene.

---

## 2. Los actores

Del enunciado salen cinco actores. No todos entran al sistema; algunos solo se benefician de él.

| Actor | Quién es | Qué necesita | De dónde sale |
|---|---|---|---|
| **Dueño del catálogo** | Responsable del negocio del catálogo | Que la información esté ordenada y clasificada, que arranque con lo que ya existe en el CSV y que solo entren personas autorizadas | HU-01, HU-03, HU-E1 |
| **Administrador del catálogo** | Quien opera el catálogo día a día | Consultar, registrar, corregir y eliminar productos desde una pantalla, sin depender del equipo técnico, y clasificarlos sin equivocarse | HU-02, HU-E3 |
| **Manager (gerencia)** | Quien revisa el catálogo para tomar decisiones | Ver los productos y su detalle **sin ninguna posibilidad de modificarlos por error** | HU-04 |
| **Soporte** | Quien atiende problemas de los usuarios | Ayudar a alguien que olvidó su contraseña y entender rápido qué pasó cuando algo falla | Sección 7, HU-02 c10 |
| **Operador del sistema** | Quien vigila que todo esté funcionando | Saber de inmediato si el sistema o la base de datos se cayeron | HU-E2 (extra) |

También aparece un actor "en negativo": el **equipo técnico**. El negocio quiere **dejar de depender de él** para el trabajo diario (HU-02, valor de negocio).

### Decisiones sobre los actores

> Principio: siempre buenas prácticas. Cada decisión explica **qué espera el negocio**, **qué decidimos** y **por qué eso logra el resultado esperado**.

**1. Cada persona con su propio usuario**
- **Lo que espera el negocio:** que solo entren personas autorizadas y saber quién hizo cada cambio.
- **Nuestra decisión:** el sistema maneja dos roles (administrador y manager) y admite **varios usuarios por rol**. Los dos usuarios de la carga inicial son el punto de partida; crear usuarios desde la pantalla queda fuera del alcance. El dueño, soporte y el operador no necesitan un rol propio: el dueño entra con **su propio** usuario administrador, soporte trabaja con un mecanismo de soporte y el operador con el chequeo de salud del sistema.
- **Por qué logra el resultado:** con una cuenta compartida sería imposible saber quién hizo cada cambio. Con un usuario por persona, la trazabilidad identifica a la persona real.

**2. Rapidez para el administrador sin sacrificar el orden del dueño**
- **Lo que espera el negocio:** el administrador quiere operar rápido; el dueño quiere un catálogo ordenado y confiable. Pueden ser la misma persona, pero no piden lo mismo.
- **Nuestra decisión:** la rapidez se logra **guiando** al administrador (listas para elegir, avisos inmediatos de lo que falta o está repetido), nunca permitiéndole saltarse una regla.
- **Por qué logra el resultado:** el administrador trabaja rápido porque el sistema le evita los errores antes de cometerlos, y el dueño conserva un catálogo confiable. No hay que elegir entre las dos necesidades.

**3. Soporte resuelve sin ver lo que no debe**
- **Lo que espera el negocio:** que soporte ayude a quien olvidó su contraseña y que identifique rápido qué pasó cuando algo falla.
- **Nuestra decisión:**
  - Las contraseñas se guardan de forma **irreversible** y soporte cuenta con un mecanismo para **restablecerlas**.
  - Ante un error inesperado, el usuario recibe un mensaje claro con un **código de referencia**, y el detalle técnico completo queda en el registro del sistema asociado a ese código.
- **Por qué logra el resultado:** la necesidad real de soporte no es *ver* la contraseña, sino que el usuario **recupere el acceso**, y eso se logra en minutos sin que nadie conozca su contraseña. Con el código de referencia, soporte llega al detalle exacto del error sin que ese detalle quede expuesto a cualquiera que use la pantalla.

**4. El manager no puede modificar, aunque lo intente**
- **Lo que espera el negocio:** que gerencia revise el catálogo sin ningún riesgo de modificarlo por error.
- **Nuestra decisión:** el permiso se aplica **en el sistema, no solo en la pantalla** (principio de mínimo privilegio). La pantalla no le muestra opciones de modificar y el sistema rechaza cualquier intento, venga de donde venga.
- **Por qué logra el resultado:** esconder botones solo reduce el riesgo; aplicar el permiso en el sistema lo elimina. Así el manager puede usar el catálogo con total tranquilidad.

---

## 3. Dolores y valor

Para cada actor: qué le duele hoy con el CSV y qué gana con el sistema.

| Actor | Dolor hoy | Valor con el sistema | HU |
|---|---|---|---|
| **Dueño del catálogo** | El archivo no tiene control: cualquiera lo ve o lo cambia, se daña sin que nadie lo note y migrar le da miedo de perder información | Catálogo **protegido** (solo entran autenticados), **ordenado** (cada producto bien clasificado) y migrado **sin perder nada**, con una carga que se puede repetir sin miedo | HU-01, HU-03 |
| **Administrador** | Edita a mano un archivo donde es fácil equivocarse (código repetido, mala clasificación, borrar lo que no era) y depende del equipo técnico | Una pantalla para operar donde **el sistema le impide equivocarse**: le avisa lo que falta, no deja repetir códigos, le da a elegir la clasificación y le pide confirmación antes de eliminar | HU-02, HU-E3 |
| **Manager** | Para revisar el catálogo tiene que abrir algo que podría dañar | **Consulta segura**: puede mirar todo y no puede romper nada | HU-04 |
| **Soporte** | No sabe quién cambió qué, los errores son difíciles de rastrear y un usuario sin contraseña queda bloqueado | **Trazabilidad** (quién dio de alta y quién modificó, y cuándo), errores que se identifican rápido y una forma de devolver el acceso | Sección 7, HU-02 c10 |
| **Operador** | Se entera de una caída cuando alguien se queja | Puede **preguntarle al sistema si está bien** antes de que haya quejas | HU-E2 |

### Decisiones que dan el valor esperado

**1. Una carga que no pierde nada y se puede repetir**
- **Lo que espera el negocio:** arrancar con todo lo que hay en el CSV, sin perder ningún registro, y poder ejecutar la carga otra vez sin duplicar.
- **Nuestra decisión:** la carga guarda **todas las filas tal como vienen** como registro de origen. Al catálogo pasan las que cumplen las reglas, y las que no cumplen quedan en un reporte que dice por qué.
- **Por qué logra el resultado:** ningún registro se pierde, porque todos quedan guardados y explicados. El catálogo nunca arranca con datos que violen sus propias reglas, y el dueño puede ejecutar la carga cuantas veces quiera con el mismo resultado.

**2. Reglas que protegen el catálogo, no solo la pantalla**
- **Lo que espera el negocio:** que el administrador no pueda equivocarse al registrar o editar.
- **Nuestra decisión:** cada regla se hace cumplir en el sistema mismo, no solo en la pantalla. Aparte de eso, la pantalla **guía**: da listas para elegir, avisa lo que falta y pide confirmación antes de eliminar.

| Cómo se daña hoy el CSV | Regla que lo evita |
|---|---|
| Un código UPC repetido | El UPC es único en todo el catálogo |
| Un producto sin clasificar | Código, categoría y subcategoría son obligatorios |
| Un producto mal clasificado | La subcategoría debe pertenecer a la categoría |
| Un producto borrado por error | Confirmación antes de eliminar |

- **Por qué logra el resultado:** la pantalla ayuda a no equivocarse y el sistema garantiza que, aunque alguien la salte, un dato malo no entra al catálogo.

**3. Trazabilidad que se puede creer**
- **Lo que espera el negocio:** saber quién dio de alta o modificó cada producto, y cuándo, tal como el usuario lo ve en pantalla.
- **Nuestra decisión:** el sistema registra **quién** según la sesión iniciada y **cuándo** según su propio reloj. Lo que envíe la pantalla no se toma como verdad.
- **Por qué logra el resultado:** el usuario ve en pantalla los mismos datos que quedan registrados, y además nadie puede falsificarlos. Así el registro sirve de verdad para el dueño y para soporte.

**4. Sesión que no obliga a reingresar y que se puede cortar**
- **Lo que espera el negocio:** que el usuario no tenga que volver a iniciar sesión.
- **Nuestra decisión:** **access token de vida corta + refresh token** que renueva la sesión en segundo plano. Cerrar sesión invalida el refresh token en el servidor.
- **Por qué logra el resultado:** el usuario no vuelve a ver la pantalla de login mientras use el sistema, que es justo lo que pide el negocio. A la vez, un token robado deja de servir en minutos, y cerrar sesión o quitarle el acceso a alguien tiene efecto real. Con un token eterno, "cerrar sesión" solo borra el token del navegador, pero el token sigue sirviendo.

### En una frase

> El valor central del sistema es la **confianza en el catálogo**: que esté completo, que esté bien y que solo lo toque quien debe.

---

## 4. Cómo se ve el éxito

La pregunta es: **¿cuándo puede decir cada actor "esto me resolvió el problema"?** Cada señal tiene que poder **comprobarse**, no quedarse en "funciona bien".

### Señales de éxito por actor

| Actor | Hay éxito cuando… | Cómo se comprueba |
|---|---|---|
| **Dueño** | El catálogo arranca **completo**: cada fila del CSV está en el catálogo o en el reporte de carga con su motivo | El reporte cuadra: filas del archivo = cargadas + rechazadas |
| | La carga se puede **repetir** sin cambiar nada | Se ejecuta dos veces y da el mismo resultado |
| | El catálogo es **consistente en todo momento**: ningún código repetido, ningún producto sin clasificar o mal clasificado | Se intenta meter un dato malo por cualquier vía y el sistema lo rechaza |
| | **Solo entra quien debe** | Sin sesión, no se ve ni un producto |
| **Administrador** | Hace todo su trabajo (registrar, consultar, corregir, eliminar) **solo, desde la pantalla** | El ciclo completo se hace sin ayuda técnica |
| | Cuando se equivoca, el sistema le dice **qué está mal y cómo corregirlo**, sin que pierda lo que ya escribió | Cada error indica el campo y el motivo |
| | Sabe que cada operación **quedó hecha** | Ve una confirmación y el listado actualizado |
| **Manager** | Consulta todo el catálogo con **cero riesgo** | No ve opciones de modificar y cualquier intento por otra vía se rechaza |
| **Soporte** | Sabe **quién y cuándo** creó o modificó cada producto, y puede confiar en ese dato | Los datos de auditoría coinciden con quien realmente hizo la operación |
| | Llega al detalle de un error a partir de **lo que le reporta el usuario** | El código de referencia lleva al detalle técnico |
| | Devuelve el acceso a un usuario **sin conocer su contraseña** | El usuario vuelve a entrar con una contraseña nueva |
| **Operador** *(extra)* | Sabe en cualquier momento si el sistema y sus datos **responden** | Le pregunta al sistema y obtiene una respuesta clara |

**Para todos:**
- El usuario **no vuelve a ver el login** mientras usa el sistema, y **cerrar sesión corta la sesión de verdad**.
- Todas las fechas se registran en **una sola referencia horaria universal**, sin ambigüedad.
- **Alguien que no construyó el sistema puede ponerlo en marcha** siguiendo las instrucciones.
- *(Extra, HU-E1)* Las reglas del negocio **se verifican solas** cada vez que se cambia algo, así que un cambio futuro no puede romperlas sin que alguien lo note.

### Decisiones que dan el resultado esperado

**1. Éxito que se puede comprobar, no que hay que creer**
- **Lo que espera el negocio:** no perder ningún registro del CSV.
- **Nuestra decisión:** la carga entrega un **reporte que cuadra**: filas leídas = cargadas + rechazadas, y cada rechazo con su motivo.
- **Por qué logra el resultado:** el dueño **comprueba por sí mismo** que no se perdió nada. No tiene que confiar en que "la carga salió bien".

**2. El éxito se mide en el sistema, no en la pantalla**
- **Lo que espera el negocio:** un catálogo consistente y un manager que no pueda modificar nada.
- **Nuestra decisión:** cada señal de éxito tiene que cumplirse **también cuando alguien se salta la pantalla**.
- **Por qué logra el resultado:** una pantalla bien hecha solo demuestra que el camino normal funciona. Que el sistema rechace el dato malo o el intento indebido por cualquier vía es lo que demuestra que el catálogo está protegido.

**3. Ponerlo en marcha sin depender de quien lo construyó**
- **Lo que espera el negocio:** dejar de depender del equipo técnico.
- **Nuestra decisión:** el sistema se pone en marcha siguiendo instrucciones escritas, sin pasos que solo conozca quien lo hizo.
- **Por qué logra el resultado:** si para arrancarlo hace falta llamar a quien lo construyó, la dependencia sigue ahí, solo que en otro lugar.

### Uso posterior

Esta tabla es la **lista de verificación final** antes de entregar: cada fila se comprueba a mano o con una prueba automática. La decisión 3 se cumple literalmente al final: el repositorio se clona en una carpeta limpia y se siguen las instrucciones del README.

---

## 5. Alcance

### Lo que el sistema hace (obligatorio)

| Capacidad | Para quién | HU |
|---|---|---|
| Arrancar el catálogo con la información del CSV | Dueño | HU-01 |
| Organizar los productos en categorías y subcategorías, y consultar esa clasificación | Dueño, administrador | HU-01, sección 6 |
| Gestionar productos desde una pantalla: consultar, registrar, corregir y eliminar | Administrador | HU-02 |
| Consultar el catálogo sin poder modificarlo | Manager | HU-04 |
| Entrar solo con sesión, con dos roles diferenciados | Todos | HU-03 |
| Registrar quién dio de alta y quién modificó por última vez cada producto, y cuándo | Dueño, soporte | HU-02 |

### Lo que entra por nuestras decisiones de buenas prácticas

- **Reporte de carga** con cada fila rechazada y su motivo *(punto 4)*.
- **Sesión que se renueva sola** y cierre de sesión que la corta de verdad *(punto 3)*.
- **Restablecer la contraseña** de un usuario, como mecanismo de soporte y no desde la pantalla *(punto 2)*.
- **Código de referencia** en los errores inesperados *(punto 2)*.

### Extras, solo si lo obligatorio está completo

Verificación automática de las reglas (HU-E1), chequeo de salud del sistema (HU-E2) y clasificación guiada: al elegir una categoría, solo aparecen sus subcategorías (HU-E3).

### Lo que el sistema no hace

| No hace | Qué significa para el negocio | Cómo se resuelve |
|---|---|---|
| Crear, editar o eliminar categorías y subcategorías | La clasificación no se cambia desde la pantalla | Se actualiza el CSV oficial y se repite la carga |
| Administrar usuarios y roles desde la pantalla | No hay altas de usuarios ni cambios de rol por pantalla | Los usuarios iniciales vienen con la carga; los reseteos los hace soporte con su mecanismo |
| Subir el CSV desde la pantalla | La carga no es una tarea del día a día | La ejecuta quien instala u opera el sistema, con un comando documentado |
| Guardar el historial completo de cambios | Solo se conserva quién y cuándo dio de alta y modificó por última vez | Fuera de alcance; se nombra como mejora futura |
| Autorregistro o recuperar la contraseña por correo | Nadie crea su propia cuenta | Soporte restablece el acceso |

### Decisiones que dan el resultado esperado

**1. La clasificación la gobierna la fuente oficial**
- **Lo que espera el negocio:** un catálogo ordenado. El enunciado deja fuera la gestión de categorías.
- **Nuestra decisión:** las categorías y subcategorías solo nacen de la carga. En la pantalla, el administrador **elige** entre las que existen, nunca las escribe.
- **Por qué logra el resultado:** nadie puede inventar una clasificación desde la pantalla, así que el orden queda protegido. Cuando el negocio necesita una nueva, la agrega en su fuente oficial y repite la carga sin riesgo.

**2. Después de la carga, la verdad vive en el sistema**
- **Lo que espera el negocio:** que el CSV sea la fuente oficial para arrancar y que la carga se pueda repetir sin duplicar.
- **Nuestra decisión:** repetir la carga **agrega lo que falta y no pisa lo que se cambió en el sistema**. Un producto corregido desde la pantalla conserva la corrección, y un producto eliminado no vuelve a aparecer.
- **Por qué logra el resultado:** sin esta regla, repetir la carga borraría en silencio el trabajo del administrador. Con ella, el dueño puede repetirla cuando quiera (por ejemplo, para sumar una categoría nueva) sin deshacer nada de lo que ya se hizo.

**3. Eliminar sin perder la trazabilidad**
- **Lo que espera el negocio:** que, al confirmar, el producto desaparezca del listado (HU-02).
- **Nuestra decisión:** el producto desaparece del catálogo y de toda consulta, pero **queda constancia de quién lo eliminó y cuándo**.
- **Por qué logra el resultado:** el administrador ve exactamente lo que pide la HU, y soporte puede responder "¿qué pasó con este producto?". Además, es lo que hace posible la decisión 2: el sistema recuerda qué se eliminó y por eso la carga no lo resucita.

---

## 6. Reglas del negocio

Todas las reglas en un solo lugar: las del enunciado y las que salieron de las decisiones de los puntos 2 a 5. Cada una indica de dónde sale y qué daño evita.

> **Control de cambios:** estas reglas quedan estipuladas. Cualquier ajuste posterior **no modifica esta sección**: se registra en el [Anexo A](#anexo-a--ajustes-a-las-reglas-del-negocio) indicando qué regla ajusta, qué cambia y por qué.

### A. Catálogo y clasificación

| # | Regla | Origen | Qué evita |
|---|---|---|---|
| RN-01 | Cada producto se identifica por su **código UPC de 12 dígitos**. Los ceros a la izquierda son parte del código | Sección 4 del enunciado | Que `012345678905` y `12345678905` se tomen como el mismo código |
| RN-02 | El código UPC es **único** en todo el catálogo | Sección 6 | Dos productos con el mismo código |
| RN-03 | Código, categoría y subcategoría son **obligatorios** al registrar y al editar | Sección 6 | Productos sin identificar o sin clasificar |
| RN-04 | Cada producto pertenece a **una sola subcategoría**, y esa subcategoría **pertenece a la categoría** indicada | HU-01, sección 6 | Productos mal clasificados |
| RN-05 | Las categorías y subcategorías **solo nacen de la carga**; en la pantalla se eligen, no se escriben | Punto 5, decisión 1 | Clasificaciones inventadas o mal escritas |

### B. Carga inicial

| # | Regla | Origen | Qué evita |
|---|---|---|---|
| RN-06 | Cada fila del CSV termina **en el catálogo o en el reporte con su motivo**. Ninguna se pierde | HU-01, punto 4 | Perder información sin que nadie lo note |
| RN-07 | Una fila que no cumple las reglas del catálogo **no entra al catálogo**; va al reporte | Punto 3, decisión 1 | Arrancar con un catálogo que viola sus propias reglas |
| RN-08 | Repetir la carga **no duplica, agrega lo que falta, no pisa lo que se cambió en el sistema y no revive lo eliminado** | HU-01, punto 5, decisión 2 | Destruir el trabajo del administrador |
| RN-09 | La carga deja listos los **usuarios iniciales** (administrador y manager) | HU-01 | Un sistema al que nadie puede entrar |

### C. Acceso y permisos

| # | Regla | Origen | Qué evita |
|---|---|---|---|
| RN-10 | Sin sesión **no se accede a nada** del catálogo | HU-03 | Acceso no autorizado |
| RN-11 | El administrador consulta, registra, corrige y elimina. El manager **solo consulta**, y esto lo hace cumplir el sistema, no solo la pantalla | HU-04 | Que gerencia modifique por error |
| RN-12 | **Cada persona tiene su propio usuario** | Punto 2, decisión 1 | Cambios que no se pueden atribuir a nadie |
| RN-13 | La sesión se mantiene **sin volver a iniciar sesión** mientras se usa, y cerrarla **la corta de verdad** | Punto 3, decisión 4 | Reingresos molestos y sesiones robadas que sirven para siempre |
| RN-14 | **Nadie conoce la contraseña de otro.** Soporte la restablece, no la consulta | Punto 2, decisión 3 | Contraseñas expuestas |

### D. Trazabilidad y operación

| # | Regla | Origen | Qué evita |
|---|---|---|---|
| RN-15 | Al registrar, el sistema fija **quién y cuándo dio de alta**; al editar, **quién y cuándo modificó**. La fecha de alta no cambia nunca | HU-02, punto 3, decisión 3 | Auditoría falsa o borrada |
| RN-16 | Eliminar **pide confirmación** y deja constancia de **quién y cuándo** eliminó | HU-02, punto 5, decisión 3 | Borrados accidentales o sin rastro |
| RN-17 | Todas las fechas usan **una sola referencia horaria universal (UTC)**, con el mismo formato al recibirlas y al devolverlas | Sección 4 | Confusiones entre zonas horarias |
| RN-18 | Ante un error, el usuario recibe un **mensaje claro**: si el dato es suyo, qué campo está mal y por qué; si el error es inesperado, un **código de referencia** | HU-02, punto 2, decisión 3 | Usuarios bloqueados sin saber qué hacer |

### E. Vacíos del enunciado resueltos

| # | Regla | Por qué |
|---|---|---|
| RN-19 | El código UPC es único entre los productos **vigentes**: el código de un producto eliminado **se puede volver a registrar** | Si el negocio elimina un producto por error o lo reintroduce, el administrador no puede quedar bloqueado para siempre por un producto que ya no existe |
| RN-20 | La **descripción del producto es obligatoria** al registrar y al editar | Es lo que el usuario lee en el catálogo; un producto sin nombre no se puede administrar. El enunciado no la marca como obligatoria. *Si el CSV trae filas sin descripción, van al reporte de rechazos (por confirmar al revisar el archivo)* |
| RN-21 | Si el CSV trae el **mismo código más de una vez**, entra la **primera aparición** y las demás van al reporte como duplicadas, con referencia a la fila que entró | El sistema no elige en silencio cuál es "la buena": el dueño ve el conflicto en el reporte y decide |

### Uso posterior

Estas reglas son la base de las validaciones de la pantalla y del sistema, del diseño de la carga y de las pruebas automáticas de HU-E1: **cada regla es un caso de prueba**.

---

## Anexo A · Ajustes a las reglas del negocio

Registro de ajustes posteriores a la sección 6. Las reglas originales no se editan; cada ajuste queda aquí. Los hallazgos que surjan durante la implementación también se registran en este anexo.

### Origen: análisis del CSV de origen

Detalle de los hallazgos en [`02-analisis-csv.md`](02-analisis-csv.md).

| Ajuste | Regla que ajusta | Qué cambia | Por qué | Evidencia en el CSV |
|---|---|---|---|---|
| A-01 | RN-01 | El código UPC debe tener **dígito verificador válido** (estándar UPC-A) | Un código con 12 dígitos puede ser falso; el dígito verificador lo detecta | 114 de 115 códigos de 12 dígitos lo cumplen; el Id 106 no |
| A-02 | RN-04 | Cada subcategoría pertenece a **una sola categoría**, determinada por lo que indica la mayoría de las filas del archivo. Las filas que la asocian a otra categoría se rechazan | Evita que una fila errada cree una clasificación falsa | `LAC-LEC` aparece 11 veces en `LAC` y 1 en `BEB` (Id 112) |
| A-03 | RN-06, RN-07 | Solo se permiten **dos normalizaciones**: quitar espacios alrededor de los valores y pasar a mayúsculas los códigos de categoría y subcategoría. Ambas se informan como advertencia. **Nunca se adivina un dato**: no se rellenan ceros, no se corrigen caracteres, no se deduce una categoría y no se interpreta un formato de fecha distinto | Se normaliza lo que no cambia el significado del dato; adivinar podría meter al catálogo un dato equivocado sin que nadie lo note | Id 107 (espacios), Id 108 (minúsculas); Ids 103, 104, 105, 113 y 116 no se corrigen |
| A-04 | Nueva | La fecha de modificación **no puede ser anterior** a la fecha de alta | Una auditoría imposible no es confiable (RN-15) | Id 117 |
| A-05 | RN-21 | Se distingue el **duplicado idéntico** (se omite: no se pierde información) del **conflicto** (mismo código con otros datos: se rechaza para que el dueño decida) | El dueño solo debe revisar lo que requiere una decisión | Línea 17 (idéntica al Id 2) y Id 101 (conflicto con el Id 9) |
| A-06 | Nueva | El **Id del archivo no identifica al producto**. El identificador del negocio es el código UPC; el Id se conserva solo como referencia al origen | El Id viene repetido en el archivo | Id 50 aparece en dos productos distintos |
| A-07 | RN-15 | Los usuarios de auditoría del archivo se conservan **como registro histórico**, aunque no sean usuarios del sistema. Los cambios hechos en el sistema registran al usuario de la sesión | Se respeta la historia del catálogo sin confundirla con la actividad en el sistema | `dhernandez`, `kmartinez`, `jlopez`, `mrivera`, `acastro` |

**Confirmaciones del análisis:** RN-20 (descripción obligatoria) se aplica al Id 111, y RN-21 se precisa en A-05.