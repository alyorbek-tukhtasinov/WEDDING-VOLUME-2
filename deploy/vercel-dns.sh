#!/usr/bin/env bash
# certbot DNS-01 hook: *.<domen> wildcard sertifikati uchun _acme-challenge TXT yozuvini Vercel DNS'ga
# qo'yadi va keyin o'chiradi. web.sh (birinchi olish) va certbot renew (yangilash) chaqiradi:
#   --manual-auth-hook    "/usr/local/lib/taklifnoma/vercel-dns.sh auth"
#   --manual-cleanup-hook "/usr/local/lib/taklifnoma/vercel-dns.sh cleanup"
#
# Token: /etc/taklifnoma/env dagi VERCEL_TOKEN (faqat root o'qiydi). Token hech qayerga yozilmaydi va
# buyruq qatoriga chiqmaydi (curl sarlavhani stdin orqali oladi — `ps` da ko'rinmaydi).
# Ixtiyoriy: VERCEL_TEAM_ID (jamoa akkaunti bo'lsa).
set -euo pipefail

ENV_FILE=/etc/taklifnoma/env
API=https://api.vercel.com
MODE="${1:-auth}"

getvar() { { grep -E "^$1=" "$ENV_FILE" 2>/dev/null || true; } | tail -n1 | cut -d= -f2- | tr -d '\r' | sed -e 's/^["'\'']//' -e 's/["'\'']$//'; }
TOKEN="$(getvar VERCEL_TOKEN)"
TEAM="$(getvar VERCEL_TEAM_ID)"
[ -n "$TOKEN" ] || { echo "vercel-dns: VERCEL_TOKEN topilmadi ($ENV_FILE)" >&2; exit 1; }

DOMAIN="${CERTBOT_DOMAIN#\*.}"
QS=""
[ -n "$TEAM" ] && QS="?teamId=$TEAM"

api() { # api <METHOD> <path> [json]
  local args=(-sS --fail-with-body -m 30 -X "$1" -H @-)
  [ -n "${3:-}" ] && args+=(-H 'Content-Type: application/json' --data-binary "$3")
  printf 'Authorization: Bearer %s\n' "$TOKEN" | curl "${args[@]}" "$API$2$QS"
}

if [ "$MODE" = auth ]; then
  body=$(printf '{"name":"_acme-challenge","type":"TXT","value":"%s","ttl":60,"comment":"certbot (taklifnoma) — vaqtinchalik"}' "$CERTBOT_VALIDATION")
  res=$(api POST "/v2/domains/$DOMAIN/records" "$body") || { echo "vercel-dns: TXT yozilmadi: $(printf '%s' "$res" | head -c 300)" >&2; exit 1; }
  uid=$(printf '%s' "$res" | python3 -c 'import sys,json; print(json.load(sys.stdin).get("uid",""))')
  [ -n "$uid" ] || { echo "vercel-dns: javobda uid yo'q" >&2; exit 1; }
  # Vercel nom serverlarida ko'ringuncha kutish (ko'pi bilan ~3 daqiqa), so'ng tarqalishi uchun yana biroz
  ns=$(dig +short NS "$DOMAIN" | head -n1)
  for _ in $(seq 1 36); do
    dig +short TXT "_acme-challenge.$DOMAIN" ${ns:+@"$ns"} | tr -d '"' | grep -qx "$CERTBOT_VALIDATION" && break
    sleep 5
  done
  sleep 10
  echo "$uid" # certbot buni cleanup'ga CERTBOT_AUTH_OUTPUT sifatida beradi
elif [ "$MODE" = cleanup ]; then
  for uid in ${CERTBOT_AUTH_OUTPUT:-}; do
    [[ "$uid" =~ ^[A-Za-z0-9_]+$ ]] || continue
    api DELETE "/v2/domains/$DOMAIN/records/$uid" >/dev/null || echo "vercel-dns: $uid o'chirilmadi" >&2
  done
else
  echo "foydalanish: vercel-dns.sh auth|cleanup" >&2
  exit 2
fi
