# 07 · Login, guards globales y roles

> Bloque B, commit 8. Herramienta: Claude Code (Claude Opus 5.5) en VS Code.
> La persona definió el método y tomó las decisiones. La IA propuso, ejecutó y verificó.

## Prompts de la persona

1. > sigamos nos queda poco timepo intentemos de ser mas optimos porque aun nos falta el frontend
2. Al detener a la IA, que había empezado a instalar dependencias sin presentar el diseño:
   > sigamos como hasta ahora pero un poco mas optimo la calidad esta quedando muy bien como para bajar el nivel
3. > si
4. > si hazlos

## Método

Por falta de tiempo, la IA propuso implementar el commit completo sin pasar por el diseño. **La persona lo rechazó**: se mantiene el método de diseño, aprobación y código, pero con **un solo diseño por commit** en lugar de uno por paso.

## Qué propuso la IA y qué se decidió

| # | Propuesta de la IA | Decisión | Por qué | Resultado |
|---|---|---|---|---|
| 1 | Implementar el commit 8 sin presentar el diseño, para ganar tiempo | **Descartado por la persona** | La calidad no se baja; se optimiza con un solo diseño por commit | Método ajustado |
| 2 | Variables nuevas: `JWT_SECRET` (mínimo 32 caracteres, se generó uno aleatorio de 64), `JWT_ACCESS_TTL_SECONDS=900` (reemplaza `JWT_EXPIRES_IN=1h`) y `AUTH_THROTTLE_LIMIT`/`AUTH_THROTTLE_TTL_SECONDS` (10 por 60 s) | Aceptado | Plan §6 y §8. El secreto entregado (`cambia-este-secreto`) no cumplía el mínimo | [`env.validation.ts`](../../api/src/core/config/env.validation.ts), [`.env`](../../.env) |
| 3 | Puerto `AccessTokens` con el adaptador `JwtAccessTokens`: `HS256` fijo al firmar y al verificar, y validación de la forma del payload (`sub`, `username`, rol válido) | Aceptado | B-06: `@nestjs/jwt` solo en `infrastructure/`. Un token con otro algoritmo o con claims raros no abre sesión | [`jwt-access-tokens.ts`](../../api/src/modules/auth/infrastructure/jwt-access-tokens.ts) |
| 4 | `readBearerToken` como regla pura: solo `Authorization: Bearer <jwt>` | Aceptado | B-02 | [`bearer-token.rules.ts`](../../api/src/modules/auth/domain/bearer-token.rules.ts) |
| 5 | `AuthService.login` con hash de relleno generado al arrancar y un único error `CREDENCIALES_INVALIDAS` (401) | Aceptado | Plan §6: el mensaje y el tiempo de respuesta no revelan si el usuario existe | [`auth.service.ts`](../../api/src/modules/auth/auth.service.ts) |
| 6 | `AuthGuard` y `RolesGuard` como `APP_GUARD`, con `@Public()`, `@Roles()` y `@CurrentUser()`; `/health` marcado `@Public()` | Aceptado | Principio 2: todo cerrado por defecto. `/health` era el pendiente del commit 5 | [`guards/`](../../api/src/modules/auth/guards/), [`decorators.ts`](../../api/src/modules/auth/decorators.ts) |
| 7 | Throttler solo en el controlador de `auth`, no global | Aceptado | Plan §2 N-17: el límite es para login y refresh | [`auth.controller.ts`](../../api/src/modules/auth/auth.controller.ts) |
| 8 | Probar los guards con una app mínima y un controlador de prueba | Aceptado | Todavía no hay rutas protegidas reales: productos llega en el commit 12 | [`guards.spec.ts`](../../api/src/modules/auth/guards/guards.spec.ts) |

## Errores de la IA

- **Empezó a instalar dependencias sin presentar el diseño,** cuando la persona solo había pedido ir más rápido. La persona lo detuvo.
- **Hizo un *cast* de `ConfigService` a `TypedConfigService`** en el adaptador JWT, y `tsc` lo rechazó (las pruebas sí pasaban). Se corrigió inyectando con `@Inject(ConfigService)` y el tipo correcto.

## Verificación

- `npm run typecheck`, `npm run lint`, `npm test` (176/176, 44 nuevas) y `npm run test:e2e` (44/44, 7 nuevas) en verde.
- **Adaptador JWT:** rechaza otro secreto, otro algoritmo (`HS512`), `alg: none`, tokens vencidos y claims mal formados.
- **Guards:**
  - Todo cerrado por defecto.
  - El token solo vale en `Authorization`, no en la query ni en otro header.
  - El manager recibe 403 y el admin 200, también con `@Roles` en la clase.
- **E2e en el Postgres efímero:**
  - Login correcto: los claims son correctos y la respuesta no trae cookie.
  - Contraseña incorrecta y usuario inexistente dan una respuesta idéntica.
  - La validación responde en español.
  - `GET /auth/login` da 404 (B-01).
  - El 11.º intento da 429 con `Retry-After`.
  - El contrato documenta `/auth/login`.
- **Límites de capas:** `@nestjs/jwt`, `typeorm` y `bcryptjs` solo aparecen en `infrastructure/`, y ningún `domain/` importa Nest.
- `npm audit --omit=dev`: 0 vulnerabilidades.

## Resultado

| Commit | Qué |
|---|---|
| `bbdceba` | `feat(api): login, guards globales y roles` |
