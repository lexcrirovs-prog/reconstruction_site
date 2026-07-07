#!/bin/bash
# Деплой стенда на kotelgavno.ru/site/ по FTP (Beget).
# Использование: FTP_USER=... FTP_PASS=... bash deploy.sh
set -e
BASE="ftp://premiuig.beget.tech/kotelgavno.ru/public_html/site"
CRED="${FTP_USER:?FTP_USER не задан}:${FTP_PASS:?FTP_PASS не задан}"

cd "$(dirname "$0")"
find . -type f \
  -not -path './.git/*' \
  -not -name 'deploy.sh' \
  -not -name '*.md' \
  | while read -r f; do
  rel="${f#./}"
  echo "up: $rel"
  curl -sS --connect-timeout 20 --max-time 180 --ftp-create-dirs \
    -T "$rel" "$BASE/$rel" --user "$CRED"
done
echo "DEPLOY DONE → https://kotelgavno.ru/site/"
