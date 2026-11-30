#!/usr/bin/env node
// Revisa que la página pueda verse y funcionar en TU computadora (localhost). No modifica nada y NUNCA imprime claves.
// Uso: npm run doctor   (opcional: --env ruta/al/archivo, --sin-red para omitir las pruebas con Google)
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const args = process.argv.slice(2);
const envPath = args.includes("--env") ? args[args.indexOf("--env") + 1] : ".env.local";
const offline = args.includes("--sin-red");

const ok = (m) => console.log(`  ✅ ${m}`);
const warn = (m) => console.log(`  ⚠️  ${m}`);
const bad = (m) => console.log(`  ❌ ${m}`);
const info = (m) => console.log(`     ${m}`);
const todo = [];

// --- .env.local (sin mostrar valores) ---
function readEnv(path) {
  const out = {};
  if (!existsSync(path)) return out;
  for (const raw of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i < 1) continue;
    out[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^['"]|['"]$/g, "");
  }
  return out;
}
const fileEnv = readEnv(envPath);
const env = (k) => (fileEnv[k] ?? process.env[k] ?? "").trim();
const looksPlaceholder = (v) => /pega|tu_clave|nombre_del_modelo|tu_modelo|your_|xxxx|ANTHROPIC_MODEL|GEMINI_MODEL|\.\.\./i.test(v);
const mask = (text, secret) => (secret ? text.split(secret).join("***") : text);

async function get(url, init = {}, ms = 9000) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(ms) });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, text };
}

console.log("\n🩺  Revisión de la página en tu computadora\n");

// --- Versión de la página ---
console.log("1) Versión del código");
try {
  const sh = (c) => execSync(c, { stdio: ["ignore", "pipe", "ignore"], timeout: 12000 }).toString().trim();
  const branch = sh("git rev-parse --abbrev-ref HEAD");
  const last = sh('git log -1 --format="%h · %s"');
  info(`Rama: ${branch}`);
  info(`Último cambio: ${last}`);
  try {
    if (!offline) sh("git fetch --quiet");
    const behind = Number(sh("git rev-list --count HEAD..@{u}"));
    if (behind > 0) { bad(`Te faltan ${behind} actualización(es) de GitHub.`); todo.push("Ejecuta «npm run local»: trae lo último y lo arranca."); }
    else ok("Tienes lo último de GitHub.");
  } catch { warn("No pude comparar con GitHub (¿sin internet?)."); }
  if (branch === "main") warn("Estás en «main». Si te dije que trabajáramos en otra rama, cambia con: git checkout <rama>");
} catch { warn("No pude leer git (¿estás dentro de la carpeta del proyecto?)."); }

// --- Node ---
console.log("\n2) Node");
const major = Number(process.versions.node.split(".")[0]);
if (major >= 22) ok(`Node ${process.versions.node}`);
else { bad(`Node ${process.versions.node}: se necesita la versión 22 o mayor.`); todo.push("Instala Node 22 (LTS) desde nodejs.org."); }

// --- Archivo de claves ---
console.log("\n3) Archivo de claves (.env.local)");
if (!existsSync(envPath) && !process.env.GEMINI_API_KEY) {
  bad("No existe el archivo .env.local en la carpeta web.");
  todo.push("Crea el archivo: cp .env.example .env.local  y pega tus claves (ver más abajo).");
} else ok(`Archivo encontrado${existsSync(envPath) ? "" : " (usando variables del sistema)"}.`);

// --- Chat ---
console.log("\n4) Chat (asistente virtual)");
const gKey = env("GEMINI_API_KEY") || env("GOOGLE_API_KEY");
const gModel = env("GEMINI_MODEL");
const aKey = env("ANTHROPIC_API_KEY");
if (env("CHAT_ENABLED").toLowerCase() === "false") warn("El chat está apagado (CHAT_ENABLED=false).");
else if (aKey && env("CHAT_PROVIDER") !== "gemini") {
  if (looksPlaceholder(aKey)) bad("ANTHROPIC_API_KEY parece un texto de ejemplo, no una clave real.");
  else ok("Chat con Claude configurado (no lo pruebo desde aquí).");
} else if (!gKey) {
  warn("Chat sin configurar: falta GEMINI_API_KEY (la página funciona igual, el chat dirá que no está disponible).");
  todo.push("Para el chat: agrega GEMINI_API_KEY y GEMINI_MODEL en .env.local.");
} else if (!gModel) {
  bad("Falta GEMINI_MODEL: el chat no puede responder sin el nombre del modelo.");
  todo.push("Agrega GEMINI_MODEL=<nombre del modelo> en .env.local (cópialo de Google AI Studio).");
} else if (looksPlaceholder(gKey) || looksPlaceholder(gModel)) {
  bad("GEMINI_API_KEY o GEMINI_MODEL parecen textos de ejemplo. Pon los valores reales.");
  todo.push("Reemplaza los valores de ejemplo de GEMINI_API_KEY / GEMINI_MODEL.");
} else if (offline) ok(`Chat con Google configurado (modelo ${gModel}); sin probar (modo sin red).`);
else {
  try {
    const r = await get(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(gModel)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": gKey },
      // Misma forma que la petición real del chat (instrucción de sistema + configuración de generación).
      body: JSON.stringify({
        system_instruction: { parts: [{ text: "Eres un asistente breve. Responde en español." }] },
        contents: [{ role: "user", parts: [{ text: "¿Qué servicios ofrecen?" }] }],
        generationConfig: { maxOutputTokens: 2000, temperature: 0.4 },
      }),
    });
    if (r.status === 200) ok(`Google responde con el modelo «${gModel}».`);
    else {
      const msg = mask(String(r.json?.error?.message ?? r.text).replace(/\s+/g, " "), gKey).slice(0, 220);
      bad(`Google respondió ${r.status} con el modelo «${gModel}».`);
      info(msg);
      if (r.status === 404) {
        info("→ El modelo fue retirado o está mal escrito. Modelos disponibles para tu clave:");
        try {
          const list = await get("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": gKey } });
          const names = (list.json?.models ?? [])
            .filter((m) => (m.supportedGenerationMethods ?? []).includes("generateContent"))
            .map((m) => String(m.name).replace(/^models\//, ""))
            .filter((n) => /flash/i.test(n) && !/tts|image|live|audio|embedding|robotics|computer/i.test(n))
            .slice(0, 6);
          names.forEach((n) => info(`   · ${n}`));
        } catch {}
        todo.push("Cambia GEMINI_MODEL por uno de la lista de arriba y reinicia.");
      } else if (r.status === 429) { info("→ Se acabó la cuota gratuita por ahora: espera un rato o activa la facturación."); todo.push("Chat sin cuota (429): espera o activa facturación."); }
      else if (r.status === 400 || r.status === 403) { info("→ La clave no es válida o no tiene permiso. Crea una nueva en Google AI Studio."); todo.push("Reemplaza GEMINI_API_KEY por una clave válida."); }
    }
  } catch (e) { warn(`No pude conectar con Google (${mask(String(e.cause?.code ?? e.message), gKey)}). ¿Hay internet?`); }
}

// --- Chat por la ruta real del sitio (solo si el sitio está corriendo en tu computadora) ---
if (!offline && (gKey || aKey)) {
  try {
    const r = await get("http://localhost:3000/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ locale: "es", messages: [{ role: "user", content: "¿Qué servicios ofrecen?" }] }),
    }, 45000);
    if (r.status === 200 && r.json?.reply) ok(`El chat del sitio responde: «${String(r.json.reply).replace(/\s+/g, " ").slice(0, 80)}…»`);
    else {
      bad(`El chat del sitio (localhost:3000) respondió ${r.status}${r.json?.error ? ` (${r.json.error})` : ""}.`);
      if (r.json?.detail) info("Motivo: " + mask(String(r.json.detail), gKey));
      else info("Mira en la Terminal donde corre «npm run local» la línea «chat error …»: ahí está el motivo.");
      todo.push("El chat del sitio falla: pega aquí el motivo que muestra este revisor.");
    }
  } catch {
    info("Para probar el chat real, deja corriendo «npm run local» en otra Terminal y vuelve a ejecutar «npm run doctor».");
  }
}

// --- Comentarios (hoja de Google) ---
console.log("\n5) Comentarios de clientes (hoja de Google)");
const tUrl = env("TESTIMONIALS_API_URL");
if (!tUrl) { warn("Sin TESTIMONIALS_API_URL: el formulario de comentarios dirá «no disponible»."); todo.push("Para los comentarios: agrega TESTIMONIALS_API_URL en .env.local."); }
else if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(tUrl)) bad("TESTIMONIALS_API_URL no parece una dirección de Apps Script (debe terminar en /exec).");
else if (offline) ok("Dirección configurada; sin probar (modo sin red).");
else {
  try {
    const r = await get(tUrl);
    if (Array.isArray(r.json?.items)) ok(`Conecta con la hoja: ${r.json.items.length} comentario(s) aprobado(s).`);
    else { bad("La dirección respondió, pero no es la del script de comentarios."); info("Revisa que la implementación esté abierta a «Cualquier persona» y que sea la versión nueva."); todo.push("Revisa la implementación de Apps Script (acceso: Cualquier persona)."); }
  } catch (e) { warn(`No pude conectar con la hoja (${String(e.cause?.code ?? e.message)}).`); }
}

// --- Correo del formulario de contacto ---
console.log("\n6) Formulario de contacto (correo a la asesora)");
const mail = ["CONTACT_EMAIL_API_KEY", "CONTACT_EMAIL_TO", "CONTACT_EMAIL_FROM"].filter((k) => !env(k));
if (mail.length === 0) {
  if (!args.includes("--probar-correo")) {
    ok("Correo configurado.");
    info("Para enviar un correo de PRUEBA de verdad y ver qué responde el servicio:  npm run doctor -- --probar-correo");
  } else if (offline) warn("No se puede probar el correo en modo sin red.");
  else {
    const to = env("CONTACT_EMAIL_TO"), from = env("CONTACT_EMAIL_FROM"), key = env("CONTACT_EMAIL_API_KEY");
    try {
      const r = await get(env("CONTACT_EMAIL_API_URL") || "https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify({ from, to: [to], subject: "Prueba del revisor — Blanchard Group", text: "Si lees esto, el correo de la página funciona. Puedes borrar este mensaje." }),
      });
      if (r.status >= 200 && r.status < 300) {
        ok(`El servicio de correo ACEPTÓ el mensaje de prueba para ${to}.`);
        info("→ Revisa la bandeja de entrada y también SPAM de ese correo (puede tardar un minuto).");
      } else {
        const why = mask(String(r.json?.message ?? r.json?.error ?? r.text).replace(/\s+/g, " "), key).slice(0, 260);
        bad(`El servicio de correo respondió ${r.status}: ${why}`);
        if (r.status === 401 || r.status === 403 && /api key/i.test(why)) info("→ La clave de Resend no es válida o no tiene permiso de envío. Crea otra en Resend → API Keys.");
        else if (r.status === 403 || /testing emails|own email|verify a domain/i.test(why)) info(`→ Con onboarding@resend.dev, Resend solo entrega al correo con el que se CREÓ la cuenta de Resend. Que CONTACT_EMAIL_TO sea exactamente ese correo, o verifica un dominio en Resend.`);
        else if (r.status === 422) info("→ El remitente (CONTACT_EMAIL_FROM) o el destinatario tienen un formato inválido. Ejemplo: Blanchard Group <onboarding@resend.dev>");
        todo.push("Correo: corrige lo indicado arriba y repite «npm run doctor -- --probar-correo».");
      }
    } catch (e) { warn(`No pude conectar con el servicio de correo (${String(e.cause?.code ?? e.message)}).`); }
  }
}
else warn(`Aún sin activar (faltan: ${mail.join(", ")}). El formulario se ve, pero el envío queda bloqueado con un aviso.`);

// --- Agenda (Google Calendar) ---
console.log("\n7) Agenda real (Google Calendar de la asesora)");
const gId = env("GOOGLE_CLIENT_ID"), gSecret = env("GOOGLE_CLIENT_SECRET"), gRefresh = env("GOOGLE_REFRESH_TOKEN");
const calId = env("GOOGLE_CALENDAR_ID") || "primary";
const gbu = env("NEXT_PUBLIC_GOOGLE_BOOKING_URL");
if (gbu) {
  let valid = false;
  try {
    const src = gbu.match(/src\s*=\s*["']([^"']+)["']/i)?.[1] ?? gbu;
    const u = new URL(src);
    valid = u.protocol === "https:" && u.hostname === "calendar.google.com" && /^\/calendar(\/u\/\d+)?\/appointments\/schedules\/[\w-]+\/?$/.test(u.pathname);
  } catch {}
  if (valid) {
    ok("La agenda usa la PÁGINA DE CITAS DE GOOGLE incrustada (el calendario propio no se muestra).");
    info("Los horarios, el máximo por día y el formulario se manejan en Google Calendar. Se incrusta al compilar: reinicia con «npm run local» si la cambias.");
  } else {
    bad("NEXT_PUBLIC_GOOGLE_BOOKING_URL no es una dirección de página de citas de Google válida.");
    info("→ Debe ser algo como https://calendar.google.com/calendar/appointments/schedules/…  (o el código <iframe> completo que da Google).");
    todo.push("Corrige NEXT_PUBLIC_GOOGLE_BOOKING_URL (guía: scripts/google-calendar/PAGINA-DE-CITAS-GOOGLE.md) o déjala vacía para usar el calendario propio.");
  }
} else if (env("BOOKING_ENABLED").toLowerCase() === "false") warn("La agenda real está apagada (BOOKING_ENABLED=false): se ve la vista previa con horarios de ejemplo.");
else if (!gId && !gSecret && !gRefresh) {
  warn("Agenda en VISTA PREVIA: los horarios son de ejemplo y no se crea ninguna cita.");
  todo.push("Para la agenda real: sigue scripts/google-calendar/README.md y ejecuta «npm run google:auth».");
} else if (!gId || !gSecret) {
  bad("Faltan GOOGLE_CLIENT_ID y/o GOOGLE_CLIENT_SECRET (los da Google Cloud al crear el «ID de cliente OAuth»).");
  todo.push("Agenda: completa GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET (README, paso 4).");
} else if (!gRefresh) {
  bad("Falta el permiso de la asesora (GOOGLE_REFRESH_TOKEN).");
  todo.push("Agenda: ejecuta «npm run google:auth» e inicia sesión con la cuenta de la asesora.");
} else if (offline) ok("Agenda configurada; sin probar (modo sin red).");
else {
  try {
    const tokenUrl = env("GOOGLE_OAUTH_TOKEN_URL") || "https://oauth2.googleapis.com/token";
    const tk = await get(tokenUrl, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: gId, client_secret: gSecret, refresh_token: gRefresh, grant_type: "refresh_token" }) });
    if (tk.status !== 200 || !tk.json?.access_token) {
      const why = mask(mask(String(tk.json?.error_description ?? tk.json?.error ?? tk.text).replace(/\s+/g, " "), gSecret), gRefresh).slice(0, 200);
      bad(`Google rechazó el permiso guardado (${tk.status}): ${why}`);
      if (/invalid_grant/.test(String(tk.json?.error))) info("→ El permiso venció o fue revocado. Si la app de Google está en modo «Prueba», caduca a los 7 días: publícala (README, paso 3) y ejecuta «npm run google:auth» otra vez.");
      else if (/invalid_client/.test(String(tk.json?.error))) info("→ El ID o el secreto del cliente no coinciden con los de Google Cloud.");
      todo.push("Agenda: renueva el permiso con «npm run google:auth».");
    } else {
      const api = (env("GOOGLE_CALENDAR_API_URL") || "https://www.googleapis.com/calendar/v3").replace(/\/$/, "");
      const now = new Date();
      const fb = await get(`${api}/freeBusy`, { method: "POST", headers: { Authorization: `Bearer ${tk.json.access_token}`, "content-type": "application/json" }, body: JSON.stringify({ timeMin: now.toISOString(), timeMax: new Date(now.getTime() + 7 * 864e5).toISOString(), items: [{ id: calId }] }) });
      const entry = fb.json?.calendars?.[calId] ?? Object.values(fb.json?.calendars ?? {})[0];
      if (fb.status === 200 && entry && !entry.errors?.length) {
        ok(`Agenda REAL conectada (${calId}): lee tu calendario (${(entry.busy ?? []).length} bloque(s) ocupado(s) en los próximos 7 días).`);
        const hora = (iso) => (iso ? new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Chicago", dateStyle: "short", timeStyle: "short" }).format(new Date(iso)) : "?"); // hora de Houston
        for (const b of entry.busy ?? []) info(`   ocupado: ${hora(b.start)} → ${hora(b.end)}  (hora de Houston; Google junta los que se traslapan)`);
        // ¿Qué citas ha creado la página? (solo fecha y hora, nunca nombres ni teléfonos)
        try {
          const since = new Date(now.getTime() - 14 * 864e5).toISOString();
          const q = `privateExtendedProperty=${encodeURIComponent("source=blanchard-web")}&timeMin=${encodeURIComponent(since)}&singleEvents=true&orderBy=startTime&maxResults=15`;
          const ev = await get(`${api}/calendars/${encodeURIComponent(calId)}/events?${q}`, { headers: { Authorization: `Bearer ${tk.json.access_token}` } });
          if (ev.status === 200) {
            const items = ev.json?.items ?? [];
            if (items.length === 0) warn("Citas creadas por la página en esa agenda (últimas 2 semanas y próximas): NINGUNA todavía.");
            else {
              ok(`Citas creadas por la página en esa agenda (últimas 2 semanas y próximas): ${items.length}`);
              for (const e of items) info(`   · cita ${String(e.start?.dateTime ?? e.start?.date ?? "?").replace("T", " ").slice(0, 16)} · ${e.status}${e.hangoutLink ? " · con Meet" : ""}${e.created ? ` · reservada el ${hora(e.created)}` : ""}`);
              info("   Se ven en calendar.google.com iniciando sesión con la cuenta dueña de esa agenda.");
            }
          } else info(`(No pude listar las citas creadas: HTTP ${ev.status})`);
        } catch { info("(No pude listar las citas creadas.)"); }
      }
      else {
        bad(`Google no dejó leer la agenda (${fb.status}): ${String(fb.json?.error?.message ?? entry?.errors?.[0]?.reason ?? fb.text).replace(/\s+/g, " ").slice(0, 200)}`);
        if (fb.status === 403) info("→ Revisa que la «Google Calendar API» esté habilitada en el proyecto de Google Cloud (README, paso 2).");
        if (entry?.errors?.length) info(`→ GOOGLE_CALENDAR_ID («${calId}») no existe o la cuenta no tiene acceso. Para la agenda principal déjalo vacío.`);
        todo.push("Agenda: corrige lo indicado arriba y vuelve a ejecutar «npm run doctor».");
      }
    }
  } catch (e) { warn(`No pude conectar con Google (${String(e.cause?.code ?? e.message)}). ¿Hay internet?`); }
}

console.log("\n" + (todo.length ? "Para dejarlo listo:\n" + todo.map((t) => `  • ${t}`).join("\n") : "✅ Todo en orden. Puedes abrir http://localhost:3000") + "\n");
