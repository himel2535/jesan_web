import { expect, test } from '@playwright/test';

const scene = /login-scene/;

test('wide screen: the welcome text, the picture and the form fit without scrolling', async ({
  page,
  context,
}) => {
  // The dark themes add a white plate around the logo, so they are measured as well.
  for (const { theme, ...size } of [
    { theme: 'glass', width: 1672, height: 941 },
    { theme: 'night', width: 1366, height: 768 },
    { theme: 'dark', width: 1280, height: 720 },
    { theme: 'light', width: 1280, height: 1024 },
  ]) {
    await context.addCookies([{ name: 'theme', value: theme, url: 'http://localhost:3000' }]);
    await page.setViewportSize(size);
    await page.goto('/login');
    const tagline = page.getByText('Manage your business smarter');
    const picture = page.locator('.login-stage img');
    await expect(picture).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();

    const text = (await tagline.boundingBox())!;
    const image = (await picture.boundingBox())!;
    const logo = (await page.getByRole('img', { name: 'Jesan Group' }).boundingBox())!;
    const card = (await page.locator('.login-card').boundingBox())!;
    expect(logo.y).toBeGreaterThan(0);
    expect(text.y + text.height).toBeLessThanOrEqual(image.y + 1);
    expect(image.x + image.width).toBeLessThanOrEqual(card.x);
    const credit = (await page.getByText('CodeTox-IT Ltd.').boundingBox())!;
    expect(credit.y).toBeGreaterThan(card.y + card.height);
    expect(credit.y + credit.height).toBeLessThanOrEqual(size.height);
    const overflow = await page.evaluate(() => [
      document.documentElement.scrollWidth - innerWidth,
      document.documentElement.scrollHeight - innerHeight,
    ]);
    expect(overflow).toEqual([0, 0]);
  }
});

test('phone: logo and form only, the picture is never downloaded', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (request) => requested.push(request.url()));
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/login', { waitUntil: 'networkidle' });

  await expect(page.getByRole('img', { name: 'Jesan Group' })).toBeVisible();
  await expect(page.getByLabel('Email or phone')).toBeVisible();
  await expect(page.locator('.login-stage')).toBeHidden();
  await expect(page.getByText('CodeTox-IT Ltd.')).toBeVisible();
  expect(requested.some((url) => scene.test(url))).toBe(false);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

test('language and theme menus work before signing in', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Theme: Glass' }).click();
  await page.getByRole('button', { name: 'Midnight Royal Blue' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');

  await page.getByRole('button', { name: 'Language: English' }).click();
  await page.getByRole('button', { name: 'বাংলা' }).click();
  await expect(page.getByRole('heading', { name: 'লগইন' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');
});
