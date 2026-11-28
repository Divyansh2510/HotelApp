import { test, expect } from '@playwright/test';

test('home page loads rooms from the Django API', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Hotel Skyline' })).toBeVisible();

  const response = await request.get('http://127.0.0.1:8000/rooms/');
  expect(response.ok()).toBeTruthy();
  const rooms = await response.json();
  expect(Array.isArray(rooms)).toBeTruthy();

  await page.getByRole('link', { name: 'All Rooms' }).click();
  await expect(page).toHaveURL(/\/all-rooms$/);
  await expect(page.locator('.rooms-list')).toBeAttached();
});

test('homepage fits a mobile viewport without horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');

  await expect(page.getByRole('navigation')).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth,
  }));

  expect(dimensions.documentWidth).toBeLessThanOrEqual(dimensions.viewportWidth);
});
