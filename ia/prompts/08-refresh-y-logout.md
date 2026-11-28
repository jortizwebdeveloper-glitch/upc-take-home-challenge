# 08 · Refresh rotado con detección de reutilización y logout

> Bloque B, commit 9 (cierra el bloque). Herramienta: Claude Code (Claude Opus 5.5) en VS Code.
> La persona definió el método y tomó las decisiones. La IA propuso, ejecutó y verificó.

## Prompts de la persona

1. > aprobado
2. > si hazlos

## Método

Un solo diseño por commit, como pidió la persona en el commit 8: la IA presentó el diseño completo, la persona lo aprobó, la IA lo implementó entero y mostró el resultado antes de hacer el commit.

## Qué propuso la IA y qué se decidió

| # | Propuesta de la IA | Decisión | Por qué | Resultado |
|---|---|---|---|---|
| 1 | `cookie-parser@^1.4.7` y `@types/cookie-parser`, verificados antes de instalar | Aceptado | Plan §2 N-15, confirmado por §6 (refresh en cookie) | CommonJS, sin requisitos de versión de Node |
| 2 | `REFRESH_TOKEN_TTL_DAYS=7` y `COOKIE_SECURE=false`, con conversión booleana estricta (solo `true` o `false`) | Aceptado | La conversión automática de `class-transformer` toma `"false"` como `true` | [`env.validation.ts`](../../api/src/core/config/env.validation.ts) |
| 3 | Tabla `refresh_tokens` según §4, con restricciones nombradas y un `CHECK` extra: un token reemplazado tiene que estar revocado | Aceptado | Principio 1: la base garantiza la coherencia de la cadena de rotación | [migración](../../api/src/core/database/migrations/1795826501841-CreateRefreshTokens.ts), [`refresh-token.entity.ts`](../../api/src/modules/auth/refresh-token.entity.ts) |
| 4 | Puerto `RefreshTokensRepository` con adaptador de TypeORM; la rotación en una transacción con `UPDATE … WHERE revoked_at IS NULL` | Aceptado | B-06. Si dos peticiones usan el mismo token a la vez, solo una puede rotarlo; la otra se trata como reutilización | [`typeorm-refresh-tokens.repository.ts`](../../api/src/modules/auth/infrastructure/typeorm-refresh-tokens.repository.ts) |
| 5 | Reglas puras: formato del token (43 caracteres de `base64url`), vencimiento y fecha de expiración | Aceptado | Un token mal formado se rechaza sin ir a la base | [`refresh-token.rules.ts`](../../api/src/modules/auth/domain/refresh-token.rules.ts) |
| 6 | `SessionsService`: `start`, `refresh` (con detección de reutilización que revoca todas las sesiones del usuario), `end` y `revokeAllForUser`; el access token se firma con el rol **actual** del usuario | Aceptado | Plan §6 | [`sessions.service.ts`](../../api/src/modules/auth/sessions.service.ts) |
| 7 | `POST /auth/refresh` público y `POST /auth/logout` con sesión (204); un refresh fallido borra la cookie | Aceptado | Plan §5. La cookie inválida no se queda en el navegador | [`auth.controller.ts`](../../api/src/modules/auth/auth.controller.ts) |
| 8 | `reset-password` cierra las sesiones: el comando importa `AuthModule` y llama a `SessionsService.revokeAllForUser` | Aceptado | Pendiente del commit 7. Se evita una dependencia circular entre `users` y `auth` | [`reset-password.ts`](../../api/src/commands/reset-password.ts) |
| 9 | El nombre de la cookie llega a `setupSwagger` como parámetro desde `app.setup.ts` | Aceptado | `core/` no puede importar módulos | [`swagger.ts`](../../api/src/core/http/swagger.ts) |

## Errores de la IA

- **La primera versión de `COOKIE_SECURE` leía el valor ya convertido:** `class-transformer` aplica la conversión automática antes del `@Transform`, así que `"false"` llegaba como `true`. Lo atraparon las pruebas unitarias y se corrigió leyendo el valor original desde `obj[key]`.
- **Usó `select` como arreglo** en el adaptador de refresh tokens. En TypeORM 1.x no compila; ahora usa un objeto.
- **Cambió el constructor de `AuthService` sin actualizar su spec.** `tsc` lo marcó y el spec se reescribió con un `SessionsService` falso.

## Verificación

- `npm run typecheck`, `npm run lint`, `npm test` (211/211, 35 nuevas) y `npm run test:e2e` (51/51, 7 nuevas) en verde.
- **Migración:** `run`, `revert`, `run` y `generate --check` sin diferencias contra la base del compose.
- **E2e en el Postgres efímero:**
  - Cookie: `HttpOnly`, `SameSite=Strict`, `Path=/auth`, `Expires` y sin `Secure` en local. En la base solo queda el `sha256`.
  - Rotación: el token anterior queda revocado y enlazado al nuevo.
  - Reutilización: 401, quedan 0 sesiones abiertas y el token rotado tampoco sirve.
  - Logout: revoca la sesión y borra la cookie; sin Bearer responde 401.
  - `reset-password` deja 0 sesiones abiertas.
  - El contrato documenta la cookie.
- **Límites de capas:** las librerías solo aparecen en `infrastructure/`, ningún `domain/` importa Nest y `core/` y `shared/` no importan módulos.
- `npm audit --omit=dev`: 0 vulnerabilidades.

## Resultado

| Commit | Qué |
|---|---|
| `b0f8234` | `feat(api): refresh rotado con detección de reutilización y logout` |
