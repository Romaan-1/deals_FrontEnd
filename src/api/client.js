import axios from 'axios';
import { API_URL } from '../config';

// Єдиний клієнт для всіх запитів до бекенду:
//  - адреса сервера береться з .env (VITE_API_URL), тож для деплою досить змінити одну змінну;
//  - токен із localStorage підставляється автоматично;
//  - на 401 із токеном (сесія завершилась, змінився JWT_SECRET) — вихід з акаунту.
const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const sentToken = error.config?.headers?.Authorization;
    if (error.response?.status === 401 && sentToken && localStorage.getItem('token')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.dispatchEvent(new Event('auth:expired'));
    }
    return Promise.reject(error);
  }
);

// Текст помилки від сервера або запасний варіант
export const errorMessage = (err, fallback = 'Щось пішло не так. Спробуйте ще раз.') =>
  err?.response?.data?.error || (err?.response ? fallback : 'Сервер недоступний. Перевірте, що бекенд запущено.');

export default api;
