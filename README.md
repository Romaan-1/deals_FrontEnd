# PromoHUB — Frontend

Веб-інтерфейс платформи локальних акцій і знижок: React 19, Vite, React Router, axios, lucide-react.
Працює з бекендом [deals_BackEnd](https://github.com/Romaan-1/deals_BackEnd).

## Запуск

```bash
npm install
cp .env.example .env     # адреса бекенду та Google Client ID
npm run dev              # http://localhost:5173
```

Бекенд має бути запущений (за замовчуванням `http://localhost:5000`).

## Налаштування (.env)

| Змінна | Призначення |
|---|---|
| `VITE_API_URL` | Адреса бекенду без `/api`, напр. `https://promohub-api.onrender.com` |
| `VITE_GOOGLE_CLIENT_ID` | Client ID для входу через Google |

## Структура

```
src/
  api/client.js        єдиний axios-клієнт: адреса з .env, токен, вихід при 401
  config.js            змінні оточення
  hooks/useFavorites   логіка «обраного» для всіх сторінок
  components/          шапка, футер, картка акції, модалки, поля форм (ui.jsx)
  pages/               MainPage, PlacePage, AuthPage, FavoritesPage,
                       MerchantCabinet, AdminPanel, ResetPasswordPage, NotFoundPage
  styles/ui.css        спільні стилі сторінок + адаптив
  index.css            змінні теми, головна сторінка
```

## Сторінки

| Шлях | Доступ | Що там |
|---|---|---|
| `/` | усі | каталог акцій, фільтри, популярні заклади |
| `/place/:id` | усі | заклад, його акції, відгуки, карта |
| `/login`, `/register`, `/forgot-password` | гості | вхід, реєстрація, відновлення пароля |
| `/favorites` | після входу | збережені акції (активні / завершені) |
| `/merchant` | бізнес, адмін | кабінет: огляд, акції, заклади |
| `/admin` | адмін | модерація, користувачі, акції |

## Адаптивність

Інтерфейс перевірено на ширинах 360, 390, 768, 1024 і 1440 px.
На телефоні (≤ 768 px) з'являється нижня панель навігації, модальні вікна відкриваються «шторкою» знизу,
таблиці перетворюються на картки.