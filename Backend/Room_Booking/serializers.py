from django.contrib.auth.hashers import make_password
from rest_framework import serializers

from .models import Booking, Room, RoomImage, User


class RoomImageSerializer(serializers.ModelSerializer):
    room = serializers.HyperlinkedRelatedField(
        view_name="room-detail",
        queryset=Room.objects.all(),
    )

    class Meta:
        model = RoomImage
        fields = ["id", "image", "caption", "room"]


class RoomSerializer(serializers.HyperlinkedModelSerializer):
    images = RoomImageSerializer(many=True, read_only=True)
    defaultInventory = serializers.IntegerField(
        source="default_inventory",
        read_only=True,
    )

    class Meta:
        model = Room
        fields = [
            "url",
            "id",
            "name",
            "type",
            "pricePerNight",
            "currency",
            "maxOccupancy",
            "description",
            "defaultInventory",
            "images",
        ]


class RoomAvailabilitySerializer(RoomSerializer):
    availableInventory = serializers.IntegerField(read_only=True)

    class Meta(RoomSerializer.Meta):
        fields = [*RoomSerializer.Meta.fields, "availableInventory"]


class AvailabilityQuerySerializer(serializers.Serializer):
    check_in = serializers.DateField()
    check_out = serializers.DateField()

    def validate(self, attrs):
        if attrs["check_out"] <= attrs["check_in"]:
            raise serializers.ValidationError(
                {"check_out": "Check-out must be later than check-in."}
            )
        return attrs


class BookingRequestSerializer(serializers.Serializer):
    room = serializers.PrimaryKeyRelatedField(queryset=Room.objects.all())
    check_in = serializers.DateField()
    check_out = serializers.DateField()
    quantity = serializers.IntegerField(min_value=1)

    def validate(self, attrs):
        if attrs["check_out"] <= attrs["check_in"]:
            raise serializers.ValidationError(
                {"check_out": "Check-out must be later than check-in."}
            )
        return attrs


class BookingSerializer(serializers.ModelSerializer):
    room = RoomSerializer(read_only=True)

    class Meta:
        model = Booking
        fields = [
            "id",
            "room",
            "check_in",
            "check_out",
            "quantity",
            "created_at",
        ]


class UserSerializer(serializers.HyperlinkedModelSerializer):
    class Meta:
        model = User
        fields = ["url", "id", "username", "password", "email", "full_name"]
        extra_kwargs = {"password": {"write_only": True}}

    def validate_password(self, value):
        return make_password(value)
