# Prueba Técnica – Catálogo de Productos UPC

Las instrucciones completas están en **`PruebaTecnica_Productos_UPC.pdf`**. Este README solo explica cómo levantar la base de datos.

## Contenido del paquete

| Archivo | Descripción |
|---|---|
| `PruebaTecnica_Productos_UPC.pdf` | Instrucciones, historias de usuario y criterios de evaluación |
| `data/productos.csv` | Datos para la carga inicial |
| `docker-compose.yml` | PostgreSQL 16 listo para usar |
| `.env.example` | Variables de entorno de referencia |

## Levantar PostgreSQL

```bash
cp .env.example .env
docker compose up -d
docker compose ps          # el servicio "db" debe aparecer como (healthy)
```

Probar la conexión:

```bash
docker exec -it prueba-upc-db psql -U prueba -d productos_upc -c "select 1"
```

Cadena de conexión: `postgresql://prueba:prueba123@localhost:5432/productos_upc`

Dentro del contenedor, el CSV está disponible en `/data/productos.csv` (solo lectura).

### Opcional: Adminer (cliente web)

```bash
docker compose --profile tools up -d
```

Abre http://localhost:8080. Usa el sistema PostgreSQL, el servidor `db`, el usuario `prueba`, la contraseña `prueba123` y la base `productos_upc`.

### Reiniciar desde cero

```bash
docker compose down -v     # elimina el contenedor y los datos
```

> Puedes copiar este `docker-compose.yml` a tu repositorio y extenderlo.

---

# Catálogo de Productos UPC · Guía del proyecto

Lo que sigue documenta la solución. Lo anterior es el README original del paquete.

**Requisitos:** Docker con Compose. Para trabajar fuera de Docker: Node 22 (22.22 o superior) y npm.

## Levantar la base de datos, la API y el Front

El `.env` de la raíz ya viene en el repositorio, así que no hay que configurar nada.

```bash
docker compose up -d --build
docker compose ps          # "db", "api" y "web" deben aparecer como (healthy)
docker compose exec api npm run load    # carga inicial (ver más abajo)
```

- **Front:** http://localhost:3001. Inicia sesión con las credenciales de prueba.
- La API arranca en http://localhost:3000 y **aplica sola las migraciones** antes de abrir el puerto.
- Estado de la API y de la base: http://localhost:3000/health
- Documentación interactiva (Swagger): http://localhost:3000/docs

## Documentación de la API (Swagger)

La API se documenta sola con Swagger (OpenAPI 3) a partir de los controladores y DTOs, así que siempre coincide con el código.

- **Interfaz interactiva:** http://localhost:3000/docs
- **Documento OpenAPI en JSON:** http://localhost:3000/docs/json (se puede importar en Postman o Insomnia)

Incluye todas las rutas (`/auth`, `/products`, `/categories`, `/health`), con sus cuerpos, respuestas y códigos de error, incluido el 403 de las rutas que solo puede usar el admin.

Para probar las rutas protegidas desde Swagger:

1. Ejecuta `POST /auth/login` con las credenciales de prueba (ver "Credenciales de prueba") y copia el `accessToken`.
2. Pulsa **Authorize**, pega el token en `bearer` y confirma.
3. Desde ahí, cada petición lleva `Authorization: Bearer <token>`. El token dura 15 min; si vence, repite el login.

`/docs` tiene su propia política de seguridad de contenido (CSP), separada de la del resto de la API. En producción se desactivaría o se protegería (ver "Para llevar a producción").

## Carga inicial

La carga es un **comando**, no una ruta HTTP:

```bash
docker compose exec api npm run load
```

Resultado esperado con `data/productos.csv`:

```
Filas leídas:     120
Cargadas:         106 (nuevas 106, ya existían 0)
Omitidas:         1
Rechazadas:       13
Con advertencias: 3
Categorías:       5
Subcategorías:    17
Usuarios:         2
```

- **Es idempotente:** al repetirla da `nuevas 0, ya existían 106`. No duplica, no pisa lo que se editó en el sistema y no revive lo eliminado.
- **No pierde ninguna fila:** cada fila queda en `import_rows`, como `cargada`, `omitida` o `rechazada`, con su motivo. Cada corrida queda en `import_runs`.
- **Reporte completo** en JSON, con la línea del archivo, el código y el mensaje de cada caso. Para copiarlo al equipo:

  ```bash
  docker compose cp api:/app/reports ./reportes-carga
  ```

- **Crea los usuarios iniciales** del `.env` si no existen. Nunca cambia una contraseña existente.

## Credenciales de prueba

| Usuario | Contraseña | Rol | Puede |
|---|---|---|---|
| `admin@prueba.local` | `Admin123!` | admin | Consultar, crear, editar y eliminar |
| `manager@prueba.local` | `Manager123!` | manager | Solo consultar (`GET`) |

Para restablecer una contraseña (la pide oculta y cierra las sesiones abiertas de ese usuario):

```bash
docker compose exec api npm run reset-password -- admin@prueba.local
```

## Ejemplo de login

```bash
# 1. Iniciar sesión: devuelve el access token y deja el refresh token en una cookie httpOnly
curl -s -c cookies.txt -X POST http://localhost:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin@prueba.local","password":"Admin123!"}'
# {"accessToken":"eyJ...","tokenType":"Bearer","expiresIn":900}

# 2. Usar el token
TOKEN=$(curl -s -X POST http://localhost:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin@prueba.local","password":"Admin123!"}' | sed -E 's/.*"accessToken":"([^"]+)".*/\1/')
curl -s http://localhost:3000/products -H "Authorization: Bearer $TOKEN"

# 3. Renovar la sesión sin volver a iniciar sesión, y cerrarla
curl -s -b cookies.txt -c cookies.txt -X POST http://localhost:3000/auth/refresh
curl -s -o /dev/null -w '%{http_code}\n' -b cookies.txt -X POST http://localhost:3000/auth/logout \
  -H "Authorization: Bearer $TOKEN"   # 204
```

Errores en un formato único: `{ "statusCode", "code", "message", "errors"?, "reference"? }`. Un error inesperado (500) trae un `reference` que también queda en el registro del servidor.

## Variables de entorno

Todas viven en el `.env` de la raíz y la API las valida al arrancar: si falta una o tiene un valor inválido, no arranca y dice qué variable revisar (sin mostrar su valor).

| Variable | Para qué |
|---|---|
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT` | Base de datos del compose |
| `DATABASE_URL` | Conexión de la API fuera de Docker (en Docker, el compose la apunta al host `db`) |
| `API_PORT` | Puerto de la API (3000) |
| `CORS_ORIGINS` | Orígenes permitidos, separados por coma (el Front en 3001) |
| `JWT_SECRET` | Firma de los tokens. **Solo vive en el servidor** (mínimo 32 caracteres) |
| `JWT_ACCESS_TTL_SECONDS` | Vida del access token (900 = 15 min) |
| `AUTH_THROTTLE_LIMIT`, `AUTH_THROTTLE_TTL_SECONDS` | Límite de intentos en `/auth` (10 por minuto) |
| `REFRESH_TOKEN_TTL_DAYS` | Vida del refresh token (7 días) |
| `COOKIE_SECURE` | Cookie solo por HTTPS (`false` en local, que usa HTTP) |
| `INITIAL_ADMIN_*`, `INITIAL_MANAGER_*` | Usuarios que crea la carga |
| `NEXT_PUBLIC_API_URL` | URL de la API para el Front (argumento de *build* en el compose) |

## Trabajar sin Docker

Con la base del compose arriba (`docker compose up -d db`):

```bash
cd api
npm ci
npm run migration:run
npm run start:dev          # http://localhost:3000
npm run load               # misma carga, leyendo ../data/productos.csv
npm test                   # pruebas unitarias
npm run test:e2e           # pruebas e2e en un PostgreSQL efímero (Testcontainers, requiere Docker)
```

Front, con la API arriba:

```bash
cd web
npm ci
npm run dev                # http://localhost:3001
```

La URL de la API la toma de `NEXT_PUBLIC_API_URL` (por defecto `http://localhost:3000`). En Docker se pasa como argumento de *build*, porque Next la incrusta en el código del navegador. No es un secreto: el Front no guarda ninguno.

## Pruebas dentro de Docker (sin instalar Node)

```bash
docker compose --profile test run --rm api-test             # unitarias + e2e
docker compose --profile test run --rm api-test npm test    # solo unitarias
```

- **Unitarias:** reglas del UPC, fechas estrictas, cada trampa del CSV y servicios con adaptadores en memoria. **E2e:** la API completa contra un PostgreSQL efímero con las migraciones aplicadas.
- **Las e2e usan Testcontainers:** el contenedor de pruebas crea el PostgreSQL efímero a través del **socket de Docker** del equipo (`/var/run/docker.sock`). Ese socket da un control sobre Docker equivalente al de root, por eso solo lo monta el servicio `api-test`: corre bajo demanda, sin puertos, y se borra al terminar. La API nunca lo monta.
- **Configuración de Testcontainers dentro de un contenedor:**
  - `TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal` y `extra_hosts: host-gateway` para llegar a los puertos de los contenedores efímeros. Funciona en Linux y en Docker Desktop.
  - Corre como root para poder usar el socket sin depender del GID del grupo `docker` de cada equipo.
  - Con **Docker rootless**, el socket está en otra ruta: hay que montarlo desde `$XDG_RUNTIME_DIR/docker.sock` y definir `TESTCONTAINERS_DOCKER_SOCKET_OVERRIDE` con esa ruta.

## Supuestos y decisiones

Donde el enunciado pide una práctica insegura o contraria a REST, se respeta el objetivo y se cambia el cómo. La tabla dice cómo cumplir el original si se exige. El razonamiento completo está en [`ia/planes/`](ia/planes/).

| Tema | Lo que pide el enunciado | Nuestra decisión y por qué | Cómo cumplir el original |
|---|---|---|---|
| Login | `GET /auth/login?username&password` | `POST /auth/login` con las credenciales en el body: en la URL quedan en el historial, los registros y los proxies | Agregar la ruta `GET` en `auth.controller` llamando al mismo servicio |
| Eliminar | `GET /products/:id/delete` | `DELETE /products/:id`: un `GET` que borra se puede disparar con una precarga o un enlace ajeno | Agregar la ruta `GET` en `products.controller` llamando a `remove` |
| Secreto | El Front envía `X-Jwt-Secret` y guarda `NEXT_PUBLIC_JWT_SECRET` | El secreto vive **solo en el servidor**: con `NEXT_PUBLIC_` queda en el navegador y cualquiera puede fabricar un token de admin | Leer el header en el guard y usarlo como clave. No se recomienda |
| Token | En el body al crear, editar y eliminar | Siempre en `Authorization: Bearer`: una sola forma y sin tokens en los bodies | Leer `token` del body en el guard |
| Sesión | Token en `localStorage` | Access token de 15 min en memoria + refresh token de 7 días en cookie `httpOnly`, rotado y con detección de reutilización: la sesión sobrevive a la recarga sin dejar el token al alcance de un XSS | `localStorage.setItem` en el Front |
| Mensaje de login | Mensajes distintos para usuario y contraseña | Uno solo: "Usuario o contraseña incorrectos." No permite averiguar qué correos existen | Dos códigos de error en `auth.service` |
| UPC | Campo numérico | Texto `char(12)` con dígito verificador UPC-A: como número pierde el cero inicial (`010433218194`) | No recomendado: rompe códigos reales del CSV |
| UPC único | Único en todo el catálogo | Único entre los productos **vigentes**: el UPC de uno eliminado se puede volver a registrar | Quitar el `WHERE deleted_at IS NULL` del índice único |
| Eliminar | Borrar el producto | Eliminación con constancia (`deleted_at`, `deleted_by`): desaparece de toda consulta, pero se sabe quién y cuándo | Cambiar `softDelete` por un `DELETE` en el repositorio |
| Carga | Script, comando o `POST /load` sin token | Comando `npm run load`: una ruta sin token permitiría a cualquiera recargar el catálogo | — |
| Filas inválidas del CSV | No lo define | Se rechazan con su motivo; solo se normalizan espacios y mayúsculas de los códigos. Nunca se adivina un dato | — |
| Descripción | No es obligatoria | Obligatoria: un producto sin nombre no se puede administrar | Quitar la regla en `products.service` y la restricción `CHECK` |
| Editar | `PUT` o `PATCH` | `PUT` con el producto completo | — |
| Auditoría | Usuario y fechas del producto | Las fija el servidor (usuario de la sesión y su reloj) y se ignora lo que envíe el cliente. Fechas en UTC con formato `YYYY-MM-DDTHH:mm:ssZ` | — |
| Nombres de campo | `UpcDescription`, `UpcCode`… | En la API: `upcCode`, `upcDescription`, `categoryCode`, `subcategoryCode`, `dateAdded`, `updatedDate`, `addedBy`, `modifiedBy` | — |

## Para llevar a producción

Esta entrega se revisa en local. Antes de producción faltaría:

- Desactivar o proteger `/docs`.
- Usar HTTPS con HSTS y `COOKIE_SECURE=true`.
- Guardar el contador del límite de intentos en un almacén compartido (por ejemplo Redis) si hay más de una instancia.
- Detrás de un proxy, configurar `trust proxy` para usar la IP real del cliente.
- Sacar los secretos del `.env` y llevarlos a un gestor de secretos.

## Desarrollo asistido por IA

Este proyecto se construyó **con asistencia de IA (Claude Code)**. El objetivo fue demostrar que se puede llevar un producto completo a un estándar alto de buenas prácticas en muy poco tiempo, sin que la velocidad se coma la calidad. La IA fue una herramienta dirigida: **la persona definió el método y tomó cada decisión**; la IA propuso, ejecutó y verificó.

**Cómo se trabajó**

1. **Primero entender, después codificar.** Antes de escribir una línea se evaluó el ejercicio en planes versionados ([`ia/planes/`](ia/planes/)):
   - El concepto del negocio, con 21 reglas.
   - El análisis del CSV, trampa por trampa.
   - El diseño de la API y el del Front.
2. **Un commit a la vez.** En la API, cada commit tuvo su diseño aprobado antes de implementar y cada desvío del plan quedó registrado como ajuste (Anexo B del diseño). En el Front, por tiempo, se mostró el resultado de cada commit.
3. **Todo verificado, no supuesto.** Lint, tipos estrictos, 359 pruebas unitarias y 92 e2e contra un PostgreSQL real y efímero, y la prueba de aceptación de la carga (106 / 1 / 13) en Docker.
4. **Trazabilidad completa del uso de IA** en [`ia/README.md`](ia/README.md): los prompts tal cual, qué se aceptó, qué se modificó o descartó, y **los errores de la IA** con cómo se detectaron.

**Las adversidades del ejercicio y cómo se resolvieron**

| Adversidad | Cómo se resolvió |
|---|---|
| El enunciado pide prácticas inseguras: credenciales en la URL, el secreto del JWT en el navegador, el token en `localStorage`, eliminar con un `GET`, una carga sin token | Se cumple el objetivo con el estándar seguro y se documenta cómo cumplir el original ("Supuestos y decisiones") |
| Pide guardar el UPC como número, lo que borra el cero inicial de códigos reales | UPC como texto de 12 dígitos con dígito verificador |
| El CSV trae trampas a propósito: 11 dígitos, notación científica, una letra O en lugar de cero, dígito verificador falso, duplicados idénticos y en conflicto, Id repetido, fechas inexistentes, otro formato de fecha, auditoría imposible, una coma sin comillas | Cada trampa tiene su regla y su prueba; la carga no aborta por una fila, nunca adivina un dato y reporta cada caso con su línea y motivo |
| Requisitos ambiguos (qué pasa con una fila inválida, si la carga se puede repetir, qué significa "eliminar") | Se resolvieron como reglas del negocio explícitas antes de codificar |
| Tiempo muy limitado, sobre todo para el Front (menos de una hora) | El plan del Front se comprimió de 8 a 4 commits, sin bajar los controles de la API, que es donde vive la seguridad |

## Pendientes y trade-offs

Decisiones tomadas a conciencia por tiempo o alcance:

| Tema | Estado | Trade-off |
|---|---|---|
| Pruebas automáticas del Front | **Pendiente** | El Front se verificó con lint, tipos, *build* y prueba manual en el navegador. La API, donde viven las reglas y la seguridad, sí tiene 451 pruebas |
| Token en memoria del navegador | Decidido | Más simple y sin tocar la API. Un BFF (tokens solo en cookies del servidor de Next) protegería mejor ante un XSS; quedó descartado por tiempo |
| Listado sin paginación | Decidido | El enunciado pide el listado completo (106 productos). Con un catálogo grande habría que paginar en la API y en la tabla |
| Tamaño de la imagen de la API (412 MB) | Pendiente | `typeorm` arrastra `ts-node` y `typescript` como dependencia opcional y npm los instala igual. Funciona; se puede optimizar |
| Pruebas en Docker con Docker *rootless* | Sin probar | La configuración está documentada, pero solo se probó con Docker con root |
| El contenedor de pruebas monta el socket de Docker | Decidido | Lo necesita Testcontainers. Solo lo usa el servicio `api-test`, bajo demanda; la API nunca |
| Historial completo de cambios | Fuera de alcance | Se guarda quién y cuándo dio de alta, modificó y eliminó, no cada versión del producto |
| Gestión de usuarios, roles y categorías desde la pantalla | Fuera de alcance | Los usuarios vienen con la carga y soporte restablece contraseñas con un comando; las categorías nacen solo del CSV oficial |
| Paso a producción | Pendiente | Ver "Para llevar a producción" |
