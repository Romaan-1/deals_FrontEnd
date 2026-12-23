// Шлях бізнесу: реєстрація → заклад → акція → модерація → каталог, а також аналітика й видалення
import { test, expect, promoCards, modal, openTab, searchFor, apiGet } from './fixtures.js';

test('Новий заклад проходить шлях від реєстрації до каталогу', async ({ openAs }) => {
  const shop = await openAs();

  await test.step('реєстрація як «Маю заклад»', async () => {
    await shop.goto('/register');
    await shop.locator('.role-option', { hasText: 'Маю заклад' }).click();
    await shop.locator('input[autocomplete=name]').fill('Олена Коваль');
    await shop.locator('input[type=email]').fill('olena@test.ua');
    await shop.locator('input[autocomplete=new-password]').fill('secret123');
    await shop.locator('form button[type=submit]').click();
    await expect(shop).toHaveURL(/\/merchant$/);
    await expect(shop.getByText('Почніть за 3 кроки')).toBeVisible();
  });

  await test.step('додає заклад — він іде на модерацію', async () => {
    await shop.getByText('Додати перший заклад').click();
    await shop.locator('#place-form input').first().fill('Борщ і Сало');
    await shop.getByPlaceholder('вул. Театральна, 12').fill('вул. Шевченка, 1');
    await shop.locator('#place-form input[type=tel]').fill('+380 50 123 45 67');
    await shop.getByRole('button', { name: 'Надіслати на перевірку' }).click();
    await expect(shop.locator('body')).toContainText('Очікує модерації');
  });

  await test.step('створює акцію', async () => {
    await shop.locator('.page-header-actions').getByText('Нова акція').click();
    await shop.getByPlaceholder('1+1 на капучино до 11:00').fill('Борщ дня');
    await shop.getByPlaceholder('-30%').fill('-40%');
    await shop.locator('#promo-form').getByText('+3 дні').click();
    await shop.getByRole('button', { name: 'Опублікувати' }).click();
    await expect(shop.locator('.row-item', { hasText: 'Борщ дня' })).toContainText('Чекає модерації закладу');
  });

  const guest = await openAs();
  await test.step('до перевірки акції в каталозі немає', async () => {
    await guest.goto('/');
    await searchFor(guest, 'Борщ дня');
    await expect(promoCards(guest)).toHaveCount(0);
  });

  await test.step('адмін підтверджує заклад', async () => {
    const admin = await openAs('admin');
    await admin.goto('/admin');
    await openTab(admin, /Модерація/);
    const card = admin.locator('.venue-card', { hasText: 'Борщ і Сало' });
    await expect(card).toContainText('olena@test.ua');
    await card.getByRole('button', { name: 'Підтвердити' }).click();
    await expect(card).toHaveCount(0);
  });

  await test.step('акція з’явилась у каталозі', async () => {
    await guest.goto('/');
    await searchFor(guest, 'Борщ дня');
    await expect(promoCards(guest)).toHaveCount(1);
  });
});

test('Аналітика: дії покупця потрапляють у кабінет, свої перегляди не рахуються (121)', async ({ openAs }) => {
  const totals = async () => (await apiGet('merchant', '/merchant/analytics?days=7')).totals;
  const before = await totals();

  const owner = await openAs('merchant');
  await owner.goto('/places/1');
  await owner.waitForTimeout(6000); // перегляд рахується через 1 с, пачка подій іде раз на 4 с
  expect((await totals()).place_views).toBe(before.place_views);

  const guest = await openAs();
  await guest.goto('/places/1');
  await guest.locator('.promo-take-btn').first().click();
  await expect.poll(async () => (await totals()).clicks, { timeout: 10_000 }).toBe(before.clicks + 1);
  await expect.poll(async () => (await totals()).place_views, { timeout: 10_000 }).toBe(before.place_views + 1);

  await owner.goto('/merchant');
  await openTab(owner, /Аналітика/);
  await expect(owner.locator('.an-tile').first()).toBeVisible();
  await expect(owner.locator('.an-hit')).toHaveCount(7);
  await owner.getByRole('button', { name: '30 днів' }).click();
  await expect(owner.locator('.an-hit')).toHaveCount(30);
  await owner.getByRole('button', { name: 'Таблиця' }).click();
  await expect(owner.locator('.an-chart-panel tbody tr')).toHaveCount(30);
});

test('Власник видаляє заклад лише після введення назви (телефон)', async ({ openAs }) => {
  const page = await openAs('merchant', { width: 390, height: 844 });
  await page.goto('/merchant');
  await openTab(page, /Заклади/);
  await expect(page.locator('.venue-card')).toHaveCount(6);
  await page.getByLabel('Видалити заклад Свіжий Маркет').click();

  const confirm = modal(page).getByRole('button', { name: 'Видалити заклад' });
  await expect(confirm).toBeDisabled();
  await modal(page).locator('input').fill('Свіжий');
  await expect(confirm).toBeDisabled();
  await modal(page).locator('input').fill('Свіжий Маркет');
  await confirm.click();
  await expect(page.locator('.venue-card')).toHaveCount(5);
});
