import React, { useContext, useEffect, useState } from "react";
import "./AuthForm.css";
import { UserContext } from "./UserContext";
import { useNavigate } from "react-router-dom";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const AuthForm = () => {
  const { user, setUser } = useContext(UserContext);
  const navigate = useNavigate();
  const [authError, setAuthError] = useState("");
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    name: "",
  });
  const [isLogin, setIsLogin] = useState(true);

  useEffect(() => {
    if (user) {
      navigate("/");
    }
  }, [navigate, user]);
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };
  async function handleLogin() {
    let userData = formData;
    setAuthError("");
    try {
      const response = await fetch(
        `${API_BASE_URL}/login/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: userData.email,
            password: userData.password,
            username: userData.email,
          }), // Payload
        }
      );

      if (!response.ok) {
        throw new Error(
          `Login failed (${response.status}). Check your email and password.`
        );
      }

      const data = await response.json(); // Parse the JSON response
      console.log("Login successful:", data);

      sessionStorage.setItem("user", JSON.stringify(data));
      setUser(data);
      navigate("/");
    } catch (error) {
      console.error("Error during login:", error);
      setAuthError(
        error instanceof TypeError
          ? `Cannot reach the backend at ${API_BASE_URL}. Check that Django is running and allows this frontend origin.`
          : error.message
      );
    }
  }
  async function handleRegister() {
    let userData = formData;
    setAuthError("");
    try {
      const response = await fetch(
        `${API_BASE_URL}/register/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: userData.email,
            password: userData.password,
            username: userData.email,
            full_name: userData.name,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`Registration failed (${response.status}).`);
      }

      const data = await response.json(); // Parse the JSON response
      console.log("Register successful:", data);
      sessionStorage.setItem("user", JSON.stringify(data));
      setUser(data);
      navigate("/");
    } catch (error) {
      console.error("Error during register:", error);
      setAuthError(
        error instanceof TypeError
          ? `Cannot reach the backend at ${API_BASE_URL}. Check that Django is running and allows this frontend origin.`
          : error.message
      );
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLogin) {
      await handleLogin();
    } else {
      await handleRegister();
    }
  };
  const toggleAuthMode = () => {
    setIsLogin((prev) => !prev);
    setFormData({ email: "", password: "", name: "" }); // Clear form data when switching
    setAuthError("");
  };
  return (
    <main className="auth-page">
      <section className="auth-shell" aria-label={isLogin ? "Login" : "Sign up"}>
        <aside className="auth-highlight">
          <span className="auth-kicker">Hotel Skyline</span>
          <h1>Find a room for every stay.</h1>
          <p>
            Sign in to manage reservations, view room availability, and book
            your next comfortable stay.
          </p>
        </aside>

        <div className="auth-form-container">
          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="auth-heading">
              <span>{isLogin ? "Welcome back" : "Join Hotel Skyline"}</span>
              <h2>{isLogin ? "Log in to your account" : "Create your account"}</h2>
            </div>
            {!isLogin && (
              <label>
                <span>Name</span>
                <input
                  type="text"
                  name="name"
                  placeholder="Enter your name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                />
              </label>
            )}
            <label>
              <span>Email</span>
              <input
                type="email"
                name="email"
                placeholder="you@example.com"
                value={formData.email}
                onChange={handleChange}
                required
              />
            </label>
            <label>
              <span>Password</span>
              <input
                type="password"
                name="password"
                placeholder="Enter your password"
                value={formData.password}
                onChange={handleChange}
                required
              />
            </label>
            <button type="submit">
              {isLogin ? "Log In" : "Create Account"}
            </button>
          </form>
          {authError && (
            <p className="auth-error" role="alert">
              {authError}
            </p>
          )}
          <p className="auth-switch">
            {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
            <button className="switcher" type="button" onClick={toggleAuthMode}>
              {isLogin ? "Sign Up" : "Login"}
            </button>
          </p>
        </div>
      </section>
    </main>
  );
};

export default AuthForm;