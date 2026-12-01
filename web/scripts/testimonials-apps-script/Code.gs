/**
 * Comentarios de clientes — Blanchard Group LLC.
 *
 * Web app de Google Apps Script (sin dependencias): lee y escribe en la hoja
 * "Comentarios - Página web Mara" (pestaña "Comentarios": Fecha | Nombre | Comentario | Estado).
 *
 * - doGet: devuelve SOLO los comentarios con Estado = "Aprobado", del más reciente al más antiguo.
 * - doPost: recibe { name, comment } (JSON), valida y agrega una fila con Estado = "Pendiente".
 *   Moises aprueba un comentario abriendo la hoja y cambiando su Estado a "Aprobado".
 *
 * Despliegue: ver README.md en esta misma carpeta.
 * La URL del despliegue (/exec) va en la variable de entorno del servidor TESTIMONIALS_API_URL.
 * Nunca se expone en el navegador: solo la ruta /api/testimonials del sitio la conoce.
 */

var SHEET_ID = "1CaIsL8bGRc5_fHotoWhhKcAh-YhqwDPDgvg3EUZHyYg";
var SHEET_NAME = "Comentarios";
var MAX_COMMENT = 1000;
var TIME_ZONE = "America/Chicago";

function getSheet_() {
  return SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

function formatDate_(value) {
  if (Object.prototype.toString.call(value) === "[object Date]" && !isNaN(value)) {
    return Utilities.formatDate(value, TIME_ZONE, "dd/MM/yyyy");
  }
  return String(value || "");
}

/** GET: solo comentarios aprobados, del más reciente al más antiguo. */
function doGet() {
  var values = getSheet_().getDataRange().getValues();
  var items = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var status = String(row[3] || "")
      .trim()
      .toLowerCase();
    if (status !== "aprobado") continue;
    items.push({
      id: String(i), // número de fila: estable mientras no se reordene la hoja
      date: formatDate_(row[0]),
      name: String(row[1] || ""),
      comment: String(row[2] || ""),
    });
  }
  items.reverse();
  return json_({ items: items });
}

/** POST { name, comment }: agrega el comentario como Pendiente. */
function doPost(e) {
  var data = {};
  try {
    data = JSON.parse((e.postData && e.postData.contents) || "{}");
  } catch (err) {
    return json_({ error: "invalid" });
  }
  var name = String(data.name || "").trim();
  var comment = String(data.comment || "").trim();
  if (name.length < 2 || name.length > 60) return json_({ error: "invalid" });
  if (comment.length < 10 || comment.length > MAX_COMMENT) return json_({ error: "invalid" });

  var fecha = Utilities.formatDate(new Date(), TIME_ZONE, "dd/MM/yyyy");
  getSheet_().appendRow([fecha, name, comment, "Pendiente"]);
  return json_({ ok: true });
}
