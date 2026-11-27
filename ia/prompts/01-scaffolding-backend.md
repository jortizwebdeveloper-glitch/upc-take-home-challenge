# 01 · Plan de commits y base del backend

> Bloque A, commit 1. Herramienta: Claude Code (Claude Opus 5.5) en VS Code.
> La persona definió el método y tomó las decisiones. La IA propuso, ejecutó y verificó.

## Prompts de la persona

1. > hola tienes claro que version de node usaremos?
2. > listo,  entonces vamos a empezar creemos primero el scaffolding del backend segun como estipula el plan si tienes dudas pregunta antes de ejecutar o planear necesito que seas directo pero que apliquemos todo de gran calidad
3. > listo iniciemos
4. Al detener la IA mientras revisaba las versiones de `@nestjs/config`:
   > investiga la version compatible con nest 11
5. Al detener de nuevo a la IA antes de que instalara:
   > dale todas las librerias a usar deben ser compatibles con node 22 y nest 11 tenglo en cuenta
6. > si crea el commit y guarda el registro de esta chat en la carpeta de ia

## Preguntas de la IA y respuestas de la persona

Antes de planear, la IA hizo cuatro preguntas. Al armar este registro hizo una más:

| Pregunta | Respuesta de la persona |
|---|---|
| `CLAUDE.md` pide seguir "el plan de abajo", pero ese plan de commits no existía | La IA lo propone |
| ¿Qué entra en el commit de *scaffolding*? | Base + configuración. La base de datos, los errores y el health van en commits propios |
| ¿Qué `.env` lee la API en local? | El de la raíz, uno solo |
| ¿Cuándo se instalan las dependencias? | En el commit que las usa |
| ¿Con qué número empieza este registro? | 01 |

## Qué propuso la IA y qué se decidió

| # | Propuesta de la IA | Decisión | Por qué | Resultado |
|---|---|---|---|---|
| 1 | Node 22 con `fnm`, según `CLAUDE.md`. Verificó que estuviera instalada la v22.23.5 con npm 10.9.9 | Aceptado | Es el stack fijado en el plan | — |
| 2 | Plan de 15 commits en cinco bloques (A Base, B Sesión, C Catálogo, D Carga, E Entrega), cada bloque cerrado con `docs(ia)` | Aceptado | Ordena la implementación y cada commit se puede revisar solo | [`CLAUDE.md`](../../CLAUDE.md), commit `77ba3f3` |
| 3 | Instalar `@nestjs/config` sin fijar versión | **Modificado por la persona** | npm instaló la 12.1.1, que va con Nest 12 y es ESM. La persona detuvo la instalación y pidió investigar la versión para Nest 11 | Se fijó la 4.0.4 (pide `@nestjs/common ^10 \|\| ^11`, CommonJS) |
| 4 | Revisar las `peerDependencies`, `engines` y el tipo de módulo de todo el stack antes de instalar | Aceptado (lo pidió la persona) | Todas las librerías tienen que funcionar con Node 22 y Nest 11 | Todo compatible. `bcryptjs` 3 y `csv-parse` 7 son ESM pero traen versión `require`. Fijados: `@nestjs/typeorm ^11`, `typeorm ^1`, `@nestjs/jwt ^11`, `@nestjs/throttler ^6`, `@nestjs/terminus ^11`, `@nestjs/swagger ^11` |
| 5 | TypeScript `strict` completo + `noUncheckedIndexedAccess`, `noImplicitOverride`, `noImplicitReturns` | Aceptado | El proyecto base desactivaba `noImplicitAny` | [`tsconfig.json`](../../api/tsconfig.json) |
| 6 | ESLint con `consistent-type-imports` | **Descartado por la IA** | Con `emitDecoratorMetadata`, convertir imports en `import type` puede romper la inyección de dependencias de Nest | [`eslint.config.mjs`](../../api/eslint.config.mjs) sin esa regla, con `defineConfig` y las reglas de tipos como error |
| 7 | `.nvmrc`, `engines` (`>=22.13.0 <23`) y `.npmrc` con `engine-strict` | Aceptado | Que el entorno equivocado falle al instalar, no en ejecución | [`package.json`](../../api/package.json) |
| 8 | Validación del `.env` con `class-validator` (`API_PORT`, `CORS_ORIGINS`): la API no arranca si falta algo o es inválido | Aceptado | Plan §2 N-23 y §8 | [`env.validation.ts`](../../api/src/core/config/env.validation.ts) con 14 pruebas |
| 9 | `configureApp` aparte de `main.ts`, para que las pruebas e2e arranquen la app igual | Aceptado | Una sola configuración para la ejecución y las pruebas | [`app.setup.ts`](../../api/src/app.setup.ts) |
| 10 | No crear carpetas vacías con `.gitkeep`; cada carpeta aparece con su commit | Aceptado | Git no guarda carpetas vacías y los `.gitkeep` serían ruido | Solo existe `core/config` |
| 11 | Agregar cada variable del `.env` en el commit que la usa; `JWT_EXPIRES_IN=1h` se reemplaza en el commit 8 | Aceptado | Sin variables que nadie lee | [`.env`](../../.env) |

## Errores de la IA

- **Instaló `@nestjs/config` sin fijar versión** y npm trajo la 12.x, que es para Nest 12. La persona lo detectó y pidió investigar. Desde entonces, cada librería se verifica antes de instalarse.
- **Usó helmet con la configuración por defecto,** que está pensada para sitios HTML: enviaba HSTS, que según el plan es un control de producción, y `upgrade-insecure-requests`. La IA lo vio al probar con `curl` y lo ajustó a una API JSON: `default-src 'none'`, `frame-ancestors 'none'`, `X-Frame-Options: DENY` y sin HSTS.
- **La primera prueba falló** porque Jest no carga `reflect-metadata`, que en la app carga Nest. Se agregó en el `setupFiles` de Jest.
- **Al detener la API de prueba,** usó `pkill -f` con un patrón que también coincidía con su propia terminal y la cerró. No dejó nada a medias; desde entonces detiene el proceso por su PID.

## Verificación

- `npm run typecheck`, `npm run lint` y `npm test` (14/14) en verde.
- Arranque real con `curl`:
  - CORS: el origen de la lista recibe `Access-Control-Allow-Origin` y uno ajeno no.
  - Encabezados de helmet como se describe arriba.
  - Con `CORS_ORIGINS='*'` y `API_PORT=abc` la API no arranca, dice qué falla y sale con código 1.
- `npm audit --omit=dev`: 0 vulnerabilidades en producción. Las 19 moderadas son de Jest, solo de desarrollo (`glob`, `minimatch`).

## Resultado

| Commit | Qué |
|---|---|
| `77ba3f3` | `docs: plan de commits del backend` |
| `d3800ec` | `chore(api): base del proyecto y configuración validada` |
