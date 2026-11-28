# 12 · Reglas por fila de la carga

> Bloque D, commit 13. Herramienta: Claude Code (Claude Opus 5.5) en VS Code.
> La persona definió el método y tomó las decisiones. La IA propuso, ejecutó y verificó.

## Prompts de la persona

1. > sigamos con el bloque ve si necesitas contexto revisa el resgitro 11 del manifiesto en README de ia
2. Respuestas a las preguntas de la IA: auditores **obligatorios**, nuevo **`VALOR_CON_ESPACIOS`**, empate: **rechazar todas**, largo: **`LONGITUD_INVALIDA`**.
3. > crealos

## Método

Un solo diseño por commit. Antes de diseñar, la IA revisó RN-06, RN-07, RN-21, A-02 a A-06, el 02 completo, el §7 del 03 y las 20 líneas trampa del CSV. Los huecos del plan se preguntaron antes de escribir código.

## Qué propuso la IA y qué se decidió

| # | Propuesta de la IA | Decisión | Por qué | Resultado |
|---|---|---|---|---|
| 1 | Solo funciones puras en `import/domain`; el parser, las tablas y el comando quedan para el commit 14 | Aceptado | Plan de commits y §7 del 03 | [`import/domain/`](../../api/src/modules/import/domain/) |
| 2 | Reutilizar `validateUpc`, `normalizeCatalogCode` y `parseUtcDateTime` importando la función pura, como ya hace `ProductsService` | Aceptado | Una sola fuente para cada regla | [`row.rules.ts`](../../api/src/modules/import/domain/row.rules.ts) |
| 3 | Orden del §7: primero cada fila, después la mayoría y después los duplicados; una fila rechazada no vota, no ocupa un código ni crea catálogo | Aceptado | 02 §4 (orden de validación y categorías) | [`import-plan.rules.ts`](../../api/src/modules/import/domain/import-plan.rules.ts) |
| 4 | `FILA_MAL_FORMADA` como único error de una fila sin 9 columnas | Aceptado | Sin las 9 columnas no se sabe qué valor es cada campo | — |
| 5 | El campo del error con el nombre de la columna del CSV (`UpcDescription`, …) | Aceptado | Es lo que el dueño ve en su archivo | — |
| 6 | "Idéntica" compara los 8 campos normalizados (fechas como instante) y no el Id | Aceptado | A-06: el Id es solo referencia | [`duplicates.rules.ts`](../../api/src/modules/import/domain/duplicates.rules.ts) |
| 7 | `ID_ORIGEN_REPETIDO` solo entre filas cargadas; las advertencias solo cuentan en las cargadas | Aceptado | 02: "con advertencia (cargadas normalizadas)": da las 3 del análisis | — |
| 8 | El UPC de 11 dígitos apunta al código cargado que sería: "…que ya existe (línea 24, Id 102)" | Aceptado | Mensaje del 02 §3 | — |
| 9 | `AddedBy` y `ModifiedBy` vacíos: `CAMPO_OBLIGATORIO` | Aceptado (pregunta) | RN-15: una auditoría sin "quién" no es confiable | Ajuste B-07 |
| 10 | Espacios en un valor que no es el UPC: nuevo aviso `VALOR_CON_ESPACIOS` con el campo | Aceptado (pregunta) | A-03 pide informar toda normalización y el catálogo solo tenía `UPC_CON_ESPACIOS` | Ajuste B-07 |
| 11 | Empate en la mayoría de una subcategoría: se rechazan todas sus filas | Aceptado (pregunta) | Sin mayoría no se adivina (A-03) | [`subcategory-majority.rules.ts`](../../api/src/modules/import/domain/subcategory-majority.rules.ts), B-07 |
| 12 | Valor más largo que su columna: `LONGITUD_INVALIDA`, contando caracteres y no unidades UTF-16 | Aceptado (pregunta) | Haría fallar la transacción y abortaría la carga completa | B-07 |
| 13 | `sourceId` entero solo si el Id es un entero dentro del rango de `integer`; si no, nulo | Aceptado | El Id es referencia; la fila tal cual queda en `import_rows` (commit 14) | — |
| 14 | `matchesUtcDateTimeFormat` en `shared/dates` | Aceptado | Distinguir "no existe" (`2026-02-30`) de "no tiene el formato" | [`utc-date-time.ts`](../../api/src/shared/dates/utc-date-time.ts) |
| 15 | Fixture con las líneas trampa tal cual, excluido del build | Aceptado | Una spec por trampa sin llevar datos de prueba a `dist/` | [`csv-traps.fixture.ts`](../../api/src/modules/import/domain/csv-traps.fixture.ts) |
| 16 | La aceptación 106/1/13 sobre el archivo completo, en el commit 14 | Aceptado | Necesita `csv-parse` para las comillas de las líneas 67 y 72 | — |

## Errores de la IA

- **Empezó a implementar con las respuestas a las preguntas, sin un "aprobado" explícito del diseño.** Las respuestas eligieron las opciones del diseño, pero el método pide el visto bueno.
- **El hueco del largo de las columnas lo encontró después de presentar el diseño.** Lo preguntó antes de escribir esa regla.
- **Dos fallas propias corregidas antes de correr las pruebas:**
  - El mensaje de empate nombraba todas las categorías, no solo las empatadas.
  - El fixture generaba UPC con un dígito verificador inválido.
- **El script de verificación del CSV completo falló la primera vez** porque `ts-node` no usó el `tsconfig` del proyecto. Se corrió con `-P tsconfig.json`.

## Verificación

- `npm run typecheck`, `npm run lint`, `npm run build` y `npm test` (327/327, 58 nuevas) en verde.
- **El CSV real**, leído con el parser de Python solo para verificar y sin dejar nada en el repo, da exactamente el resultado del 02:
  - 120 leídas = 106 cargadas + 1 omitida + 13 rechazadas.
  - Las 13 rechazadas son las líneas del análisis.
  - Hay advertencias en las líneas 54, 62 y 96.
  - 5 categorías y 17 subcategorías.
- **Límites de capas:** `import/domain` no importa Nest, TypeORM ni librerías. El fixture no llega a `dist/`.

## Resultado

| Commit | Qué |
|---|---|
| `c0e52d2` | `feat(api): reglas por fila de la carga` |
| `4686254` | `docs: ajuste B-07 de la carga` |
