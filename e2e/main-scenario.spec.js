// Основний сценарій із вимоги 115: вибір регіону → відкриття закладу → збереження в обране
import { test, expect, promoCards, modal } from './fixtures.js';

for (const { device, width, height, cityButton } of [
  { device: 'комп’ютер', width: 1440, height: 900, cityButton: '.header button:has(svg.lucide-map-pin)' },
  { device: 'телефон', width: 390, height: 844, cityButton: '.bottom-nav-item:has-text("Місто")' }
]) {
  test(`Регіон → заклад → обране (${device})`, async ({ openAs }) => {
    const page = await openAs('user', { width, height });

    await test.step('вибираю Коломию — у каталозі лише її акції', async () => {
      await page.goto('/');
      await expect(promoCards(page)).toHaveCount(12);
      await page.locator(cityButton).first().click();
      await modal(page).locator('.region-item', { hasText: 'Коломия' }).click();
      await expect(modal(page)).toHaveCount(0);
      await expect(promoCards(page)).toHaveCount(7);
    });

    await test.step('відкриваю заклад із популярних', async () => {
      await page.locator('.place-card', { hasText: 'Кава на Театральній' }).click();
      await expect(page).toHaveURL(/\/places\/\d+$/);
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Кава на Театральній');
      await expect(promoCards(page)).toHaveCount(3);
    });

    const promo = promoCards(page).filter({ hasText: 'Десерт дня до кави' });
    await test.step('зберігаю акцію в обране', async () => {
      await promo.getByLabel('Зберегти в обране').click();
      await expect(promo.getByLabel('Видалити з обраного')).toBeVisible();
    });

    await test.step('акція є на сторінці «Обране» і лишається після перезавантаження', async () => {
      await page.goto('/favorites');
      await expect(promoCards(page)).toHaveCount(1);
      await expect(promoCards(page)).toContainText('Десерт дня до кави');
      await page.reload();
      await expect(promoCards(page)).toHaveCount(1);
    });
  });
}
