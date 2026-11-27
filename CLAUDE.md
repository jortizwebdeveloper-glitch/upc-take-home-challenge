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

## Stack (fijo)

Node **22 LTS (≥ 22.13)** · **npm** · **NestJS 11** · TypeScript estricto · **TypeORM 1.x** + `pg` · `class-validator` · `@nestjs/jwt` (sin Passport) · `bcryptjs` · `@nestjs/throttler` · `helmet` · `csv-parse` · `@nestjs/config` · `@nestjs/terminus` · `@nestjs/swagger` · Jest + `supertest` · Docker `node:22-alpine`.

Puertos: API 3000 · Front 3001 · PostgreSQL 5432 · Adminer 8080. `api/` y `web/` son proyectos independientes (sin workspace).

**Entorno local:** Node 22 se usa con `fnm` (la versión por defecto del equipo es otra). Antes de cualquier comando de `node` o `npm`: `eval "$(fnm env)" && fnm use 22`. Las dependencias se instalan con `npm` y cada proyecto tiene su propio `package-lock.json`. No se usan pnpm, yarn ni corepack.

## Arquitectura

Monolito modular con Clean Architecture ligera (§3 del diseño):

- `controller` → HTTP y DTOs, sin reglas del negocio.
- `service` → orquesta el repositorio, las funciones de `domain/` y los errores del manifiesto.
- `domain/*.rules.ts` → **funciones puras**: sin Nest, sin TypeORM, sin I/O. Cada una con su `*.spec.ts`.
- Entidades = modelos de TypeORM.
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

Al cerrar cada bloque de commits, agrega una entrada en `ia/prompts/NN-titulo.md` y una fila en la bitácora de `ia/README.md` con el formato de las entradas existentes:

- Prompts de la persona **tal cual**, con su ortografía. Sin horas.
- Qué propuso la IA, la decisión (Aceptado / Modificado / Descartado), por qué y el resultado con enlace.
- Registra también los errores de la IA y lo que se descartó. Todo lo escrito tiene que ser cierto.
- La IA es una herramienta dirigida por la persona: la persona define el método y toma las decisiones.
- Cada actualización de `ia/` va en su propio commit `docs(ia): …`.