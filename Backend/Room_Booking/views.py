from datetime import timedelta

from django.contrib.auth import authenticate
from django.db import transaction
from django.db.models import Sum
from rest_framework import generics, serializers, status
from rest_framework.decorators import api_view
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.reverse import reverse
from rest_framework.views import APIView

from .models import Booking, Room, RoomInventoryAdjustment, User
from .permissons import IsAdminOrReadOnly, IsOwnerOrAdmin
from .serializers import (
    AvailabilityQuerySerializer,
    BookingRequestSerializer,
    BookingSerializer,
    RoomAvailabilitySerializer,
    RoomSerializer,
    UserSerializer,
)
from rest_framework.authtoken.models import Token


def get_available_inventory(room, check_in, check_out):
    adjustments = dict(
        RoomInventoryAdjustment.objects.filter(
            room=room,
            date__gte=check_in,
            date__lt=check_out,
        ).values_list("date", "extra_rooms")
    )
    bookings = list(
        Booking.objects.filter(
            room=room,
            check_in__lt=check_out,
            check_out__gt=check_in,
        ).values("check_in", "check_out", "quantity")
    )

    daily_inventory = []
    current_date = check_in
    while current_date < check_out:
        booked = sum(
            booking["quantity"]
            for booking in bookings
            if booking["check_in"] <= current_date < booking["check_out"]
        )
        total_inventory = room.default_inventory + adjustments.get(current_date, 0)
        daily_inventory.append(total_inventory - booked)
        current_date += timedelta(days=1)

    return max(0, min(daily_inventory))


@api_view(["GET"])
def api_root(request, format=None):
    return Response(
        {
            "rooms": reverse("room-list", request=request, format=format),
            "availability": reverse(
                "room-availability",
                request=request,
                format=format,
            ),
        }
    )


class RoomList(generics.ListCreateAPIView):
    queryset = Room.objects.prefetch_related("images").all()
    serializer_class = RoomSerializer
    permission_classes = [IsAdminOrReadOnly]


class RoomDetail(generics.RetrieveUpdateDestroyAPIView):
    queryset = Room.objects.prefetch_related("images").all()
    serializer_class = RoomSerializer
    permission_classes = [IsAdminOrReadOnly]


class RoomAvailability(APIView):
    def get(self, request):
        query_serializer = AvailabilityQuerySerializer(data=request.query_params)
        query_serializer.is_valid(raise_exception=True)
        values = query_serializer.validated_data
        rooms = Room.objects.prefetch_related("images").all()
        results = []

        for room in rooms:
            serialized_room = RoomAvailabilitySerializer(
                room,
                context={"request": request},
            ).data
            serialized_room["availableInventory"] = get_available_inventory(
                room,
                values["check_in"],
                values["check_out"],
            )
            results.append(serialized_room)

        return Response(results)


class BookingListCreate(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        bookings = Booking.objects.select_related("room").order_by("-created_at")
        if not request.user.is_staff and not request.user.is_superuser:
            bookings = bookings.filter(user=request.user)

        serializer = BookingSerializer(
            bookings,
            many=True,
            context={"request": request},
        )
        return Response(serializer.data)

    def post(self, request):
        request_serializer = BookingRequestSerializer(data=request.data)
        request_serializer.is_valid(raise_exception=True)
        values = request_serializer.validated_data

        with transaction.atomic():
            room = Room.objects.select_for_update().get(pk=values["room"].pk)
            available = get_available_inventory(
                room,
                values["check_in"],
                values["check_out"],
            )
            if values["quantity"] > available:
                raise serializers.ValidationError(
                    {
                        "detail": (
                            f"Only {available} room(s) are available for "
                            "the selected dates."
                        )
                    }
                )

            booking = Booking.objects.create(
                room=room,
                user=request.user,
                check_in=values["check_in"],
                check_out=values["check_out"],
                quantity=values["quantity"],
            )

        return Response(
            BookingSerializer(booking, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class BookingDetail(generics.RetrieveDestroyAPIView):
    serializer_class = BookingSerializer
    permission_classes = [IsAuthenticated, IsOwnerOrAdmin]

    def get_queryset(self):
        bookings = Booking.objects.select_related("room")
        if self.request.user.is_staff or self.request.user.is_superuser:
            return bookings
        return bookings.filter(user=self.request.user)


class UserList(generics.ListAPIView):
    queryset = User.objects.all()
    serializer_class = UserSerializer

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.is_superuser:
            return User.objects.all()
        return User.objects.filter(id=user.id)


class UserDetail(generics.RetrieveAPIView):
    queryset = User.objects.all()
    serializer_class = UserSerializer

    def get_object(self):
        user = self.request.user
        obj = super().get_object()

        if obj == user or user.is_staff or user.is_superuser:
            return obj
        raise PermissionDenied(
            "You don't have permission to access this user's details."
        )


class Register(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = UserSerializer

    def perform_create(self, serializer):
        user = serializer.save()
        token, created = Token.objects.get_or_create(user=user)
        self.response_data = {
            "user": {
                "id": user.id,
                "username": user.username,
                "email": user.email,
                "full_name": user.full_name,
            },
            "token": token.key,
        }

    def create(self, request, *args, **kwargs):
        super().create(request, *args, **kwargs)
        return Response(self.response_data)


class Login(APIView):
    def post(self, request, *args, **kwargs):
        username = request.data.get("username")
        password = request.data.get("password")

        user = authenticate(username=username, password=password)
        if user is None:
            raise AuthenticationFailed("Invalid username or Password")

        token, created = Token.objects.get_or_create(user=user)
        return Response(
            {
                "user": {
                    "id": user.id,
                    "username": user.username,
                    "email": user.email,
                    "full_name": user.full_name,
                },
                "token": token.key,
            }
        )
