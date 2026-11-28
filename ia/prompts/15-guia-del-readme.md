# 15 · Guía del proyecto en el README

> Entrega. Herramienta: Claude Code (Claude Opus 5.5) en VS Code.
> La persona definió el método y tomó las decisiones. La IA propuso, ejecutó y verificó.

## Prompts de la persona

1. > vamos crear las indiciaciones que nos piden para anexar en el readme del proyecto

   (con una imagen de la sección "README.md del proyecto" del enunciado: pasos para levantar la base, la API y el Front; carga inicial; `.env` en el repositorio; credenciales y ejemplo de login; supuestos y decisiones)
2. Respuestas a las preguntas de la IA:
   > anexa lo mio al final del readme existente separado por un titulo

   y **solo backend por ahora**.
3. > antes de eso como corremos los test ya dockerizado?
4. > crea primero el commit agerga tambein ese readme que elimine

## Qué propuso la IA y qué se decidió

| # | Propuesta de la IA | Decisión | Por qué | Resultado |
|---|---|---|---|---|
| 1 | Preguntar dónde escribir, porque la IA tenía guardado no editar el README del paquete | **Modificado por la persona** | La persona pidió agregar lo suyo al final, separado por un título, sin tocar el contenido original | [`README.md`](../../README.md); la memoria de la IA se actualizó con la nueva indicación |
| 2 | Documentar solo el backend; los pasos del Front se agregan en el commit del Front | Aceptado | No documentar nada que todavía no existe | — |
| 3 | Secciones del enunciado: levantar, carga, credenciales, ejemplo de login con `curl`, variables del `.env`, trabajar sin Docker | Aceptado | Sección 10 del enunciado | — |
| 4 | "Supuestos y decisiones" en una tabla: lo que pide el enunciado, la decisión y por qué, y cómo cumplir el original | Aceptado | Formato de CLAUDE.md; las decisiones salen de los planes y se contrastaron con el PDF del enunciado | — |
| 5 | Sección "Para llevar a producción", pendiente desde el commit 5 | Aceptado | Principio 5 del 03 | — |
| 6 | Incluir en el commit el borrado de `api/README.md`, el README por defecto de NestJS | Pedido por la persona | Hasta ahora quedaba fuera de los commits a propósito | — |
| 7 | Correr las pruebas dentro de Docker: etapa `test` en el `Dockerfile` y servicio `api-test` con perfil `test`, montando el socket de Docker para Testcontainers | Pendiente | La persona pidió hacer primero este commit | Siguiente entrada |

## Errores de la IA

- **Una frase inexacta en el primer borrador:** decía que la API no arranca si al `.env` "le sobra" algo. La validación descarta las variables que sobran y solo falla si una falta o es inválida. Se corrigió antes de mostrarlo.

## Verificación

Cada comando del README se corrió contra la pila del compose:

- `docker compose ps`: `db` y `api` aparecen `healthy`.
- El login devuelve `accessToken`, `tokenType` y `expiresIn`.
- `GET /products` con el token lista 106 productos.
- `refresh` con la cookie devuelve un token nuevo y `logout` responde 204.
- `/docs` responde 200.
- `docker compose cp api:/app/reports` copia los reportes de la carga.

## Resultado

| Commit | Qué |
|---|---|
| `6731be9` | `docs: guía del proyecto en el README` |
