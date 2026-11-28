# 13 · Comando de carga con reporte e idempotente

> Bloque D, commit 14 (cierra el bloque). Herramienta: Claude Code (Claude Opus 5.5) en VS Code.
> La persona definió el método y tomó las decisiones. La IA propuso, ejecutó y verificó.

## Prompts de la persona

1. > sigue
2. Respuestas a las preguntas del diseño: transacción con el **puerto `TransactionRunner`**, columna **`issues`** y reporte en **`api/reports/`**.
3. > aprobado
4. Al rechazar la primera versión de las pruebas unitarias de productos:
   > mmmm para los tests que involucran la deb se esta haciendo uso de testcontainer
5. Respuesta: la **regla del servicio en la prueba unitaria y la base en e2e**.
6. > crealos

## Método

Un solo diseño por commit con sus preguntas, y aprobación explícita antes de implementar. Antes de diseñar, la IA revisó los puertos existentes, `reset-password` y la validación del `.env`.

## Qué propuso la IA y qué se decidió

| # | Propuesta de la IA | Decisión | Por qué | Resultado |
|---|---|---|---|---|
| 1 | Puerto `TransactionRunner` en `core/database`; su adaptador comparte la transacción con `AsyncLocalStorage` y cada adaptador la toma con `inTransaction()` | Aceptado (pregunta) | Cumple el §7.6 (todo en una transacción) sin que import toque entidades de otros módulos (B-06) | [`typeorm-transaction-runner.ts`](../../api/src/core/database/typeorm-transaction-runner.ts) |
| 2 | Alternativa: un solo adaptador de carga con los usuarios fuera de la transacción | Descartado | Se apartaba del §7.6 y rompía los límites entre módulos | — |
| 3 | Columna `issues` en lugar de `errors` en `import_rows` | Aceptado (pregunta) | Guarda también advertencias y motivos de omisión | Ajuste B-08 |
| 4 | Reporte en `api/reports/carga-<id>.json`, ignorado por git; resumen en la consola | Aceptado (pregunta) | §7.7; la corrida y sus filas quedan además en la base | [`load.ts`](../../api/src/commands/load.ts) |
| 5 | Encabezado validado antes de abrir la transacción; un archivo ilegible no carga nada | Aceptado | Un archivo equivocado no debe dejar una corrida a medias | [`row.rules.ts`](../../api/src/modules/import/domain/row.rules.ts) |
| 6 | `reconcile` puro: un UPC que ya existe (contando eliminados) cuenta como "ya existía"; una subcategoría que en la base está en otra categoría rechaza la fila | Aceptado | RN-08; sin lo segundo, la FK compuesta abortaría la carga | [`reconcile.rules.ts`](../../api/src/modules/import/domain/reconcile.rules.ts) |
| 7 | `pg_advisory_xact_lock` al inicio de la transacción | Aceptado | Dos cargas a la vez se ordenan en lugar de chocar | [`typeorm-import-runs.repository.ts`](../../api/src/modules/import/infrastructure/typeorm-import-runs.repository.ts) |
| 8 | Una fila por línea en `import_rows`, con `raw`, resultado, avisos y `product_id`; falla si alguna línea queda sin resultado | Aceptado | RN-06: ninguna fila se pierde | [`report.rules.ts`](../../api/src/modules/import/domain/report.rules.ts), [migración](../../api/src/core/database/migrations/1795830114690-CreateImportRuns.ts) |
| 9 | Usuarios iniciales `INITIAL_*` validados en el `.env` con los datos de la imagen de la persona; se crean con `ensureUser` | Aceptado | RN-09 y §8; nunca cambia una contraseña existente | [`env.validation.ts`](../../api/src/core/config/env.validation.ts) |
| 10 | `csv-parse@^7.0.3`: sin `engines` ni dependencias, con export `require` y tipos `.d.cts` | Aceptado | Regla de compatibilidad con Node 22, Nest 11 y CJS | [`csv-parse.source.ts`](../../api/src/modules/import/infrastructure/csv-parse.source.ts) |
| 11 | Pruebas unitarias de los métodos nuevos de productos y catálogo contra los fakes | **Modificado por la persona** | Probaban la base contra el fake. Quedó la regla del servicio (vigente primero, luego el eliminado más reciente) en la prueba unitaria; las consultas reales van en e2e con Testcontainers | [`products.service.spec.ts`](../../api/src/modules/products/products.service.spec.ts), [`load.e2e-spec.ts`](../../api/test/load.e2e-spec.ts) |

## Errores de la IA

- **Pruebas unitarias que probaban el fake y no la base:** la persona lo frenó (prompt 4). Se quitaron también las dos pruebas del catálogo que hacían lo mismo.
- **`insertMany` daba por hecho que `RETURNING` traería el UPC.** TypeORM ignora la columna pedida y devuelve solo `id` y `deleted_at`. Lo detectó la e2e; ahora el adaptador consulta los `id` por UPC entre los productos vigentes.
- **Con CRLF, `raw` conservaba un `\r` al final:** lo detectó la prueba del adaptador.
- **En la spec del adaptador del CSV, el escape `﻿` quedó escrito como un BOM literal:** se restituyó el escape.

## Verificación

- `npm run typecheck`, `npm run lint`, `npm run build` y `npm audit --omit=dev` (0 vulnerabilidades) en verde.
- `npm test`: 359/359, 32 nuevas. Incluye la aceptación pura sobre el CSV real.
- `npm run test:e2e`: 92/92, 11 nuevas, en el Postgres efímero:
  - La primera carga da 106/1/13 con 120 filas guardadas y la corrida con su `sha256`.
  - Al repetir: 0 nuevas, 106 ya existían y el mismo `product_id` en cada fila.
  - RN-08: no pisa el producto editado ni revive el eliminado.
  - Los usuarios iniciales pueden iniciar sesión y la carga no cambia una contraseña existente.
  - Una subcategoría que ya existe en otra categoría rechaza sus filas sin abortar la carga.
  - Si falla un paso, se revierte todo: 0 filas en las 6 tablas.
  - Dos cargas a la vez: una suma 106 y la otra 0.
  - El comando real sale con 0, 1 y 2.
- **Migración:** `run`, `revert`, `run` y `generate --check` sin diferencias.
- **Aceptación de CLAUDE.md** con `npm run load` sobre la base del compose:
  - Primera carga: 120 = 106 + 1 + 13, 3 con advertencia, 5 categorías, 17 subcategorías y 2 usuarios.
  - Al repetir: 0 nuevas y 106 ya existían.
- **Límites de capas:** TypeORM, `csv-parse` y `bcryptjs` solo en `infrastructure/`, las entidades, los módulos y `core/database`. `core/` y `shared/` no importan módulos.

## Resultado

| Commit | Qué |
|---|---|
| `b9d7783` | `feat(api): comando de carga con reporte e idempotente` |
| `d906c8c` | `docs: ajuste B-08 de import_rows` |
