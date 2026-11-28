# 11 · CRUD de productos con auditoría y eliminación con constancia

> Bloque C, commit 12 (cierra el bloque). Herramienta: Claude Code (Claude Opus 5.5) en VS Code.
> La persona definió el método y tomó las decisiones. La IA propuso, ejecutó y verificó.

## Prompts de la persona

1. > aprobado
2. > crea el commit y docs y me das una espera ya que cuando hagas lso commit hare compresion de contexto

## Método

Un solo diseño por commit. Antes de diseñar, la IA revisó RN-15 a RN-17, A-03, A-04, A-07 y las historias HU-02 y HU-04.

## Qué propuso la IA y qué se decidió

| # | Propuesta de la IA | Decisión | Por qué | Resultado |
|---|---|---|---|---|
| 1 | Tabla `products` según §4: UPC `char(12)` con `CHECK`, índice único **parcial** entre vigentes, FK compuesta `(category_code, subcategory_code)`, `CHECK` de descripción, de fechas y de la pareja `deleted_at`/`deleted_by`; `added_by` y `modified_by` como texto; `source_id` no único | Aceptado | RN-01, RN-04, RN-15, RN-16, RN-19, RN-20, A-02, A-04, A-06, A-07 | [migración](../../api/src/core/database/migrations/1795827758241-CreateProducts.ts), [`product.entity.ts`](../../api/src/modules/products/product.entity.ts) |
| 2 | `UPC_DUPLICADO` (409) en el manifiesto y las dos restricciones de productos en `CONSTRAINT_ERRORS` | Aceptado | B-04: la base es la garantía si dos peticiones llegan a la vez | [`database-errors.ts`](../../api/src/core/errors/database-errors.ts) |
| 3 | El servicio revisa antes de escribir y **reúne todos los errores por campo** con los códigos del 02 | Aceptado | RN-18: el usuario ve todo lo que tiene que corregir de una vez | [`products.service.ts`](../../api/src/modules/products/products.service.ts) |
| 4 | `subcategoryBelongs` en `CatalogService` | Aceptado | Productos usa el catálogo por su servicio exportado, nunca por su repositorio | [`catalog.service.ts`](../../api/src/modules/catalog/catalog.service.ts) |
| 5 | La auditoría la fija el servidor (usuario de la sesión, hora en segundos); `dateAdded` y `addedBy` nunca cambian al editar | Aceptado | RN-15; `whitelist` descarta lo que mande el cliente | — |
| 6 | Listado ordenado por descripción y luego por `id` | Aceptado | El plan solo dice "ordenado"; la persona no pidió otro orden | — |
| 7 | Al crear, `updatedDate = dateAdded` y `modifiedBy = addedBy` | Aceptado | Como trae el CSV; columnas sin nulos y se cumple el `CHECK` de fechas | — |
| 8 | `POST` responde 201 con `Location`; `PUT` y `DELETE` solo admin; `DELETE` responde 204 y deja constancia | Aceptado | Plan §5, RN-11, RN-16 | [`products.controller.ts`](../../api/src/modules/products/products.controller.ts) |
| 9 | `ParseIdPipe`: 400 para un `id` que no sea un entero positivo dentro del rango de `integer` | Aceptado | Un `id` fuera de rango habría llegado a Postgres como error inesperado (500) | [`parse-id.pipe.ts`](../../api/src/core/http/parse-id.pipe.ts) |

## Errores de la IA

- **La prueba e2e iniciaba sesión en cada test y chocó contra el límite de intentos** (10 por minuto): a partir del sexto test el login respondió 429. El límite funcionaba como debía. La IA lo confirmó antes de cambiar nada y corrigió la prueba: inicia sesión una vez por suite y `resetDatabase` acepta tablas a conservar (`keep`). El límite no se tocó.

## Verificación

- `npm run typecheck`, `npm run lint`, `npm test` (269/269, 26 nuevas) y `npm run test:e2e` (81/81, 18 nuevas) en verde.
- **Migración:** `run`, `revert`, `run` y `generate --check` sin diferencias.
- **E2e en el Postgres efímero:**
  - Sin sesión, las 5 rutas responden 401. El manager lee y recibe 403 en `POST`, `PUT` y `DELETE`.
  - Crear responde 201 con `Location`; la auditoría que manda el cliente se ignora y las fechas salen en `YYYY-MM-DDTHH:mm:ssZ`.
  - Los errores usan los códigos del reporte de carga y un UPC repetido da 409.
  - Editar conserva la auditoría de alta.
  - Eliminar deja constancia y oculta el producto; un segundo `DELETE` da 404 y el UPC se puede volver a registrar.
  - El listado sale ordenado y un `id` inválido da 400.
  - En la base: índice parcial, FK compuesta y los cuatro `CHECK`.
- **Límites de capas:** TypeORM solo en `infrastructure/`, las entidades y los módulos; `core/` y `shared/` no importan módulos; no hay `Number()` ni `parseInt` sobre el UPC.

## Resultado

| Commit | Qué |
|---|---|
| `cdc495b` | `feat(api): CRUD de productos con auditoría y eliminación con constancia` |
