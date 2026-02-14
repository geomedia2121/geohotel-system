import React, { useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { api, setAuth } from "../lib/api";
import "./Login.css";

export default function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await api.post("/api/admin/login", { email, password });

      const token = res.data.token;
      const role = res.data?.admin?.role || "staff";

      localStorage.setItem("geo_admin_token", token);
      localStorage.setItem("geo_admin_role", role);

      setAuth(token);

      // ✅ Redirect by role
      if (role === "superadmin") {
        navigate("/admin/users", { replace: true });
      } else {
        navigate("/admin", { replace: true });
      }
    } catch (err) {
      setError(err?.response?.data?.error || "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="loginScene">
      <div className="shell">
        <motion.div
          className="glass promo"
          initial={{ opacity: 0, x: -40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6 }}
        >
          <h2>
            Approve bookings.<br />
            Verify payments.<br />
            <span>Generate invoices instantly.</span>
          </h2>
          <p>
            Geo Hotel Admin Control Center — secure access for staff and superadmins.
          </p>
        </motion.div>

        <motion.div
          className="glass card"
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <h1>Sign in</h1>
          <p>Secure login to manage reservations</p>

          {error && <div className="error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div style={{ marginTop: 15 }}>
              <label>Email</label>
              <input
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@geohotel.com"
                required
              />
            </div>

            <div style={{ marginTop: 15 }}>
              <label>Password</label>
              <input
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>

            <button className="btn" type="submit" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>
        </motion.div>
      </div>
    </div>
  );
}
