#!/usr/bin/env bash
# Deja la página lista para verla en tu computadora: trae lo último de GitHub, instala, revisa y arranca.
# Uso (desde la carpeta web):  npm run local
set -e
cd "$(dirname "$0")/.."

echo ""
echo "1/5  Trayendo lo último de GitHub…"
if ! git pull --ff-only; then
  echo ""
  echo "⚠️  No pude traer los cambios (tienes cambios locales o estás en otra rama)."
  echo "    Dime qué sale arriba y lo resolvemos. No borré nada."
  exit 1
fi

echo ""
echo "2/5  Instalando paquetes (rápido si no hay nada nuevo)…"
npm install --no-audit --no-fund --loglevel=error

echo ""
echo "3/5  Revisando la configuración…"
[ -f .env.local ] || { cp .env.example .env.local && echo "     (creé .env.local desde la plantilla: falta pegar tus claves)"; }
node scripts/doctor.mjs || true

echo "4/5  Cerrando un servidor viejo en el puerto 3000 (si lo hay) y limpiando la caché…"
for pid in $(lsof -ti tcp:3000 2>/dev/null || true); do
  cmd=$(ps -p "$pid" -o command= 2>/dev/null || true)
  if echo "$cmd" | grep -qiE "next|node"; then kill "$pid" 2>/dev/null || true; fi
done
rm -rf .next

echo ""
echo "5/5  Arrancando… abre  http://localhost:3000  y pulsa Cmd+Shift+R"
echo "     (para detenerlo: Ctrl+C)"
echo ""
exec npm run dev
