#!/usr/bin/env bash
# One-time Keycloak setup for in-app sign-up/sign-in. Run on the Keycloak host (or in its container).
# Creates a master-realm service client that can ONLY manage users of the cinemaz realm, and lets
# cinemaz-web use direct password login. Prints the registrar secret to put in app/.env
# (KEYCLOAK_ADMIN_CLIENT_ID=cinemaz-registrar, KEYCLOAK_ADMIN_CLIENT_SECRET=...).
# Needs: KC (admin URL, default http://127.0.0.1:8180), KC_ADMIN_USER, KC_ADMIN_PASSWORD, KCADM (path to kcadm.sh)
set -euo pipefail
KC=${KC:-http://127.0.0.1:8180}; KCADM=${KCADM:-/opt/keycloak/bin/kcadm.sh}; REALM=${REALM:-cinemaz}
$KCADM config credentials --server "$KC" --realm master --user "$KC_ADMIN_USER" --password "$KC_ADMIN_PASSWORD" >/dev/null

WEB=$($KCADM get clients -r "$REALM" -q clientId=cinemaz-web --fields id --format csv --noquotes)
$KCADM update "clients/$WEB" -r "$REALM" -s directAccessGrantsEnabled=true

if [ -z "$($KCADM get clients -r master -q clientId=cinemaz-registrar --fields id --format csv --noquotes)" ]; then
  $KCADM create clients -r master -s clientId=cinemaz-registrar -s enabled=true -s publicClient=false \
    -s serviceAccountsEnabled=true -s standardFlowEnabled=false -s directAccessGrantsEnabled=false
fi
ID=$($KCADM get clients -r master -q clientId=cinemaz-registrar --fields id --format csv --noquotes)
$KCADM add-roles -r master --uusername service-account-cinemaz-registrar --cclientid "$REALM-realm" --rolename manage-users --rolename view-users
SC=$($KCADM get client-scopes -r master -q name=kc-admin-api --fields id --format csv --noquotes | head -1)
$KCADM update "clients/$ID/default-client-scopes/$SC" -r master -n
echo "cinemaz-registrar secret: $($KCADM get "clients/$ID/client-secret" -r master --fields value --format csv --noquotes)"
