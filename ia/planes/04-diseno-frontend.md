# 04 · Diseño técnico del Front (Next.js)

> Prueba técnica: Catálogo de Productos UPC.
> El Front consume la API diseñada en [`03-diseno-backend.md`](03-diseno-backend.md). La seguridad la pone la API; el Front guía al usuario (principio 2).

---

## 1. Lo que necesita el Front

| # | Necesidad | Qué tiene que cumplir | Origen |
|---|---|---|---|
| F-01 | Base | Next.js + TypeScript estricto, Node 22.22, npm, puerto 3001 | Enunciado |
| F-02 | Imagen de Docker | Varias etapas, `output: 'standalone'`, usuario sin privilegios | Principio 5 |
| F-03 | Login | `POST /auth/login`; muestra el mensaje único | HU-03, B-01 |
| F-04 | Sesión | Token nunca en `localStorage`; renovación silenciosa; logout que revoca | RN-13, §6 del backend |
| F-05 | Rutas protegidas | Sin sesión → `/login`. Guía al usuario; la seguridad está en la API | Principio 2 |
| F-06 | Listado | Tabla con **todos** los productos; acciones según el rol | HU-02, HU-04 |
| F-07 | Detalle | Panel con la auditoría: quién y cuándo dio de alta y modificó | HU-02, RN-15 |
| F-08 | Formulario | Panel único para alta y edición | HU-02 |
| F-09 | Eliminar | Confirmación; después actualiza el listado y avisa | HU-02, RN-16 |
| F-10 | Validación en el cliente | UPC de 12 dígitos con dígito verificador, obligatorios | RN-01, RN-03, A-01 |
| F-11 | Selects dependientes | La categoría filtra las subcategorías y limpia la elegida | HU-E3, RN-05 |
| F-12 | Aviso de UPC repetido | Contra el listado, solo como aviso; la garantía es el 409 | Análisis inicial |
| F-13 | Errores de la API por campo | 400 y 409 en su campo, **sin borrar lo escrito** | RN-18 |
| F-14 | Error inesperado | Mensaje claro + código de referencia | RN-18 |
| F-15 | Manager | Sin botones de modificar; `new` y `edit` lo redirigen | HU-04, RN-11 |
| F-16 | Avisos | Confirmación visible de cada operación | 00 §4 |

---

## 2. Stack

| Pieza | Elección | Motivo |
|---|---|---|
| Framework | **Next.js 16.4** (último parche), App Router | Línea vigente; Next ha tenido vulnerabilidades críticas, así que va el parche más reciente |
| Entorno | **Node 22.22 LTS** (`.nvmrc` y `engines`), npm, TypeScript estricto | Decisión de la persona; Next 16 exige Node 20.9 o superior. npm como en la API (CLAUDE.md) |
| Estilos | **Tailwind CSS v4** (configuración en el CSS con `@theme`) | Decisión de la persona |
| Formularios | Estado simple de React + `validate()` que devuelve errores por campo | Son 4 campos; los errores de la API se pegan sobre el mismo objeto |
| Docker | `node:22-alpine`, varias etapas, `output: 'standalone'` | Igual que la API |

**Para Claude Code (Next 16):**
- `params` es asíncrono: `const { id } = await params`.
- `middleware.ts` ahora es `proxy.ts` (solo aplica si se elige BFF).
- `next dev` mantiene en `AGENTS.md` un enlace a la documentación de la versión instalada: consultarla antes de usar una API de Next.

---

## 3. Estilo *(definido por la persona)*

Sobrio y suave, solo modo light, color principal `sky`.

| Elemento | Clases |
|---|---|
| Principal | `sky-600`, hover `sky-700`, selección `sky-50`, foco `ring-sky-500` |
| Neutros | Texto `slate-700`, secundario `slate-500`, bordes `slate-200`, fondo `slate-50` |
| Bordes | `rounded` en controles, `rounded-md` en panel y tarjetas |
| Error | Texto `red-600`, fondo `red-50` |
| Modo | `color-scheme: light`, sin variantes `dark:` |

---

## 4. Pantallas

**2 pantallas** (login y catálogo) + **un panel controlado por la URL** *(propuesto por la persona)*.

| Ruta | Muestra | Admin | Manager |
|---|---|---|---|
| `/` | Redirige a `/products` o `/login` | — | — |
| `/login` | Login | ✅ | ✅ |
| `/products` | Tabla sin panel | ✅ con acciones | ✅ solo lectura |
| `/products/[id]` | Tabla + panel de detalle | ✅ | ✅ |
| `/products/new` | Tabla + panel de alta | ✅ | ❌ → `/products` |
| `/products/[id]/edit` | Tabla + panel de edición | ✅ | ❌ → `/products` |

- La tabla vive en `products/layout.tsx`: **no se vuelve a renderizar** al abrir o cambiar el panel, que es el `{children}`.
- Enlaces directos y recarga funcionan; el botón Atrás cierra el panel; la X navega a `/products`.
- `new` es ruta fija, así que Next la resuelve antes que `[id]`.
- Guardar → cierra el panel, refresca la tabla y avisa. Eliminar → confirmación, desde la fila o el detalle.
- `id` inexistente → `notFound()` en el panel; la tabla se mantiene.

---

## 5. Scaffolding

```
web/
├── src/
│   ├── app/
│   │   ├── layout.tsx               fuente, fondo, Toaster
│   │   ├── globals.css              @import "tailwindcss" + @theme
│   │   ├── page.tsx                 redirect
│   │   ├── login/page.tsx
│   │   └── products/
│   │       ├── layout.tsx           guard de sesión + tabla + {children}
│   │       ├── page.tsx             null
│   │       ├── new/page.tsx
│   │       └── [id]/
│   │           ├── page.tsx
│   │           └── edit/page.tsx
│   ├── components/ui/               Button, Input, Select, Panel, ConfirmDialog, Toast
│   ├── features/
│   │   ├── auth/                    LoginForm, useSession
│   │   └── products/
│   │       ├── ProductTable.tsx
│   │       ├── ProductDetail.tsx
│   │       ├── ProductForm.tsx      alta y edición, selects dependientes
│   │       ├── product.rules.ts     validate() + dígito verificador (copia de la regla de la API)
│   │       └── products.api.ts      llamadas tipadas a /products y /categories
│   └── lib/
│       ├── http.ts                  cliente único: URL base, Authorization, formato de error, renovación ante 401
│       ├── session.ts               se implementa según la decisión del token (§6)
│       └── format.ts                fechas para mostrar
├── Dockerfile
├── .dockerignore
├── .nvmrc
└── next.config.ts                   output: 'standalone'
```

**Reglas:**
- Las pantallas solo llaman a `features/*/…api.ts`; esos módulos solo usan `lib/http.ts`. Así la decisión del token solo toca `lib/`.
- Los componentes de `components/ui/` no saben nada de productos.
- La regla del UPC está duplicada a propósito (proyectos independientes). Si cambia en la API, cambia aquí.

---

## 6. Dónde vive el token *(decidido)*

**Memoria** *(decisión de la persona)*: access token en la memoria del navegador, refresh en la cookie `httpOnly` de la API, `credentials: 'include'`, CORS con la lista de orígenes y `NEXT_PUBLIC_API_URL` como argumento de *build*. No toca la API. Un solo refresh en curso a la vez, para no disparar la detección de reutilización.

Descartado: **BFF** (Next guarda los tokens en sus cookies y usa `proxy.ts`), por tiempo.

`cacheComponents` queda desactivado: las pantallas dependen de la sesión del navegador y no usan caché del servidor.

---

## 7. Plan de commits del Front

Reducido a 4 por tiempo *(decisión de la persona)*, con un solo registro de IA al final:

1. `chore(web): base del Front y componentes de la interfaz`
2. `feat(web): cliente HTTP, sesión, login y protección de rutas`
3. `feat(web): catálogo con tabla, panel por URL, detalle, alta, edición y eliminación`
4. `build(web): Dockerfile, servicio en el compose y pasos en el README`

---

## Estado del punto 04

Diseño del Front cerrado e implementado.