# 04 · Conexión a PostgreSQL, migraciones y pruebas con Testcontainers

> Bloque A, commit 4. Herramienta: Claude Code (Claude Opus 5.5) en VS Code.
> La persona definió el método y tomó las decisiones. La IA propuso, ejecutó y verificó.

## Prompts de la persona

1. > continuemos
2. Respuesta escrita a la pregunta sobre el puerto 5432 ocupado:
   > investiga la version de testcontainer para pruebas en node 22 asi qeu entra en modo investigacion para podre hacer es integracion de contenedor efimero en los test que involucran la db
3. > entonces no haras uso de testcontainer?
4. > no asi esta bien ya me qeuda mas claro el paso a paso que seguiras
5. > si estoy de acuerdo
6. > continuemos
7. > si hazlo

## Método

Paso a paso, como en el commit 3: en cada paso la IA presentó primero el diseño, esperó la aprobación, escribió el código y mostró el resultado. El commit quedó en cuatro pasos: conexión, CLI, Testcontainers y mapeo de errores de Postgres.

## Preguntas de la IA y respuestas de la persona

| Pregunta | Respuesta de la persona |
|---|---|
| ¿Cómo se traducen los errores `23505` y `23503`? | Por el nombre de la restricción (B-04) |
| ¿En qué commit entra ese mapeo? | En el 4 el mecanismo; las restricciones de productos en el 12 |
| El 5432 lo ocupa `prep-live-coding-db-1`, de otro proyecto. ¿Qué hago? | Investigar Testcontainers para que las pruebas con base de datos usen un contenedor efímero |
| Testcontainers 12.2.2 pide Node ≥ 22.22. ¿Subimos el mínimo o usamos la 12.0.0? | Subir a 22.22 (B-05) |
| ¿Testcontainers entra en el commit 4 o en el 6? | En el 4 |
| ¿Qué hacemos con el 5432 para el desarrollo y la carga? | La persona lo detiene cuando haga falta; la IA avisa |

## Qué propuso la IA y qué se decidió

| # | Propuesta de la IA | Decisión | Por qué | Resultado |
|---|---|---|---|---|
| 1 | `DATABASE_URL` (ya venía en el `.env` entregado) validada como URL `postgres://` o `postgresql://` | Aceptado | Una sola variable; en Docker el compose la reemplaza por el host `db` | [`env.validation.ts`](../../api/src/core/config/env.validation.ts) |
| 2 | Opciones de conexión en una sola función para Nest y la CLI: `synchronize` y `migrationsRun` apagados, sesión con `TimeZone=UTC`, `applicationName`, `logging: false` | Aceptado | El registro de TypeORM imprime los parámetros de las consultas | [`database.options.ts`](../../api/src/core/database/database.options.ts) |
| 3 | Columnas con su nombre `snake_case` declarado en cada entidad, sin estrategia de nombres automática | Aceptado | La entidad muestra exactamente el esquema de §4 | Se aplica desde el commit 7 |
| 4 | `data-source.ts` para la CLI con `process.loadEnvFile` y el mismo `validateEnv`, y rutas con la extensión del propio archivo para no cargar los `.d.ts` | Aceptado | La CLI y la API fallan igual si falta una variable | [`data-source.ts`](../../api/src/core/database/data-source.ts) |
| 5 | Investigar Testcontainers: versión, formato del módulo, Node mínimo y si funciona con el Docker del equipo | Aceptado (lo pidió la persona) | Pruebas con base de datos sin depender del 5432 | 12.2.2 en CommonJS, pide Node ≥ 22.22; Docker 29.9.2 con root, sin configuración extra |
| 6 | Subir `engines` a `>=22.22.0 <23` | Aceptado | Con `engine-strict`, Testcontainers no se instalaría en 22.13–22.21 | Ajuste B-05 |
| 7 | `globalSetup` de Jest: `postgres:16-alpine` con `TZ=UTC` en un puerto aleatorio, migraciones aplicadas y la URI en `DATABASE_URL`; `maxWorkers: 1` | Aceptado | Misma imagen que el compose, sin choques de puerto ni carreras entre archivos | [`test/setup/`](../../api/test/setup/) |
| 8 | Comprobar en la prueba que la app quedó conectada al contenedor y no a la base del `.env` | Aceptado | La app también lee el `.env` de la raíz; una prueba no debe escribir en la base de desarrollo | [`database.e2e-spec.ts`](../../api/test/database.e2e-spec.ts) |
| 9 | La limpieza de datos entre pruebas entra en el commit 7, con la primera tabla | Aceptado | Hoy no hay datos que limpiar | Pendiente en el commit 7 |
| 10 | `readConstraintViolation` y la tabla `CONSTRAINT_ERRORS` (vacía hasta el commit 12); el filtro la recibe por el constructor | Aceptado | `core/` no importa módulos y las pruebas pasan su propia tabla | [`database-errors.ts`](../../api/src/core/errors/database-errors.ts) |
| 11 | Probar la lectura del error contra el driver real con tablas temporales | Aceptado | Confirma que la forma del error que suponen las pruebas unitarias es la real | [`database-errors.e2e-spec.ts`](../../api/test/database-errors.e2e-spec.ts) |
| 12 | Commit 6 redefinido: *"arranque e2e de la app completa"* | Aceptado | Testcontainers quedó en el commit 4 | [`CLAUDE.md`](../../CLAUDE.md) |

## Hallazgos de la implementación

- **El 5432 estaba ocupado** por `prep-live-coding-db-1`, un PostgreSQL de otro proyecto. La IA no lo detuvo ni le conectó la CLI: `migration:run` podría haber creado la tabla `migrations` en esa base. Las pruebas de la CLI se hicieron contra un PostgreSQL temporal en un puerto aleatorio, eliminado al terminar.
- **En TypeORM 1.x el tipo se renombró:** `PostgresConnectionOptions` pasó a llamarse `PostgresDataSourceOptions`.
- **La CLI de TypeORM activa el registro de consultas por su cuenta** en `migration:run`, aunque las opciones digan `logging: false`. En las migraciones solo aparecen datos del esquema. El registro apagado sí vale para la API.
- **En `@nestjs/config`, `process.env` gana sobre el `.env`** (`{ ...archivo, ...process.env }`). Por eso la URI del contenedor reemplaza a la del `.env` en las pruebas.

## Errores de la IA

- **Al verificar la zona horaria cortó de más la salida del comando** y el valor no se vio. Repitió la prueba con el servidor en `America/Bogota`, y la sesión quedó en `UTC`.
- **No explicó con claridad el orden de los pasos:** como la CLI aparecía primero, la persona preguntó si se usaría Testcontainers. La IA aclaró que Testcontainers era el paso 3 y cómo se relacionaban los dos pasos.

## Verificación

- `npm run typecheck`, `npm run lint`, `npm test` (82/82) y `npm run test:e2e` (7/7, en unos 6 segundos) en verde.
- **CLI contra un PostgreSQL temporal:**
  - `migration:show` y `migration:run` responden y crean la tabla `migrations`.
  - Con el servidor en `America/Bogota`, la sesión queda en `UTC` y se identifica como `productos-upc-api`.
  - Sin `DATABASE_URL`, falla con el mensaje de validación.
- **E2e contra el contenedor efímero:**
  - La app se conecta a `productos_upc_test`, en `UTC`, con la tabla `migrations` y sin `synchronize`.
  - El driver real devuelve `23505` y `23503` con el nombre de la restricción.
- No quedó ningún contenedor de Testcontainers vivo al terminar.
- `npm audit --omit=dev`: 0 vulnerabilidades.

## Resultado

| Commit | Qué |
|---|---|
| `f9cf79b` | `feat(api): conexión a PostgreSQL con migraciones y pruebas con Testcontainers` |
| `86133fd` | `docs: Testcontainers y Node 22.22 en el stack y el plan de commits` |

Ajustes del Anexo B registrados en [`03-diseno-backend.md`](../planes/03-diseno-backend.md): **B-04** (errores de Postgres por restricción) y **B-05** (Node ≥ 22.22). La fila de pruebas de §2 y la línea de e2e de §9 se reemplazaron directamente, porque se decidieron antes de implementarse.
