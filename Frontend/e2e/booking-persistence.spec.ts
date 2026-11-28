import { test, expect } from '@playwright/test';
import { spawnSync } from 'node:child_process';

const backendDirectory = 'C:\\Users\\hp\\Desktop\\Django\\HotelApp\\Booking_Backend';

function djangoShell(code: string) {
  return spawnSync('python', ['manage.py', 'shell', '-c', code], {
    cwd: backendDirectory,
    encoding: 'utf8',
  });
}

test('register, reserve multiple rooms, read the reservation, and clean it up', async ({ page, request }) => {
  const id = crypto.randomUUID();
  const email = `hotel-${id}@example.com`;
  const password = 'ValidPass123!';
  let token = '';
  let bookingId = 0;
  let roomId = 0;

  try {
    const seed = djangoShell(
      "from Room_Booking.models import Room; r=Room.objects.create(name='Playwright Test Room',type='standard',description='Temporary room for end-to-end validation'); print(r.id)",
    );
    expect(seed.status).toBe(0);
    roomId = Number(seed.stdout.trim().split(/\s+/).pop());
    expect(roomId).toBeGreaterThan(0);

    const register = await request.post('http://127.0.0.1:8000/register/', {
      data: { username: email, email, password, full_name: 'Hotel Test User' },
    });
    expect(register.status()).toBe(200);
    const registered = await register.json();
    token = registered.token;

    const checkIn = '2099-12-27';
    const checkOut = '2099-12-29';

    const create = await request.post('http://127.0.0.1:8000/bookings/', {
      headers: { Authorization: `Token ${token}` },
      data: {
        room: roomId,
        check_in: checkIn,
        check_out: checkOut,
        quantity: 2,
      },
    });
    expect(create.status()).toBe(201);
    const booking = await create.json();
    bookingId = booking.id;

    const readBack = await request.get('http://127.0.0.1:8000/bookings/', {
      headers: { Authorization: `Token ${token}` },
    });
    expect(readBack.ok()).toBeTruthy();
    const bookings = await readBack.json();
    expect(bookings.some((entry: {
      id: number;
      check_in: string;
      check_out: string;
      quantity: number;
    }) =>
      entry.id === bookingId &&
      entry.check_in === checkIn &&
      entry.check_out === checkOut &&
      entry.quantity === 2
    )).toBeTruthy();

    await page.addInitScript((storedUser) => {
      localStorage.setItem('user', JSON.stringify(storedUser));
    }, registered);
    await page.goto('/my-bookings');
    await expect(page).toHaveURL(/\/my-bookings$/);
    await expect(page.locator('.date-card')).toContainText('Rooms: 2');
    await expect(page.locator('.date-card')).toContainText('2099');
  } finally {
    if (bookingId) {
      await request.delete(`http://127.0.0.1:8000/bookings/${bookingId}/`, {
        headers: { Authorization: `Token ${token}` },
      });
    }
    if (roomId) {
      djangoShell(`from Room_Booking.models import Room; Room.objects.filter(id=${roomId}).delete()`);
    }
    if (email) {
      djangoShell(`from django.contrib.auth import get_user_model; get_user_model().objects.filter(email=${JSON.stringify(email)}).delete()`);
    }
  }
});
