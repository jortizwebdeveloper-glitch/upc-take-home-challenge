# 09 · Categorías y subcategorías

> Bloque C, commit 10. Herramienta: Claude Code (Claude Opus 5.5) en VS Code.
> La persona definió el método y tomó las decisiones. La IA propuso, ejecutó y verificó.

## Prompts de la persona

1. > aporbado
2. > si hazlos

## Método

Un solo diseño por commit. Antes de diseñar, la IA revisó el encabezado del CSV y las reglas RN-03 a RN-05 y A-02.

## Qué propuso la IA y qué se decidió

| # | Propuesta de la IA | Decisión | Por qué | Resultado |
|---|---|---|---|---|
| 1 | Tablas con solo el código (`varchar(20)`), sin nombre | Aceptado | El CSV solo trae `CategoryCode` y `SubCategoryCode`; §4 solo define el código | [migración](../../api/src/core/database/migrations/1795826983422-CreateCatalog.ts) |
| 2 | `CHECK` de normalización (mayúsculas, sin espacios alrededor, no vacío) en las dos tablas | Aceptado | Principio 1: una categoría basura como `lac` (trampa de la línea 62) no puede existir en la base | [`category.entity.ts`](../../api/src/modules/catalog/category.entity.ts), [`subcategory.entity.ts`](../../api/src/modules/catalog/subcategory.entity.ts) |
| 3 | `uq_subcategories_category_code (category_code, code)` | Aceptado | §4 y A-02: es el destino de la FK compuesta de productos en el commit 12 | — |
| 4 | Sin rutas de escritura | Aceptado | RN-05: las categorías solo nacen de la carga | — |
| 5 | `normalizeCatalogCode` como regla pura en `catalog/domain` | Aceptado | La usan la API (`lac` funciona igual que `LAC`) y la carga del commit 13 | [`catalog-code.rules.ts`](../../api/src/modules/catalog/domain/catalog-code.rules.ts) |
| 6 | Puerto `CatalogRepository` con adaptador de TypeORM; `CatalogService` exportado | Aceptado | B-06; productos lo usará en el commit 12 | [`catalog/`](../../api/src/modules/catalog/) |
| 7 | `GET /categories` y `GET /categories/:code/subcategories` para cualquier sesión, 404 si la categoría no existe | Aceptado | Plan §5 (E3) | [`catalog.controller.ts`](../../api/src/modules/catalog/catalog.controller.ts) |
| 8 | Ayudante e2e `loginAs(app, rol)` con los usuarios de la imagen de la persona | Aceptado | Lo reutilizan este commit y el 12 | [`session.ts`](../../api/test/utils/session.ts) |

## Errores de la IA

Ninguno en este commit: `typecheck`, `lint` y las pruebas pasaron al primer intento.

## Verificación

- `npm run typecheck`, `npm run lint`, `npm test` (219/219, 8 nuevas) y `npm run test:e2e` (63/63, 12 nuevas) en verde.
- **Migración:** `run`, `revert`, `run` y `generate --check` sin diferencias contra la base del compose.
- **E2e en el Postgres efímero:**
  - Sin sesión: 401. El manager y el admin listan las categorías ordenadas.
  - Las subcategorías salen solo de su categoría y ordenadas; `lac` funciona igual que `LAC`.
  - Una categoría sin subcategorías devuelve `[]` y una inexistente, 404.
- **Restricciones en la base:** la FK rechaza una categoría inexistente (`23503`), los `CHECK` rechazan `lac`, `' PAN'` y `lac-yog2` (`23514`), y existe `UNIQUE (category_code, code)`.
- **Límites de capas:** TypeORM solo aparece en `infrastructure/`, las entidades y el módulo.

## Resultado

| Commit | Qué |
|---|---|
| `1973d23` | `feat(api): categorías y subcategorías` |
