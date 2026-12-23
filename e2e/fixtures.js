import { test as base, expect } from '@playwright/test';

export { expect };

const API = 'http://localhost:5055/api';
const CONTROL = 'http://127.0.0.1:5056';

// Тестові акаунти з db/seed.sql бекенду
export const PASSWORD = 'Promo2026!';
export const ACCOUNTS = {
  user: 'user@promohub.ua',
  merchant: 'merchant@promohub.ua',
  admin: 'admin@promohub.ua'
};

const json = async (res) => {
  if (!res.ok) throw new Error(`${res.url} → ${res.status}: ${await res.text()}`);
  return res.json();
};

const signIn = async (email) =>
  json(
    await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: PASSWORD })
    })
  );

// Листи, які тестовий сервер «надіслав»
export const mailbox = async () => json(await fetch(`${CONTROL}/mail`));

// Запит до API від імені тестового акаунта
export const apiGet = async (role, path) => {
  const { token } = await signIn(ACCOUNTS[role]);
  return json(await fetch(API + path, { headers: { Authorization: `Bearer ${token}` } }));
};

export const test = base.extend({
  // Перед кожним тестом база повертається до початкових демо-даних
  resetDb: [
    // eslint-disable-next-line no-empty-pattern -- Playwright вимагає саме такий запис
    async ({}, provide) => {
      await json(await fetch(`${CONTROL}/reset`, { method: 'POST' }));
      await provide();
    },
    { auto: true }
  ],

  // openAs('admin', { width: 390 }) → сторінка в окремому вікні, вже з виконаним входом; openAs() — гість.
  // Після тесту перевіряє, що на жодній сторінці не було помилок JavaScript.
  openAs: async ({ browser, baseURL }, provide) => {
    const contexts = [];
    const errors = [];

    await provide(async (role, { width = 1440, height = 900 } = {}) => {
      const context = await browser.newContext({ baseURL, viewport: { width, height }, locale: 'uk-UA', timezoneId: 'Europe/Kyiv' });
      contexts.push(context);
      // Кнопка Google і карта для тестів не потрібні, без них сторінки не залежать від інтернету
      await context.route(/(accounts|maps)\.google\.com/, (route) => route.abort());
      if (role) {
        const session = await signIn(ACCOUNTS[role]);
        // Лише один раз: якщо людина вийде з акаунта, перезавантаження не повинно повернути вхід
        await context.addInitScript((s) => {
          if (window.top !== window || sessionStorage.getItem('e2e_signed_in')) return;
          sessionStorage.setItem('e2e_signed_in', '1');
          localStorage.setItem('token', s.token);
          localStorage.setItem('user', JSON.stringify(s.user));
        }, session);
      }
      const page = await context.newPage();
      page.on('pageerror', (error) => errors.push(error.message));
      return page;
    });

    await Promise.all(contexts.map((c) => c.close()));
    expect(errors, 'помилки JavaScript на сторінках').toEqual([]);
  }
});

// Часто вживані елементи
export const promoCards = (page) => page.locator('.promo-card');
export const modal = (page) => page.getByRole('dialog');
export const openTab = (page, name) => page.getByRole('tab', { name }).click();
export const chip = (page, text) => page.locator('.filter-chip', { hasText: text });
export const searchFor = async (page, text) => {
  const answer = page.waitForResponse((r) => r.url().includes('/api/promotions?') && r.url().includes('search='));
  await page.locator('.header-search').fill(text);
  await answer;
};
