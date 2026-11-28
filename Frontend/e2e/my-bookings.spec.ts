import { test, expect } from '@playwright/test';

test('my bookings groups repeated same-stay room bookings and shows guest name', async ({ page }) => {
  const room = {
    id: 501,
    name: 'Skyline Suite',
    type: 'suite',
  };
  await page.addInitScript(() => {
    sessionStorage.setItem('user', JSON.stringify({
      user: {
        id: 42,
        full_name: 'Taylor Guest',
        username: 'taylor@example.com',
        email: 'taylor@example.com',
      },
      token: 'test-token',
    }));
  });
  await page.route('http://127.0.0.1:8000/bookings/', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          id: 1,
          room,
          check_in: '2026-12-10',
          check_out: '2026-12-12',
          quantity: 1,
        },
        {
          id: 2,
          room,
          check_in: '2026-12-10',
          check_out: '2026-12-12',
          quantity: 2,
        },
        {
          id: 3,
          room,
          check_in: '2026-12-20',
          check_out: '2026-12-21',
          quantity: 1,
        },
      ]),
    })
  );

  await page.goto('/my-bookings');

  await expect(page.getByRole('heading', { name: 'Hotel Skyline' })).toBeVisible();
  await expect(page.locator('.navbar-user')).toContainText('Taylor Guest');
  await expect(page.locator('.booking-card')).toHaveCount(2);
  await expect(page.locator('.booking-room-count').first()).toHaveText('3 rooms');
  await expect(page.locator('.booking-room-count').last()).toHaveText('1 room');
});
