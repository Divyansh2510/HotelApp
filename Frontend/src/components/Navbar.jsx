import React, { useContext } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./Navbar.css";
import { UserContext } from "./UserContext";
const Navbar = () => {
  const { user, setUser } = useContext(UserContext);
  const navigate = useNavigate();
  const accountName =
    user?.user?.full_name?.trim() ||
    (user?.user?.username && !user.user.username.includes("@")
      ? user.user.username
      : user?.user?.email?.split("@")[0]) ||
    "Guest";
  function handleLogout() {
    sessionStorage.removeItem("user");
    localStorage.removeItem("user");
    setUser(null);
    navigate("/");
  }
  return (
    <nav className="navbar">
      <h1>Hotel Skyline</h1>
      <ul>
        <li>
          <Link to="/">Home</Link>
        </li>
        <li>
          <Link to="/all-rooms">All Rooms</Link>
        </li>
        {user == null ? null : (
          <li>
            <Link to="/my-bookings">My Bookings</Link>
          </li>
        )}
        {user == null ? (
          <li>
            <Link to="/auth">Login</Link>
          </li>
        ) : (
          <>
            <li className="navbar-user">
              <span>Welcome,</span>
              <strong>{accountName}</strong>
            </li>
            <li
              className="logout"
              onClick={handleLogout}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  handleLogout();
                }
              }}
              role="button"
              tabIndex={0}
            >
              Logout
            </li>
          </>
        )}
      </ul>
    </nav>
  );
};

export default Navbar;