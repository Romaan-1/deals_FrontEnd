import { test, expect, promoCards, modal, chip, searchFor } from './fixtures.js';

test.describe('Каталог', () => {
  test('показує лише акції перевірених закладів і довантажує картки (102)', async ({ openAs }) => {
    const page = await openAs();
    await page.goto('/');
    await expect(promoCards(page)).toHaveCount(12);
    await expect(page.locator('.load-more-note')).toContainText('12 з 16');

    await page.getByRole('button', { name: 'Показати ще' }).click();
    await expect(promoCards(page)).toHaveCount(16);
    await expect(page.locator('.load-more')).toHaveCount(0);
    await expect(promoCards(page).filter({ hasText: 'Фрукти за суперціною' })).toHaveCount(0);
  });

  test('пошук шле один запит, а не по запиту на літеру (103)', async ({ openAs }) => {
    const page = await openAs();
    await page.goto('/');
    await expect(promoCards(page)).toHaveCount(12);
    const requests = [];
    page.on('request', (r) => r.url().includes('search=') && requests.push(decodeURIComponent(r.url())));

    await page.locator('.header-search').pressSequentially('піца', { delay: 50 });
    await expect(promoCards(page)).toHaveCount(3);
    expect(requests).toHaveLength(1);
    expect(requests[0]).toContain('search=піца');
  });

  test('фільтр за знижкою і сортування (122)', async ({ openAs }) => {
    const page = await openAs();
    await page.goto('/');
    await chip(page, 'Хіти від 50%').click();
    await expect(promoCards(page)).toHaveCount(3);
    const discounts = await page.locator('.discount-badge').allInnerTexts();
    for (const d of discounts) expect(parseInt(d.replace(/\D/g, ''), 10)).toBeGreaterThanOrEqual(50);

    await chip(page, 'Усі пропозиції').click();
    await page.locator('.sort-btn').click();
    await page.locator('.sort-option', { hasText: 'Найбільша знижка' }).click();
    await expect(page.locator('.discount-badge').first()).toHaveText('-60%');
  });

  test('вибране місто зберігається після перезавантаження (101)', async ({ openAs }) => {
    const page = await openAs();
    await page.goto('/');
    await page.locator('.header button:has(svg.lucide-map-pin)').first().click();
    await modal(page).locator('.region-item', { hasText: 'Львів' }).click();
    await expect(page.locator('.header')).toContainText('Львів');
    await page.reload();
    await expect(page.locator('.header')).toContainText('Львів');
    await expect(promoCards(page)).toHaveCount(7);
  });

  test('таймер і кольори бейджів (108, 112)', async ({ openAs }) => {
    const page = await openAs();
    await page.goto('/');
    await page.getByRole('button', { name: 'Показати ще' }).click();
    await expect(promoCards(page)).toHaveCount(16);

    await expect(page.locator('.countdown', { hasText: /Діє ще \d+ (день|дні|днів)/ }).first()).toBeVisible();
    await expect(page.locator('.countdown', { hasText: /Закінчується через \d+ год \d+ хв/ }).first()).toBeVisible();

    const colors = { '-50%': 'rgb(239, 68, 68)', '1+1': 'rgb(139, 92, 246)', Комбо: 'rgb(249, 115, 22)', '-100 грн': 'rgb(37, 99, 235)' };
    for (const [text, color] of Object.entries(colors)) {
      await expect(page.locator('.discount-badge').getByText(text, { exact: true }).first()).toHaveCSS('background-color', color);
    }
  });
});

test.describe('Сторінка закладу', () => {
  test('адреса /places/:id, старе посилання /place/:id теж працює (104)', async ({ openAs }) => {
    const page = await openAs();
    await page.goto('/place/1');
    await expect(page).toHaveURL(/\/places\/1$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('ТехноДім');
  });

  test('користувач залишає відгук, рейтинг оновлюється (120)', async ({ openAs }) => {
    const page = await openAs('user');
    await page.goto('/places/1');
    await page.locator('.star-picker button').nth(3).click();
    await page.locator('.review-form textarea').fill('Швидка доставка, рекомендую!');
    await page.locator('.review-form button[type=submit]').click();
    await expect(page.locator('.review-list')).toContainText('Швидка доставка, рекомендую!');
    await expect(page.locator('.place-hero')).toContainText('4.0');
  });

  test('неіснуючий заклад не ламає сторінку', async ({ openAs }) => {
    const page = await openAs();
    await page.goto('/places/999999');
    await expect(page.locator('body')).toContainText(/не знайдено/i);
  });
});

test('Пошук без результатів показує порожній стан', async ({ openAs }) => {
  const page = await openAs();
  await page.goto('/');
  await searchFor(page, 'такогонемає');
  await expect(promoCards(page)).toHaveCount(0);
  await expect(page.locator('.empty-title')).toBeVisible();
});

test.describe('Деталі акції', () => {
  test('клік по назві відкриває вікно з умовами, терміном і закладом', async ({ openAs }) => {
    const page = await openAs('user');
    await page.goto('/');
    const card = promoCards(page).filter({ hasText: 'Бізнес-ланч у будні' });
    await card.locator('.promo-title-btn').click();
    await expect(modal(page)).toContainText('Умови акції');
    await expect(modal(page)).toContainText('З 12:00 до 15:00.');

    await modal(page).getByRole('button', { name: 'В обране' }).click();
    await expect(modal(page).getByRole('button', { name: 'В обраному' })).toBeVisible();

    await modal(page).locator('.promo-modal-place').click();
    await expect(page).toHaveURL(/\/places\/\d+$/);
    await expect(modal(page)).toHaveCount(0);
  });

  test('«Встигніть забрати»: найближчі до завершення, «Усі» сортує каталог, у пошуку блок сховано', async ({ openAs }) => {
    const page = await openAs();
    await page.goto('/');
    const cards = page.locator('.ending-card');
    await expect(cards).toHaveCount(3);
    await expect(cards.first()).toContainText('Знижка на смарт-годинники');

    await cards.first().click();
    await expect(modal(page)).toContainText('Знижка на смарт-годинники');
    await page.keyboard.press('Escape');
    await expect(modal(page)).toHaveCount(0);

    await page.locator('.ending-all').click();
    await expect(page.locator('.sort-btn')).toContainText('Скоро закінчуються');
    await expect(promoCards(page).first()).toContainText('Знижка на смарт-годинники');

    await searchFor(page, 'піца');
    await expect(page.locator('.ending-section')).toHaveCount(0);
  });

  test('фото акції масштабується повністю, а не обрізається', async ({ openAs }) => {
    const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const page = await openAs();
    await page.route('**/api/promotions?*', async (route) => {
      const res = await route.fetch();
      const body = (await res.json()).map((p) => ({ ...p, image_url: 'https://img.test/photo.png' }));
      await route.fulfill({ response: res, json: body });
    });
    await page.route('https://img.test/**', (route) =>
      route.fulfill({ contentType: 'image/png', body: Buffer.from(pixel.split(',')[1], 'base64') })
    );
    await page.goto('/');
    await expect(promoCards(page).first().locator('.promo-media-img')).toHaveCSS('object-fit', 'contain');
  });

  test('лічильник у банері не залежить від пошуку', async ({ openAs }) => {
    const page = await openAs();
    await page.goto('/');
    const counter = page.locator('.hero-stat strong').first();
    await expect(counter).toHaveText(/^[1-9]\d*$/);
    const before = await counter.innerText();
    await searchFor(page, 'zzzqqq');
    await expect(promoCards(page)).toHaveCount(0);
    await expect(counter).toHaveText(before);
  });
});