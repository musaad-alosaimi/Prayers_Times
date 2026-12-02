#!/usr/bin/env bash
# Creates the Android upload key in credentials/ (ignored by git).
# Run it yourself in a terminal: it asks for a password that is stored only on this machine.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -e credentials/upload.keystore ]; then
  echo "credentials/upload.keystore already exists. Nothing was changed." >&2
  exit 1
fi

JAVA_HOME="${JAVA_HOME:-$(/usr/libexec/java_home -v 17)}"
keytool="$JAVA_HOME/bin/keytool"

read -r -s -p "New keystore password (at least 8 characters): " KEY_PASSWORD; echo
read -r -s -p "Repeat it: " repeated; echo
[ "$KEY_PASSWORD" = "$repeated" ] || { echo "The passwords differ." >&2; exit 1; }
[ "${#KEY_PASSWORD}" -ge 8 ] || { echo "Too short." >&2; exit 1; }
case "$KEY_PASSWORD" in *\\*) echo "Please avoid backslashes." >&2; exit 1 ;; esac
export KEY_PASSWORD

umask 077
mkdir -p credentials
"$keytool" -genkeypair -keystore credentials/upload.keystore -storetype PKCS12 -alias upload \
  -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Prayer Times upload key" \
  -storepass:env KEY_PASSWORD -keypass:env KEY_PASSWORD
"$keytool" -exportcert -rfc -keystore credentials/upload.keystore -alias upload \
  -storepass:env KEY_PASSWORD -file credentials/upload-certificate.pem

printf 'storeFile=upload.keystore\nstorePassword=%s\nkeyAlias=upload\nkeyPassword=%s\n' \
  "$KEY_PASSWORD" "$KEY_PASSWORD" > credentials/keystore.properties

echo
echo "Created credentials/upload.keystore."
echo "Back up the whole credentials/ folder and the password somewhere safe, outside this Mac."
