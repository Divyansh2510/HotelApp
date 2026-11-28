from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from .models import Booking, Room, RoomInventoryAdjustment


class HotelApiTests(APITestCase):
    def create_room(self):
        return Room.objects.create(
            name="Test Room",
            type="standard",
            description="Test description",
        )

    def create_user(self, email):
        return get_user_model().objects.create_user(
            username=email,
            email=email,
            password="ValidPass123!",
        )

    def test_register_login_and_room_list_exposes_default_inventory(self):
        room = self.create_room()
        register_response = self.client.post(
            reverse("register"),
            {
                "username": "guest@example.com",
                "email": "guest@example.com",
                "password": "ValidPass123!",
                "full_name": "Guest User",
            },
            format="json",
        )
        self.assertEqual(register_response.status_code, status.HTTP_200_OK)
        self.assertIn("token", register_response.data)

        login_response = self.client.post(
            reverse("login"),
            {"username": "guest@example.com", "password": "ValidPass123!"},
            format="json",
        )
        self.assertEqual(login_response.status_code, status.HTTP_200_OK)
        self.assertIn("token", login_response.data)

        room_response = self.client.get(reverse("room-list"))
        self.assertEqual(room_response.status_code, status.HTTP_200_OK)
        self.assertEqual(room_response.data[0]["id"], room.id)
        self.assertEqual(room_response.data[0]["defaultInventory"], 2)

    def test_quantity_booking_respects_inventory_and_excludes_checkout(self):
        user = self.create_user("guest@example.com")
        room = self.create_room()
        token = Token.objects.create(user=user)
        payload = {
            "room": room.id,
            "check_in": "2026-12-01",
            "check_out": "2026-12-03",
            "quantity": 2,
        }

        unauthorized = self.client.post(
            reverse("booking-list"),
            payload,
            format="json",
        )
        self.assertEqual(
            unauthorized.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")
        created = self.client.post(
            reverse("booking-list"),
            payload,
            format="json",
        )
        self.assertEqual(created.status_code, status.HTTP_201_CREATED)
        self.assertEqual(created.data["quantity"], 2)
        self.assertEqual(
            Booking.objects.filter(room=room, user=user).count(),
            1,
        )

        occupied = self.client.get(
            reverse("room-availability"),
            {"check_in": "2026-12-01", "check_out": "2026-12-03"},
        )
        self.assertEqual(occupied.data[0]["availableInventory"], 0)

        checkout_day = self.client.get(
            reverse("room-availability"),
            {"check_in": "2026-12-03", "check_out": "2026-12-04"},
        )
        self.assertEqual(checkout_day.data[0]["availableInventory"], 2)

        overbooked = self.client.post(
            reverse("booking-list"),
            {**payload, "quantity": 1},
            format="json",
        )
        self.assertEqual(overbooked.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(Booking.objects.filter(room=room).count(), 1)

    def test_date_specific_extra_inventory_increases_availability_only_that_day(self):
        room = self.create_room()
        RoomInventoryAdjustment.objects.create(
            room=room,
            date="2026-12-01",
            extra_rooms=3,
        )

        adjusted = self.client.get(
            reverse("room-availability"),
            {"check_in": "2026-12-01", "check_out": "2026-12-02"},
        )
        unchanged = self.client.get(
            reverse("room-availability"),
            {"check_in": "2026-12-02", "check_out": "2026-12-03"},
        )

        self.assertEqual(adjusted.data[0]["availableInventory"], 5)
        self.assertEqual(unchanged.data[0]["availableInventory"], 2)

    def test_booking_owner_can_cancel_but_other_user_cannot(self):
        owner = self.create_user("owner@example.com")
        other_user = self.create_user("other@example.com")
        booking = Booking.objects.create(
            room=self.create_room(),
            user=owner,
            check_in="2026-12-01",
            check_out="2026-12-02",
            quantity=1,
        )
        detail_url = reverse("booking-detail", args=[booking.id])

        self.client.force_authenticate(user=other_user)
        forbidden = self.client.delete(detail_url)
        self.assertEqual(forbidden.status_code, status.HTTP_404_NOT_FOUND)

        self.client.force_authenticate(user=owner)
        deleted = self.client.delete(detail_url)
        self.assertEqual(deleted.status_code, status.HTTP_204_NO_CONTENT)

    def test_user_detail_rejects_access_to_another_user(self):
        user = self.create_user("guest@example.com")
        other_user = self.create_user("other@example.com")

        self.client.force_authenticate(user=user)
        response = self.client.get(reverse("user-detail", args=[other_user.id]))

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
