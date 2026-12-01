# Usar la página de citas de Google Calendar en la página web

Alternativa al calendario propio de la página. Google maneja los horarios, el máximo de citas por día, los correos de
confirmación y los recordatorios; la página solo la muestra incrustada. **No necesita Google Cloud, permisos ni claves.**

Se activa con UNA variable. Si está vacía, la página usa el calendario propio (el de los colores de la marca).

## Comparación honesta

| | Calendario propio (hoy) | Página de citas de Google |
|---|---|---|
| Diseño | Colores y letra de la marca, en español e inglés | Diseño blanco de Google; el idioma lo decide Google |
| Elegir llamada o Meet | La persona elige en cada cita | Una sola modalidad por página (Meet **o** llamada) |
| Teléfono del cliente | Obligatorio | Google pide nombre y correo; el teléfono solo si se agrega como pregunta extra (por confirmar si es gratis) |
| Máximo de citas por día | Hay que programarlo (fácil) | Ya viene: «Máximo de reservas por día» |
| Mantenimiento | Código propio y permiso de Google que revisar | Ninguno |
| Cancelar o cambiar la cita | Desde el calendario de ella | El cliente recibe enlace en el correo de Google |
| Foto y nombre que se ven | La de la página | La foto y el nombre de la cuenta de Google de ella |
| Cuenta gratis | Sí | Sí: una sola página de citas (más de una es de pago) |

## Pasos (los hace Mariamna en su Google Calendar, o tú con su sesión)

1. En calendar.google.com, botón **Crear → Programación de citas**.
2. **Título:** «Consulta con Mariamna Blanchard» (o el que ella prefiera).
3. **Duración:** 45 minutos.
4. **Disponibilidad:** lunes a viernes, de 10:00 a 18:00 (sin fines de semana).
5. **Ubicación / videoconferencia:** elige **Google Meet** (o «Llamada telefónica» si prefiere todas por teléfono).
6. **Ajustes de las citas reservadas:**
   - **Búfer** de 15 minutos antes o después de cada cita (el descanso).
   - **Máximo de reservas por día:** por ejemplo 5.
   - **Aviso mínimo:** por ejemplo 2 horas o 1 día.
   - **Hasta cuándo se puede reservar:** 3 meses.
7. **Formulario de reserva:** nombre y correo vienen siempre. En **«Agregar un elemento»** intenta agregar **Teléfono**
   (si Google lo ofrece en tu cuenta).
8. Pulsa **Guardar**.
9. **Compartir e insertar:** en la página de citas ya creada, **Opciones → Opciones para compartir → Insertar en el sitio
   web → Página de reservas en línea (inline)**. Copia **solo la dirección** que sale en `src="…"` o el código completo.

## Conectarla a la página

En tu Mac:

```bash
cd ~/Mara-pagina-web/web && open -e .env.local
```

Agrega (con tu dirección real, sin comillas) y guarda con Cmd+S:

```
NEXT_PUBLIC_GOOGLE_BOOKING_URL=https://calendar.google.com/calendar/appointments/schedules/...
```

Luego `npm run local` (se incrusta al compilar) y revisa «Agenda». `npm run doctor` confirma que la dirección es válida.

Para **volver al calendario propio**, deja esa variable vacía y reinicia.

## Consejos
- Pon la **foto de Mariamna** en su cuenta de Google (Cuenta de Google → Información personal → Foto): esa foto es la que sale arriba de la página de citas.
- La sección «Agenda» tiene fondo blanco para que la página de Google se vea limpia.
- Si Google cambia el formato de la dirección y el `doctor` la rechaza, mándame la dirección (no es un secreto: es pública).
