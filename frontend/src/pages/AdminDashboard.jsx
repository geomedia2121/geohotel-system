import React from "react";
import { useNavigate } from "react-router-dom";
import "./AdminDashboard.css";

export default function AdminDashboard() {
  const nav = useNavigate();
  const role = localStorage.getItem("geo_admin_role");
  const isSuper = role === "superadmin";

  function logout() {
    localStorage.removeItem("geo_admin_token");
    localStorage.removeItem("geo_admin_role");
    nav("/login", { replace: true });
  }

  return (
    <div className="adminWrap">
      <div className="shell">
        <aside className="sidebar glass">
          <div className="brand">
            <div className="logo">G</div>
            <div>
              <h3>Geo Hotel</h3>
              <p>Admin Control Center</p>
            </div>
          </div>

          <div className="nav">
            <button className="navBtn active" onClick={() => nav("/admin")}>
              <span>Dashboard</span>
              <span className="pill">Live</span>
            </button>

            <button className="navBtn" onClick={() => nav("/admin/bookings")}>
            <span>Bookings</span>
            <span className="pill">Approve</span>
            </button>

            <button className="navBtn" onClick={() => nav("/admin/payments")}>
            <span>Payments</span>
            <span className="pill">Verify</span>
            </button>

            <button className="navBtn" onClick={() => nav("/admin/rooms")}>
            <span>Rooms</span>
            <span className="pill">Check</span>
            </button>

            <button className="navBtn" onClick={() => nav("/admin/invoices")}>
            <span>Invoices</span>
            <span className="pill">PDF</span>
            </button>

            {isSuper && (
              <button className="navBtn" onClick={() => nav("/admin/users")}>
                <span>Staff Management</span>
                <span className="pill">Super</span>
              </button>
            )}
          </div>

          <button className="logoutBtn" onClick={logout}>Logout</button>
        </aside>

        <main className="main">
          <header className="topbar glass">
            <div>
              <h1 className="title">Admin Dashboard 🚀</h1>
              <div className="subtitle">
                Role: <b>{role || "staff"}</b>
              </div>
            </div>
          </header>
        </main>
      </div>
    </div>
  );
}
