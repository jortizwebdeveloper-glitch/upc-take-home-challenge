# 03 · Fechas UTC estrictas y utilidades de crypto

> Bloque A, commit 3. Herramienta: Claude Code (Claude Opus 5.5) en VS Code.
> La persona definió el método y tomó las decisiones. La IA propuso, ejecutó y verificó.

## Prompts de la persona

1. > continuemos pero vamos mas lento esta vez paso a paso
2. > si continua
3. > vamos a las parte 2
4. > aprobado
5. > continuemos

## Método

La persona pidió ir **paso a paso**. El commit se dividió en dos pasos (fechas y crypto). En cada uno, la IA presentó primero el diseño, esperó la aprobación, escribió el código y mostró el resultado antes de seguir.

## Qué propuso la IA y qué se decidió

| # | Propuesta de la IA | Decisión | Por qué | Resultado |
|---|---|---|---|---|
| 1 | `parseUtcDateTime(text): Date \| null`: expresión exacta para `YYYY-MM-DDTHH:mm:ssZ`, armar la fecha por partes y comprobar que al volver a texto quede igual. Nunca lanza una excepción | Aceptado | Plan 02 §4: `new Date('2026-02-30T10:00:00Z')` no falla, convierte en silencio | [`utc-date-time.ts`](../../api/src/shared/dates/utc-date-time.ts) |
| 2 | Armar la fecha con `setUTCFullYear` y no con `Date.UTC` | Aceptado | `Date.UTC(50, …)` da 1950: una trampa de años de dos dígitos | Probado con el año `0050` |
| 3 | `formatUtcDateTime(date)`: el mismo formato sin milisegundos, truncando en vez de redondear | Aceptado | RN-17: el mismo formato al recibir y al devolver | — |
| 4 | Sin decorador `@IsUtcDateTime` para DTOs | Aceptado | La API nunca recibe fechas del cliente: la auditoría la fija el servidor (RN-15). Solo la carga valida fechas | — |
| 5 | La coherencia "modificación ≥ alta" va en `import/domain` (commit 13), no en `shared/` | Aceptado | Es una regla del negocio, y `shared/` no lleva reglas del negocio | Pendiente en el commit 13 |
| 6 | `generateToken()`: 32 bytes en `base64url`, y `sha256(string \| Buffer)` en hexadecimal | Aceptado | El refresh token se guarda como `sha256` (§6) y cada corrida de carga guarda el `sha256` del archivo (§7) | [`crypto.ts`](../../api/src/shared/crypto/crypto.ts) |
| 7 | Sin `timingSafeEqual` | Aceptado | En el plan servía para comparar `X-Jwt-Secret`, eliminado por B-03. El refresh token se busca por su hash y bcrypt trae su propia comparación | — |
| 8 | `createReference` (`ERR-XXXXXX`) se queda en `core/errors` | Aceptado | Es propio del manejo de errores; moverlo no simplifica nada | — |

## Errores de la IA

Ninguno en este commit: `typecheck`, `lint` y las pruebas pasaron al primer intento.

## Verificación

- `npm run typecheck`, `npm run lint` y `npm test` (66/66, 34 nuevas) en verde.
- **Fechas (29 pruebas):**
  - Fechas que no existen: `2026-02-30` (línea 101 del CSV), el 29 de febrero de un año no bisiesto, el 31 de abril, mes 13 y mes 0, día 0, hora 24, minuto 60 y segundo 60.
  - Formatos inválidos: `15/03/2026 10:00` (línea 106 del CSV), sin `Z`, con `+00:00`, con milisegundos, con espacios y en minúsculas.
  - El año 50, la truncación de milisegundos y la ida y vuelta entre las dos funciones.
- **Crypto (5 pruebas):** vectores oficiales de `sha256`, igualdad entre texto y `Buffer` en UTF-8, formato y largo del token, y que 1 000 tokens no se repitan.
- `shared/` solo importa `node:crypto` y sus propios archivos: nada de Nest ni de otros módulos.

## Resultado

| Commit | Qué |
|---|---|
| `2e18a5a` | `feat(api): fechas UTC estrictas y utilidades de crypto` |
