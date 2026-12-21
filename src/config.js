// Налаштування фронтенду. Значення беруться з .env (див. .env.example),
// а якщо їх немає — використовуються адреси для локальної розробки.
export const BACKEND_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');
export const API_URL = `${BACKEND_URL}/api`;
export const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  '116468432473-rli6gcomg3jp72pf5m58t4srruihgqoi.apps.googleusercontent.com';
