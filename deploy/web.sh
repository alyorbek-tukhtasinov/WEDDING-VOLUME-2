#!/usr/bin/env bash
# nginx sozlamalarini o'rnatish va HTTPS sertifikatlarini olish (deploy.sh har safar chaqiradi).
#
# Asosiy yo'l — bitta wildcard sertifikat (*.<domen>, DNS-01, Vercel DNS orqali: vercel-dns.sh). Buning uchun
# /etc/taklifnoma/env da VERCEL_TOKEN bo'lishi kerak; shunda har yangi sayt darhol HTTPS bilan ochiladi.
# Token bo'lmasa (yoki wildcard olinmasa) — eski yo'l: har subdomen sertifikatga qo'shiladi (100 nomgacha).
# Sertifikat faqat DNS'i allaqachon shu serverga (SERVER_IP) yo'naltirilgan subdomenlarga olinadi —
# shuning uchun mijozni ko'chirishda faqat DNS yozuvini o'zgartirish kifoya, qolgani o'zi bo'ladi.
# Har o'zgarishdan oldin "nginx -t" tekshiriladi; xato bo'lsa eski sozlama qaytariladi
# (serverdagi boshqa saytlar — botlar — hech qachon to'xtab qolmasligi uchun).
set -euo pipefail

APP=/opt/taklifnoma
LIB=/usr/local/lib/taklifnoma
CERT_NAME=taklifnoma
LIVE=/etc/letsencrypt/live/$CERT_NAME
WILD_NAME=taklifnoma-wildcard
WLIVE=/etc/letsencrypt/live/$WILD_NAME
CERT_USE=$CERT_NAME # nginx qaysi sertifikatni ishlatadi
WEBROOT=/var/www/letsencrypt
MAP=/etc/nginx/taklifnoma-https.map
SNIPPET=/etc/nginx/snippets/taklifnoma-site.conf
PANEL_SNIPPET=/etc/nginx/snippets/taklifnoma-panel.conf
HTTP_CONF=/etc/nginx/sites-available/taklifnoma.conf
SSL_CONF=/etc/nginx/sites-available/taklifnoma-ssl.conf
# shellcheck source=/dev/null
. /etc/taklifnoma/deploy.conf

log() { echo "[web] $*"; }

DOMAIN_RE=$(printf '%s' "$SITE_DOMAIN" | sed 's/\./\\\\./g')
render() { sed "s|__DOMAIN_RE__|$DOMAIN_RE|g; s|__DOMAIN__|$SITE_DOMAIN|g; s|__CERT__|$CERT_USE|g" "$LIB/nginx/$1"; }

# --- Xavfsiz o'zgartirish: zaxira → yozish → nginx -t → (xato bo'lsa) qaytarish ---
MANAGED=("$MAP" "$SNIPPET" "$PANEL_SNIPPET" "$HTTP_CONF" "$SSL_CONF" /etc/nginx/sites-enabled/taklifnoma.conf /etc/nginx/sites-enabled/taklifnoma-ssl.conf)
BACKUP=$(mktemp -d)
trap 'rm -rf "$BACKUP"' EXIT
for f in "${MANAGED[@]}"; do
  [ -e "$f" ] || [ -L "$f" ] && cp -a "$f" "$BACKUP/$(echo "$f" | tr / _)" || true
done
restore() {
  for f in "${MANAGED[@]}"; do
    local b="$BACKUP/$(echo "$f" | tr / _)"
    rm -f "$f"
    [ -e "$b" ] || [ -L "$b" ] && cp -a "$b" "$f" || true
  done
}
changed=0
put() { # put <fayl> <mazmun>
  if [ ! -f "$1" ] || [ "$(cat "$1")" != "$2" ]; then printf '%s\n' "$2" > "$1"; changed=1; fi
}
enable() {
  [ -L "/etc/nginx/sites-enabled/$1" ] || { ln -sfn "/etc/nginx/sites-available/$1" "/etc/nginx/sites-enabled/$1"; changed=1; }
}
apply() {
  [ "$changed" = 1 ] || return 0
  if nginx -t -q 2>/tmp/taklifnoma-nginx.err; then
    systemctl reload nginx
    log "nginx yangilandi"
  else
    cat /tmp/taklifnoma-nginx.err
    restore
    nginx -t -q && systemctl reload nginx || true
    log "✖ nginx sozlamasida xato — eski holat qaytarildi"
    exit 1
  fi
  changed=0
}

cert_hosts() { # sertifikatdagi manzillar
  [ -f "$LIVE/cert.pem" ] || return 0
  openssl x509 -in "$LIVE/cert.pem" -noout -ext subjectAltName 2>/dev/null | grep -o 'DNS:[^,]*' | sed 's/^DNS://' | sort -u
}

write_map() {
  local body="# taklifnoma: HTTPS sertifikati bor manzillar (web.sh avtomatik yozadi)"
  for h in $(cert_hosts); do body+=$'\n'"$h 1;"; done
  put "$MAP" "$body"
}

# 1) HTTP qismi — har doim
mkdir -p "$WEBROOT" /etc/nginx/snippets
[ -f "$MAP" ] || write_map
put "$SNIPPET" "$(render taklifnoma-site.conf)"
put "$PANEL_SNIPPET" "$(render taklifnoma-panel.conf)"
put "$HTTP_CONF" "$(render taklifnoma.conf)"
enable taklifnoma.conf
apply

# 2) Wildcard sertifikat (*.<domen>) — VERCEL_TOKEN bo'lsa. Olinsa, qolgan qadamlar kerak emas.
wildcard_ok() {
  [ -f "$WLIVE/fullchain.pem" ] &&
    openssl x509 -in "$WLIVE/cert.pem" -noout -ext subjectAltName 2>/dev/null | grep -qF "DNS:*.$SITE_DOMAIN" &&
    openssl x509 -in "$WLIVE/cert.pem" -noout -checkend 0 >/dev/null 2>&1
}
WFAIL=/var/lib/taklifnoma-wildcard-failed
if ! wildcard_ok && grep -qE '^VERCEL_TOKEN=.+' /etc/taklifnoma/env 2>/dev/null && [ -x "$LIB/vercel-dns.sh" ] &&
  [ -z "$(find "$WFAIL" -mmin -30 2>/dev/null)" ]; then
  log "wildcard sertifikat olinmoqda: *.$SITE_DOMAIN (Vercel DNS)"
  if certbot certonly --manual --preferred-challenges dns \
    --manual-auth-hook "$LIB/vercel-dns.sh auth" --manual-cleanup-hook "$LIB/vercel-dns.sh cleanup" \
    --cert-name "$WILD_NAME" -d "*.$SITE_DOMAIN" \
    --non-interactive --agree-tos -m "$CERT_EMAIL" --deploy-hook "systemctl reload nginx"; then
    rm -f "$WFAIL"
  else
    touch "$WFAIL"
    log "! wildcard sertifikat olinmadi — 30 daqiqadan keyin yana urinadi (hozircha eski sertifikat ishlaydi)"
  fi
fi
if wildcard_ok; then
  CERT_USE=$WILD_NAME
  put "$SSL_CONF" "$(render taklifnoma-ssl.conf)"
  enable taklifnoma-ssl.conf
  apply
  # Hamma subdomen HTTPS ga yo'naltiriladi (sertifikat hammasini qamraydi)
  put "$MAP" "# taklifnoma: wildcard sertifikat (*.$SITE_DOMAIN) — barcha subdomenlar HTTPS (web.sh avtomatik yozadi)
~^[a-z0-9][a-z0-9-]*\.$(printf '%s' "$SITE_DOMAIN" | sed 's/\./\\./g')\$ 1;"
  apply
  exit 0
fi

# 3) Eski yo'l. Qaysi subdomenlar shu serverga yo'naltirilgan?
# Avval domenning asosiy (authoritative) DNS serveridan so'raladi — oddiy DNS keshi eski javobni
# ushlab turgan bo'lsa ham sertifikat darhol olinadi (Let's Encrypt ham xuddi shu javobni ko'radi).
NS=""
command -v dig >/dev/null && NS=$(dig +short +time=3 +tries=1 NS "$SITE_DOMAIN" 2>/dev/null | head -n1 | sed 's/\.$//')
points_here() {
  if [ -n "$NS" ]; then
    dig +short +time=3 +tries=1 A "$1" "@$NS" 2>/dev/null | grep -qx "$SERVER_IP" && return 0
  fi
  getent ahostsv4 "$1" | awk '{print $1}' | grep -qx "$SERVER_IP"
}
want=()
for d in "$APP"/current/sites/*/; do
  host="$(basename "$d").$SITE_DOMAIN"
  if points_here "$host"; then want+=("$host"); fi
done
have=$(cert_hosts)
missing=$(comm -23 <(printf '%s\n' "${want[@]}" | sed '/^$/d' | sort -u) <(printf '%s\n' "$have" | sed '/^$/d'))

# 4) Yangi manzillar bo'lsa — sertifikatni kengaytirish.
# Muvaffaqiyatsiz urinishdan keyin 30 daqiqa kutiladi (Let's Encrypt cheklovlariga tushmaslik uchun).
FAIL_STAMP=/var/lib/taklifnoma-cert-failed
if [ -n "$missing" ] && [ -n "$(find "$FAIL_STAMP" -mmin -30 2>/dev/null)" ]; then missing=""; fi
if [ -n "$missing" ]; then
  log "sertifikat olinmoqda: $(echo "$missing" | tr '\n' ' ')"
  args=()
  for h in $(printf '%s\n' "${want[@]}" $have | sed '/^$/d' | sort -u); do args+=(-d "$h"); done
  if certbot certonly --webroot -w "$WEBROOT" --cert-name "$CERT_NAME" "${args[@]}" \
    --non-interactive --agree-tos -m "$CERT_EMAIL" --expand --allow-subset-of-names \
    --deploy-hook "systemctl reload nginx"; then
    rm -f "$FAIL_STAMP"
  else
    touch "$FAIL_STAMP"
    log "! sertifikat olinmadi (DNS hali tarqalmagan bo'lishi mumkin) — 30 daqiqadan keyin yana urinadi"
  fi
fi

# 5) HTTPS qismi — sertifikat bo'lsa
if [ -f "$LIVE/fullchain.pem" ]; then
  put "$SSL_CONF" "$(render taklifnoma-ssl.conf)"
  enable taklifnoma-ssl.conf
  apply
  write_map
  apply
fi
