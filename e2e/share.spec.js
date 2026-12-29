import { expect, modal, promoCards, test } from './fixtures';

const TITLE = 'Бізнес-ланч у будні';

test.describe('Поділитися акцією', () => {
  test('кнопка на картці показує месенджери й копіює посилання, яке відкриває акцію', async ({ openAs }) => {
    const page = await openAs();
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/');
    await promoCards(page).filter({ hasText: TITLE }).getByRole('button', { name: 'Поділитися' }).click();

    const link = await modal(page).getByLabel('Посилання на акцію').inputValue();
    expect(link).toMatch(/\/promo\/\d+$/);
    for (const [name, start] of [
      ['Telegram', 'https://t.me/share/url?url='],
      ['Viber', 'viber://forward?text='],
      ['WhatsApp', 'https://wa.me/?text=']
    ]) {
      const href = await modal(page).getByRole('link', { name }).getAttribute('href');
      expect(href.startsWith(start)).toBe(true);
      expect(decodeURIComponent(href)).toContain(link);
      expect(decodeURIComponent(href)).toContain(TITLE);
    }

    await modal(page).getByRole('button', { name: 'Копіювати' }).click();
    await expect(modal(page).getByRole('button', { name: 'Скопійовано' })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(link);

    await page.goto(link);
    await expect(page.getByRole('heading', { level: 1, name: TITLE })).toBeVisible();
    await expect(page).toHaveTitle(`${TITLE} - PromoHUB`);
    await expect(page.locator('.promo-page')).toContainText('Умови акції');
    await page.locator('.promo-modal-place').click();
    await expect(page).toHaveURL(/\/places\/\d+$/);
  });

  test('на телефоні відкривається системне меню', async ({ openAs }) => {
    const page = await openAs(null, { width: 390, height: 844 });
    await page.addInitScript(() => {
      const original = window.matchMedia.bind(window);
      window.matchMedia = (q) => (q === '(pointer: coarse)' ? { matches: true } : original(q));
      Object.defineProperty(navigator, 'share', { configurable: true, value: async (data) => { window.sharedData = data; } });
    });
    await page.goto('/');
    await promoCards(page).filter({ hasText: TITLE }).getByRole('button', { name: 'Поділитися' }).click();
    const data = await page.evaluate(() => window.sharedData);
    expect(data.title).toBe(TITLE);
    expect(data.url).toMatch(/\/promo\/\d+$/);
    await expect(modal(page)).toHaveCount(0);
  });

  test('неіснуюча акція та гість, який зберігає в обране', async ({ openAs }) => {
    const page = await openAs();
    await page.goto('/promo/999999');
    await expect(page.locator('.empty-title')).toHaveText('Акцію не знайдено');

    await page.goto('/');
    await promoCards(page).filter({ hasText: TITLE }).locator('.promo-title-btn').click();
    await modal(page).getByRole('button', { name: 'Поділитися' }).click();
    await page.goto(await modal(page).getByLabel('Посилання на акцію').inputValue());
    await page.getByRole('button', { name: 'В обране' }).click();
    await expect(page).toHaveURL(/\/login$/);
  });
});
