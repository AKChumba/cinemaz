// Point these at another server with EXPO_PUBLIC_* variables (see .env.example).
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'https://cinemaz.kitocha.com').replace(/\/$/, '');
