# 06 · Usuarios con puertos de repositorio y comando para restablecer contraseña

> Bloque B, commit 7. Herramienta: Claude Code (Claude Opus 5.5) en VS Code.
> La persona definió el método y tomó las decisiones. La IA propuso, ejecutó y verificó.

## Prompts de la persona

1. > muestrame primero un checklist para ver el estado actual de los bloques
2. Con una imagen adjunta (tabla de usuarios: `admin@prueba.local` / `Admin123!` / admin y `manager@prueba.local` / `Manager123!` / manager):
   > los pendientes ya hice el 2  y 3 el 1 no tiene relevancia vamos con el bloque B, te adjunto una imagen con los suarios que se deben registrar
3. > si todo esta correcto
4. > aporbado
5. > abro parentesis para el paso 2 hay que hacer la capa y puertos de repositorio para desacoplar el orm ya que estamos haciendo uso de clean architecture, la logica la veo bien sino que lo que es de la db solo en respositorios
6. Respuesta escrita a la pregunta sobre el alcance del desacople:
   > solo puerto el tema de la entidad es deliberada
7. > aprobado
8. > si aprobado
9. > realizalos

## Método

Paso a paso: entidad y migración, servicio y reglas, puertos y adaptadores (agregado por la persona a mitad del commit) y comando. En cada paso, la IA presentó el diseño, esperó la aprobación, escribió el código y mostró el resultado.

## Preguntas de la IA y respuestas de la persona

| Pregunta | Respuesta de la persona |
|---|---|
| Según el plan, los usuarios iniciales los crea la carga (commit 14). ¿Comando aparte ahora o como el plan? | Como el plan: las credenciales de la imagen entran al `.env` en el commit 14 |
| ¿Cómo recibe la contraseña `reset-password`? | Pedida de forma oculta, dos veces |
| ¿Qué regla de contraseña? | De 8 caracteres a 72 bytes, sin reglas de composición |
| ¿Hasta dónde se desacopla el ORM? | Solo el puerto; la entidad como modelo de TypeORM es deliberada |
| ¿El hash de contraseñas también va como puerto? | Sí |
| ¿El patrón se aplica a todos los módulos con base de datos? | Sí |

## Qué propuso la IA y qué se decidió

| # | Propuesta de la IA | Decisión | Por qué | Resultado |
|---|---|---|---|---|
| 1 | Tabla `users` con restricciones nombradas: `uq_users_username`, `ck_users_username_normalized` (minúsculas, sin espacios, no vacío) y `ck_users_role`; `id` con `IDENTITY ALWAYS` | Aceptado | Principio 1: la base garantiza que no existan `Admin@…` y `admin@…` como dos usuarios | [`user.entity.ts`](../../api/src/modules/users/user.entity.ts), [migración](../../api/src/core/database/migrations/1795822318041-CreateUsers.ts) |
| 2 | Generar la migración contra la base del compose, revisarla a mano y probar `run`, `revert`, `run` y `generate --check` | Aceptado | La migración es lo único que crea el esquema (`synchronize: false`) | Sin diferencias entre entidades y base |
| 3 | `resetDatabase()`: `TRUNCATE … RESTART IDENTITY CASCADE` de las tablas que salen de los metadatos de TypeORM | Aceptado | Era la limpieza entre pruebas pendiente desde el commit 4; cada tabla nueva queda incluida sola | [`reset-database.ts`](../../api/test/utils/reset-database.ts) |
| 4 | Reglas puras: `normalizeUsername` y `validateNewPassword` (8 caracteres reales, 72 bytes UTF-8 medidos con `TextEncoder`) | Aceptado | bcrypt ignora en silencio lo que pasa de 72 bytes | [`password.rules.ts`](../../api/src/modules/users/domain/password.rules.ts) |
| 5 | bcrypt con costo 12 | Aceptado | Unos 230 ms por hash con `bcryptjs`, aceptable para un login | — |
| 6 | `ensureUser` idempotente que **no pisa** la contraseña de un usuario existente | Aceptado | Si soporte restableció una contraseña, volver a correr la carga no debe revertirla | [`users.service.ts`](../../api/src/modules/users/users.service.ts) |
| 7 | El servicio con `Repository` de TypeORM inyectado | **Modificado por la persona** | La persona pidió puertos de repositorio para desacoplar el ORM, como pide la Clean Architecture | Ajuste **B-06** |
| 8 | Puertos como clases abstractas en `domain/` y adaptadores en `infrastructure/`; el hash también como puerto; aplicar a todos los módulos | Aceptado | Las clases abstractas sirven de token de inyección sin importar Nest. El servicio se prueba sin base | [`users.repository.ts`](../../api/src/modules/users/domain/users.repository.ts), [`infrastructure/`](../../api/src/modules/users/infrastructure/), [`users.service.spec.ts`](../../api/src/modules/users/users.service.spec.ts) |
| 9 | Modelo propio de dominio separado de la entidad de TypeORM | **Descartado por la persona** | La entidad como modelo de TypeORM es una decisión deliberada (§3) | — |
| 10 | `reset-password`: `CliModule` reducido, `createApplicationContext` con `abortOnError: false`, contraseña oculta dos veces, dos líneas si no hay terminal, códigos de salida 0/1/2 | Aceptado | La contraseña nunca pasa por argumentos: no queda en el historial ni en la lista de procesos | [`reset-password.ts`](../../api/src/commands/reset-password.ts) |
| 11 | `applyKeystroke` como función pura para la lectura oculta | Aceptado | La parte de terminal queda mínima; la lógica de teclas se prueba sin terminal | [`hidden-input.ts`](../../api/src/commands/hidden-input.ts) |
| 12 | En el commit 9, `resetPassword` también revoca las sesiones abiertas del usuario | Aceptado | La tabla de refresh tokens todavía no existe | Pendiente en el commit 9 |

## Hallazgos de la implementación

- **El 5432 quedó libre** (la persona detuvo el otro contenedor) y la base del compose se usó para generar la migración.
- **`api/README.md`:** la persona lo borró. El borrado quedó fuera de los commits de la IA.
- **`script` no está instalado en el equipo.** La prueba de la lectura oculta en una terminal real se hizo con el módulo `pty` de Python, con un usuario temporal que se borró al terminar.

## Errores de la IA

- **En la entrada 05 escribió un hash que había supuesto** (`ce0e2c5`) para el commit de CLAUDE.md. El real era `aab698e`. Lo corrigió antes de hacer el commit y desde entonces verifica los hashes con `git cat-file` antes de registrarlos. La entrada 05 decía que no hubo errores; este registro lo corrige.
- **`ensureUser` respondía `'created'` cuando el usuario ya existía.** Con `INSERT … ON CONFLICT DO NOTHING`, TypeORM igual llena `identifiers`. Lo atrapó la prueba e2e y se corrigió leyendo las filas de `RETURNING id`.
- **La primera versión de la prueba de restricciones leía mal los `CHECK`:** usaba `readConstraintViolation`, que solo reconoce `23505` y `23503`. Se reescribió para leer el código y la restricción directamente del error de Postgres.
- **Al dejar fuera del stage el borrado de `api/README.md`** usó `git reset` sin `--`, y git no lo aceptó. Lo repitió con `--`.

## Verificación

- `npm run typecheck`, `npm run lint`, `npm test` (132/132) y `npm run test:e2e` (37/37) en verde.
- **Migración:** `run`, `revert` y `run` contra la base del compose; `generate --check` sin diferencias.
- **E2e en el Postgres efímero:**
  - Las tres restricciones de `users` y la limpieza entre pruebas.
  - El servicio con los adaptadores reales.
  - El comando `reset-password` lanzado como proceso: caso feliz, confirmación distinta, contraseña corta, usuario inexistente, entrada que se corta antes de la confirmación y argumentos incorrectos. La contraseña nunca aparece en la salida.
- **Terminal real (pty):** no repite lo que se escribe, el borrado funciona, la contraseña nueva verifica y la anterior no.
- **Límites de capas:** fuera de `infrastructure/`, la entidad y el módulo, nada en `users` importa `typeorm`, `@nestjs/typeorm` ni `bcryptjs`, y `domain/` no importa `@nestjs`.
- `npm audit --omit=dev`: 0 vulnerabilidades.

## Resultado

| Commit | Qué |
|---|---|
| `3489c5c` | `feat(api): usuarios con puertos de repositorio y comando para restablecer contraseña` |
| `17b782f` | `docs: puertos y adaptadores en la arquitectura y el plan de commits` |

Ajuste del Anexo B registrado en [`03-diseno-backend.md`](../planes/03-diseno-backend.md): **B-06** (puertos y adaptadores).
