#!/usr/bin/env node
// Autoriza UNA vez el acceso al Google Calendar de la asesora y guarda GOOGLE_REFRESH_TOKEN en .env.local.
// El token NUNCA se imprime ni pasa por el chat. Guía completa: scripts/google-calendar/README.md
// Uso: npm run google:auth   (opcional: --cuenta correo@gmail.com, --no-abrir)
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";

const args = process.argv.slice(2);
const ENV_FILE = ".env.local";
const account = args.includes("--cuenta") ? args[args.indexOf("--cuenta") + 1] : "blanchardgllc@gmail.com";
const SCOPES = ["https://www.googleapis.com/auth/calendar.events", "https://www.googleapis.com/auth/calendar.freebusy"];
const AUTH_URL = process.env.GOOGLE_AUTH_URL || "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = process.env.GOOGLE_OAUTH_TOKEN_URL || "https://oauth2.googleapis.com/token";
const API_URL = (process.env.GOOGLE_CALENDAR_API_URL || "https://www.googleapis.com/calendar/v3").replace(/\/$/, "");

function readEnvFile() {
  const out = {};
  if (!existsSync(ENV_FILE)) return out;
  for (const raw of readFileSync(ENV_FILE, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    const i = line.indexOf("=");
    if (!line || line.startsWith("#") || i < 1) continue;
    out[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^['"]|['"]$/g, "");
  }
  return out;
}
const fileEnv = readEnvFile();
const clientId = fileEnv.GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || "";
const clientSecret = fileEnv.GOOGLE_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET || "";
const calendarId = fileEnv.GOOGLE_CALENDAR_ID || process.env.GOOGLE_CALENDAR_ID || "primary";

if (!clientId || !clientSecret) {
  console.log(`
❌ Faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en ${ENV_FILE}.

   1) Sigue los pasos 1 a 4 de  scripts/google-calendar/README.md  (crear el proyecto en Google Cloud
      y el «ID de cliente OAuth» de tipo «Aplicación de escritorio»).
   2) Pega esas dos líneas en ${ENV_FILE} (nunca en el chat):
        GOOGLE_CLIENT_ID=...
        GOOGLE_CLIENT_SECRET=...
   3) Vuelve a ejecutar:  npm run google:auth
`);
  process.exit(1);
}

/** Guarda o reemplaza una variable en .env.local sin tocar el resto ni mostrar su valor. */
function saveEnvVar(key, value) {
  const lines = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, "utf8").split(/\r?\n/) : [];
  const idx = lines.findIndex((l) => l.trim().startsWith(`${key}=`));
  const entry = `${key}=${value}`;
  if (idx >= 0) lines[idx] = entry;
  else {
    while (lines.length && lines[lines.length - 1].trim() === "") lines.pop();
    lines.push(entry);
  }
  writeFileSync(ENV_FILE, lines.join("\n") + "\n", { mode: 0o600 });
}

const state = randomBytes(16).toString("hex");
const page = (title, text) =>
  `<!doctype html><meta charset="utf-8"><title>${title}</title><body style="font-family:system-ui;max-width:32rem;margin:15vh auto;padding:0 1.5rem;color:#041b3c"><h1>${title}</h1><p>${text}</p></body>`;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  if (url.pathname !== "/callback") {
    res.writeHead(404).end();
    return;
  }
  const finish = (code, title, text, exitCode) => {
    res.writeHead(code, { "content-type": "text/html; charset=utf-8" }).end(page(title, text));
    server.close();
    setTimeout(() => process.exit(exitCode), 200);
  };
  if (url.searchParams.get("state") !== state) return finish(400, "Enlace no válido", "Vuelve a ejecutar «npm run google:auth».", 1);
  if (url.searchParams.get("error")) {
    console.log(`\n❌ Google devolvió: ${url.searchParams.get("error")}`);
    if (url.searchParams.get("error") === "access_denied") console.log("   Se canceló el permiso, o la cuenta no está en «usuarios de prueba» de la app (ver README, paso 3).");
    return finish(400, "No se dio el permiso", "Puedes cerrar esta pestaña y volver a la Terminal.", 1);
  }
  try {
    const tokenRes = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: url.searchParams.get("code") ?? "",
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(15000),
    });
    const body = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !body.refresh_token) {
      const why = body.error_description || body.error || `HTTP ${tokenRes.status}`;
      console.log(`\n❌ Google no entregó el acceso permanente: ${String(why).replaceAll(clientSecret, "***")}`);
      if (tokenRes.ok) console.log("   Quita el acceso previo en https://myaccount.google.com/permissions y repite el comando.");
      return finish(400, "No se pudo completar", "Vuelve a la Terminal para ver el motivo.", 1);
    }
    saveEnvVar("GOOGLE_REFRESH_TOKEN", body.refresh_token);
    console.log(`\n✅ Permiso guardado en ${ENV_FILE} (GOOGLE_REFRESH_TOKEN; no se muestra).`);

    // Verificación de solo lectura: ¿responde la agenda?
    const now = new Date();
    const check = await fetch(`${API_URL}/freeBusy`, {
      method: "POST",
      headers: { Authorization: `Bearer ${body.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ timeMin: now.toISOString(), timeMax: new Date(now.getTime() + 7 * 864e5).toISOString(), items: [{ id: calendarId }] }),
      signal: AbortSignal.timeout(15000),
    }).catch(() => null);
    if (check?.ok) console.log("✅ La agenda respondió: ya se pueden leer los horarios ocupados.");
    else console.log(`⚠️  Guardé el permiso, pero la agenda no respondió (${check?.status ?? "sin conexión"}). Ejecuta «npm run doctor» para ver el motivo.`);
    console.log("\n   Siguiente: reinicia la página con «npm run local» y prueba reservar una cita.\n");
    finish(200, "¡Listo!", "Ya puedes cerrar esta pestaña y volver a la Terminal.", 0);
  } catch (e) {
    console.log(`\n❌ Error: ${String(e.message).replaceAll(clientSecret, "***")}`);
    finish(500, "Error", "Vuelve a la Terminal para ver el motivo.", 1);
  }
});

let redirectUri = "";
const startPort = 53682;
function listen(port) {
  server.once("error", (e) => (e.code === "EADDRINUSE" && port < startPort + 8 ? listen(port + 1) : (console.log(`❌ No pude abrir el puerto ${port}: ${e.message}`), process.exit(1))));
  server.listen(port, "127.0.0.1", () => {
    redirectUri = `http://127.0.0.1:${port}/callback`;
    const authUrl = `${AUTH_URL}?${new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: SCOPES.join(" "),
      access_type: "offline",
      prompt: "consent",
      state,
      login_hint: account,
    })}`;
    console.log(`\n🔐 Autorizar el calendario de ${account}\n`);
    console.log("   Se abrirá el navegador. Inicia sesión CON ESA CUENTA y acepta los permisos.");
    console.log("   Si no se abre solo, copia esta dirección en el navegador:\n");
    console.log(`   ${authUrl}\n`);
    console.log("   Esperando tu permiso (máximo 5 minutos)…");
    if (!args.includes("--no-abrir")) execFile(process.platform === "darwin" ? "open" : "xdg-open", [authUrl], () => {});
  });
}
listen(startPort);
setTimeout(() => {
  console.log("\n⏱️  Pasaron 5 minutos sin respuesta. Vuelve a ejecutar «npm run google:auth».");
  process.exit(1);
}, 5 * 60 * 1000).unref();
