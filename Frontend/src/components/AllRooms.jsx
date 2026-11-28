import React from "react";
import "./AllRooms.css";
import RoomCard from "./RoomDetails/RoomCard";
import { useState, useEffect } from "react";
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const AllRooms = () => {
  const [roomData, setRoomData] = useState([]);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchRoomData() {
      try {
        const response = await fetch(
          `${API_BASE_URL}/rooms/`,
          {
            method: "GET",
          }
        );

        if (!response.ok) {
          throw new Error("Failed to fetch room data.");
        }

        const data = await response.json(); // Parse the JSON response

        console.log("Fetching successful:", data);
        setRoomData(data);
      } catch (error) {
        console.error("Error during fetch:", error);
        setError("Unable to load rooms.");
      } finally {
        setIsLoading(false);
      }
    }
    fetchRoomData();
  }, []);
  return (
    <div className="all-rooms-container">
      <h2>All Rooms</h2>
      {error && <p role="alert">{error}</p>}
      {isLoading ? (
        <p>Loading rooms...</p>
      ) : roomData.length === 0 && !error ? (
        <p>No rooms are currently listed.</p>
      ) : (
        <div className="rooms-list">
          {roomData.map((room) => (
            <RoomCard key={room.id} room={room} />
          ))}
        </div>
      )}
    </div>
  );
};

export default AllRooms;