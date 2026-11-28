import { test, expect } from '@playwright/test';

test('invalid credentials show an authentication error', async ({ page }) => {
  await page.goto('/auth');
  await page.getByPlaceholder('you@example.com').fill('missing@example.invalid');
  await page.getByPlaceholder('Enter your password').fill('NotThePassword123!');
  await page.getByRole('button', { name: 'Log In' }).click();

  await expect(page.getByRole('alert')).toContainText('Login failed');
  await expect(page).toHaveURL(/\/auth$/);
});
