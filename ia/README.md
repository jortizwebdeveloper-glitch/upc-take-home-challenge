# Manifiesto de IA

La IA es una herramienta dirigida por la persona: la persona define el método y toma las decisiones.

| Carpeta | Qué contiene |
|---|---|
| [`planes/`](planes/) | Concepto del negocio, análisis y diseño técnico |
| [`prompts/`](prompts/) | Una entrada por sesión: los prompts tal cual, qué propuso la IA, qué se decidió y por qué, los errores de la IA y el resultado |

## Bitácora

| # | Entrada | Qué se hizo | Commits |
|---|---|---|---|
| 01 | [Plan de commits y base del backend](prompts/01-scaffolding-backend.md) | Plan de 15 commits; base del proyecto con Node 22, TS estricto, `.env` validado, helmet y CORS con lista | `77ba3f3`, `d3800ec` |
| 02 | [Manifiesto de errores, filtro global y registro de peticiones](prompts/02-errores-y-registro.md) | Formato único de error con código de referencia en el 500, errores por campo con los códigos del 02 y registro de peticiones sin query ni body | `a509258` |
| 03 | [Fechas UTC estrictas y utilidades de crypto](prompts/03-fechas-y-crypto.md) | Validación estricta de `YYYY-MM-DDTHH:mm:ssZ` con ida y vuelta, formato de salida, token aleatorio y `sha256`. Método paso a paso | `2e18a5a` |
| 04 | [Conexión a PostgreSQL, migraciones y pruebas con Testcontainers](prompts/04-postgres-y-testcontainers.md) | TypeORM 1.x con CLI de migraciones, PostgreSQL efímero para e2e, errores de Postgres por restricción. Ajustes B-04 y B-05 | `f9cf79b`, `86133fd` |
| 05 | [Health, documentación Swagger y arranque e2e de la app](prompts/05-health-y-swagger.md) | `/health` con 503 en el formato único, Swagger con CSP propia en `/docs`, `createTestApp()`. El commit 6 se une al 5 | `2c13ca2`, `aab698e` |
| 06 | [Usuarios con puertos de repositorio y comando para restablecer contraseña](prompts/06-usuarios-y-reset-password.md) | Tabla `users`, reglas de contraseña, puertos y adaptadores (B-06), `reset-password` con contraseña oculta | `3489c5c`, `17b782f` |
| 07 | [Login, guards globales y roles](prompts/07-login-guards-y-roles.md) | Login con mensaje único y hash de relleno, JWT HS256 de 15 min, guards globales, límite de intentos. Un solo diseño por commit | `bbdceba` |
| 08 | [Refresh rotado con detección de reutilización y logout](prompts/08-refresh-y-logout.md) | Refresh de 7 días opaco y rotado en cookie `httpOnly`, cierre de todas las sesiones al detectar reutilización, logout y `reset-password` que cierra sesiones. Cierra el Bloque B | `b0f8234` |
| 09 | [Categorías y subcategorías](prompts/09-categorias-y-subcategorias.md) | Tablas con código normalizado por `CHECK`, `UNIQUE (category_code, code)` para la FK compuesta, rutas de consulta | `1973d23` |
| 10 | [Reglas del UPC](prompts/10-reglas-del-upc.md) | Dígito verificador UPC-A sin conversión a número, problemas con los códigos del 02 y verificación contra el CSV real | `d795542` |
| 11 | [CRUD de productos con auditoría y eliminación con constancia](prompts/11-crud-de-productos.md) | Índice único parcial, FK compuesta, auditoría desde la sesión, eliminación con constancia y UPC reutilizable. Cierra el Bloque C | `cdc495b` |
| 12 | [Reglas por fila de la carga](prompts/12-reglas-de-la-carga.md) | Funciones puras con todos los errores por fila, mayoría con empate rechazado, duplicados idénticos y en conflicto; ajuste B-07. Sobre el CSV real: 106 / 1 / 13 | `c0e52d2`, `4686254` |
| 13 | [Comando de carga con reporte e idempotente](prompts/13-comando-de-carga.md) | `npm run load` en una sola transacción con `TransactionRunner`, conciliación con la base (RN-08), `import_runs` e `import_rows`, usuarios iniciales; 106 / 1 / 13 y 0 nuevas al repetir. Ajuste B-08. Cierra el Bloque D | `b9d7783`, `d906c8c` |
| 14 | [Dockerfile y servicio api en el compose](prompts/14-dockerfile-y-compose.md) | Imagen de varias etapas con `USER node`, migraciones al arrancar, `npm run load` en el contenedor y servicio endurecido; 106 / 1 / 13 en Docker. Cierra el backend | `5b46243` |
| 15 | [Guía del proyecto en el README](prompts/15-guia-del-readme.md) | Guía al final del README del paquete: levantar, carga, credenciales, login, variables, supuestos y decisiones, producción. Se elimina `api/README.md` | `6731be9` |
| 16 | [Pruebas dentro de Docker y Swagger en el README](prompts/16-pruebas-en-docker-y-swagger.md) | Etapa `test` y servicio `api-test` con Testcontainers por el socket de Docker (359 + 92 en el contenedor); sección de Swagger en el README | `8db59a9`, `5c2959e` |
| 17 | [Front en Next.js](prompts/17-front.md) | Next 16.4 con token en memoria y refresh por cookie, tabla con panel por URL, formulario con selects dependientes y dígito verificador, Docker endurecido. 4 commits por tiempo | `b689839`, `6149c4d`, `21b3e86`, `8ba728a`, `ddb99b7` |
| 18 | [Desarrollo asistido por IA, pendientes y trade-offs](prompts/18-readme-ia-y-tradeoffs.md) | README: cómo se trabajó con IA, adversidades del ejercicio, pendientes y trade-offs. La entrada 17 suma la prueba de la persona en el navegador | `1ffeebf` |
