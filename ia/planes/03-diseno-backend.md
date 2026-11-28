# 01 · Diseño técnico del backend (NestJS)

> Prueba técnica: Catálogo de Productos UPC.
> Este punto traduce el [concepto del negocio](00-concepto-negocio.md) a decisiones técnicas de la API. Toda decisión remite a una regla del negocio (RN) o a un ajuste del Anexo A.

---

## 1. Panorama técnico

### Qué le pide el negocio a la API

| Reglas | La API tiene que… | Se resuelve en |
|---|---|---|
| RN-01, RN-02, RN-19, A-01 | Guardar el UPC como **texto de 12 dígitos** con dígito verificador válido, único solo entre los productos **vigentes** | §4, §5 |
| RN-03, RN-04, RN-05, A-02 | Garantizar **en la base de datos** que la subcategoría pertenece a la categoría, y que la clasificación solo se elige | §4 |
| RN-06 a RN-08, RN-21, A-03 a A-06 | Ofrecer una carga **idempotente**, con registro de origen y reporte, que no aborte por una fila | §7 |
| RN-09, RN-12, RN-14 | Crear los usuarios iniciales con **hash** y dar a soporte un comando para restablecer contraseñas | §6, §7 |
| RN-10, RN-11 | **Negar todo por defecto** y abrir solo lo necesario según el rol | §3, §6 |
| RN-13 | Emitir un access token de vida corta y un refresh token **revocable** | §6 |
| RN-15 a RN-17, A-07 | Fijar la auditoría **desde el servidor**, eliminar dejando constancia y guardar todas las fechas en UTC | §4, §5 |
| RN-18 | Responder los errores en **un solo formato**: campo y motivo, o código de referencia | §5, §8 |

### Lo que no se negocia

- **NestJS** con **TypeScript**.
- **PostgreSQL** del `docker-compose.yml` entregado (puerto 5432).
- La API escucha en el **puerto 3000**.
- El `.env` va incluido en el repositorio.
- Las **rutas del enunciado** son contrato: se respetan, y las alternativas seguras se agregan como alias que llaman al mismo servicio.
- Las fechas usan el formato `YYYY-MM-DDTHH:mm:ssZ`.

### Qué se hereda del análisis inicial

El [análisis inicial](01-analisis-prueba.md) se hizo antes del concepto del negocio. Esto es lo que sigue vigente y lo que cambia:

| Tema del análisis inicial | Estado | Detalle |
|---|---|---|
| `X-Jwt-Secret` se compara con el secreto del servidor; `HS256` fijo | ✅ Vigente | §6 |
| Contraseñas con hash + comando de soporte para restablecer | ✅ Vigente | El algoritmo se decide en §2 |
| `GET /auth/login` (contrato) + `POST /auth/login` | ✅ Vigente | §5 |
| Token sin expiración | 🔁 Reemplazado | Access + refresh token (00, punto 3, decisión 4). §6 |
| Mensaje de login que revela si el usuario existe | ⏳ Por revisar | §6 |
| Errores inesperados con el detalle técnico | 🔁 Reemplazado | Código de referencia (00, punto 2, decisión 3). §8 |
| `DELETE /products/:id` + alias `GET /products/:id/delete` | ✅ Vigente | §5 |
| El servidor fija la auditoría | ✅ Vigente | §4, §5 |
| La garantía de UPC único es la base de datos (409) | ✅ Vigente | Ahora único solo entre vigentes (RN-19). §4 |
| UPC como `bigint` con `padStart` | 🔁 Reemplazado | Texto de 12 dígitos (RN-01, A-01). §4 |
| Token en `localStorage` | ⏳ Por revisar | §6 |
| Registro de origen con todas las filas + reporte | ✅ Vigente | Precisado con el análisis del CSV. §7 |
| CORS abierto a cualquier origen | ⏳ Reabierto | Si la sesión usa cookies, no se puede abrir a cualquier origen. §6 |
| Token aceptado en el body y en `Authorization` | ✅ Vigente | §6 |
| `source_id` único en productos | 🔁 Reemplazado | El Id del CSV no es único (A-06). §4 |
| Subcategoría con PK compuesta | ⏳ Reabierto | A-02 dice que cada subcategoría tiene una sola categoría. §4 |
| `POST /load` sin token | ⏳ Reabierto | Choca con RN-10. §7 |
| ORM TypeORM | ⏳ Sin decidir | Aparecía en el plan de tiempo, pero nunca se decidió. §2 |

### Principios del diseño técnico

**1. La regla vive lo más cerca posible del dato**
- **Lo que espera el negocio:** un catálogo consistente en todo momento, incluso si alguien se salta la pantalla (00, punto 4, decisión 2).
- **Nuestra decisión:** cada regla que la base de datos puede garantizar se declara ahí (único, llaves foráneas, `CHECK`). La API valida antes para dar un mensaje claro. La pantalla solo guía.
- **Por qué logra el resultado:** la validación de la API da el buen mensaje y la base de datos da la garantía. Si un error de código o una ruta nueva se saltan la validación, el dato malo igual no entra.

**2. Negar por defecto**
- **Lo que espera el negocio:** que sin sesión no se acceda a nada del catálogo (RN-10) y que el manager no pueda modificar (RN-11).
- **Nuestra decisión:** la autenticación y los roles se aplican **de forma global**. Una ruta pública se marca explícitamente, y solo lo son el login, la renovación de sesión y el chequeo de salud.
- **Por qué logra el resultado:** si alguien agrega una ruta y olvida protegerla, queda cerrada, no abierta. El error posible es un acceso de menos, nunca uno de más.

**3. El contrato en la interfaz, la seguridad en la implementación**
- **Lo que espera el negocio:** que la API cumpla lo que pide el enunciado, para que el Front y quien lo evalúa la encuentren donde la esperan.
- **Nuestra decisión:** las rutas y los formatos del enunciado se respetan. Donde el enunciado pide una práctica insegura, se conserva la forma y se cambia el cómo, y la desviación se documenta en el README con la forma de cumplir el original.
- **Por qué logra el resultado:** quien usa la API no nota la diferencia en la interfaz, y el riesgo desaparece. Si se exige el comportamiento original, el README dice exactamente qué cambiar.

**4. Lo estándar antes que lo ingenioso**
- **Lo que espera el negocio:** dejar de depender de quien construyó el sistema (00, punto 4, decisión 3).
- **Nuestra decisión:** se usan las piezas estándar del ecosistema NestJS (módulos, guards, pipes, filtros, DTOs) y librerías conocidas. Solo se construye algo propio cuando lo estándar no cumple una regla.
- **Por qué logra el resultado:** alguien que conoce NestJS entiende el código sin explicaciones, y cualquier cambio cae en un lugar predecible.

### En una frase

> La API es la guardiana del catálogo: aplica cada regla del negocio aunque la pantalla no exista, respeta el contrato del enunciado y cierra todo lo que no se abra a propósito.

---

## 2. Stack y librerías

### Contexto de ejecución

La API y el Front corren **cada uno en su contenedor**, junto al PostgreSQL del `docker-compose.yml`. La revisión es **solo en local**; no va a producción.

**Principio 5. El entorno local cambia la escala, no el estándar**
- **Lo que espera el negocio:** que el evaluador lo levante en su equipo y que el sistema proteja el catálogo como si la empresa lo usara de verdad.
- **Nuestra decisión:** los mismos controles que en producción, dimensionados para una instancia local. Lo que solo tiene sentido en producción no se implementa y queda en el README, en "Para llevar a producción".
- **Por qué logra el resultado:** "es local" no justifica un control faltante. Cada cosa que se deja fuera tiene un motivo técnico, y el paso a producción queda pensado.

### Stack

| Necesidad | Elección | Motivo |
|---|---|---|
| N-01 Entorno | **Node 22 LTS** (22.13 o superior, lo exige TypeORM 1.x), fijado en `.nvmrc` y `engines` | Decisión de la persona. Soporte de seguridad hasta abril de 2027 |
| Gestor de paquetes | **npm**, el que trae Node 22 | Decisión de la persona. Viene con la imagen `node:22-alpine`, sin pasos extra |
| N-02 Framework | **NestJS 11** + TypeScript estricto | Ver nota 1 |
| N-03 a N-07 Persistencia | **TypeORM 1.x** + `@nestjs/typeorm` + `pg`. Migraciones versionadas, `synchronize: false` | Ver nota 2 |
| N-08 a N-10 Validación | `class-validator` + `class-transformer` con `ValidationPipe` (`whitelist`) | Errores por campo y validadores propios (dígito verificador) |
| N-11 Access token | `@nestjs/jwt` con guard propio, **sin Passport**; `HS256` fijo | Menos capas, fácil de explicar |
| N-12, N-14 Refresh token y `X-Jwt-Secret` | `node:crypto` (`randomBytes`, `sha256`, `timingSafeEqual`) | Viene con Node |
| N-13 Contraseñas | bcrypt con `bcryptjs` | JavaScript puro: la imagen no necesita herramientas de compilación |
| N-15 Cookies | `cookie-parser` | Solo si §6 lo confirma |
| N-16 Guards globales | Guards de autenticación y rol registrados globalmente + decorador `@Public()` | Principio 2 |
| N-17 Límite de intentos | `@nestjs/throttler` | Ver seguridad transversal |
| N-18 Encabezados | `helmet` | Ver seguridad transversal |
| N-19 CORS | `enableCors` con lista de orígenes del `.env` | Ver seguridad transversal |
| N-20 CSV | `csv-parse` | Admite filas con columnas de más y da el número de línea |
| N-21 Fechas | Validación propia: expresión exacta + la fecha existe | Sin librería |
| N-22 Comandos | `NestFactory.createApplicationContext` | Carga y restablecimiento de contraseña con los mismos servicios |
| N-23 Configuración | `@nestjs/config` + validación con `class-validator` | Falla al arrancar si falta una variable |
| N-24 Registro | `Logger` de Nest | Sin contraseñas, tokens ni query string del login |
| N-25 Health | `@nestjs/terminus` | API y base de datos |
| N-26, N-27 Pruebas | Jest + `supertest` + Testcontainers (`@testcontainers/postgresql`) | Jest y `supertest` vienen con el proyecto base. Testcontainers levanta un PostgreSQL efímero en cada corrida de e2e, en un puerto aleatorio y con las migraciones aplicadas (decisión de la persona) |
| N-28 Documentación | `@nestjs/swagger` | Contrato navegable |
| N-29 Calidad | ESLint + Prettier | Vienen con el proyecto base |
| N-30, N-31 Docker | `node:22-alpine`, varias etapas, usuario sin privilegios, `.env` solo al arrancar (`.dockerignore`), solo el puerto 3000 | Principio 5 |

Las versiones exactas las fija `package-lock.json` al instalar.

**Nota 1 · NestJS 11 y no 12.** La 12 es una versión mayor reciente (paquetes principales en ESM, TypeScript 6, CLI reconstruida). La 11 sigue recibiendo correcciones, y con ella todos los paquetes oficiales, la documentación y los ejemplos son compatibles. Con la 12 habría que verificar la compatibilidad paquete por paquete antes de entregar.

**Nota 2 · TypeORM y no Prisma.** TypeORM 1.x tiene soporte oficial en `@nestjs/typeorm` y declara en el código el índice único parcial y los `CHECK` (principio 1). Prisma está en transición entre las versiones 7 y 8, y el índice parcial y el `CHECK` habría que escribirlos a mano en SQL dentro de la migración.

### Seguridad transversal

| Necesidad | Decisión | Por qué |
|---|---|---|
| N-17 Límite de intentos | **Limitar el ritmo** en `GET /auth/login`, `POST /auth/login` y la renovación de sesión: 429 con `Retry-After`, contador en memoria, valores en el `.env` | Bloquear la cuenta permitiría a cualquiera dejar sin acceso al admin. En local hay una sola instancia y la API ve una sola IP (la puerta de enlace de Docker); `X-Forwarded-For` no se toma en cuenta |
| N-18 Encabezados | Estrictos para una API JSON. HSTS se documenta como control de producción. La ruta de Swagger se verifica al implementar | Sin HTTPS, el navegador ignora HSTS |
| N-19 CORS | **Lista de orígenes** en el `.env` (`CORS_ORIGINS=http://localhost:3001`). El README explica cómo abrirlo como pide el enunciado y cuándo eso es seguro | Si el refresh token va en una cookie, abrir a cualquier origen permite que una página ajena use la sesión del admin. Si se usan cookies, la protección contra CSRF sale de `SameSite=Strict` + la lista de orígenes + renovación solo por `POST` (§6) |

`localhost:3001` y `localhost:3000` son orígenes distintos pero el **mismo sitio**: CORS aplica y una cookie `SameSite=Strict` viaja entre ellos. Si el Front llama a la API desde el servidor, usa la red interna de Docker (`http://api:3000`), donde CORS no aplica.

**Para llevar a producción:** HTTPS y HSTS, un almacén compartido para el límite de intentos, la IP real del cliente desde un proxy de confianza y un gestor de secretos en lugar del `.env`.

---

## 3. Arquitectura y módulos

**Monolito modular con Clean Architecture ligera** *(definido por la persona)*
- **Lo que espera el negocio:** reglas que se verifiquen solas (HU-E1) y un sistema que entienda alguien que no lo construyó.
- **Nuestra decisión:** cada módulo es un dominio del negocio. Las reglas viven en **funciones puras** (`domain/`) que usan los servicios. Las entidades **son los modelos de TypeORM**, por la escala del proyecto.
- **Por qué logra el resultado:** las reglas se prueban con Jest sin base de datos ni Nest, y cada cambio cae en un lugar predecible, sin la ceremonia de una Clean Architecture completa.

### Capas dentro de cada módulo

| Capa | Responsabilidad | No puede |
|---|---|---|
| `controller` | HTTP: rutas, DTOs, roles | Tener reglas del negocio |
| `service` | Orquestar: repositorio + funciones de `domain/` + errores del manifiesto | Saltarse las funciones de `domain/` |
| `domain/` | Reglas puras (`*.rules.ts`) | Importar Nest o TypeORM, o hacer I/O |
| `*.entity.ts` | Modelo de TypeORM = entidad | — |

**Dependencias:** los módulos usan `core/` y `shared/`, pero `core/` y `shared/` nunca importan módulos. Un módulo usa a otro **a través de su servicio exportado**, nunca de su repositorio.

### Módulos

| Módulo | Contiene | Reglas |
|---|---|---|
| `auth` | Login (GET y POST), renovación, logout, guards globales, `@Public()`, `@Roles()`, `@CurrentUser()`, entidad de refresh token | RN-10 a RN-13 |
| `users` | Entidad de usuario, búsqueda, cambio de contraseña (comando de soporte) | RN-12, RN-14 |
| `catalog` | Categorías y subcategorías: entidades y consulta (E3) | RN-04, RN-05 |
| `products` | CRUD, auditoría, eliminación con constancia; `domain/upc.rules.ts` | RN-01 a RN-03, RN-15, RN-16, RN-19, RN-20 |
| `import` | Lectura del CSV, reglas por fila, reporte, registro de origen | RN-06 a RN-09, RN-21, A-01 a A-07 |
| `health` | Chequeo de la API y de la base de datos | HU-E2 |

### `core/` y `shared/` *(definidos por la persona)*

| Carpeta | Qué va |
|---|---|
| `core/database` | Configuración de TypeORM, `data-source.ts` para la CLI, migraciones |
| `core/config` | Validación del `.env` al arrancar |
| `core/errors` | **Manifiesto de errores controlados**: cada código con su estado HTTP y su mensaje (`UPC_DUPLICADO → 409`), excepción propia y filtro global con código de referencia |
| `shared/` | Funciones globales **sin reglas del negocio**: fechas UTC (formato y validación estricta), utilidades de `crypto` |

- El dígito verificador del UPC va en `products/domain`, porque es una regla del negocio (A-01). `import` lo usa a través de `products`.
- Los códigos del reporte de carga viven en `import/domain`: son resultados de una fila, no errores HTTP.

### Árbol

```
/
├── api/                            proyecto independiente (package-lock.json propio)
│   ├── src/
│   │   ├── main.ts                 arranque: helmet, CORS, ValidationPipe, filtro global
│   │   ├── app.module.ts           guards globales (APP_GUARD)
│   │   ├── core/
│   │   │   ├── config/
│   │   │   ├── database/           data-source.ts, migrations/
│   │   │   └── errors/             error-catalog.ts, app.exception.ts, all-exceptions.filter.ts
│   │   ├── shared/
│   │   │   ├── dates/
│   │   │   └── crypto/
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── users/
│   │   │   ├── catalog/
│   │   │   ├── products/
│   │   │   │   ├── domain/         upc.rules.ts, upc.rules.spec.ts
│   │   │   │   ├── dto/
│   │   │   │   ├── product.entity.ts
│   │   │   │   ├── products.controller.ts
│   │   │   │   ├── products.service.ts
│   │   │   │   └── products.module.ts
│   │   │   ├── import/
│   │   │   └── health/
│   │   └── commands/               load.ts, reset-password.ts
│   ├── test/                       e2e
│   ├── Dockerfile
│   └── .dockerignore
├── web/                            proyecto independiente, Next.js (punto 02)
├── data/productos.csv
├── ia/
├── docker-compose.yml
├── .env
└── README.md
```

`api/` y `web/` son proyectos independientes, sin *workspace*: cada `Dockerfile` se construye solo con su carpeta.

---

## 4. Modelo de datos

| Tabla | Columnas clave | Restricciones | Regla |
|---|---|---|---|
| `categories` | `code` PK | — | RN-05 |
| `subcategories` | `code` PK, `category_code` FK | `UNIQUE (category_code, code)` como destino de la FK compuesta | A-02 |
| `products` | `id` (entero generado), `upc_code char(12)`, `upc_description`, `category_code`, `subcategory_code` | `CHECK upc_code ~ '^[0-9]{12}$'`; descripción no vacía; **FK compuesta** `(category_code, subcategory_code)` → `subcategories` | RN-01, RN-03, RN-04, RN-20 |
| | `date_added`, `added_by`, `updated_date`, `modified_by` (`timestamptz`) | `CHECK updated_date >= date_added` | RN-15, RN-17, A-04 |
| | `deleted_at`, `deleted_by` (nulos) | Los dos nulos o los dos llenos; **índice único parcial** `upc_code WHERE deleted_at IS NULL` | RN-16, RN-19 |
| | `source_id` (nulo, **no único**) | — | A-06 |
| `users` | `id`, `username` (correo) único, `password_hash`, `role` | `CHECK role IN ('admin','manager')` | RN-12, RN-14 |
| `refresh_tokens` | `id`, `user_id` FK, `token_hash` único, `expires_at`, `revoked_at`, `replaced_by` | — | RN-13 (§6) |
| `import_runs` | `id`, `started_at`, `file_sha256`, `summary jsonb` | — | RN-06 |
| `import_rows` | `run_id` FK, `line`, `raw` (la fila tal cual), `result`, `errors jsonb`, `product_id` (nulo) | `CHECK result IN ('cargada','omitida','rechazada')` | RN-06, RN-07 |

- **`added_by` y `modified_by` son texto, no FK a `users`:** el CSV trae usuarios que no existen en el sistema (A-07). Los cambios hechos en el sistema guardan el `username` de la sesión.
- **Eliminar usa `@DeleteDateColumn`:** las consultas normales excluyen solas los productos eliminados. La carga sí los consulta, para no revivirlos (RN-08).
- **Cada carga es una corrida en `import_runs` con sus filas en `import_rows`:** el historial de corridas es la evidencia de que la carga es idempotente.

---

## 5. Contrato de la API

La API sigue los **principios REST** (ajuste B-01).

| Ruta | Acceso | Respuesta |
|---|---|---|
| `POST /auth/login` | Pública | 200 con el access token; el refresh token va en cookie |
| `POST /auth/refresh` | Pública (cookie) | 200 con un access token nuevo; rota el refresh token |
| `POST /auth/logout` | Sesión | 204; revoca el refresh token |
| `GET /products` | Admin, manager | 200, listado **completo**, ordenado |
| `GET /products/:id` | Admin, manager | 200 o 404 |
| `POST /products` | Admin | 201 + `Location`; auditoría fijada por el servidor |
| `PUT /products/:id` | Admin | 200; auditoría de modificación fijada por el servidor |
| `DELETE /products/:id` | Admin | 204; deja constancia de quién y cuándo |
| `GET /categories` | Admin, manager | 200 |
| `GET /categories/:code/subcategories` | Admin, manager | 200 (E3) |
| `GET /health` | Pública | 200 o 503 (E2) |

- El token viaja **siempre** en `Authorization: Bearer` (ajuste B-02).
- **Listado completo:** lo pide el enunciado y son 106 productos. La paginación queda como cambio en vivo probable.
- **Formato único de error (RN-18):**

```json
{ "statusCode": 400, "code": "VALIDACION", "message": "Hay campos con errores.",
  "errors": [{ "field": "upcCode", "code": "UPC_DIGITO_VERIFICADOR", "message": "…" }],
  "reference": "ERR-8F3A2C" }
```

`reference` solo aparece en el 500. Estados: 400 validación · 401 sin sesión o credenciales inválidas · 403 rol · 404 · 409 UPC duplicado · 429 límite de intentos · 500.

**Por respetar REST** *(decisión de la persona)*
- **Lo que espera el negocio:** iniciar sesión y eliminar productos desde el Front. El enunciado lo pide con `GET /auth/login?username&password` y `GET /products/:id/delete`.
- **Nuestra decisión:** solo `POST /auth/login` y `DELETE /products/:id`, sin alias por `GET`.
- **Por qué logra el resultado:** el Front hace exactamente las mismas acciones. Un `GET` debe ser seguro e idempotente: uno que elimina se puede disparar con una precarga, un rastreador o un enlace ajeno, y unas credenciales en la URL quedan en el historial, los registros y los proxies.
- **Cómo cumplir el original:** agregar la ruta `GET` en el controlador, llamando al mismo servicio.

---

## 6. Seguridad y sesión

| Tema | Decisión |
|---|---|
| Secreto | `JWT_SECRET` vive **solo en el servidor**. El cliente no tiene ningún secreto, ni siquiera en Next.js, y no se usa `X-Jwt-Secret` (ajuste B-03) |
| Access token | JWT `HS256`, **15 min**, con `sub`, `username` y `role`. Va en el body de la respuesta y el Front lo envía en `Authorization` |
| Refresh token | Valor aleatorio de 32 bytes guardado como `sha256`, **7 días**. Se **rota** en cada uso; si llega uno ya revocado, se revocan todas las sesiones del usuario |
| Dónde vive el refresh | Cookie `httpOnly`, `SameSite=Strict`, `Path=/auth`; `Secure` configurable en el `.env` (falso en local por HTTP) |
| Dónde vive el access | **En memoria del Front, no en `localStorage`.** Al recargar, el Front llama a `/auth/refresh` y el usuario no vuelve a ver el login |
| Mensaje de login | **Uno solo:** "Usuario o contraseña incorrectos" (401). Si el usuario no existe, igual se compara contra un hash de relleno para que el tiempo de respuesta no lo delate |
| CORS | `credentials: true` con la lista de orígenes (§2) |

**El secreto nunca sale del servidor** *(decisión de la persona)*
- **Lo que espera el negocio:** que la API firme y valide con el secreto que envía el Front (`X-Jwt-Secret`, `NEXT_PUBLIC_JWT_SECRET`).
- **Nuestra decisión:** la API firma y valida solo con su `JWT_SECRET`. El Front no conoce ningún secreto.
- **Por qué logra el resultado:** todo lo que lleva `NEXT_PUBLIC_` queda en el bundle del navegador. Con el secreto ahí, cualquiera puede fabricar un token de admin. El Front no necesita el secreto para nada: solo guarda y envía el token que le da la API.
- **Cómo cumplir el original:** leer el header en el guard y usarlo como clave de firma y verificación. No se recomienda.

**Mensaje único y token en memoria** (HU-03 c2 y c4)
- **Lo que espera el negocio:** mensajes distintos si el usuario no existe o si la contraseña está mal, y el token en `localStorage`.
- **Nuestra decisión:** un solo mensaje y el access token en memoria, con renovación por cookie.
- **Por qué logra el resultado:** el usuario sabe que falló el acceso, pero un atacante no puede averiguar qué correos existen. La sesión se mantiene al recargar sin dejar el token al alcance de un XSS.
- **Cómo cumplir el original:** dos códigos de error en `auth.service` y `localStorage.setItem` en el Front.

---

## 7. Carga inicial

El diseño del reporte, el catálogo de códigos y el resultado esperado están en [`02-analisis-csv.md`](02-analisis-csv.md). Aquí solo va el orden del algoritmo.

1. Comando `npm run load` (`docker compose exec api npm run load`). **Sin ruta HTTP**: se elimina el `POST /load` sin token del análisis inicial (RN-10).
2. Crea una corrida en `import_runs` con el `sha256` del archivo.
3. `csv-parse` lee con conteo de columnas flexible y número de línea. Cada fila se guarda tal cual en `import_rows`.
4. Reglas por fila en `import/domain`, como funciones puras: normaliza (espacios y mayúsculas), valida columnas, obligatorios, formato y dígito del UPC, fechas estrictas y coherencia de fechas. **Acumula todos los errores** de la fila.
5. Con las filas válidas, define la categoría de cada subcategoría por mayoría (A-02). Después busca duplicados entre filas válidas: el idéntico se omite y el que trae otros datos se rechaza (A-05).
6. En una sola transacción: crea las categorías y subcategorías (solo de filas cargadas), inserta los productos cuyo UPC no exista **contando los eliminados** (RN-08), crea los usuarios iniciales si faltan y guarda el resumen.
7. Muestra el resumen en la consola y guarda el reporte JSON. Prueba de aceptación: **106 / 1 / 13**; al repetir, 0 nuevas.

Las migraciones corren al arrancar el contenedor. La carga es un paso aparte documentado en el README.

---

## 8. Operación

- **Filtro global:** `AppException` → estado del manifiesto · validación → 400 con errores por campo · Postgres `23505` → 409 `UPC_DUPLICADO` · `23503` → 400 · otro → 500 con `ERR-xxxxxx` y el *stack* en el registro con ese código.
- **Registro:** método, ruta sin query, estado y duración. Nunca el body de `/auth`.
- **Health:** `GET /health` revisa la base de datos; 503 si está caída. El `healthcheck` del compose lo usa.
- **`.env` validado al arrancar:** conexión a la base, `JWT_SECRET`, duración de los tokens, `COOKIE_SECURE`, `CORS_ORIGINS`, límites del throttler y usuarios iniciales.

---

## 9. Pruebas

- **Unitarias (Jest):** reglas del UPC, fechas estrictas, cada trampa del CSV contra las reglas por fila, categoría por mayoría y duplicados.
- **E2e (supertest + PostgreSQL efímero con Testcontainers y las migraciones aplicadas):**
  - Carga 106 / 1 / 13; al repetir, 0 nuevas.
  - Login correcto; 401 con el mismo mensaje si falla el usuario o la contraseña.
  - Sin token: 401. Manager en `POST`, `PUT` o `DELETE`: 403.
  - UPC duplicado: 409. El eliminado no aparece y su UPC se puede volver a registrar.
  - El refresh rota y el logout revoca.

---

## Supuestos

- **Nombres de campo:** no se confirmaron contra el enunciado. Se usan `upcCode`, `upcDescription`, `categoryCode`, `subcategoryCode`, `dateAdded`, `addedBy`, `updatedDate` y `modifiedBy`, y se anotan en el README.

---

## Anexo B · Ajustes al diseño técnico

Mismo control de cambios del Anexo A: lo aprobado no se edita, los ajustes se registran aquí. También van aquí los hallazgos de la implementación.

| Ajuste | Qué ajusta | Qué cambia | Por qué | Origen |
|---|---|---|---|---|
| B-01 | §1 (filas `GET /auth/login` y alias `GET /products/:id/delete`), principio 3 | Se eliminan los alias por `GET`. El principio 3 queda: *el contrato del enunciado se respeta salvo donde contradice REST o la seguridad; ahí se aplica el estándar y el README dice cómo cumplir el original* | Un `GET` no debe cambiar estado ni llevar credenciales | Decisión de la persona |
| B-02 | §1 (fila "token en el body y en `Authorization`") | El token va **solo** en `Authorization: Bearer` | Una sola forma, sin tokens en los registros del body; un `GET` no lleva body | Decisión de la persona |
| B-03 | §1 (fila `X-Jwt-Secret`) | No se compara ni se usa `X-Jwt-Secret`. Ningún secreto en el cliente | Compararlo con `JWT_SECRET` obligaba a publicar el secreto en el bundle (error de la IA en el análisis inicial) | Decisión de la persona |
| B-04 | §8 (filtro global: Postgres `23505` → 409 `UPC_DUPLICADO` · `23503` → 400) | El filtro traduce según el **nombre de la restricción**, con la tabla `CONSTRAINT_ERRORS`: el índice parcial del UPC da 409 `UPC_DUPLICADO` y la FK compuesta categoría–subcategoría da 400. Una restricción sin mapeo es 500 con referencia | Hay otros índices únicos (`username`, `token_hash`): traducir todo `23505` a `UPC_DUPLICADO` daría un mensaje falso | Hallazgo de la implementación; decisión de la persona |
| B-05 | §2 (N-01: Node 22.13 o superior) | Node **22.22** o superior en `engines` | Testcontainers 12.2 declara Node `>= 22.22` (usa `undici` 8, que exige ≥ 22.19). Con `engine-strict`, quien tenga 22.13–22.21 no podría instalar. La última de Node 22 es la 22.23.5, versión de seguridad | Hallazgo de la implementación; decisión de la persona |
| B-06 | §3 (capas dentro de cada módulo, árbol) | **Puertos y adaptadores para lo externo.** `domain/` tiene los puertos como clases abstractas (`UsersRepository`, `PasswordHasher`, …), sin Nest ni TypeORM. `infrastructure/` tiene los adaptadores (`TypeOrmUsersRepository`, `BcryptPasswordHasher`, …), el único lugar con `Repository`, `QueryBuilder` o librerías externas. El servicio depende solo de los puertos. La entidad **sigue siendo el modelo de TypeORM**, como dice §3. Se aplica a todos los módulos con base de datos (users, refresh tokens, catalog, products, import) | Desacoplar la lógica del ORM y de las librerías, como pide la Clean Architecture: el servicio se prueba con adaptadores en memoria, sin base de datos, y cambiar el ORM o el algoritmo de hash solo toca `infrastructure/` | Decisión de la persona |
| B-07 | 02 §3, catálogo de códigos (`CAMPO_OBLIGATORIO`, `UPC_CON_ESPACIOS`) y A-02 | **Tres huecos de la carga.** `CAMPO_OBLIGATORIO` también cubre `AddedBy` y `ModifiedBy`. Nueva advertencia `VALOR_CON_ESPACIOS` (indica el campo) cuando se quitan espacios de un valor que no es el UPC; `UPC_CON_ESPACIOS` queda para el UPC. Nuevo rechazo `LONGITUD_INVALIDA` (el mismo código de la API) cuando un valor supera su columna: descripción 255, categoría y subcategoría 20, usuarios 254. Si hay **empate** en la mayoría de una subcategoría, se rechazan todas sus filas con `SUBCATEGORIA_NO_PERTENECE` | Una auditoría sin "quién" no es confiable (RN-15); A-03 pide informar toda normalización; un valor más largo que su columna haría fallar la transacción y abortaría la carga completa; ante un empate no hay mayoría y nunca se adivina (A-03). El CSV no trae ninguno de estos casos: el resultado sigue siendo 106 / 1 / 13 | Hallazgo de la implementación; decisión de la persona |
| B-08 | §4 (fila `import_rows`: `errors jsonb`) | La columna se llama **`issues jsonb`** y guarda los errores de una fila rechazada, el motivo de una omitida o las advertencias de una cargada, cada uno con `codigo`, `campo` y `mensaje`. La llave es `(run_id, line)` y un `CHECK` exige `product_id` solo en las cargadas | Una fila cargada también puede traer advertencias y una omitida su motivo: llamarlo `errors` haría pensar que la fila falló | Hallazgo de la implementación; decisión de la persona |
