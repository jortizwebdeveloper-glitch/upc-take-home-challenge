# Prueba técnica — Catálogo de Productos UPC · Análisis y plan

> **Nota:** esta es la versión del análisis inicial ([prompt 01](../prompts/01-analisis-propuesta.md)) con la estrategia de buenas prácticas ([prompt 02](../prompts/02-estrategia-buenas-practicas.md)). Las filas 4, 5, 6 y 11 de la tabla se revisan en el diseño técnico con el principio del [prompt 06](../prompts/06-principio-buenas-practicas.md). El modelo de datos, la carga y la arquitectura son borradores.

> Stack obligatorio: NestJS + Next.js + PostgreSQL. Entrega: **10:00 p. m. hora de El Salvador = 11:00 p. m. hora de Colombia**. Meta interna: entregar a las **10:30 p. m. (Colombia)**.
> Después: defensa de 30 a 45 min con un **cambio en vivo** sobre el código.

---

## 1. Lo esencial

| Criterio | Peso | Lectura |
|---|---|---|
| Funcionalidad obligatoria (carga, CRUD, login JWT, Front) | 30 % | HU-01 a HU-04 |
| Historial de commits | 15 % | Barato: commits pequeños desde el minuto 1 |
| Uso de IA documentado en `ia/` | 15 % | Barato: guardar prompts y decisiones mientras se trabaja |
| Calidad de código y arquitectura | 15 % | Módulos limpios, guards, DTOs |
| Validaciones y manejo de errores | 10 % | 400 / 401 / 403 / 404 / 409 bien puestos |
| README | 5 % | Probar desde un clon limpio |
| Extras HU-E1 a E3 | 10 % | E3 y E2 son baratos; E1 (Jest) al final |

**45 % de la nota no es código que funcione:** commits, `ia/` y README. Hay que cuidarlos desde el inicio, no al final.

Puertos: **API 3000, Front 3001**, Postgres 5432, Adminer 8080.

---

## 2. Decisión: buenas prácticas + README con las desviaciones

**No** se crean dos colecciones de rutas (enunciado vs. buenas prácticas): dejar expuesta la versión insegura mantiene la vulnerabilidad, se lee como indecisión y duplica el costo. Se implementa una sola solución con buenas prácticas y el README tiene una sección **"Desviaciones del enunciado"** con: requisito, riesgo, qué se implementó y **cómo cumplir el original si se exige** (útil para el cambio en vivo).

Clasificación:
- **A. Interfaz → alias que llaman al mismo servicio** (cuesta minutos, no deja nada inseguro).
- **B. Implementación → se elige una sola; se mitiga y se documenta.**
- **C. Solo Front / criterio explícito → se resuelve con la mejor práctica posible y se anota.**

| # | Requisito del PDF | Grupo | Riesgo | Qué se implementa |
|---|---|---|---|---|
| 1 | La API firma y valida con el secreto que envía el Front (`X-Jwt-Secret`, `NEXT_PUBLIC_JWT_SECRET`) | B | **Crítico:** el secreto queda en el bundle y cualquiera fabrica un token admin | Se recibe el header, se compara con `JWT_SECRET` del servidor (`timingSafeEqual`), 401 si no coincide. Se firma y valida siempre con el secreto del servidor. `algorithms: ['HS256']` fijo |
| 2 | Contraseñas legibles desde la BD | B | Contraseñas recuperables (OWASP A04) | `bcrypt` + `npm run user:reset-password` para soporte |
| 3 | `GET /auth/login?username=&password=` | A | Credenciales en URL → logs, historial, proxies | Se mantiene el GET (contrato) + `POST /auth/login`. No se registra el query string |
| 4 | Token sin expiración con el rol adentro | B | No se puede revocar ni bajar de rol | *(revisar: access + refresh token, prompt 06)* |
| 5 | 401 del login dice si el usuario no existe o la contraseña está mal | C (HU-03 c2) | Enumeración de usuarios | *(revisar con el principio del prompt 06)* |
| 6 | Errores inesperados con el detalle técnico completo | C (HU-02 c10) | Fuga de información | *(revisar: código de referencia + detalle en el registro del sistema, prompt 07)* |
| 7 | Eliminar con `GET /products/:id/delete` y token en el body | A | Contradicción (`fetch` no permite body en GET); un GET no debe cambiar estado | `DELETE /products/:id` con token en body (principal) + `GET /products/:id/delete` con token en `Authorization` (alias) |
| 8 | El Front envía DateAdded, AddedBy, UpdatedDate, ModifiedBy | C (HU-02 c7) | Auditoría falsificable | El Front los envía; el servidor los sobrescribe (fecha del servidor, usuario del token) |
| 9 | El Front baja el listado completo para verificar el UPC | C (HU-02 c5) | No escala, condición de carrera | Se hace como aviso de UX; la garantía es `UNIQUE` en BD → 409 (código `23505`) |
| 10 | UpcCode numérico | B | Pierde ceros a la izquierda; no cabe en `integer` | `bigint` + `CHECK` 0..999999999999; se responde como texto con `padStart(12, '0')` |
| 11 | Token en `localStorage` | C (HU-03 c4) | XSS | *(revisar con el principio del prompt 06)* |
| 12 | Todas las filas del CSV + UPC único + subcategoría de la categoría | B | Las reglas chocan si hay filas inválidas | Staging con todo tal cual + tablas normalizadas + reporte de rechazos (pendiente revisar CSV) |
| 13 | `.env` en el repo | C | Secretos en Git | Se cumple (valores locales); anotado |
| 14 | CORS desde cualquier origen | C | Bajo (no hay cookies) | Se cumple |
| 15 | Token en el body para crear, editar y eliminar | A (HU-02 c9) | Inconsistente; el token termina en logs de body | Se acepta en body **y** en `Authorization`. El guard lo extrae y lo borra del body antes de validar |

Plantilla para el README:

```markdown
## Supuestos y decisiones · Desviaciones del enunciado

| Requisito | Riesgo | Qué implementé | Cómo cumplir el original |
|---|---|---|---|
| Firmar con el secreto de `X-Jwt-Secret` | Cualquiera con el bundle fabrica un token admin | Se valida contra `JWT_SECRET` del servidor | Usar el header en `AuthService.sign()` / `verify()` |
```

---

## 3. Modelo de datos (borrador)

```sql
categories    (code varchar PK)
subcategories (category_code varchar FK → categories,
               code varchar,
               PRIMARY KEY (category_code, code))
products      (id serial PK,
               source_id int UNIQUE NULL,          -- Id del CSV
               upc_code bigint NOT NULL UNIQUE
                 CHECK (upc_code BETWEEN 0 AND 999999999999),
               upc_description text NOT NULL,
               category_code varchar NOT NULL,
               subcategory_code varchar NOT NULL,
               FOREIGN KEY (category_code, subcategory_code)
                 REFERENCES subcategories (category_code, code),
               date_added timestamptz NOT NULL,
               updated_date timestamptz NOT NULL,
               added_by varchar NOT NULL,
               modified_by varchar NOT NULL)
users         (id serial PK, username varchar UNIQUE, password_hash varchar,
               role varchar CHECK (role IN ('admin','manager')))
```

- La **FK compuesta** hace que "la SubCategoría pertenece a la Categoría" se cumpla en la base, no solo en el código.
- PK compuesta en subcategorías por si el mismo código de subcategoría aparece en dos categorías.
- Migraciones con el ORM (`synchronize: false`).

---

## 4. Carga inicial (borrador)

Comando: `npm run load` (y `POST /load` sin token, opcional).

1. Leer el CSV con `csv-parse` (BOM, comillas, comas dentro de la descripción).
2. Guardar todas las filas tal cual en `raw_products` (staging) → "no perder ningún registro".
3. Normalizar: `trim`, validar UPC de 12 dígitos, fechas ISO, campos obligatorios.
4. En una transacción: upsert de categorías, subcategorías y productos, usuarios con bcrypt.
5. Devolver resumen: `{ categories, subcategories, products, rejected: [{ row, reason }] }`.
6. Ejecutarla dos veces debe dar los mismos totales.

**Pendiente:** revisar `data/productos.csv` buscando UPC duplicados, UPC con menos de 12 dígitos, subcategorías repetidas en dos categorías, fechas con otro formato, espacios, filas vacías.

---

## 5. Arquitectura (borrador)

```
/
├── api/                 NestJS
│   └── src/ auth/ products/ catalog/ load/ health/ users/ common/(filters, guards, decorators)
├── web/                 Next.js (App Router)
│   └── app/ login/ products/ products/new/ products/[id]/ products/[id]/edit/
├── data/productos.csv
├── ia/ README.md · prompts/ · planes/
├── docker-compose.yml
├── .env
└── README.md
```

**API**
- `AuthGuard`: token de `Authorization: Bearer` o de `body.token`; valida `X-Jwt-Secret` contra el secreto del servidor. Los guards corren **antes** que los pipes: el guard borra `req.body.token` para que `ValidationPipe` con `whitelist` + `forbidNonWhitelisted` no lo rechace.
- `RolesGuard` + `@Roles('admin')`: 401 sin token o token inválido, 403 si es manager.
- `ValidationPipe` global; DTOs con `class-validator`; `ParseIntPipe` en `:id`.
- Filtro global de excepciones: 23505 → 409, 23503 → 400, resto → 500.
- Fechas siempre `YYYY-MM-DDTHH:mm:ssZ` (sin milisegundos).

**Front**
- Contexto de auth + cliente `api.ts` que agrega `X-Jwt-Secret`, `Authorization` o `token` en el body según el método.
- Manager: sin botones de crear, editar ni eliminar (y la API igual devuelve 403).
- E3: al cambiar la categoría, recargar subcategorías y limpiar la selección.

---

## 6. Defensa (cambio en vivo probable)

Agregar un campo al producto, un filtro o paginación en `GET /products`, cambiar un permiso por rol, una validación nueva, o "ahora hazlo como decía el enunciado" (por eso la columna "cómo cumplir el original"). Mantener el código simple y conocido.
