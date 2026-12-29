#!/bin/sh
set -e

UPLOAD_ROOT="${UPLOAD_DIR:-/usr/src/app/uploads}"

mkdir -p "$UPLOAD_ROOT/prescriptions" "$UPLOAD_ROOT/catalog"

# Railway mounts persistent volumes as root. Fix ownership before dropping
# privileges so the Node.js process can run as the unprivileged 'node' user.
if [ "$(id -u)" = "0" ]; then
  chown -R node:node "$UPLOAD_ROOT"
  exec su-exec node "$@"
fi

exec "$@"
