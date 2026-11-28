# 14 · Dockerfile y servicio api en el compose

> Bloque E, commit 15 (cierra el backend). Herramienta: Claude Code (Claude Opus 5.5) en VS Code.
> La persona definió el método y tomó las decisiones. La IA propuso, ejecutó y verificó.

## Prompts de la persona

1. > listo vamos a eso
2. Respuestas a las preguntas del diseño: **mismos nombres** de comandos, **endurecer** el contenedor y **recrear el volumen** de PostgreSQL.
3. > aprobado
4. Al rechazar la investigación del tamaño de la imagen:
   > verifica si todo funcioan bien con el build de la imagen y ya
5. Al rechazar la revisión del proceso en el puerto 3000:
   > ya mate el proceso reintenta
6. > crea el commit

## Método

Un solo diseño por commit con sus preguntas, y aprobación explícita antes de implementar.

## Qué propuso la IA y qué se decidió

| # | Propuesta de la IA | Decisión | Por qué | Resultado |
|---|---|---|---|---|
| 1 | Imagen de 4 etapas (`deps`, `build`, `prod-deps`, `runtime`) sobre `node:22-alpine`, construida solo con `api/`; la final con `dist/`, dependencias de producción y `USER node` | Aceptado | Plan de commits y §3 | [`Dockerfile`](../../api/Dockerfile), [`.dockerignore`](../../api/.dockerignore) |
| 2 | Migraciones al arrancar con el CLI de TypeORM sobre `dist/` y luego `exec node dist/main.js` | Aceptado | Si una migración falla, la API no arranca; Node recibe `SIGTERM` y corre los shutdown hooks | — |
| 3 | `npm pkg set` en la imagen para que `load` y `reset-password` usen `dist/` | Aceptado (pregunta) | Dentro del contenedor se usa `npm run load` como dice el §7.1, sin ajuste en el Anexo B; en local siguen con ts-node | — |
| 4 | Alternativa: variantes `load:prod` y `reset-password:prod` | Descartado | Se apartaba del §7.1 | — |
| 5 | Endurecer el servicio: sistema de archivos de solo lectura, `cap_drop: ALL`, `no-new-privileges`, `tmpfs` en `/tmp`, volumen `api-reports` y caché de npm en `/tmp` | Aceptado (pregunta) | La API solo necesita escribir los reportes | [`docker-compose.yml`](../../docker-compose.yml) |
| 6 | `DATABASE_URL` hacia el host `db`, `depends_on` con `service_healthy`, `init: true`, `healthcheck` con el `fetch` de Node y el CSV de solo lectura en `/data` | Aceptado | No instala `wget` ni `curl`; el comando encuentra `../data/productos.csv` desde `/app` | — |
| 7 | Recrear el volumen de PostgreSQL para probar el arranque con una base vacía | Aceptado (pregunta) | La carga se puede repetir con `npm run load` | — |
| 8 | Investigar por qué la imagen pesa 412 MB y lleva `ts-node` y `typescript` | **Descartado por la persona** | Prioridad: que funcione. `typeorm` los declara como *peer* opcional y npm los instala aun con `--omit=dev` (probado también `--omit=peer`, sin cambios) | Queda como mejora posible |

## Errores de la IA

- **Eliminó por error el producto 1 de la base del compose.** La prueba de login con `curl` tenía un bucle mal escrito: hizo un `DELETE` como admin y se cortó antes de probar al manager. La IA lo informó, quitó la marca de eliminado solo a esa fila (`deleted_by = 'admin@prueba.local'`) y verificó que quedaran 106 vigentes. Después probó lo que correspondía: el manager recibe 403 al eliminar.
- **El primer `docker compose up` falló porque el puerto 3000 estaba ocupado** por otro proceso que respondía `/health`. La persona lo detuvo. El contenedor quedó sin resolver `db` (`EAI_AGAIN`) hasta que la IA lo recreó con `--force-recreate`.

## Verificación

- `docker compose build` en verde. La imagen corre como `uid=1000(node)`, no lleva `src/`, specs, fixtures ni `jest`, y trae Node 22.23.5.
- **Con el volumen recreado:**
  - Las 5 migraciones corren al arrancar.
  - La API queda `healthy` y `/health` responde 200.
- **Carga en el contenedor:**
  - `docker compose exec api npm run load`: 120 = 106 + 1 + 13.
  - Al repetir: 0 nuevas y 106 ya existían, con los reportes en el volumen.
- **Sesión y roles:** el admin y el manager pueden iniciar sesión. El manager recibe 200 en `GET` y 403 en `DELETE`; sin token, 401.
- **`reset-password` dentro del contenedor:** cambia la contraseña y cierra las sesiones. La del admin se devolvió a `Admin123!`.
- **Endurecimiento:**
  - `/app` es de solo lectura y solo `reports/` acepta escrituras.
  - `CapEff` y `CapPrm` están en 0.
- **Apagado:** `docker compose stop` se detiene en 0,2 s. Sale con 143 porque Nest vuelve a lanzar `SIGTERM` después de cerrar. Al reiniciar no hay migraciones pendientes.

## Resultado

| Commit | Qué |
|---|---|
| `5b46243` | `build(api): Dockerfile y servicio api en el compose` |
