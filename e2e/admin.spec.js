import { test, expect, promoCards, modal, openTab, chip, searchFor } from './fixtures.js';

test('Відхилення закладу: причина → виправлення → знову в черзі (114)', async ({ openAs }) => {
  const admin = await openAs('admin');
  await admin.goto('/admin');
  await openTab(admin, /Модерація/);
  await admin.locator('.venue-card', { hasText: 'Свіжий Маркет' }).getByRole('button', { name: 'Відхилити' }).click();
  const reject = modal(admin).getByRole('button', { name: 'Відхилити' });
  await expect(reject).toBeDisabled(); // без причини не можна
  await chip(modal(admin), 'Додайте робочий телефон').click();
  await reject.click();
  await expect(admin.locator('.moderation-rejected .venue-card')).toContainText('Додайте робочий телефон');

  const owner = await openAs('merchant');
  await owner.goto('/merchant');
  await expect(owner.locator('.attention-list')).toContainText('Додайте робочий телефон');
  await openTab(owner, /Заклади/);
  const card = owner.locator('.venue-card', { hasText: 'Свіжий Маркет' });
  await card.getByRole('button', { name: 'Виправити' }).click();
  await modal(owner).locator('input[type=tel]').fill('+380 67 555 44 33');
  await modal(owner).getByRole('button', { name: 'Зберегти й надіслати повторно' }).click();
  await expect(card).toContainText('Очікує модерації');

  await admin.reload();
  await openTab(admin, /Модерація/);
  await expect(admin.locator('.venue-card', { hasText: 'Свіжий Маркет' }).getByRole('button', { name: 'Відхилити' })).toBeVisible();
});

test('Приховування акції: зникає з каталогу, власник бачить причину (114)', async ({ openAs }) => {
  const title = 'Круасан за півціни до кави';
  const guest = await openAs();
  const expectInCatalog = async (count) => {
    await guest.goto('/');
    await searchFor(guest, 'Круасан');
    await expect(promoCards(guest)).toHaveCount(count);
  };
  await expectInCatalog(1);

  const admin = await openAs('admin');
  await admin.goto('/admin');
  await openTab(admin, /Акції/);
  const row = admin.locator('.row-item', { hasText: title });
  await row.getByLabel('Приховати з каталогу').click();
  await chip(modal(admin), 'Неправдива знижка').click();
  await modal(admin).getByRole('button', { name: 'Приховати' }).click();
  await expect(row).toContainText('Неправдива знижка');
  await expectInCatalog(0);

  const owner = await openAs('merchant');
  await owner.goto('/merchant');
  await expect(owner.locator('.attention-list')).toContainText('Неправдива знижка');

  await row.getByLabel('Показати в каталозі').click();
  await expect(row.getByLabel('Приховати з каталогу')).toBeVisible();
  await expectInCatalog(1);
});

test('Вкладка «Заклади»: пошук, зняття з публікації, видалення', async ({ openAs }) => {
  const admin = await openAs('admin');
  await admin.goto('/admin');
  await openTab(admin, /Заклади/);
  const rows = admin.locator('.place-row');
  await expect(rows).toHaveCount(6);

  await admin.locator('.list-search input').fill('Львів');
  await expect(rows).toHaveCount(2);
  await admin.locator('.list-search input').fill('');

  const studio = rows.filter({ hasText: 'Студія краси' });
  await studio.getByLabel('Зняти з публікації').click();
  await chip(modal(admin), 'Схоже на дублікат').click();
  await modal(admin).getByRole('button', { name: 'Зняти з публікації' }).click();
  await expect(studio).toContainText('Відхилено');

  const pizzeria = rows.filter({ hasText: 'Піцерія' });
  await pizzeria.getByLabel('Видалити заклад').click();
  await expect(modal(admin)).toContainText('4 акції');
  await modal(admin).locator('input').fill('Піцерія «Нонна»');
  await modal(admin).getByRole('button', { name: 'Видалити заклад' }).click();
  await expect(rows).toHaveCount(5);

  const guest = await openAs();
  await guest.goto('/');
  await expect(promoCards(guest)).toHaveCount(10); // 16 − 4 акції піцерії − 2 акції студії
});

test('Список користувачів завантажується', async ({ openAs }) => {
  const admin = await openAs('admin');
  await admin.goto('/admin');
  await openTab(admin, /Користувачі/);
  await expect(admin.getByText('merchant@promohub.ua')).toBeVisible();
  await expect(admin.getByText('user@promohub.ua')).toBeVisible();
});
