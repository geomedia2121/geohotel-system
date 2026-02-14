import React, { useEffect, useState } from "react";
import { api, setAuth } from "../lib/api";
import { useNavigate } from "react-router-dom";
import "./StaffManagement.css";

export default function AdminRooms() {
  const nav = useNavigate();
  const [rooms, setRooms] = useState([]);
  const [form, setForm] = useState({
    room_number: "",
    room_type: "Standard",
    price_per_night: "",
  });
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  async function load() {
    const token = localStorage.getItem("geo_admin_token");
    setAuth(token);
    const res = await api.get("/api/admin/rooms");
    setRooms(res.data.items || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function addRoom(e) {
    e.preventDefault();
    setErr(""); setOk("");

    try {
      await api.post("/api/admin/rooms", {
        ...form,
        price_per_night: Number(form.price_per_night),
      });
      setOk("Room added successfully ✅");
      setForm({ room_number: "", room_type: "Standard", price_per_night: "" });
      load();
    } catch (e) {
      setErr(e.response?.data?.error || "Failed to add room");
    }
  }

  async function toggle(room) {
    await api.patch(`/api/admin/rooms/${room.id}/status`, {
      is_active: !room.is_active,
    });
    load();
  }

  return (
    <div className="pageWrap">
      <div className="header">
        <div>
          <h1 className="hTitle">Rooms Management</h1>
          {err && <div className="err">{err}</div>}
          {ok && <div className="ok">{ok}</div>}
        </div>
        <button className="btnGhost" onClick={() => nav("/admin")}>← Back</button>
      </div>

      <div className="panel">
        <h4>Add Room</h4>
        <form onSubmit={addRoom} className="form" style={{ maxWidth: 420 }}>
          <input
            className="input"
            placeholder="Room Number (e.g 101)"
            value={form.room_number}
            onChange={(e) => setForm({ ...form, room_number: e.target.value })}
            required
          />
          <select
            value={form.room_type}
            onChange={(e) => setForm({ ...form, room_type: e.target.value })}
          >
            <option>Standard</option>
            <option>Deluxe</option>
            <option>Suite</option>
          </select>
          <input
            className="input"
            placeholder="Price per night"
            value={form.price_per_night}
            onChange={(e) => setForm({ ...form, price_per_night: e.target.value })}
            required
          />
          <button className="btn">Add Room</button>
        </form>
      </div>

      <div className="panel" style={{ marginTop: 20 }}>
        <h4>All Rooms</h4>
        <table>
          <thead>
            <tr>
              <th>No</th>
              <th>Type</th>
              <th>Price</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rooms.map((r) => (
              <tr key={r.id}>
                <td>{r.room_number}</td>
                <td>{r.room_type}</td>
                <td>${r.price_per_night}</td>
                <td>{r.is_active ? "Active" : "Disabled"}</td>
                <td>
                  <button className="btnGhost" onClick={() => toggle(r)}>
                    {r.is_active ? "Disable" : "Enable"}
                  </button>
                </td>
              </tr>
            ))}
            {!rooms.length && (
              <tr><td colSpan={5}>No rooms found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
