# Catálogo de Productos UPC · Instrucciones para Claude Code

Prueba técnica full-stack. Esta sesión **implementa** un diseño que ya está cerrado. No rediseñes: implementa lo que dicen los planes.

## Fuentes de verdad (leer antes de codificar)

| Documento | Para qué |
|---|---|
| `ia/planes/00-concepto-negocio.md` | Reglas del negocio RN-01 a RN-21 + Anexo A (A-01 a A-07) |
| `ia/planes/02-analisis-csv.md` | Trampas del CSV, códigos del reporte de carga y resultado esperado |
| `ia/planes/03-diseno-backend.md` | Diseño técnico de la API: stack, arquitectura, modelo, contrato, sesión, carga, operación, pruebas + Anexo B |

`ia/planes/01-analisis-prueba.md` es histórico y está **parcialmente reemplazado**. Si contradice al 03, manda el 03.

**Control de cambios:** nunca edites una sección aprobada de los planes. Si al implementar algo no cuadra con el diseño, **detente y pregunta**. Si la persona aprueba un cambio, regístralo como un nuevo ajuste en el **Anexo B** de `03-diseno-backend.md`. Si el cambio toca algo que todavía no se implementa (por ejemplo, el gestor de paquetes antes del *scaffolding*), se reemplaza directamente en el plan y en este archivo, sin un ajuste en el Anexo B.

## Forma de trabajo

- **Un commit a la vez**, siguiendo el plan de abajo. Al terminar cada uno, muestra qué hiciste y espera el visto bueno antes de seguir.
- Antes de cada commit: `npm run lint` y `npm test` en verde.
- **Conventional Commits** en español (`feat(api): …`, `fix(api): …`, `test(api): …`, `docs(ia): …`).
- Siempre buenas prácticas. Si algo se aparta del enunciado, la nota va al README con el formato: *Lo que espera el negocio → Nuestra decisión → Por qué logra el resultado → Cómo cumplir el original*.
- Idioma de la conversación y de la documentación: español. Código e identificadores: inglés.

## Plan de commits del backend

Cada commit va seguido de su commit `docs(ia): …` con el registro del chat. Las pruebas e2e van en el commit de la funcionalidad que prueban.

**Bloque A · Base**
1. `chore(api): base del proyecto y configuración validada`: TS estricto, `.nvmrc` y `engines`, `@types/node` 22, sin demo, árbol `core/` `shared/` `modules/`, `@nestjs/config` que valida el `.env` de la raíz, `main.ts` con helmet, CORS con lista, `ValidationPipe` y shutdown hooks.
2. `feat(api): manifiesto de errores, filtro global y registro de peticiones`: `error-catalog`, `AppException`, filtro con `reference` y registro sin query ni bodies de `/auth`.
3. `feat(api): fechas UTC estrictas y utilidades de crypto`: `shared/` con sus specs.
4. `feat(api): conexión a PostgreSQL con migraciones y pruebas con Testcontainers`: TypeORM, `data-source.ts`, scripts de migración, `synchronize: false`, PostgreSQL efímero para e2e, mapeo de errores de Postgres por restricción (B-04).
5. `feat(api): health, documentación Swagger y arranque e2e de la app`: terminus (200/503 `SERVICIO_NO_DISPONIBLE`), Swagger con CSP propia en `/docs`; cada controlador documenta sus rutas con decoradores explícitos. Incluye `createTestApp()` para las e2e.
6. ~~`test(api): arranque e2e de la app completa`~~: **unido al 5**. Se conserva el número para no mover las referencias del registro.

**Bloque B · Sesión**
7. `feat(api): usuarios con puertos de repositorio y comando para restablecer contraseña`: entidad, migración, puertos `UsersRepository` y `PasswordHasher` con adaptadores de TypeORM y `bcryptjs` (B-06), `reset-password` con contraseña oculta.
8. `feat(api): login, guards globales y roles`: JWT de 15 min, `@Public()`, `@Roles()`, mensaje único, hash de relleno, throttler.
9. `feat(api): refresh rotado con detección de reutilización y logout`

**Bloque C · Catálogo**
10. `feat(api): categorías y subcategorías`: FK compuesta y endpoints de consulta.
11. `feat(api): reglas del UPC`: `upc.rules.ts` con su spec.
12. `feat(api): CRUD de productos con auditoría y eliminación con constancia`: índice parcial, `CHECK`, 409.

**Bloque D · Carga**
13. `feat(api): reglas por fila de la carga`: funciones puras, una spec por trampa, categoría por mayoría y duplicados.
14. `feat(api): comando de carga con reporte e idempotente`: `import_runs` e `import_rows`, usuarios iniciales; 106/1/13 y 0 nuevas al repetir.

**Bloque E · Entrega**
15. `build(api): Dockerfile y servicio api en el compose`: varias etapas, usuario sin privilegios, migraciones al arrancar.

## Stack (fijo)

Node **22 LTS (≥ 22.22)** · **npm** · **NestJS 11** · TypeScript estricto · **TypeORM 1.x** + `pg` · `class-validator` · `@nestjs/jwt` (sin Passport) · `bcryptjs` · `@nestjs/throttler` · `helmet` · `csv-parse` · `@nestjs/config` · `@nestjs/terminus` · `@nestjs/swagger` · Jest + `supertest` + Testcontainers (`@testcontainers/postgresql`) · Docker `node:22-alpine`.

Toda librería se verifica compatible con Node 22 y NestJS 11 (`peerDependencies`, `engines`, ESM) antes de instalarla, y se instala con su versión mayor fijada.

Puertos: API 3000 · Front 3001 · PostgreSQL 5432 · Adminer 8080. `api/` y `web/` son proyectos independientes (sin workspace).

**Entorno local:** Node 22 se usa con `fnm` (la versión por defecto del equipo es otra). Antes de cualquier comando de `node` o `npm`: `eval "$(fnm env)" && fnm use 22`. Las dependencias se instalan con `npm` y cada proyecto tiene su propio `package-lock.json`. No se usan pnpm, yarn ni corepack.

## Arquitectura

Monolito modular con Clean Architecture ligera (§3 del diseño):

- `controller` → HTTP y DTOs, sin reglas del negocio.
- `service` → orquesta los **puertos**, las funciones de `domain/` y los errores del manifiesto. No importa `typeorm`, `@nestjs/typeorm` ni librerías externas como `bcryptjs` (B-06).
- `domain/*.rules.ts` → **funciones puras**: sin Nest, sin TypeORM, sin I/O. Cada una con su `*.spec.ts`.
- `domain/*.repository.ts` y otros puertos → **clases abstractas** sin Nest ni TypeORM; sirven de token de inyección. La entidad solo entra como `import type`.
- `infrastructure/` → adaptadores de los puertos. Es el único lugar con `Repository`, `QueryBuilder` o librerías externas. El módulo une cada puerto con su adaptador (`{ provide: Puerto, useClass: Adaptador }`) y exporta el servicio y los puertos que otros módulos necesiten, nunca el repositorio de TypeORM.
- Entidades = modelos de TypeORM, por decisión deliberada de la persona.
- Cada servicio tiene su spec unitario con adaptadores en memoria; los adaptadores reales se prueban en e2e.
- `core/` (config, database, errors) y `shared/` (dates, crypto) **nunca importan módulos**. Un módulo usa a otro solo a través de su servicio exportado.

## Reglas que no se negocian

- **REST:** solo `POST /auth/login` y `DELETE /products/:id`. No hay `GET` que cambie estado ni lleve credenciales (B-01).
- El token va **solo** en `Authorization: Bearer` (B-02).
- `JWT_SECRET` vive **solo en el servidor**. No se usa `X-Jwt-Secret`, y el Front no tiene ningún secreto (B-03).
- Guards **globales**: todo cerrado por defecto. Rutas públicas con `@Public()`: login, refresh y health.
- Access token de 15 min. Refresh de 7 días, opaco, guardado como `sha256`, rotado, con detección de reutilización, en cookie `httpOnly` `SameSite=Strict` `Path=/auth`.
- Login: un único mensaje "Usuario o contraseña incorrectos" y hash de relleno cuando el usuario no existe.
- El UPC es **texto** `char(12)`. Nunca `Number()` ni `parseInt()` sobre el UPC. Dígito verificador UPC-A.
- Fechas: validación estricta (formato exacto + la fecha existe), `timestamptz` y salida `YYYY-MM-DDTHH:mm:ssZ`. No confíes en `new Date()` para validar.
- Auditoría fijada por el servidor (usuario de la sesión, reloj del servidor). Eliminación con `deleted_at` + `deleted_by`.
- Índice único **parcial** del UPC entre vigentes; FK compuesta categoría–subcategoría; `CHECK` del diseño (§4).
- `synchronize: false`. Solo migraciones.
- Errores en el formato único (§5). En un 500 va `reference` y el *stack* se registra con ese código.
- Nunca registrar contraseñas, tokens ni bodies de `/auth`.
- CORS con la lista de `CORS_ORIGINS`, `credentials: true`.

## Prueba de aceptación de la carga

`npm run load` sobre `data/productos.csv` → **120 leídas = 106 cargadas + 1 omitida + 13 rechazadas**, 3 con advertencia, 5 categorías, 17 subcategorías, 2 usuarios. Al repetir: 0 nuevas, 106 ya existían.

## Manifiesto de IA (`ia/`)

Después de cada commit, agrega una entrada en `ia/prompts/NN-titulo.md` y una fila en la bitácora de `ia/README.md` con el formato de las entradas existentes:

- Prompts de la persona **tal cual**, con su ortografía. Sin horas.
- Qué propuso la IA, la decisión (Aceptado / Modificado / Descartado), por qué y el resultado con enlace.
- Registra también los errores de la IA y lo que se descartó. Todo lo escrito tiene que ser cierto.
- La IA es una herramienta dirigida por la persona: la persona define el método y toma las decisiones.
- Cada actualización de `ia/` va en su propio commit `docs(ia): …`.