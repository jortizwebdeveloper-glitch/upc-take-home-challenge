# 18 · Desarrollo asistido por IA, pendientes y trade-offs en el README

> Entrega. Herramienta: Claude Code (Claude Opus 5.5) en VS Code.
> La persona definió el método y tomó las decisiones. La IA propuso, ejecutó y verificó.

## Prompts de la persona

1. > yo lo veo bien jajaja
2. > crea el otro docs y menciona en el readme que el proyecto se realizo con asitencia de ai para mostrar la habilidad de poder crear un producto con altos estandares de buenas practicas en muy poco tiempo haciendo una evaluacion del ejercicio planetado con sus adversidades o algo alucion a eso para que quede claro y mencionar al final una nota de pendientes o trade-off

## Qué propuso la IA y qué se decidió

| # | Propuesta de la IA | Decisión | Por qué | Resultado |
|---|---|---|---|---|
| 1 | Registrar en la entrada 17 que la persona probó el Front en el navegador | Pedido por la persona | La entrada decía que los flujos en navegador no se habían probado | [`17-front.md`](17-front.md) |
| 2 | Sección "Desarrollo asistido por IA": cómo se trabajó (planes antes del código, un commit a la vez, verificación, trazabilidad) y una tabla de las adversidades del ejercicio con cómo se resolvieron | Pedido por la persona | Dejar claro el uso de IA y el criterio detrás del producto | [`README.md`](../../README.md) |
| 3 | Sección "Pendientes y trade-offs" con lo que se decidió a conciencia: pruebas del Front, token en memoria frente a BFF, listado sin paginación, tamaño de la imagen, Docker rootless sin probar, socket en el contenedor de pruebas y lo que queda fuera de alcance según el concepto del negocio | Pedido por la persona | Que el evaluador vea lo que falta y por qué | [`README.md`](../../README.md) |

## Errores de la IA

- **Una afirmación inexacta en el borrador:** decía que todo commit tuvo su diseño aprobado antes de implementar. Eso vale para la API; en el Front, por tiempo, solo se mostró el resultado de cada commit. Se corrigió antes del commit.

## Verificación

- Las cifras del README salen de las verificaciones registradas: 21 reglas del negocio, 359 pruebas unitarias y 92 e2e (451 en total), carga 106 / 1 / 13 e imagen de la API de 412 MB.
- Lo que queda fuera de alcance sale de la tabla "Lo que el sistema no hace" del concepto del negocio.

## Resultado

| Commit | Qué |
|---|---|
| `1ffeebf` | `docs: desarrollo asistido por IA, pendientes y trade-offs en el README` |
