#!/usr/bin/env sh
# Copies the cinemaz login theme into the Keycloak container (default: kitocha-keycloak).
# Keycloak start-dev picks it up immediately; for production mount ./themes/cinemaz at /opt/keycloak/themes/cinemaz instead.
C="${1:-kitocha-keycloak}"
docker cp "$(dirname "$0")/cinemaz" "$C":/opt/keycloak/themes/ && echo "installed cinemaz theme into $C"
