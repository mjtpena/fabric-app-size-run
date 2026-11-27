/**
 * High-signal screenshots (6 PNGs). Run: SCREENSHOTS=1 npx playwright test e2e/screenshots.spec.ts
 */
import { test } from '@playwright/test';
import { openApp } from '@x10/shared/e2e';

const ADMIN = 'Alex Rivera';

async function dismissBanner(page: import('@playwright/test').Page) {
  await page.getByTestId('demo-banner').getByRole('button').first().click().catch(() => undefined);
}

test.describe('light', () => {
  test.use({ colorScheme: 'light' });

  test('stage light', async ({ page }, info) => {
    test.skip(!process.env.SCREENSHOTS, 'Set SCREENSHOTS=1');
    const phone = info.project.name === 'phone';
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page, '/', ADMIN);
    await dismissBanner(page);
    await page.waitForTimeout(500);
    await page.screenshot({
      path: phone ? 'docs/redesign/phone-light-stage.png' : 'docs/redesign/desktop-light-stage.png',
    });
  });

  test('lens + Today focus', async ({ page }, info) => {
    test.skip(!process.env.SCREENSHOTS || info.project.name === 'phone', 'desktop only');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page, '/', ADMIN);
    await dismissBanner(page);
    await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /vs Reference/ }).click();
    await page.getByRole('button', { name: /Unusual size mix: XL/ }).click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'docs/redesign/desktop-lens.png' });
  });

  test('primary tool (Cutting table)', async ({ page }, info) => {
    test.skip(!process.env.SCREENSHOTS || info.project.name === 'phone', 'desktop only');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page, '/cutting', ADMIN);
    await dismissBanner(page);
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'docs/redesign/desktop-tool.png', fullPage: true });
  });
});

test.describe('dark', () => {
  test.use({ colorScheme: 'dark' });

  test('stage dark', async ({ page }, info) => {
    test.skip(!process.env.SCREENSHOTS, 'Set SCREENSHOTS=1');
    const phone = info.project.name === 'phone';
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page, '/', ADMIN);
    await dismissBanner(page);
    await page.waitForTimeout(500);
    await page.screenshot({
      path: phone ? 'docs/redesign/phone-dark-stage.png' : 'docs/redesign/desktop-dark-stage.png',
    });
  });
});
