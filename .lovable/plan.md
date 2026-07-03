## Plan

Cambiaré el botón de emergencia para que deje de flotar encima del contenido y quede integrado en la barra superior.

### Cambios propuestos

1. **Quitar el botón SOS flotante actual**
   - Remover la píldora fija que está tapando elementos de la pantalla.
   - Evitar cualquier posición flotante sobre mapa, cards o navegación inferior.

2. **Agregar SOS en la barra superior**
   - Colocarlo como botón compacto en el header/topbar, alineado a la derecha.
   - Usar un estilo rojo de emergencia, con ícono y texto corto `SOS`.
   - Mantenerlo visible y fácil de tocar en móvil sin bloquear contenido.

3. **Respetar la estética actual de LIBRA**
   - Mantener la paleta azul/blanco existente y usar rojo solo como acento funcional de emergencia.
   - Botón de alto contraste, tamaño táctil adecuado y sin invadir otras vistas.

### Archivos a revisar/modificar

- `src/components/BottomNav.tsx` para retirar el SOS flotante actual.
- El componente de header/topbar usado en la vista cliente para insertar el botón SOS en la parte superior.

### Resultado esperado

El usuario verá el botón `SOS` arriba, dentro de la barra superior, sin que tape el mapa, botones de navegación, contenido o acciones principales.