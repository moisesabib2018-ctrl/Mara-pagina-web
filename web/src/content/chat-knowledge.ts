/**
 * BASE DE CONOCIMIENTO EDITABLE DEL CHATBOT.
 *
 * Lo que escribas aquí se suma a lo que el asistente ya sabe del sitio (servicios, pasos, documentos, preguntas
 * frecuentes, ubicación y contacto). Se edita como texto normal; no hace falta saber programar:
 *   1. Escribe SOLO dentro de las comillas inclinadas (`) de abajo. No uses ese símbolo dentro del texto.
 *   2. Usa "## Título" para cada tema y debajo el contenido (puede ser en español; el asistente responde en el idioma de la persona).
 *   3. Escribe solo información VERDADERA y aprobada por la asesora: el asistente la repetirá a los clientes.
 *      Sin precios ni garantías, salvo que la asesora lo autorice. Nada de datos personales de clientes.
 *   4. Las líneas que contengan [PENDIENTE] y los comentarios <!-- así --> se ignoran: sirven para dejar tareas.
 *   5. Guarda, sube el cambio y reinicia/redespliega el sitio.
 * Tamaño recomendado: hasta unas 15 páginas de texto. Si crece mucho más, habría que cambiar de método.
 */
export const chatKnowledge = String.raw`

<!--
EJEMPLO del formato (bórralo o copia el estilo):

## Documentos para preparar taxes individuales
Para tu cita ten a la mano: identificación, SSN o ITIN de cada persona de la declaración, formularios W-2 y 1099,
y la declaración del año anterior si la tienes.

## ¿La asesora atiende fuera de Houston?
[Escribir aquí la respuesta real]
-->

## Horario de atención
Lunes a viernes, de 10:00 a. m. a 6:00 p. m.

## Dirección de la oficina
15222 FM 2920, Ste H, Tomball, TX 77377.

## Citas
La asesora atiende en persona en toda el área de Houston, Texas; la oficina está en Tomball. Las citas son presenciales o en línea, en todo EE. UU. y fuera del país.

## Sobre la asesora y la empresa
Blanchard Group LLC fue fundada por Mariamna Blanchard. Surge de una vocación de servicio, del espíritu emprendedor y de la necesidad de reunir diferentes servicios profesionales en un solo lugar, brindando confianza, seguridad y atención personalizada. Desde 2024.

## Certificaciones y licencia de la asesora
Certificaciones: Tax Preparer, CAA / ITIN y Corporations in USA. Cuenta con licencia de seguro de vida y salud.

## Aseguradoras
Las aseguradoras con las que trabaja son: Ambetter, Blue Cross, Community Health Choice, Oscar y UnitedHealthcare.

## Formas de pago
Se aceptan Zelle y transferencia.

## Temas que el asistente NO debe tratar
[PENDIENTE: cualquier tema que deba derivarse siempre a la asesora]

`;
