import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import StaffManagement from "./pages/StaffManagement.jsx";
import Bookings from "./pages/Bookings.jsx";
import Payments from "./pages/Payments.jsx";
import Rooms from "./pages/Rooms.jsx";
import Invoices from "./pages/Invoices.jsx";
import Reserve from "./pages/Reserve.jsx";


const token = () => localStorage.getItem("geo_admin_token");
const role = () => localStorage.getItem("geo_admin_role");

function RequireAuth({ children }) {
  if (!token()) return <Navigate to="/login" replace />;
  return children;
}

function RequireSuper({ children }) {
  if (!token()) return <Navigate to="/login" replace />;
  if (role() !== "superadmin") return <Navigate to="/admin" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/reserve" element={<Reserve />} />
      <Route path="/login" element={<Login />} />

      <Route path="/admin" element={<RequireAuth><AdminDashboard /></RequireAuth>} />
      <Route path="/admin/bookings" element={<RequireAuth><Bookings /></RequireAuth>} />
      <Route path="/admin/payments" element={<RequireAuth><Payments /></RequireAuth>} />
      <Route path="/admin/rooms" element={<RequireAuth><Rooms /></RequireAuth>} />
      <Route path="/admin/invoices" element={<RequireAuth><Invoices /></RequireAuth>} />

      <Route path="/admin/users" element={<RequireSuper><StaffManagement /></RequireSuper>} />

      <Route path="/" element={<Navigate to="/admin" replace />} />
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
