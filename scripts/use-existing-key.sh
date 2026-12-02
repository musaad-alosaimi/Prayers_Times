#!/usr/bin/env bash
# Sets up release signing with a keystore you already have (default: google-play.keystore).
# Run it yourself in a terminal: the password you type is stored only in credentials/ (ignored by git).
set -euo pipefail
cd "$(dirname "$0")/.."

source_file="${1:-google-play.keystore}"
[ -f "$source_file" ] || { echo "No keystore at $source_file" >&2; exit 1; }

JAVA_HOME="${JAVA_HOME:-$(/usr/libexec/java_home -v 17)}"
keytool() { "$JAVA_HOME/bin/keytool" -J-Duser.language=en "$@"; }

read -r -s -p "Keystore password: " STORE_PASSWORD; echo
export STORE_PASSWORD
if ! listing=$(keytool -list -v -keystore "$source_file" -storepass:env STORE_PASSWORD 2>&1); then
  echo "Could not open the keystore. Check the password and try again." >&2
  exit 1
fi

aliases=$(printf '%s\n' "$listing" | sed -n 's/^Alias name: //p')
if [ "$(printf '%s\n' "$aliases" | grep -c .)" = 1 ]; then
  alias_name="$aliases"
else
  printf 'Keys in this keystore:\n%s\n' "$aliases"
  read -r -p "Which one signs the app? " alias_name
fi

# A certificate request needs the private key, so it proves the key password is right.
opens_key() {
  keytool -certreq -alias "$alias_name" -keystore "$source_file" \
    -storepass:env STORE_PASSWORD -keypass:env KEY_PASSWORD </dev/null >/dev/null 2>&1
}
export KEY_PASSWORD="$STORE_PASSWORD"
if ! opens_key; then
  read -r -s -p "Password of the key '$alias_name': " KEY_PASSWORD; echo
  opens_key || { echo "That password does not open the key." >&2; exit 1; }
fi

# Backslashes are escape characters in a .properties file.
escape() { printf '%s' "${1//\\/\\\\}"; }

umask 077
mkdir -p credentials
cp "$source_file" credentials/google-play.keystore
printf 'storeFile=google-play.keystore\nstorePassword=%s\nkeyAlias=%s\nkeyPassword=%s\n' \
  "$(escape "$STORE_PASSWORD")" "$(escape "$alias_name")" "$(escape "$KEY_PASSWORD")" \
  > credentials/keystore.properties

echo
echo "Signing is set up with the key '$alias_name'."
echo "Compare this with Play Console > App integrity > App signing > Upload key certificate:"
keytool -list -v -alias "$alias_name" -keystore "$source_file" -storepass:env STORE_PASSWORD 2>/dev/null |
  grep -m1 'SHA1:' | sed 's/^[[:space:]]*/  /'
