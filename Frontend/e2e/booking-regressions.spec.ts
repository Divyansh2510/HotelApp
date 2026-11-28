import { test, expect } from '@playwright/test';

const room = {
  id: 9001,
  name: 'Browser Test Room',
  type: 'standard',
  pricePerNight: 100,
  currency: 'USD',
  maxOccupancy: 2,
  defaultInventory: 2,
  availableInventory: 2,
  description: 'Room used by browser regression tests.',
  images: [],
};

async function mockRoomCatalog(page) {
  await page.route('http://127.0.0.1:8000/rooms/', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([room]),
    })
  );
}

async function mockAvailability(page, availableInventory = 2) {
  await page.route(/\/availability\/\?/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ ...room, availableInventory }]),
    })
  );
}

async function chooseTwoNights(page) {
  await page.locator('.date-switcher').nth(1).click();
  for (const day of [10, 11]) {
    await page.locator('.calendar-day:not(.overflow)')
      .getByText(String(day), { exact: true })
      .click();
  }
  await page.getByRole('button', { name: 'Check Availability' }).click();
}

test('logged-out guests are redirected to authentication when booking', async ({ page }) => {
  await mockRoomCatalog(page);
  await mockAvailability(page);
  await page.goto('/');
  await chooseTwoNights(page);
  await page.getByRole('button', { name: 'Book 1 room(s)' }).click();

  await expect(page).toHaveURL(/\/auth$/);
});

test('logged-out homepage presents a hotel hero and booking section', async ({ page }) => {
  await mockRoomCatalog(page);
  await page.goto('/');

  await expect(page.getByText('Stay somewhere worth remembering.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Explore rooms' })).toHaveAttribute('href', '/all-rooms');
  await expect(page.getByRole('link', { name: 'Check availability' })).toHaveAttribute('href', '#availability');
  await expect(page.getByText('Flexible dates')).toBeVisible();
});

test('authenticated homepage uses a split booking workspace', async ({ page }) => {
  await mockRoomCatalog(page);
  await mockAvailability(page);
  await page.addInitScript(() => {
    sessionStorage.setItem('user', JSON.stringify({
      user: { id: 42 },
      token: 'test-token',
    }));
  });

  await page.goto('/');
  await chooseTwoNights(page);

  await expect(page.getByRole('heading', { name: 'Plan your stay' })).toBeVisible();
  await expect(page.locator('.calendar-panel')).toBeVisible();
  await expect(page.locator('.availability-results')).toBeVisible();
  await expect(page.locator('.filtered-rooms')).toBeVisible();
  await expect(page.locator('.selected-stay').getByText('Check-in', { exact: true })).toBeVisible();
  await expect(page.locator('.selected-stay').getByText('Check-out', { exact: true })).toBeVisible();
});

test('authenticated room cards occupy separate grid rows without overlap', async ({ page }) => {
  const rooms = [room, { ...room, id: 9002, name: 'Second Test Room' }, { ...room, id: 9003, name: 'Third Test Room' }];
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route('http://127.0.0.1:8000/rooms/', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(rooms),
    })
  );
  await page.route(/\/availability\/\?/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(rooms.map((testRoom) => ({ ...testRoom, availableInventory: 2 }))),
    })
  );
  await page.addInitScript(() => {
    sessionStorage.setItem('user', JSON.stringify({
      user: { id: 42 },
      token: 'test-token',
    }));
  });

  await page.goto('/');
  await chooseTwoNights(page);

  const cards = page.locator('.filtered-rooms .room-card');
  await expect(cards).toHaveCount(3);
  const firstCard = await cards.nth(0).boundingBox();
  const thirdCard = await cards.nth(2).boundingBox();
  expect(firstCard).not.toBeNull();
  expect(thirdCard).not.toBeNull();
  expect(thirdCard.y).toBeGreaterThanOrEqual(firstCard.y + firstCard.height);
});

test('room cards show date availability, not default inventory', async ({ page }) => {
  await mockRoomCatalog(page);
  await mockAvailability(page);
  await page.goto('/');
  await chooseTwoNights(page);

  await expect(page.getByText('2 room(s) available for these dates')).toBeVisible();
  await expect(page.getByText(/Default Inventory/)).toHaveCount(0);
});

test('a saved persistent login is not restored in a fresh browser session', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('user', JSON.stringify({
      user: { id: 42 },
      token: 'old-token',
    }));
  });

  await page.goto('/');

  await expect(page.getByRole('link', { name: 'Login' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'My Bookings' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('user'))).toBeNull();
});

test('availability query preserves local dates in a non-UTC timezone', async ({ browser }) => {
  const context = await browser.newContext({ timezoneId: 'Asia/Kolkata' });
  const page = await context.newPage();
  let requestedDates;
  await mockRoomCatalog(page);
  await page.route(/\/availability\/\?/, async (route) => {
    requestedDates = new URL(route.request().url()).searchParams;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ ...room, availableInventory: 0 }]),
    });
  });
  await page.goto('/');
  await chooseTwoNights(page);

  const expectedDates = await page.evaluate(() => {
    const checkIn = new Date();
    checkIn.setDate(1);
    checkIn.setMonth(checkIn.getMonth() + 1);
    checkIn.setDate(10);
    const checkOut = new Date(checkIn);
    checkOut.setDate(11);
    const format = (date) => [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-');
    return { checkIn: format(checkIn), checkOut: format(checkOut) };
  });

  expect(requestedDates.get('check_in')).toBe(expectedDates.checkIn);
  expect(requestedDates.get('check_out')).toBe(expectedDates.checkOut);
  await expect(page.getByText('No rooms are available for the selected dates.')).toBeVisible();
  await context.close();
});

test('booking submits the selected quantity and displays server availability errors', async ({ page }) => {
  let bookingPayload;
  await mockRoomCatalog(page);
  await mockAvailability(page);
  await page.addInitScript(() => {
    sessionStorage.setItem('user', JSON.stringify({
      user: { id: 42 },
      token: 'test-token',
    }));
  });
  await page.route('http://127.0.0.1:8000/bookings/', async (route) => {
    bookingPayload = route.request().postDataJSON();
    await route.fulfill({
      status: 400,
      contentType: 'application/json',
      body: JSON.stringify({ detail: 'Only 1 room(s) are available for the selected dates.' }),
    });
  });

  await page.goto('/');
  await chooseTwoNights(page);
  await page.getByLabel('Number of Browser Test Room rooms').fill('2');
  await page.getByRole('button', { name: 'Book 2 room(s)' }).click();

  await expect(page.getByRole('alert')).toHaveText(
    'Only 1 room(s) are available for the selected dates.'
  );
  expect(bookingPayload).toMatchObject({
    room: 9001,
    quantity: 2,
  });
});
