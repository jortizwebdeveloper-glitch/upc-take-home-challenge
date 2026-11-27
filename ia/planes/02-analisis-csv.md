# Análisis del CSV de origen y diseño del reporte de carga

> Archivo analizado: `data/productos.csv` (UTF-8, sin BOM, saltos de línea LF, 120 registros + encabezado).
> Perfilado con [`evidencias/analiza_csv.py`](../evidencias/analiza_csv.py). Salida en [`evidencias/analiza_csv.salida.txt`](../evidencias/analiza_csv.salida.txt).
> Las reglas que salieron de este análisis están en el Anexo A de [`00-concepto-negocio.md`](00-concepto-negocio.md).

---

## 1. Hallazgos

### Código UPC

| Línea | Id | Qué tiene | Qué pone a prueba |
|---|---|---|---|
| 24 | 102 | `010433218194`, válido y con cero adelante | Si se guarda como número, **pierde el cero** |
| 32 | 103 | `10433218194`, 11 dígitos | Excel se comió el cero. **Con el cero es exactamente el código del Id 102**, y el dígito verificador cuadra |
| 39 | 104 | `4.24E+11` | Notación científica de Excel; el código original no se puede recuperar |
| 45 | 105 | `32871O122691` | Letra **O** en lugar de un cero |
| 49 | 106 | `600133890832` | 12 dígitos, pero el **dígito verificador está mal** (debería terminar en 9) |
| 54 | 107 | ` 863794026546 ` | Espacios alrededor del código |

**Patrón:** de los 115 UPC con 12 dígitos, **114 tienen dígito verificador válido**. El archivo está armado con códigos reales; el Id 106 es una trampa a propósito.

### Duplicados e identificadores

| Línea | Id | Qué tiene | Qué pone a prueba |
|---|---|---|---|
| 17 | 2 | Copia **idéntica** de la línea 3 | Duplicado inofensivo |
| 11 | 101 | Mismo UPC que el Id 9, con **otra descripción y otras fechas** | Conflicto real |
| 96 | 50 | **Id repetido** (el 50 ya es otro producto), con UPC distinto y datos válidos | El Id del CSV no sirve como llave |

### Clasificación y campos obligatorios

| Línea | Id | Qué tiene |
|---|---|---|
| 62 | 108 | `lac` / `lac-yog` en minúsculas; sin normalizar, nace una categoría basura `lac` |
| 81 | 112 | Categoría `BEB` con subcategoría `LAC-LEC`, que pertenece a `LAC` (11 filas contra 1) |
| 76 | 111 | Sin descripción |
| 86 | 113 | Sin categoría |
| 91 | 114 | Sin subcategoría |

### Fechas y formato del archivo

| Línea | Id | Qué tiene | Qué pone a prueba |
|---|---|---|---|
| 101 | 115 | `2026-02-30`, fecha inexistente | `new Date()` de JavaScript la convierte **en silencio** en el 2 de marzo |
| 106 | 116 | `15/03/2026 10:00` | Otro formato y sin zona horaria |
| 111 | 117 | Modificado (enero) **antes** de dado de alta (junio) | Auditoría imposible |
| 116 | 118 | Coma sin comillas en la descripción → **10 columnas** | Un parser estricto **aborta toda la carga** por una fila |
| 67, 72 | 109, 110 | Comas y comillas dobles bien escapadas | Son **válidas**: el parser debe leerlas, no rechazarlas |

---

## 2. Resultado esperado de la carga

| Concepto | Cantidad |
|---|---|
| Filas leídas | 120 |
| **Cargadas** | **106** |
| Omitidas (duplicado idéntico) | 1 (línea 17) |
| Rechazadas | 13 (líneas 11, 32, 39, 45, 49, 76, 81, 86, 91, 101, 106, 111, 116) |
| Con advertencia (cargadas normalizadas) | 3 (Ids 107, 108 y 50) |
| Categorías | 5 (`BEB`, `LAC`, `LIM`, `PAN`, `SNK`) |
| Subcategorías | 17 |
| Usuarios iniciales | 2 |

**Conciliación:** 106 + 1 + 13 = 120. Al repetir la carga: nuevas 0, ya existían 106, omitidas 1, rechazadas 13.

Estas cifras son la **prueba de aceptación de la carga**: la implementación tiene que dar exactamente esto.

---

## 3. Diseño del reporte de carga

```json
{
  "resumen": {
    "filasLeidas": 120, "cargadas": 106, "omitidas": 1, "rechazadas": 13,
    "conAdvertencias": 3, "categorias": 5, "subcategorias": 17, "usuarios": 2
  },
  "rechazadas": [
    { "linea": 32, "idOrigen": "103", "upc": "10433218194",
      "errores": [{ "codigo": "UPC_FORMATO_INVALIDO",
        "mensaje": "Tiene 11 dígitos. Con un cero a la izquierda sería 010433218194, que ya existe (línea 24, Id 102)." }] }
  ],
  "omitidas": [
    { "linea": 17, "idOrigen": "2", "codigo": "DUPLICADO_IDENTICO",
      "mensaje": "Idéntica a la línea 3; no se pierde información." }
  ],
  "advertencias": [
    { "linea": 54, "idOrigen": "107", "codigo": "UPC_CON_ESPACIOS",
      "accion": "Se quitaron los espacios alrededor del código." }
  ]
}
```

**Criterios**
- **Número de línea del archivo** (el encabezado es la línea 1), para ir directo a la fila.
- **Código estable + mensaje en lenguaje humano.** El código sirve para filtrar y para las pruebas; el mensaje, para la persona.
- **Todos los errores de cada fila**, no solo el primero.
- **Tres resultados:** *cargada*, *omitida* (no requiere acción) y *rechazada* (requiere revisión del dueño).
- **Al repetir la carga**, el resumen distingue *nuevas* de *ya existían*.

### Catálogo de códigos

| Código | Tipo | Cuándo |
|---|---|---|
| `FILA_MAL_FORMADA` | Rechazo | La fila no tiene 9 columnas |
| `CAMPO_OBLIGATORIO` | Rechazo | Falta código, descripción, categoría o subcategoría (indica el campo) |
| `UPC_FORMATO_INVALIDO` | Rechazo | No son exactamente 12 dígitos (detalle: 11 dígitos con posible cero perdido, notación científica, caracteres no numéricos) |
| `UPC_DIGITO_VERIFICADOR` | Rechazo | El dígito verificador no corresponde |
| `UPC_DUPLICADO` | Rechazo | El código ya entró en una fila anterior con otros datos (indica la línea) |
| `SUBCATEGORIA_NO_PERTENECE` | Rechazo | La subcategoría pertenece a otra categoría |
| `FECHA_INVALIDA` | Rechazo | Fecha inexistente o fuera del formato `YYYY-MM-DDTHH:mm:ssZ` |
| `FECHAS_INCONSISTENTES` | Rechazo | La modificación es anterior al alta |
| `DUPLICADO_IDENTICO` | Omisión | Fila idéntica a una ya cargada |
| `UPC_CON_ESPACIOS` | Advertencia | Se quitaron espacios del código |
| `CODIGO_EN_MINUSCULAS` | Advertencia | Se pasaron a mayúsculas los códigos de categoría o subcategoría |
| `ID_ORIGEN_REPETIDO` | Advertencia | El Id del archivo ya apareció en otra fila |

---

## 4. Trampas para la implementación

Puntos donde el código generado (por una persona o por una IA) suele fallar:

- **Parser:** debe aceptar filas con distinta cantidad de columnas y reportarlas, sin abortar toda la carga; y respetar comillas y comillas escapadas.
- **Fechas:** validar el formato con una expresión exacta y comprobar que la fecha existe (que al convertirla y volver a texto quede igual). `new Date('2026-02-30T10:00:00Z')` no falla.
- **UPC:** validar el texto **antes** de convertir a número. Nunca `Number()` o `parseInt()` primero.
- **Orden de validación:** el duplicado se evalúa solo entre filas válidas; una fila inválida no "ocupa" un código.
- **Categorías:** las filas rechazadas no crean categorías ni subcategorías.
- **Llave:** el Id del CSV no es único; la llave del negocio es el UPC.
