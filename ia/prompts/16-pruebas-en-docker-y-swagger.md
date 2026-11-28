# 16 · Pruebas dentro de Docker y Swagger en el README

> Entrega. Herramienta: Claude Code (Claude Opus 5.5) en VS Code.
> La persona definió el método y tomó las decisiones. La IA propuso, ejecutó y verificó.

## Prompts de la persona

1. > hagamos el test desde un contenedor investiga tambien la configuracion quye se debe hacer para el testcontaner
2. Respuesta a la pregunta de la IA: **diseño aprobado**.
3. > anexa tambien que el proyecto cuneta con un swagger
4. > crea el commit

## Investigación

La IA revisó el código de `testcontainers` 12.2.2 instalado (`resolve-host.js` y `reaper.js`) y la configuración de Docker del equipo:

- **Dónde quedan los contenedores efímeros:** dentro de un contenedor (lo detecta por `/.dockerenv`) y con socket Unix, Testcontainers no usa `localhost`. Usa el gateway de la red `bridge` o, si no lo encuentra, la ruta por defecto de un `alpine` auxiliar. `TESTCONTAINERS_HOST_OVERRIDE` permite forzarlo.
- **Ryuk**, el contenedor que limpia al terminar, monta el socket desde la ruta **del equipo**. En Docker rootless hay que indicarla con `TESTCONTAINERS_DOCKER_SOCKET_OVERRIDE`.
- **Docker del equipo:** corre con root, el socket está en `/var/run/docker.sock` con permisos `root:970` y SELinux está en `Enforcing`, pero el daemon no aplica etiquetas SELinux.

## Qué propuso la IA y qué se decidió

| # | Propuesta de la IA | Decisión | Por qué | Resultado |
|---|---|---|---|---|
| 1 | Etapa `test` en el `Dockerfile` (parte de `deps`, con `src/` y `test/`) y `test` fuera del `.dockerignore` | Aceptado | Correr las pruebas sin instalar Node; la imagen de la API no cambia porque `runtime` solo copia `dist/` | [`Dockerfile`](../../api/Dockerfile) |
| 2 | Servicio `api-test` con perfil `test`, sin puertos, con el socket de Docker, el CSV y el `.env` de solo lectura | Aceptado | Las e2e crean su PostgreSQL efímero con Testcontainers; las pruebas leen `../data` y `../.env` | [`docker-compose.yml`](../../docker-compose.yml) |
| 3 | `TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal` con `extra_hosts: host-gateway` | Aceptado | El gateway de `bridge` funciona en Linux pero no en Docker Desktop; así funciona en los dos | — |
| 4 | El contenedor de pruebas corre como root | Aceptado | El GID del grupo `docker` cambia en cada equipo; el socket ya da un control equivalente al de root y el contenedor es efímero | — |
| 5 | Alternativa: usuario `node` con `group_add` del GID del socket | Descartado | Había que ajustarla en cada equipo | — |
| 6 | Sección "Pruebas dentro de Docker" en el README, con la advertencia del socket y el caso rootless | Aceptado | Que el evaluador pueda correrlas | [`README.md`](../../README.md) |
| 7 | Sección "Documentación de la API (Swagger)": `/docs`, `/docs/json` y cómo autorizar con el token | Pedido por la persona | — | [`README.md`](../../README.md) |
| 8 | Dos commits aunque los dos tocan el README | Aceptado | Un commit por tema | — |

## Errores de la IA

- **Una afirmación inexacta en el borrador de Swagger:** decía que Swagger documenta los "roles". Al revisar `/docs/json`, solo aparece el 403 de las rutas de admin. Se corrigió antes de mostrarlo.

## Verificación

- `docker compose --profile test run --rm api-test`: **359/359 unitarias y 92/92 e2e** dentro del contenedor, en 48 s.
- `... api-test npm test`: 359/359.
- Al terminar no quedó ningún contenedor con la etiqueta `org.testcontainers=true`: Ryuk los limpió.
- La imagen de la API no trae `test/` y la API siguió `healthy`.
- **Swagger:**
  - `/docs` responde 200 con su CSP.
  - `/docs/json` trae las 11 operaciones con sus respuestas y los esquemas `bearer` y `refresh_token`.
- **No probado:** el caso de Docker rootless, porque el Docker del equipo corre con root. La nota del README sale del código de Testcontainers.

## Resultado

| Commit | Qué |
|---|---|
| `8db59a9` | `test(api): pruebas dentro de Docker con Testcontainers` |
| `5c2959e` | `docs: documentación Swagger en el README` |
