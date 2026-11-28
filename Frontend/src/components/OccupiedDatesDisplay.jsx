import React, { useContext, useEffect, useState } from "react";
import "./OccupiedDatesDisplay.css";
import { UserContext } from "./UserContext";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const formatDate = (date) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

const OccupiedDatesDisplay = () => {
  const [bookingResult, setBookingResult] = useState(null);
  const { user } = useContext(UserContext);

  useEffect(() => {
    if (!user) {
      return;
    }

    let isCurrent = true;
    async function fetchBookings() {
      try {
        const response = await fetch(`${API_BASE_URL}/bookings/`, {
          headers: {
            Authorization: `Token ${user.token}`,
          },
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.detail || "Unable to load your bookings.");
        }
        if (isCurrent) {
          setBookingResult({ token: user.token, bookings: data, error: "" });
        }
      } catch (fetchError) {
        console.error("Error fetching bookings:", fetchError);
        if (isCurrent) {
          setBookingResult({
            token: user.token,
            bookings: [],
            error:
              fetchError instanceof Error
                ? fetchError.message
                : "Unable to load your bookings.",
          });
        }
      }
    }

    fetchBookings();

    return () => {
      isCurrent = false;
    };
  }, [user]);

  const isLoading = Boolean(user) && bookingResult?.token !== user.token;
  const bookings =
    user && bookingResult?.token === user.token
      ? bookingResult.bookings
      : [];
  const groupedBookings = bookings.reduce((groups, booking) => {
    const key = `${booking.room.id}-${booking.check_in}-${booking.check_out}`;
    const existing = groups.find((group) => group.key === key);
    if (existing) {
      existing.quantity += booking.quantity;
    } else {
      groups.push({
        key,
        room: booking.room,
        check_in: booking.check_in,
        check_out: booking.check_out,
        quantity: booking.quantity,
      });
    }
    return groups;
  }, []);
  const error =
    user && bookingResult?.token === user.token ? bookingResult.error : "";

  if (isLoading) {
    return <div className="occupied-dates-container">Loading bookings...</div>;
  }

  return (
    <div className="occupied-dates-container">
      <header className="bookings-header">
        <span>Your stays</span>
        <h1>My Bookings</h1>
        <p>Review your room reservations and stay dates.</p>
      </header>
      {error && <p role="alert">{error}</p>}
      {!error && groupedBookings.length === 0 && <p>You have no bookings yet.</p>}
      <div className="bookings-list">
        {groupedBookings.map((booking) => (
          <article className="booking-card" key={booking.key}>
            <div className="booking-card__heading">
              <div>
                <span>{booking.room.type}</span>
                <h2>{booking.room.name}</h2>
              </div>
              <strong className="booking-room-count">
                {booking.quantity} {booking.quantity === 1 ? "room" : "rooms"}
              </strong>
            </div>
            <div className="booking-card__dates">
              <p>
                <span>Check-in</span>
                <strong>{formatDate(booking.check_in)}</strong>
              </p>
              <p>
                <span>Check-out</span>
                <strong>{formatDate(booking.check_out)}</strong>
              </p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

export default OccupiedDatesDisplay;
