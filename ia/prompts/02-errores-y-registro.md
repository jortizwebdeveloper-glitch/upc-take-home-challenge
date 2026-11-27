# 02 · Manifiesto de errores, filtro global y registro de peticiones

> Bloque A, commit 2. Herramienta: Claude Code (Claude Opus 5.5) en VS Code.
> La persona definió el método y tomó las decisiones. La IA propuso, ejecutó y verificó.

## Prompts de la persona

1. > continuemos
2. > crea el commit y receurda actualizar el registro del chat en ia lo haremos por commit

## Qué propuso la IA y qué se decidió

| # | Propuesta de la IA | Decisión | Por qué | Resultado |
|---|---|---|---|---|
| 1 | Antes de diseñar, revisar el catálogo de códigos del reporte de carga (02) para usar los mismos códigos en los errores por campo de la API | Aceptado | Un solo vocabulario de códigos (`CAMPO_OBLIGATORIO`, `UPC_DIGITO_VERIFICADOR`, …) para la carga y la API | [`validation.ts`](../../api/src/core/errors/validation.ts) |
| 2 | Por ahora, solo los códigos genéricos que el filtro necesita. Los específicos (`UPC_DUPLICADO`, `CREDENCIALES_INVALIDAS`) entran con su commit | Aceptado | Igual que con las dependencias y las variables: cada cosa entra con el código que la usa | [`error-catalog.ts`](../../api/src/core/errors/error-catalog.ts) con 7 códigos |
| 3 | Dejar el mapeo de Postgres `23505` y `23503` para el commit 4 | Aceptado | Necesita `QueryFailedError` de TypeORM, que todavía no está instalado | Pendiente en el commit 4 |
| 4 | `AppException` extiende `HttpException` y `ErrorCode` es un tipo cerrado | Aceptado | No se puede lanzar un código que no esté en el manifiesto, y Nest la reconoce como excepción HTTP | [`app.exception.ts`](../../api/src/core/errors/app.exception.ts) |
| 5 | Filtro: las excepciones de Nest de 4xx se traducen por su estado y no muestran su detalle; todo lo demás es 500 con `ERR-XXXXXX` y el *stack* en el registro bajo ese código | Aceptado | RN-18 y plan §8 | [`all-exceptions.filter.ts`](../../api/src/core/errors/all-exceptions.filter.ts) |
| 6 | Errores por campo: las reglas estándar de `class-validator` se traducen a códigos del catálogo; un validador propio usa su nombre como código; los campos anidados quedan con su ruta (`child.description`); la respuesta nunca incluye el valor recibido | Aceptado | El Front muestra el campo y el motivo, y una contraseña nunca vuelve en la respuesta | — |
| 7 | En el registro de peticiones, **no registrar ningún body**, en vez de excluir solo el de `/auth` como decía el plan de commits | Aceptado | Es más simple y más seguro: no depende de mantener una lista de rutas sensibles | [`request-logger.middleware.ts`](../../api/src/core/http/request-logger.middleware.ts) |
| 8 | Los DTOs tienen que pasar siempre su `message` en español, porque los de `class-validator` vienen en inglés | Aceptado | Se aplica desde el commit 7, el primero con DTOs | Pendiente en el commit 7 |
| 9 | Registrar la entrada 02 al cerrar el Bloque A | **Modificado por la persona** | La persona decidió que el registro del chat se hace **por commit** | Este archivo. `CLAUDE.md` actualizado |

## Errores de la IA

- **Comparó el estado HTTP (`number`) contra el enum `HttpStatus`.** El lint lo marcó con `no-unsafe-enum-comparison`. Se corrigió con `isClientError` e `isServerError` en [`status.ts`](../../api/src/core/http/status.ts), sin desactivar la regla.

## Verificación

- `npm run typecheck`, `npm run lint` y `npm test` (32/32, 18 nuevas) en verde.
- Las pruebas del filtro usan una app de prueba con supertest y cubren:
  - `AppException`, 403, 409 sin mapeo propio y ruta inexistente.
  - JSON mal formado, errores por campo y propiedades no declaradas en el DTO (se descartan).
  - Un 500 con su `reference`: el mensaje interno no aparece en la respuesta y el registro tiene el *stack* bajo ese código.
- Con la API real:
  - `GET /auth/login?username=admin&password=secret` responde 404 en el formato único, y el registro dice solo `GET /auth/login 404 3ms`.
  - Un JSON mal formado responde 400 con `SOLICITUD_INVALIDA`.

## Resultado

| Commit | Qué |
|---|---|
| `a509258` | `feat(api): manifiesto de errores, filtro global y registro de peticiones` |
