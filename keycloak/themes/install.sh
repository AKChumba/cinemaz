#!/usr/bin/env sh
# Copies the rupas login theme into the Keycloak container (default: kitocha-keycloak).
# Keycloak start-dev picks it up immediately; for production mount ./themes/rupas at /opt/keycloak/themes/rupas instead.
C="${1:-kitocha-keycloak}"
docker cp "$(dirname "$0")/rupas" "$C":/opt/keycloak/themes/ && echo "installed rupas theme into $C"
