# Catálogo: categorías

**Card:** JOS-42. **Estado:** implementado con pruebas automatizadas; revisión
visual completada (VIS-03, JOS-64).

## 1. Objetivo

Una **categoría** agrupa equipos del mismo tipo, como excavadoras o
compactadoras (`CONTEXT.md`). Todo el personal consulta las categorías; solo el
admin las crea, las renombra y las elimina (caso de uso «Definir categorías y
tarifas» de `docs/arquitectura/uml.md`).

La **tarifa diaria** se guarda en cada equipo (`equipos.tarifa_diaria`) y solo
el admin la cambia; los equipos están en [equipos.md](equipos.md) (JOS-44).

## 2. Reglas

- El nombre es obligatorio, de 60 caracteres como máximo sin contar los espacios
  externos, y único sin distinguir mayúsculas (índice `categorias_nombre_unico`).
  Se guarda sin los espacios externos.
- Las reglas del formulario están en
  [shared/src/catalogo.ts](../shared/src/catalogo.ts) (`categoriaSchema`). El
  formulario las aplica con `zodResolver` y la API, con `validar()` (ADR 0002).
- Una categoría con equipos no se elimina: la clave foránea
  `equipos.categoria_id` es `ON DELETE RESTRICT` y la API responde 409. La vista
  solo ofrece «Eliminar» a las categorías sin equipos. Los equipos no se borran,
  se dan de baja (ADR 0012).

## 3. API

Todas las rutas exigen sesión (401 `NO_AUTENTICADO`). Las de escritura son
solo para el admin (403 `ACCESO_DENEGADO`).

| Método y ruta                | Quién    | Respuesta                                                                               |
| ---------------------------- | -------- | --------------------------------------------------------------------------------------- |
| `GET /api/categorias`        | Personal | 200 con `[{ id, nombre, equipos }]`, ordenada por nombre. `equipos` es cuántos agrupa.  |
| `POST /api/categorias`       | Admin    | 201 con la categoría. 400 `VALIDACION` o 409 `CATEGORIA_REPETIDA`, con `campos.nombre`. |
| `PATCH /api/categorias/:id`  | Admin    | 200 con la categoría renombrada. 400, 409 `CATEGORIA_REPETIDA` o 404 `NO_ENCONTRADO`.   |
| `DELETE /api/categorias/:id` | Admin    | 204. 409 `CATEGORIA_CON_EQUIPOS` si tiene equipos, o 404 `NO_ENCONTRADO`.               |

La lista no se pagina, a diferencia de la convención de ADR 0011: las
categorías son pocas y el formulario de equipos necesita la lista completa para
elegir una.

## 4. Frontend

- La ruta `/equipos/categorias` es hija de la ruta raíz del personal. Su loader
  pide la lista y su action crea (POST), renombra (PATCH) o elimina (DELETE)
  según el método del envío (ADR 0007).
- La lista de equipos enlaza a «Categorías», y el enlace Equipos de la
  navegación queda marcado como actual en la vista.
- Un empleado ve la tabla con el nombre y los equipos de cada categoría, sin
  controles de edición.
- El admin ve además «Nueva categoría», y en cada fila «Renombrar» y, si no
  tiene equipos, «Eliminar», que pide confirmación. Los nombres accesibles de
  los botones incluyen la categoría, como «Renombrar Excavadoras».
- Los errores del formulario, locales o de la API, aparecen junto al campo
  «Nombre» con `aria-describedby`. Al guardar o cancelar, el foco vuelve al
  botón que abrió el formulario.
- Los estilos están en `features/catalogo/catalogo.css`, acotados a
  `.categorias`.

## 5. Casos de prueba

Automatizados en
[CategoriasPage.test.tsx](../frontend/src/features/catalogo/CategoriasPage.test.tsx),
[routes.test.ts](../backend/src/modules/catalogo/routes.test.ts) y
[catalogo.test.ts](../shared/src/catalogo.test.ts).

| ID     | Acción o condición                                     | Resultado observable                                                                                  |
| ------ | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| CAT-01 | Un empleado abre `/equipos/categorias`.                | Tabla con nombre y equipos, ordenada por nombre, sin «Nueva categoría», «Renombrar» ni «Eliminar».    |
| CAT-02 | No hay categorías.                                     | Aviso «Aún no hay categorías.» en lugar de la tabla.                                                  |
| CAT-03 | Usar el enlace «Categorías» de la página de Equipos.   | Se abre la vista y el enlace Equipos queda marcado como actual.                                       |
| CAT-04 | El admin crea una categoría.                           | Aparece en la lista, se anuncia «Se creó la categoría «…».» y el foco vuelve al botón.                |
| CAT-05 | Crear con el nombre vacío.                             | Error junto al campo, sin petición a la API.                                                          |
| CAT-06 | Crear con un nombre repetido.                          | La API responde 409 y su error aparece junto al campo, que conserva lo escrito.                       |
| CAT-07 | Pulsar «Cancelar».                                     | Se cierra el formulario sin guardar y el foco vuelve a «Nueva categoría».                             |
| CAT-08 | El admin renombra una categoría desde su fila.         | La fila muestra el nombre nuevo y el foco vuelve a su «Renombrar».                                    |
| CAT-09 | Renombrar con un nombre repetido.                      | Error de la API junto al campo.                                                                       |
| CAT-10 | El admin elimina y confirma una categoría sin equipos. | Desaparece de la lista. Una categoría con equipos no muestra «Eliminar».                              |
| CAT-11 | La API rechaza la eliminación.                         | El aviso aparece en la fila.                                                                          |
| CAT-12 | Recorrer la vista con Tab.                             | El foco llega a la región «Lista de categorías», que contiene la tabla y se desplaza con las flechas. |

La API se prueba contra PostgreSQL real: listar con sesión de empleado, crear,
renombrar y eliminar como admin, 409 por nombre repetido sin distinguir
mayúsculas, 409 al eliminar una categoría con equipos, 404 con un id inexistente
y 403 para un empleado en cada ruta de escritura.

### Revisión visual

| ID     | Comprobación                                         | Resultado esperado                                                                                                                         |
| ------ | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| VIS-03 | Revisar la vista como admin en escritorio y a 320px. | Tabla legible con desplazamiento horizontal si hace falta, formularios en columna en móvil, foco visible y errores en rojo junto al campo. |

**Estado de VIS-03:** completado (JOS-64), en Chrome a 1440, 375 y 320 px. Las
celdas usaban `overflow-wrap: anywhere`, que encogía la tabla hasta partir los
botones letra a letra; con `break-word` la tabla conserva las palabras y se
desplaza dentro de la región «Lista de categorías» (CAT-12).
