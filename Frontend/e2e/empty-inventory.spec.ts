import { test, expect } from '@playwright/test';

test('empty inventory is explained on booking and all rooms pages', async ({ page }) => {
  await page.route('http://127.0.0.1:8000/rooms/', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '[]',
    })
  );

  await page.goto('/');
  await expect(page.getByText('No room types are configured. Please add rooms in the admin.')).toBeVisible();

  await page.getByRole('link', { name: 'All Rooms' }).click();
  await expect(page.getByText('No rooms are currently listed.', { exact: true })).toBeVisible();
});
