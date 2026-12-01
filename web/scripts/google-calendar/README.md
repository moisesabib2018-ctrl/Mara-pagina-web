# Conectar la agenda de la página con el Google Calendar de la asesora

Con esto, quien reserve una cita en la página:

1. ve **solo los horarios libres** de Mariamna (su horario de atención —lunes a viernes, 10:00 a 18:00— menos lo que ya
   tenga ocupado en su calendario),
2. al confirmar, la cita **se crea sola en su Google Calendar** (nombre, teléfono, modalidad; con enlace de Google Meet si
   eligió videollamada) y Google invita a la persona si dio su correo,
3. si el correo del formulario de contacto está activo (`CONTACT_EMAIL_*`), a Mariamna también le llega **un correo con el
   resumen**.

Cuenta que se usa: **blanchardgllc@gmail.com** (es una cuenta de Gmail normal: el permiso se da con OAuth).

> Mientras no esté conectada, la agenda sigue en **vista previa** (horarios de ejemplo, no crea nada, con aviso visible).
> Los nombres de los menús de Google Cloud cambian de vez en cuando; si algo no se llama igual, busca el equivalente.

## Si Mariamna no puede ayudar: SIN pedirle su contraseña
**Nunca hace falta su contraseña** (ni la clave de su correo). Si ella solo puede hacer una cosa de 2 minutos, que sea esta:

1. **Mariamna comparte su calendario con tu cuenta de Google** (desde su celular o computadora, en Google Calendar):
   *Configuración → su calendario → Compartir con personas o grupos específicos → Agregar personas → tu correo de Google →
   permiso **«Hacer cambios en eventos»** → Enviar.* Tú aceptas la invitación desde tu correo.
2. **Tú haces todo lo demás con TU cuenta** (pasos 1 a 4 de abajo: proyecto de Google Cloud, Calendar API, pantalla de
   consentimiento publicada e ID de cliente).
3. En el paso 5, inicia sesión con **tu** cuenta: `npm run google:auth -- --cuenta tu-correo@gmail.com`.
4. En `web/.env.local` agrega la agenda de ella como destino:

   ```
   GOOGLE_CALENDAR_ID=blanchardgllc@gmail.com
   ```

5. `npm run doctor` debe decir «Agenda REAL conectada (blanchardgllc@gmail.com)». Las citas aparecen en el calendario de
   ella y los horarios ocupados se leen del suyo.

Qué cuidar con este método:
- Si ella deja de compartir el calendario, la agenda deja de funcionar (vuelve el aviso de error al reservar).
- Hay que **verificar en la primera prueba** que el enlace de Google Meet se crea y que la invitación sale bien. Si algo de
  Meet no funcionara así, el plan B es que ella dé el permiso una sola vez con su propia cuenta (paso 5 normal, sin
  contraseñas compartidas: ella escribe su clave ella misma en la ventana de Google).
- Para el correo-resumen a ella (Resend) hace falta además un dominio verificado o su cuenta de Resend; es independiente de
  este paso.

**Por qué no compartir la contraseña:** es su correo de negocio (puede tener datos de clientes y trámites de impuestos y
seguros), Google pide verificación en dos pasos y bloquearía el acceso desde otra computadora, y quien tenga la clave puede
leer, borrar o cambiar todo. Compartir el calendario da exactamente el acceso que la página necesita y ella puede quitarlo
cuando quiera.

## Pasos (una sola vez, ~20 minutos, con Mariamna presente en el paso 5)

### 1. Crear el proyecto en Google Cloud
1. Entra a <https://console.cloud.google.com> con **blanchardgllc@gmail.com** y acepta los términos si los pide.
2. Arriba, selector de proyectos → **Proyecto nuevo** → nombre: `Blanchard Web` → Crear. Selecciónalo.

### 2. Habilitar la API de Calendar
1. Menú **APIs y servicios → Biblioteca**.
2. Busca **Google Calendar API** → **Habilitar**.

### 3. Pantalla de consentimiento (y publicarla)
1. Menú **APIs y servicios → Pantalla de consentimiento de OAuth** (o «Google Auth Platform»).
2. Tipo de usuario: **Externo**. Nombre de la app: `Blanchard Group - Citas`. Correo de asistencia y de contacto: blanchardgllc@gmail.com.
3. En **usuarios de prueba** agrega `blanchardgllc@gmail.com`.
4. **MUY IMPORTANTE — publicar la app** (botón «Publicar aplicación» / «Pasar a producción»). Si se queda en modo
   *Prueba*, Google **borra el permiso a los 7 días** y las citas dejarían de funcionar. Publicada, no caduca.
   Al dar el permiso verás el aviso «Google no ha verificado esta aplicación»: es normal para uso propio. Pulsa
   **Configuración avanzada → Ir a Blanchard Group - Citas (no seguro)** y continúa.

### 4. Crear las credenciales
1. Menú **APIs y servicios → Credenciales → Crear credenciales → ID de cliente de OAuth**.
2. Tipo de aplicación: **Aplicación de escritorio**. Nombre: `Página web`. Crear.
3. Google muestra un **ID de cliente** y un **secreto**. Pégalos en `web/.env.local` (en tu Mac, **nunca en el chat ni en
   GitHub**):

   ```
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   ```

### 5. Dar el permiso (lo hace Mariamna, o tú con ella al lado)
En la Terminal, dentro de la carpeta `web`:

```bash
npm run google:auth
```

Se abre el navegador. Iniciar sesión con **blanchardgllc@gmail.com**, aceptar los dos permisos (crear eventos en su
calendario y ver cuándo está ocupada) y listo. El comando guarda el acceso en `.env.local` **sin mostrarlo**.

### 6. Comprobar y probar
```bash
npm run doctor
```
Debe decir **✅ Agenda REAL conectada**. Luego `npm run local` y reserva una cita de prueba: debe aparecer en el calendario
(y se puede borrar desde Google Calendar).

## Probar sin tocar su agenda real
Crea un calendario aparte («Citas web (prueba)») → *Configuración y uso compartido → Integrar el calendario → ID del
calendario* y pégalo como `GOOGLE_CALENDAR_ID=...` en `.env.local`. **Ojo:** con esa variable puesta, los horarios ocupados
se leen SOLO de ese calendario. Para producción, bórrala (queda la agenda principal).

## Cómo bloquea horarios Mariamna
Todo desde su Google Calendar, sin tocar la página:

- Un evento **ocupado** (el normal) en cualquier agenda de la cuenta bloquea esas horas.
- Un evento de **todo el día** bloquea el día completo (vacaciones, feriados).
- Un evento marcado como **«Libre/Disponible»** NO bloquea.
- Almuerzo u otras pausas: crear un evento recurrente «Almuerzo» y listo.
- Cambiar el **horario de atención** (hoy lun–vie 10:00–18:00) se hace en `siteConfig.hours` (`src/config/site.ts`).

## Qué protege el sistema
- Antes de crear la cita se **vuelve a revisar** que la hora siga libre; si otra persona la tomó, avisa y pide elegir otra.
- Aviso mínimo de 2 horas, hasta 3 meses adelante, consultas de 45 min (el descanso de 15 es interno).
- Límite de 5 reservas por persona cada 10 minutos, campo trampa para robots y validación en servidor.
- Los registros del servidor nunca llevan nombre, teléfono ni correo.

## Apagarla o resolver problemas
- **Apagar:** `BOOKING_ENABLED=false` en `.env.local` (vuelve a la vista previa).
- **`invalid_grant`:** el permiso venció o se revocó (típico si la app quedó en modo Prueba). Publícala (paso 3) y repite
  `npm run google:auth`.
- **`invalid_client`:** el ID o el secreto no coinciden con los de Google Cloud (paso 4).
- **403 / `accessNotConfigured`:** falta habilitar la Calendar API (paso 2).
- **`access_denied` al dar el permiso:** la cuenta no está en «usuarios de prueba» (paso 3) o se canceló.
- **`redirect_uri_mismatch`:** el ID de cliente no es de tipo «Aplicación de escritorio» (paso 4).
- Cualquier otra cosa: `npm run doctor` muestra el motivo exacto, sin imprimir claves.

## Al publicar el sitio (hosting)
Pegar `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y `GOOGLE_REFRESH_TOKEN` en las variables de entorno del hosting
(se leen en ejecución; no hace falta recompilar). Nunca subirlas a GitHub.
