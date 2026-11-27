# 05 · Health, documentación Swagger y arranque e2e de la app

> Bloque A, commit 5 (absorbe el 6 del plan). Herramienta: Claude Code (Claude Opus 5.5) en VS Code.
> La persona definió el método y tomó las decisiones. La IA propuso, ejecutó y verificó.

## Prompts de la persona

1. > vamos
2. > aprobado
3. > si hazlos

## Método

Paso a paso, en dos pasos: health y Swagger. Antes de diseñar, la IA descargó los paquetes en el scratchpad, sin instalarlos, para revisar cómo responde Terminus cuando la base cae y cómo sirve Swagger su interfaz.

## Preguntas de la IA y respuestas de la persona

| Pregunta | Respuesta de la persona |
|---|---|
| Cuando la base no responde, ¿qué cuerpo devuelve `/health` con el 503? | El formato único, con `SERVICIO_NO_DISPONIBLE` |
| Las pruebas del health necesitan el arranque e2e de la app (commit 6). ¿Qué hacemos con el 6? | Unirlo al 5 |
| ¿El registro de peticiones omite los 2xx de `/health`? | Sí |

## Qué propuso la IA y qué se decidió

| # | Propuesta de la IA | Decisión | Por qué | Resultado |
|---|---|---|---|---|
| 1 | `GET /health` con `TypeOrmHealthIndicator.pingCheck` y un límite de 1,5 s | Aceptado | Plan §5 y §8; lo usará el `healthcheck` del compose | [`health.controller.ts`](../../api/src/modules/health/health.controller.ts) |
| 2 | Agregar `SERVICIO_NO_DISPONIBLE` (503) al manifiesto. El filtro mantiene el 503, y cualquier otro 5xx de Nest sigue siendo 500 con referencia | Aceptado | Terminus lanza `ServiceUnavailableException` y el filtro convertía todo 5xx en 500. Con el formato único no se cuenta qué componente cayó (RN-18) | [`error-catalog.ts`](../../api/src/core/errors/error-catalog.ts), [`all-exceptions.filter.ts`](../../api/src/core/errors/all-exceptions.filter.ts) |
| 3 | La ruta es pública por ahora porque no hay guards; en el commit 8 se marca con `@Public()` | Aceptado | `@Public()` vive en `auth`, que todavía no existe | Pendiente en el commit 8 |
| 4 | El registro de peticiones recibe `quietPaths` y omite los 2xx de `/health`; los errores siempre se registran | Aceptado | El `healthcheck` del compose llamará cada pocos segundos | [`request-logger.middleware.ts`](../../api/src/core/http/request-logger.middleware.ts) |
| 5 | `createTestApp()`: `AppModule` + `configureApp`, igual que en producción | Aceptado | Era la tarea del commit 6; el health ya la necesitaba | [`create-test-app.ts`](../../api/test/utils/create-test-app.ts). Commit 6 unido al 5 |
| 6 | Swagger en `/docs` y `/docs/json`, con esquema Bearer | Aceptado | Plan §2 N-28 | [`swagger.ts`](../../api/src/core/http/swagger.ts) |
| 7 | Decoradores explícitos de Swagger en vez del plugin del CLI de Nest | Aceptado | El plugin solo actúa en `nest build`, no en `ts-jest`: las pruebas verían un contrato distinto al real | — |
| 8 | `ErrorResponseDto` para documentar el formato único de error | Aceptado | Cada ruta declara sus errores con el mismo modelo | [`error-response.dto.ts`](../../api/src/core/errors/error-response.dto.ts) |
| 9 | Apagar la documentación automática de `@HealthCheck()` | Aceptado | Documentaba el 503 con el formato de Terminus, no con el nuestro | `@HealthCheck({ noCache: true, swaggerDocumentation: false })` |
| 10 | CSP por ruta: `/docs` recibe solo lo que Swagger necesita (`script-src 'self'`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' data:`, `connect-src 'self'`); el resto sigue con `default-src 'none'` | Aceptado | Plan §2 N-18: "la ruta de Swagger se verifica al implementar". Swagger sirve sus scripts como archivos propios pero trae un `<style>` en línea | [`security-headers.ts`](../../api/src/core/http/security-headers.ts) |
| 11 | Swagger siempre activo, porque la revisión es en local | Aceptado | Para la sección **"Para llevar a producción"** del README: desactivar `/docs` o protegerlo | — |

## Hallazgos de la implementación

- **Terminus responde la falla con `ServiceUnavailableException`** y además registra el detalle (`Health Check has failed! {"database":{"status":"down"}}`). El detalle queda solo en el registro del servidor.
- **Con `@HealthCheck({ … })` se pierden los valores por defecto:** al pasar un objeto hay que poner `noCache: true` de forma explícita.
- **El editor marca errores en los specs** (*"Cannot find name 'describe'"*), pero `tsc` y `lint` pasan. Parece un problema del servidor de TypeScript de VS Code con `@types/jest`. Queda pendiente de investigar; no afecta al código.

## Errores de la IA

Ninguno en este commit: `typecheck`, `lint` y las pruebas pasaron sin correcciones.

## Verificación

- `npm run typecheck`, `npm run lint`, `npm test` (86/86) y `npm run test:e2e` (13/13) en verde.
- **E2e:**
  - Health: 200 con la base arriba; 503 `SERVICIO_NO_DISPONIBLE` con la conexión cerrada.
  - Contrato: `/health` documenta 200 y 503, con el esquema Bearer y `ErrorResponseDto`.
  - CSP: `/docs` tiene la suya, sin `unsafe-eval` ni scripts en línea, y sus scripts los sirve la propia API. `/health` conserva la CSP estricta, `DENY` y sin HSTS.
- **API compilada (`node dist/main`) contra un PostgreSQL temporal en un puerto aleatorio:**
  - `/docs`, su CSS, sus tres scripts y `/docs/json` responden 200, y `/health` responde 200 sin dejar línea en el registro.
  - Al detener la base, `/health` responde 503 y el registro tiene esa línea.
- `npm audit --omit=dev`: 0 vulnerabilidades.

## Resultado

| Commit | Qué |
|---|---|
| `2c13ca2` | `feat(api): health, documentación Swagger y arranque e2e de la app` |
| `aab698e` | `docs: commit 6 del plan unido al 5` |
