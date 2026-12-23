import { test, expect, mailbox, ACCOUNTS, PASSWORD } from './fixtures.js';

const signInForm = async (page, email, password) => {
  await page.goto('/login');
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[autocomplete=current-password]').fill(password);
  await page.locator('form button[type=submit]').click();
};
const hasSession = (page) => page.evaluate(() => Boolean(localStorage.getItem('token')));

test.describe('Вхід і доступ', () => {
  test('невірний пароль — помилка, правильний — вхід, потім вихід', async ({ openAs }) => {
    const page = await openAs();
    await signInForm(page, ACCOUNTS.user, 'wrong-password');
    await expect(page.getByRole('alert')).toContainText('Невірний email або пароль');
    expect(await hasSession(page)).toBe(false);

    await signInForm(page, ACCOUNTS.user, PASSWORD);
    await expect(page.locator('.user-menu-trigger')).toBeVisible();
    await page.locator('.user-menu-trigger').click();
    await page.locator('.dropdown-item.danger').click();
    await expect(page.locator('.user-menu-trigger')).toHaveCount(0);
    expect(await hasSession(page)).toBe(false);
  });

  test('закриті сторінки: гість → вхід, користувач не бачить кабінет і адмінку', async ({ openAs }) => {
    const guest = await openAs();
    for (const path of ['/favorites', '/merchant', '/admin']) {
      await guest.goto(path);
      await expect(guest).toHaveURL(/\/login/);
    }
    const user = await openAs('user');
    for (const path of ['/merchant', '/admin']) {
      await user.goto(path);
      await expect(user).toHaveURL(/4174\/$/);
    }
  });

  test('протермінований токен скидається, а не ламає сторінку', async ({ openAs }) => {
    const page = await openAs('admin');
    await page.goto('/admin');
    await expect(page.getByRole('tab').first()).toBeVisible();
    await page.evaluate(() => localStorage.setItem('token', 'expired.token.here'));
    await page.reload();
    await expect(page).toHaveURL(/\/login/);
    expect(await hasSession(page)).toBe(false);
  });

  test('невідома адреса показує сторінку 404', async ({ openAs }) => {
    const page = await openAs();
    await page.goto('/takoi-storinky-nemaie');
    await expect(page.locator('.not-found-code')).toBeVisible();
  });
});

test('Відновлення пароля листом (116)', async ({ openAs }) => {
  const page = await openAs();
  const before = (await mailbox()).resetLinks.length;

  await page.goto('/forgot-password');
  await page.locator('input[type=email]').fill(ACCOUNTS.user);
  await page.locator('form button[type=submit]').click();
  await expect(page.locator('.alert-success')).toContainText('Спам');
  await expect.poll(async () => (await mailbox()).resetLinks.length).toBe(before + 1);

  // Відкриваю посилання саме з листа
  const link = (await mailbox()).resetLinks.at(-1);
  const setPassword = async (value) => {
    await page.goto(link);
    for (const input of await page.locator('input[type=password]').all()) await input.fill(value);
    await page.locator('form button[type=submit]').click();
  };
  await setPassword('NewPass2026!');
  await expect(page.locator('body')).toContainText(/змінено/i);
  expect((await mailbox()).subjects.at(-1)).toBe('Пароль PromoHUB змінено');

  await setPassword('Another2026!');
  await expect(page.locator('body')).toContainText('недійсне');

  await signInForm(page, ACCOUNTS.user, 'NewPass2026!');
  await expect(page.locator('.user-menu-trigger')).toBeVisible();
});
