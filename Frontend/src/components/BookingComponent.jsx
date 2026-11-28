import React, { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FaArrowLeft, FaArrowRight } from "react-icons/fa";

import RoomCard from "./RoomDetails/RoomCard";
import { UserContext } from "./UserContext";
import deluxeRoomImage from "../assets/deluxe1.jpg";
import "./BookingComponent.css";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const formatDate = (date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");

const formatDisplayDate = (date) =>
  date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

const BookingComponent = () => {
  const { user } = useContext(UserContext);
  const [selectedDates, setSelectedDates] = useState({
    startDate: null,
    endDate: null,
  });
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [filteredRooms, setFilteredRooms] = useState([]);
  const [isFiltered, setIsFiltered] = useState(false);
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [roomData, setRoomData] = useState([]);
  const [isLoadingRooms, setIsLoadingRooms] = useState(true);
  const [roomLoadError, setRoomLoadError] = useState("");

  useEffect(() => {
    async function fetchRoomData() {
      try {
        const response = await fetch(`${API_BASE_URL}/rooms/`);
        if (!response.ok) {
          throw new Error(`Room list request failed (${response.status}).`);
        }

        const data = await response.json();
        if (!Array.isArray(data)) {
          throw new Error("The room list response was invalid.");
        }
        setRoomData(data);
      } catch (fetchError) {
        console.error("Error fetching rooms:", fetchError);
        setRoomLoadError(
          "Unable to load rooms. Please check the backend connection."
        );
      } finally {
        setIsLoadingRooms(false);
      }
    }

    fetchRoomData();
  }, []);

  const handleDateClick = (day, monthOffset = 0) => {
    const selectedDate = new Date(
      currentDate.getFullYear(),
      currentDate.getMonth() + monthOffset,
      day
    );

    if (!selectedDates.startDate || selectedDates.endDate) {
      setSelectedDates({ startDate: selectedDate, endDate: null });
    } else if (selectedDate.getTime() === selectedDates.startDate.getTime()) {
      setError("Check-out must be later than check-in.");
      return;
    } else if (selectedDate > selectedDates.startDate) {
      setSelectedDates({ ...selectedDates, endDate: selectedDate });
    } else {
      setSelectedDates({
        startDate: selectedDate,
        endDate: selectedDates.startDate,
      });
    }

    setError("");
    setSuccess("");
  };

  const handleMonthChange = (increment) => {
    const newDate = new Date(
      currentDate.setMonth(currentDate.getMonth() + increment)
    );
    setCurrentDate(new Date(newDate));
  };

  const generateCalendarDays = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const daysInCurrentMonth = new Date(year, month + 1, 0).getDate();
    const startOfMonth = new Date(year, month, 1).getDay();
    const daysInPreviousMonth = new Date(year, month, 0).getDate();
    const days = [];

    for (let i = startOfMonth - 1; i >= 0; i--) {
      days.push({ day: daysInPreviousMonth - i, monthOffset: -1 });
    }
    for (let i = 1; i <= daysInCurrentMonth; i++) {
      days.push({ day: i, monthOffset: 0 });
    }

    const remainingSlots = 42 - days.length;
    for (let i = 1; i <= remainingSlots; i++) {
      days.push({ day: i, monthOffset: 1 });
    }
    return days;
  };

  const isDateSelected = (day, monthOffset) => {
    const date = new Date(
      currentDate.getFullYear(),
      currentDate.getMonth() + monthOffset,
      day
    );

    return (
      (selectedDates.startDate &&
        selectedDates.startDate.getTime() === date.getTime()) ||
      (selectedDates.endDate &&
        selectedDates.endDate.getTime() === date.getTime()) ||
      (selectedDates.startDate &&
        selectedDates.endDate &&
        date >= selectedDates.startDate &&
        date <= selectedDates.endDate)
    );
  };

  const loadAvailability = async (checkIn, checkOut) => {
    const params = new URLSearchParams({
      check_in: formatDate(checkIn),
      check_out: formatDate(checkOut),
    });
    const response = await fetch(`${API_BASE_URL}/availability/?${params}`);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || `Availability request failed (${response.status}).`
      );
    }
    if (!Array.isArray(data)) {
      throw new Error("The availability response was invalid.");
    }

    setFilteredRooms(
      data.filter((room) => room.availableInventory > 0)
    );
    setIsFiltered(true);
  };

  const handleFilterRooms = async () => {
    if (
      !selectedDates.startDate ||
      !selectedDates.endDate ||
      selectedDates.endDate <= selectedDates.startDate
    ) {
      setError("Select a check-in date and a later check-out date.");
      setIsFiltered(false);
      return;
    }

    setError("");
    setSuccess("");
    setIsLoadingAvailability(true);
    try {
      await loadAvailability(selectedDates.startDate, selectedDates.endDate);
    } catch (availabilityError) {
      console.error("Error checking availability:", availabilityError);
      setError(
        availabilityError instanceof Error
          ? availabilityError.message
          : "Unable to check room availability."
      );
      setIsFiltered(false);
    } finally {
      setIsLoadingAvailability(false);
    }
  };

  const handleBookingSuccess = async ({ room, quantity }) => {
    setSuccess(`${quantity} ${room.name} room(s) booked successfully.`);
    setIsLoadingAvailability(true);
    try {
      await loadAvailability(selectedDates.startDate, selectedDates.endDate);
    } catch (availabilityError) {
      console.error("Error refreshing availability:", availabilityError);
      setError(
        "Booking succeeded, but availability could not be refreshed. Reload the page to see current inventory."
      );
    } finally {
      setIsLoadingAvailability(false);
    }
  };

  const days = generateCalendarDays();

  return (
    <main className={`home-page ${user ? "home-page--authenticated" : ""}`}>
      {!user && (
        <section className="guest-hero">
          <div className="guest-hero__content">
            <span className="guest-hero__kicker">Comfort, thoughtfully curated</span>
            <h1>Stay somewhere worth remembering.</h1>
            <p>
              Choose your dates, explore available rooms, and plan a stay that
              feels entirely your own.
            </p>
            <div className="guest-hero__actions">
              <a className="guest-hero__primary" href="#availability">
                Check availability
              </a>
              <Link className="guest-hero__secondary" to="/all-rooms">
                Explore rooms
              </Link>
            </div>
            <div className="guest-hero__features" aria-label="Hotel features">
              <span>Flexible dates</span>
              <span>Easy booking</span>
              <span>Comfortable stays</span>
            </div>
          </div>
          <div className="guest-hero__visual" aria-hidden="true">
            <img src={deluxeRoomImage} alt="" />
            <div className="guest-hero__card">
              <span>Best for your stay</span>
              <strong>Comfort &amp; calm</strong>
            </div>
          </div>
        </section>
      )}

    <div className="booking-container" id="availability">
      {user && (
        <header className="booking-workspace-header">
          <div>
            <span>Room availability</span>
            <h2>Plan your stay</h2>
          </div>
          {selectedDates.startDate && selectedDates.endDate && (
            <div className="selected-stay">
              <span>
                <small>Check-in</small>
                <strong>{formatDisplayDate(selectedDates.startDate)}</strong>
              </span>
              <i aria-hidden="true"></i>
              <span>
                <small>Check-out</small>
                <strong>{formatDisplayDate(selectedDates.endDate)}</strong>
              </span>
            </div>
          )}
        </header>
      )}

      <div className="booking-workspace">
        <aside className="calendar-panel">
          <div className="calendar-header">
            <button
              className="date-switcher"
              onClick={() => handleMonthChange(-1)}
              aria-label="Previous month"
            >
              <FaArrowLeft />
            </button>
            <h3>
              {currentDate.toLocaleString("default", {
                month: "long",
                year: "numeric",
              })}
            </h3>
            <button
              className="date-switcher"
              onClick={() => handleMonthChange(1)}
              aria-label="Next month"
            >
              <FaArrowRight />
            </button>
          </div>

          <p className="calendar-instruction">
            Select check-in and check-out dates.
          </p>

          <div className="calendar-weekdays" aria-hidden="true">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((dayName) => (
              <span key={dayName}>{dayName}</span>
            ))}
          </div>
          <div className="calendar-days">
            {days.map(({ day, monthOffset }, index) => (
              <div
                key={index}
                className={`calendar-day ${
                  isDateSelected(day, monthOffset) ? "selected" : ""
                } ${monthOffset !== 0 ? "overflow" : ""}`}
                onClick={() => handleDateClick(day, monthOffset)}
              >
                {day}
              </div>
            ))}
          </div>

          <button
            className="book-rooms-button"
            onClick={handleFilterRooms}
            disabled={isLoadingAvailability}
          >
            {isLoadingAvailability ? "Checking..." : "Check Availability"}
          </button>

          {error && <div className="error-message" role="alert">{error}</div>}
          {success && <p className="booking-success" role="status">{success}</p>}
        </aside>

        <section className="availability-results" aria-live="polite">
          <div className="availability-results-header">
            <div>
              <span>Available rooms</span>
              {filteredRooms.length > 0 && <strong>{filteredRooms.length}</strong>}
            </div>
            {isFiltered && selectedDates.startDate && selectedDates.endDate && (
              <p>
                {filteredRooms.length} room type{filteredRooms.length === 1 ? "" : "s"} available
              </p>
            )}
          </div>

          <div className="filtered-rooms">
            {roomLoadError ? (
              <p role="alert">{roomLoadError}</p>
            ) : isLoadingRooms ? (
              <p className="availability-empty">Loading rooms...</p>
            ) : roomData.length === 0 ? (
              <p className="availability-empty">No room types are configured.</p>
            ) : isLoadingAvailability ? (
              <p className="availability-empty">Checking room availability...</p>
            ) : filteredRooms.length > 0 ? (
              filteredRooms.map((room) => (
                <RoomCard
                  onBookingSuccess={handleBookingSuccess}
                  key={room.id}
                  room={room}
                  selectedDateRange={selectedDates}
                />
              ))
            ) : isFiltered ? (
              <p className="availability-empty">No rooms are available for the selected dates.</p>
            ) : (
              <div className="availability-placeholder">
                <span>Ready when you are</span>
                <h3>Select your stay dates</h3>
                <p>Choose a check-in and check-out date to see available rooms.</p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
    </main>
  );
};

export default BookingComponent;
