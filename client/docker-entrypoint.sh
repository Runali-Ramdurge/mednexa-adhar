#!/bin/sh
set -e

PORT="${PORT:-80}"
BACKEND_URL="${BACKEND_URL:-http://server:5000}"
# Strip any trailing slash so "$backend$request_uri" stays well-formed
BACKEND_URL="${BACKEND_URL%/}"

# Detect nameservers from /etc/resolv.conf (handles both Railway IPv6 fd12::10
# and Docker Compose IPv4 127.0.0.11).
NAMESERVERS=$(awk '/^nameserver[ \t]+/ {
  addr = $2
  if (addr ~ /:/) {
    print "[" addr "]"
    has_ipv6 = 1
  } else {
    print addr
  }
}
END {
  if (has_ipv6) print "__HAS_IPV6__"
}' /etc/resolv.conf | tr '\n' ' ')

HAS_IPV6=0
case " $NAMESERVERS " in
  *" __HAS_IPV6__ "*) HAS_IPV6=1 ;;
esac

NGINX_RESOLVER=$(printf '%s\n' "$NAMESERVERS" | sed 's/__HAS_IPV6__//g' | xargs)
if [ -z "$NGINX_RESOLVER" ]; then
  NGINX_RESOLVER="127.0.0.11"
fi
if [ "$HAS_IPV6" = "1" ]; then
  NGINX_RESOLVER="$NGINX_RESOLVER ipv6=on"
fi

if [ -f /proc/net/if_inet6 ]; then
  NGINX_LISTEN_IPV6="listen [::]:${PORT};"
else
  NGINX_LISTEN_IPV6=""
fi

export PORT BACKEND_URL NGINX_RESOLVER NGINX_LISTEN_IPV6

echo "Starting Nginx on port ${PORT} -> proxying API/Socket.IO/catalog uploads to ${BACKEND_URL} (resolver: ${NGINX_RESOLVER})"

envsubst '${PORT} ${BACKEND_URL} ${NGINX_RESOLVER} ${NGINX_LISTEN_IPV6}' \
  < /etc/nginx/templates/default.conf.template \
  > /etc/nginx/conf.d/default.conf

nginx -t
exec nginx -g 'daemon off;'
