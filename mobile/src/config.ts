// Point these at another server with EXPO_PUBLIC_* variables (see .env.example).
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'https://cinemaz.kitocha.com').replace(/\/$/, '');
export const KEYCLOAK_ISSUER = process.env.EXPO_PUBLIC_KEYCLOAK_ISSUER ?? 'https://auth.kitocha.com/realms/cinemaz';
export const CLIENT_ID = 'cinemaz-mobile';
export const URL_SCHEME = 'cinemaz';
