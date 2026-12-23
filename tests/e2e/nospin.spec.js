import { test, expect } from '@playwright/test';

test('Mobile throw brings the canvas back into view', async ({ page }) => {
  await page.setViewportSize({width: 375, height: 667});
  await page.goto('src/nospin.html');
  await expect(page.locator('#grip')).toHaveValue('Ukazovák na hřbetu u těžiště');
  await page.locator('#wrist').fill('10');
  await page.locator('#slow').uncheck();
  await page.evaluate(() => window.scrollTo(0, 300));
  await page.locator('#go').click();
  await expect(page.locator('canvas')).toBeInViewport({ratio: 1});
  await expect(page.locator('#go')).toHaveText('Hodit znovu', {timeout: 15000});
});
