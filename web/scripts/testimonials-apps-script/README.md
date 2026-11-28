# Comentarios: backend (Google Apps Script)

La sección de comentarios del sitio guarda los comentarios en la hoja
**"Comentarios - Página web Mara"** (cuenta moisesabib2018@gmail.com,
pestaña `Comentarios`: Fecha | Nombre | Comentario | Estado).

El formulario de la página no escribe en la hoja directamente: envía a la ruta
`/api/testimonials` del sitio, y esa ruta reenvía a esta web app de Apps Script.
La URL de la web app es secreta de servidor (`TESTIMONIALS_API_URL`); nunca va en
el código que ve el navegador.

## Despliegue (una sola vez)

1. Abrir https://script.google.com con la cuenta **moisesabib2018@gmail.com**.
2. **Nuevo proyecto** (o abrir el proyecto "Comentarios - Blanchard Group" si ya existe).
3. Sustituir el contenido de `Code.gs` por el archivo `Code.gs` de esta carpeta.
4. En el editor: **Configuración del proyecto (rueda) → Editor de manifiesto
   `appsscript.json`** y pegar el contenido de `appsscript.json` de esta carpeta.
5. **Implementar → Nueva implementación → Aplicación web**:
   - Ejecutar como: **Yo (moisesabib2018@gmail.com)**
   - Acceso: **Cualquier usuario**
   - Implementar y copiar la URL que termina en `/exec`.
6. Poner esa URL como variable de entorno del servidor **`TESTIMONIALS_API_URL`**
   en el hosting (y en `web/.env.local` para probar en local). Sin ella, el
   formulario muestra el aviso de "no disponible" y no finge enviar.

## Flujo de moderación

1. Un visitante envía su comentario → llega a la hoja con Estado **Pendiente**.
2. Moises abre la hoja y cambia el Estado a **Aprobado** (o lo deja en Pendiente /
   lo borra si no debe publicarse).
3. Solo los **Aprobado** aparecen en la página (la ruta `/api/testimonials` los
   sirve del más reciente al más antiguo).

## Notas

- El comentario se guarda tal como lo escribió la persona (normalmente en español).
  La página muestra ese mismo texto en español y en inglés: no se traduce.
- Límites: nombre 2–60 caracteres, comentario 10–1000. El servidor del sitio y
  este script validan lo mismo; el script es la última defensa.
- La web app de Apps Script siempre responde HTTP 200: los errores vienen en el
  cuerpo JSON (`{ "error": "invalid" }`). La ruta del sitio ya lo tiene en cuenta.
