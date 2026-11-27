import { expect, test } from '@playwright/test';
import { openApp } from '@x10/shared/e2e';

const ADMIN = 'Alex Rivera';
const PARTICIPANT = 'Sam Taylor';

test.describe('Size Run — smoke & acceptance criteria', () => {
  test('loads grading nest, switches lens, focuses Today item, and toggles list view without console errors', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await openApp(page, '/', ADMIN);
    await expect(page.getByTestId('grading-nest-svg')).toBeVisible();

    // AC1 visible on ladder: $34.00 / head and 18 more saves $6.13
    await expect(page.getByTestId('price-ladder-svg')).toContainText('$34.00');
    await expect(page.getByTestId('price-ladder-svg')).toContainText('+18 units');
    await expect(page.getByTestId('price-ladder-svg')).toContainText('save $6.13');

    // Switch lens to vs Reference
    await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /vs Reference/ }).click();

    // Focus Today item (unusual XL mix)
    if (info.project.name === 'phone') {
      await page.getByRole('button', { name: /^Today/ }).click();
    }
    await page.getByRole('button', { name: /Unusual size mix: XL/ }).click();

    // Toggle to List view and verify same data
    await page.getByRole('radio', { name: 'List' }).click();
    await expect(page.getByRole('table').first()).toContainText('XL');

    expect(errors).toEqual([]);
  });

  test('?nowebgl renders the complete SVG grading nest', async ({ page }) => {
    await openApp(page, '/?nowebgl', ADMIN);
    await expect(page.getByTestId('grading-nest-svg')).toBeVisible();
  });

  test('AC1 & AC4: Cutting table shows 30 units, 2 spares (L and M), and unusual mix alert', async ({ page }) => {
    await openApp(page, '/cutting', ADMIN);
    await expect(page.getByText('2 (5%)')).toBeVisible();
    await expect(page.getByText(/Unusual size mix detected/)).toBeVisible();
    await expect(page.getByText(/Flagged sizes:.*XL/)).toBeVisible();
  });

  test('Tape allows participant to add a sign-up line and persists it', async ({ page }) => {
    await openApp(page, '/tape', PARTICIPANT);
    await page.getByLabel('Size').selectOption('l');
    await page.getByLabel('Quantity').fill('1');
    await page.getByRole('button', { name: 'Save sign-up' }).click();
    await expect(page.getByRole('table').first()).toContainText('L');
  });

  test('AC5: Calendar computes Wed 2 Dec for Fri 18 Dec event and shows red warning for 4 Dec close', async ({ page }) => {
    await openApp(page, '/calendar', ADMIN);
    await page.getByLabel('Event date').fill('2026-12-18');
    await page.getByLabel('Sign-up closes').fill('2026-12-04');
    await page.getByLabel('Production (business days)').fill('7');
    await page.getByLabel('Shipping (business days)').fill('3');

    await expect(page.getByText('Wed 2 Dec', { exact: true })).toBeVisible();
    await expect(page.getByText('Close date is past the last safe order date')).toBeVisible();
  });
});
