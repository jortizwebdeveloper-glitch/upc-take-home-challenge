# 17 · Front en Next.js

> Front completo (4 commits). Herramienta: Claude Code (Claude Opus 5.5) en VS Code.
> La persona definió el método y tomó las decisiones. La IA propuso, ejecutó y verificó.

## Prompts de la persona

1. > vamos con el front ya agregue el plan t del front e hice la instalacion inicial de next para este debemos ser super optimos con los pasos de commit debe ser super sencillo ya que contamos con menos de una hora
2. > ya lo actualice
3. Respuestas a las preguntas de la IA: **npm**, token en **memoria** y **4 commits + 1 docs(ia)**.

## Método

Por tiempo, la persona pidió 4 commits sin diseño previo por commit y un solo registro de IA al final. La IA mostró el resultado de cada uno. Antes de escribir código leyó el plan [`04`](../planes/04-diseno-frontend.md) y la guía de Next 16 instalada (`cacheComponents`, navegación), como pide el `AGENTS.md` del scaffold.

## Qué propuso la IA y qué se decidió

| # | Propuesta de la IA | Decisión | Por qué | Resultado |
|---|---|---|---|---|
| 1 | npm en lugar del pnpm del plan | Aceptado (pregunta) | CLAUDE.md no permite pnpm y la instalación de `web/` ya era con npm | Plan 04 actualizado |
| 2 | Token en memoria y refresh en la cookie de la API (plan 04 §6) | Aceptado (pregunta) | Es lo que dice el 03 §6, no toca la API y es lo más rápido | [`http.ts`](../../web/src/lib/http.ts), [`session.ts`](../../web/src/lib/session.ts) |
| 3 | Descartado: BFF con `proxy.ts` | Descartado | Más seguro frente a XSS, pero no entraba en el tiempo | — |
| 4 | Juntar los 8 commits del plan en 4 y hacer un solo `docs(ia)` | Aceptado (pregunta) | Menos de una hora | Plan 04 §7 |
| 5 | Un solo refresh en curso a la vez en el cliente HTTP | Aceptado | Dos refresh simultáneos con la misma cookie dispararían la detección de reutilización de la API y cerrarían todas las sesiones | — |
| 6 | Desactivar `cacheComponents` y `partialPrefetching` del scaffold | Decisión de la IA, informada | Las pantallas dependen de la sesión del navegador y no usan caché del servidor; con la opción activa Next pide `<Suspense>` para los datos en tiempo de ejecución y conserva ocultas las rutas al navegar | [`next.config.ts`](../../web/next.config.ts) |
| 7 | Las páginas del panel son componentes de cliente con `useParams()` | Decisión de la IA | El token vive en el navegador; evita `params` asíncrono en el servidor | — |
| 8 | Fuente del sistema en lugar de Geist (`next/font/google`) | Decisión de la IA | No depender de la red al construir la imagen | — |
| 9 | Si el producto no existe, el panel muestra un mensaje en lugar de `notFound()` | Decisión de la IA | Mantiene la tabla y el mismo panel; el plan pedía `notFound()` | — |
| 10 | Imagen del Front endurecida como la API: solo lectura, `cap_drop: ALL`, `no-new-privileges`, `tmpfs` para la caché de Next | Decisión de la IA, informada | Mismo criterio que la API | [`Dockerfile`](../../web/Dockerfile), [`docker-compose.yml`](../../docker-compose.yml) |

## Errores de la IA

- **El plan 04 en disco era una copia del 03.** La IA lo detectó con `diff` antes de diseñar; la persona lo guardó.
- **`git mv -k` no movió `app/` a `src/app/`** porque `web/` no estaba en git, y la cadena de comandos se cortó. Se repitió con `mv`.
- **Tipos viejos en `.next/`** hicieron fallar el `typecheck` tras mover `app/`; se regeneraron con `next typegen`.
- **Dos `setState` directos dentro de efectos**, marcados por el lint de React 19, se reescribieron antes del commit.
- **El commit 1 incluyó el `web/README.md` por defecto de Next**; se eliminó en el commit 4.
- **La pila del compose estaba detenida** al probar CORS; la IA la levantó para verificar.

## Verificación

- `npm run typecheck` y `npm run lint` en verde en cada commit.
- `npm run build`: 7 rutas (`/`, `/login`, `/products`, `/products/new`, `/products/[id]`, `/products/[id]/edit` y `/_not-found`).
- CORS: el *preflight* desde `http://localhost:3001` responde 204 con `Access-Control-Allow-Origin: http://localhost:3001` y `Allow-Credentials: true`.
- **Docker:**
  - El servicio `web` queda `healthy`.
  - `/login` responde 200 y `/` redirige con 307 a `/products`.
  - Corre como `uid=1000(node)`; la imagen pesa 332 MB.
  - El bundle del navegador lleva `http://localhost:3000`.
- **No verificado por la IA:** los flujos en un navegador real (login, renovar al recargar, alta, edición, eliminar, manager). La IA no tenía un navegador en esta sesión.
- **Prueba de la persona en el navegador:** revisó el Front levantado en Docker y lo aprobó:
  > yo lo veo bien jajaja

## Resultado

| Commit | Qué |
|---|---|
| `b689839` | `chore(web): base del Front y componentes de la interfaz` |
| `6149c4d` | `feat(web): cliente HTTP, sesión, login y protección de rutas` |
| `21b3e86` | `feat(web): catálogo con tabla, panel por URL, detalle, alta, edición y eliminación` |
| `8ba728a` | `build(web): Dockerfile, servicio en el compose y pasos en el README` |
| `ddb99b7` | `docs: plan del Front con las decisiones tomadas` |
