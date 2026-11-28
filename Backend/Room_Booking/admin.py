from django.contrib import admin
from .models import Booking, Room, RoomImage, RoomInventoryAdjustment

admin.site.register(Room)
admin.site.register(RoomImage)


@admin.register(RoomInventoryAdjustment)
class RoomInventoryAdjustmentAdmin(admin.ModelAdmin):
    list_display = ("room", "date", "extra_rooms")
    list_filter = ("room", "date")


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = ("room", "user", "check_in", "check_out", "quantity")
    list_filter = ("room", "check_in", "check_out")
    readonly_fields = ("created_at",)