// Адаптивність (вимога 111): на жодній сторінці немає горизонтальної прокрутки
import { test, expect } from './fixtures.js';

const PAGES = {
  guest: ['/', '/places/1', '/login', '/register', '/forgot-password', '/takoi-storinky-nemaie'],
  user: ['/', '/favorites'],
  merchant: ['/merchant'],
  admin: ['/admin']
};

for (const width of [360, 390, 768, 1024, 1440, 1920]) {
  test(`Немає горизонтальної прокрутки на ${width}px`, async ({ openAs }) => {
    const problems = [];
    for (const [role, paths] of Object.entries(PAGES)) {
      const page = await openAs(role === 'guest' ? undefined : role, { width, height: 800 });
      const check = async (label) => {
        const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (extra > 0) problems.push(`${label}: +${extra}px`);
      };
      for (const path of paths) {
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        const tabs = page.getByRole('tab');
        const count = await tabs.count();
        await check(path);
        for (let i = 1; i < count; i++) {
          await tabs.nth(i).click();
          await page.waitForLoadState('networkidle');
          await check(`${path} → ${(await tabs.nth(i).innerText()).trim()}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });
}
