#!/usr/bin/env bash
# Make the home certificate authority (once) and a certificate for the Pi, so the kids' phones can open
# the phone app over HTTPS, which their browsers require for the camera.
# Usage: deployment/tls/make-certs.sh [name-or-ip ...]   (default: machine-room.local; `yarn setup` adds the Pi's address)
# Output in ignored .local/tls/: ca.key stays on this Mac; ca.crt goes on the phones; server.* go to the Pi.
set -euo pipefail
cd "$(dirname "$0")/../.."
dir=.local/tls
mkdir -p -m 700 "$dir"
names=("${@:-machine-room.local}")

san="DNS:localhost,IP:127.0.0.1"
for name in "${names[@]}"; do
  if [[ $name =~ ^[0-9]+(\.[0-9]+){3}$ ]]; then san+=",IP:$name"
  elif [[ $name =~ ^[A-Za-z0-9.-]+$ ]]; then san+=",DNS:$name"
  else echo "Not a hostname or IPv4 address: $name" >&2; exit 1; fi
done

if [[ ! -f $dir/ca.key ]]; then
  # Name constraints: even if this key leaked, it could only vouch for .local names and home addresses.
  openssl req -x509 -new -newkey rsa:3072 -nodes -sha256 -days 3650 \
    -keyout "$dir/ca.key" -out "$dir/ca.crt" -subj "/CN=Machine Room home CA" \
    -addext "basicConstraints=critical,CA:TRUE,pathlen:0" \
    -addext "keyUsage=critical,keyCertSign,cRLSign" \
    -addext "nameConstraints=critical,permitted;DNS:local,permitted;DNS:localhost,permitted;IP:192.168.0.0/255.255.0.0,permitted;IP:10.0.0.0/255.0.0.0,permitted;IP:172.16.0.0/255.240.0.0,permitted;IP:127.0.0.0/255.0.0.0"
  chmod 600 "$dir/ca.key"
  echo "Made a new home CA. Install $dir/ca.crt on each phone (see docs/phone.md)."
fi

# Phones refuse server certificates valid for longer than 825 days.
openssl req -new -newkey rsa:2048 -nodes -sha256 -keyout "$dir/server.key" -out "$dir/server.csr" -subj "/CN=${names[0]}"
openssl x509 -req -sha256 -days 820 -in "$dir/server.csr" -CA "$dir/ca.crt" -CAkey "$dir/ca.key" -CAcreateserial -out "$dir/server.crt" \
  -extfile <(printf 'subjectAltName=%s\nbasicConstraints=CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n' "$san")
chmod 600 "$dir/server.key"
rm -f "$dir/server.csr"
echo "Server certificate for $san, valid 820 days. Deploy to put it on the Pi."
