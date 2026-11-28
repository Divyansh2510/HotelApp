from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.core.validators import MinValueValidator
from django.db import models


class Room(models.Model):
    ROOM_TYPES = [
        ("suite", "Suite"),
        ("standard", "Standard Room"),
        ("deluxe", "Deluxe Room"),
    ]
    CURRENCY_TYPES = [
        ("USD", "USD"),
        ("EUR", "EUR"),
    ]

    name = models.CharField(max_length=100, blank=True, default="")
    type = models.CharField(max_length=100, choices=ROOM_TYPES, unique=True)
    pricePerNight = models.IntegerField(default=150)
    currency = models.CharField(
        default="USD",
        max_length=10,
        choices=CURRENCY_TYPES,
    )
    maxOccupancy = models.IntegerField(default=1)
    description = models.TextField(max_length=1000)
    default_inventory = models.PositiveIntegerField(
        default=2,
        validators=[MinValueValidator(1)],
    )

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(default_inventory__gte=1),
                name="room_default_inventory_positive",
            ),
        ]

    def __str__(self):
        return f"{self.name} ({self.type})"


class RoomImage(models.Model):
    image = models.ImageField(upload_to="room_images/")
    caption = models.CharField(max_length=255, blank=True, null=True)
    room = models.ForeignKey(Room, related_name="images", on_delete=models.CASCADE)

    def __str__(self):
        return f"Image for {self.room.name} - {self.caption or 'No Caption'}"


class RoomInventoryAdjustment(models.Model):
    room = models.ForeignKey(
        Room,
        related_name="inventory_adjustments",
        on_delete=models.CASCADE,
    )
    date = models.DateField()
    extra_rooms = models.PositiveIntegerField(
        default=1,
        validators=[MinValueValidator(1)],
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["room", "date"],
                name="unique_room_inventory_adjustment_date",
            ),
            models.CheckConstraint(
                condition=models.Q(extra_rooms__gte=1),
                name="room_inventory_adjustment_extra_rooms_positive",
            ),
        ]

    def __str__(self):
        return f"{self.extra_rooms} extra {self.room.name} rooms on {self.date}"


class Booking(models.Model):
    room = models.ForeignKey(
        Room,
        related_name="bookings",
        on_delete=models.CASCADE,
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        related_name="bookings",
        on_delete=models.CASCADE,
    )
    check_in = models.DateField()
    check_out = models.DateField()
    quantity = models.PositiveIntegerField(
        validators=[MinValueValidator(1)],
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(check_out__gt=models.F("check_in")),
                name="booking_checkout_after_checkin",
            ),
            models.CheckConstraint(
                condition=models.Q(quantity__gte=1),
                name="booking_quantity_positive",
            ),
        ]
        indexes = [
            models.Index(fields=["room", "check_in", "check_out"]),
            models.Index(fields=["user", "created_at"]),
        ]

    def __str__(self):
        return (
            f"{self.quantity} {self.room.name} room(s), "
            f"{self.check_in} to {self.check_out}"
        )


class User(AbstractUser):
    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=100, default="")

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username"]

    def __str__(self):
        return self.email