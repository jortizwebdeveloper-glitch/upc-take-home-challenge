# 10 · Reglas del UPC

> Bloque C, commit 11. Herramienta: Claude Code (Claude Opus 5.5) en VS Code.
> La persona definió el método y tomó las decisiones. La IA propuso, ejecutó y verificó.

## Prompts de la persona

1. > si
2. > si hazlos

## Método

Un solo diseño por commit. Antes de diseñar, la IA revisó RN-01, RN-02, RN-19, RN-20 y A-01, y el catálogo de códigos del análisis 02.

## Qué propuso la IA y qué se decidió

| # | Propuesta de la IA | Decisión | Por qué | Resultado |
|---|---|---|---|---|
| 1 | Solo funciones puras en `products/domain/upc.rules.ts`; el DTO y la base van en el commit 12 | Aceptado | Plan de commits: el 11 son las reglas con su spec | [`upc.rules.ts`](../../api/src/modules/products/domain/upc.rules.ts) |
| 2 | `upcCheckDigit` leyendo cada dígito con `charCodeAt`, sin `Number()` ni `parseInt()` sobre el código | Aceptado | CLAUDE.md y la trampa del análisis 02: convertir a número pierde los ceros a la izquierda | — |
| 3 | `validateUpc` no quita espacios | Aceptado | La carga los quita y los reporta como advertencia `UPC_CON_ESPACIOS`; la regla no debe esconderlos | — |
| 4 | Problemas con los códigos del 02 (`UPC_FORMATO_INVALIDO` con motivo, `UPC_DIGITO_VERIFICADOR` con el dígito esperado), mensajes en español y sugerencia del cero perdido cuando el dígito verificador cuadra | Aceptado | El reporte de carga necesita el detalle; decir *"que ya existe (línea 24)"* le toca a la carga | — |
| 5 | Una prueba contra el archivo real `data/productos.csv` | Aceptado | Comprueba la cifra del análisis 02 con la implementación | [`upc.rules.spec.ts`](../../api/src/modules/products/domain/upc.rules.spec.ts) |

## Errores de la IA

- **El código vacío se reportaba como "caracteres no numéricos".** Lo atrapó la prueba; ahora es un problema de largo.
- **En la prueba contra el CSV contó filas (117) en vez de códigos distintos (115).** El análisis 02 habla de códigos distintos: las líneas 11 y 17 repiten código. Se corrigió contando con un `Set`.

## Verificación

- `npm run typecheck`, `npm run lint` y `npm test` (243/243, 24 nuevas) en verde.
- **Trampas del CSV:**
  - Línea 32: sugiere `010433218194`.
  - Línea 39: notación científica.
  - Línea 45: caracteres no numéricos (letra O).
  - Línea 49: debería terminar en `9`.
  - Línea 54: con espacios no son dígitos.
- **Archivo real:** 115 códigos distintos de 12 dígitos y solo `600133890832` (Id 106) falla, como dice el análisis 02.
- No hay `Number()` ni `parseInt` en `products/`.

## Resultado

| Commit | Qué |
|---|---|
| `d795542` | `feat(api): reglas del UPC` |
