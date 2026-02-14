import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, setAuth } from "../lib/api";
// If you don't have a Rooms.css, keep StaffManagement.css or change it to a real Rooms.css
import "./StaffManagement.css";

export default function Rooms() {
  const nav = useNavigate();
  const [roomType, setRoomType] = useState("Deluxe");
  const [checkin, setCheckin] = useState("");
  const [checkout, setCheckout] = useState("");
  const [results, setResults] = useState([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function check(e) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setResults([]);

    try {
      const token = localStorage.getItem("geo_admin_token");
      setAuth(token);

      // ✅ Use params so axios builds the query correctly
      // ✅ Match backend param names: checkin_at / checkout_at
      const res = await api.get("/api/admin/rooms/availability", {
        params: {
          room_type: roomType,
          checkin_at: checkin,
          checkout_at: checkout,
        },
      });

      // ✅ Backend returns { available: number, rooms: [] }
      setResults(res.data.rooms || []);
    } catch (e2) {
      const msg =
        e2?.response?.data?.error ||
        "Availability check failed";
      setErr(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pageWrap">
      <div className="header">
        <div>
          <h1 className="hTitle">Rooms</h1>
          <div className="hSub">Check availability for a date range.</div>
          {err && <div className="err">{err}</div>}
        </div>
        <button className="btnGhost" onClick={() => nav("/admin")}>
          ← Back
        </button>
      </div>

      <div className="panel" style={{ marginTop: 18 }}>
        <h4>Availability Checker</h4>

        <form className="form" onSubmit={check} style={{ maxWidth: 520 }}>
          <div>
            <div className="label">Room Type</div>
            <select value={roomType} onChange={(e) => setRoomType(e.target.value)}>
              <option value="Standard">Standard</option>
              <option value="Deluxe">Deluxe</option>
              <option value="Suite">Suite</option>
            </select>
          </div>

          <div>
            <div className="label">Check-in (YYYY-MM-DD)</div>
            <input
              className="input"
              value={checkin}
              onChange={(e) => setCheckin(e.target.value)}
              placeholder="2026-02-12"
              required
            />
          </div>

          <div>
            <div className="label">Check-out (YYYY-MM-DD)</div>
            <input
              className="input"
              value={checkout}
              onChange={(e) => setCheckout(e.target.value)}
              placeholder="2026-02-14"
              required
            />
          </div>

          <button className="btn" disabled={busy}>
            {busy ? "Checking..." : "Check Availability"}
          </button>
        </form>

        <div style={{ marginTop: 16 }}>
          <h4>Available Rooms</h4>

          <div className="tableWrap">
            <table>
              <thead>
                <tr>
                  <th>Room No</th>
                  <th>Type</th>
                  <th>Price/Night</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r) => (
                  <tr key={r.id}>
                    {/* ✅ Use room_number (your DB column) */}
                    <td>{r.room_number}</td>
                    <td>{r.room_type}</td>
                    <td>{r.price_per_night}</td>
                  </tr>
                ))}

                {!results.length && (
                  <tr>
                    <td colSpan={3} style={{ opacity: 0.7 }}>
                      No results yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Optional: show count */}
          <div style={{ marginTop: 10, opacity: 0.7, fontSize: 13 }}>
            Found: {results.length} room(s)
          </div>
        </div>
      </div>
    </div>
  );
}
