import React, { useContext, useState } from "react";
import RoomImageSlider from "./RoomImageSlider";
import RoomInfo from "./RoomInfo";

import "./RoomDetails.css";
import { UserContext } from "../UserContext";
import { useNavigate } from "react-router-dom";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const formatDate = (date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");

const RoomCard = ({ room, selectedDateRange, onBookingSuccess }) => {
  const { user } = useContext(UserContext);
  const navigate = useNavigate();
  const [requestedQuantity, setRequestedQuantity] = useState(1);
  const [isBooking, setIsBooking] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const availableInventory = room.availableInventory ?? 0;
  const quantity = Math.min(
    requestedQuantity,
    Math.max(1, availableInventory)
  );

  const handleBooking = async () => {
    if (!user?.user?.id) {
      navigate("/auth");
      return;
    }

    if (
      !selectedDateRange?.startDate ||
      !selectedDateRange?.endDate ||
      selectedDateRange.endDate <= selectedDateRange.startDate
    ) {
      setBookingError("Select valid check-in and check-out dates.");
      return;
    }

    setBookingError("");
    setIsBooking(true);
    try {
      const response = await fetch(`${API_BASE_URL}/bookings/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Token ${user.token}`,
        },
        body: JSON.stringify({
          room: room.id,
          check_in: formatDate(selectedDateRange.startDate),
          check_out: formatDate(selectedDateRange.endDate),
          quantity,
        }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.detail || `Booking failed (${response.status}).`
        );
      }

      await onBookingSuccess({ room, quantity, booking: result });
    } catch (error) {
      console.error("Error during booking:", error);
      setBookingError(
        error instanceof Error
          ? error.message
          : "Unable to complete the booking."
      );
    } finally {
      setIsBooking(false);
    }
  };

  return (
    <div className="room-card">
      <RoomImageSlider images={room.images} />
      <RoomInfo room={room} />
      {selectedDateRange ? (
        <>
          <p>
            {availableInventory} room(s) available for these dates
          </p>
          <label>
            Number of rooms
            <input
              aria-label={`Number of ${room.name} rooms`}
              type="number"
              min="1"
              max={availableInventory}
              value={quantity}
              onChange={(event) => {
                const nextQuantity = Number(event.target.value);
                if (Number.isInteger(nextQuantity)) {
                  setRequestedQuantity(
                    Math.min(availableInventory, Math.max(1, nextQuantity))
                  );
                }
              }}
              disabled={isBooking}
            />
          </label>
          <button
            className="book-room-button"
            onClick={handleBooking}
            disabled={isBooking || quantity > availableInventory}
          >
            {isBooking ? "Booking..." : `Book ${quantity} room(s)`}
          </button>
        </>
      ) : null}
      {bookingError && <p role="alert">{bookingError}</p>}
    </div>
  );
};

export default RoomCard;
