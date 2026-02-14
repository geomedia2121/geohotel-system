import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, setAuth } from "../lib/api";
import "./StaffManagement.css";

export default function Invoices() {
  const nav = useNavigate();

  const [items, setItems] = useState([]);
  const [bookingId, setBookingId] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  async function load() {
    setErr(""); setOk("");
    const token = localStorage.getItem("geo_admin_token");
    if (!token) return nav("/login", { replace: true });
    setAuth(token);

    try {
      const res = await api.get("/api/admin/invoices");
      setItems(res.data.items || []);
    } catch (e) {
      setErr(e?.response?.data?.error || "Failed to load invoices");
    }
  }

  useEffect(() => { load(); }, []);

  async function generate(e) {
    e.preventDefault();
    setErr(""); setOk("");
    setBusy(true);

    try {
      const id = Number(bookingId);
      if (!id) throw new Error("Enter a valid booking id");

      const res = await api.post(`/api/admin/invoices/generate/${id}`);
      setOk(res.data.already ? "Invoice already exists ✅" : "Invoice generated ✅");
      setBookingId("");
      await load();

      // auto-open download
      if (res.data.download_url) window.open(res.data.download_url, "_blank");
    } catch (e2) {
      setErr(e2?.response?.data?.error || e2.message || "Generate failed");
    } finally {
      setBusy(false);
    }
  }

  async function generateFromRow(id) {
    setErr(""); setOk("");
    setBusyId(id);

    try {
      const res = await api.post(`/api/admin/invoices/generate/${id}`);
      setOk(res.data.already ? "Invoice already exists ✅" : "Invoice generated ✅");
      await load();
      if (res.data.download_url) window.open(res.data.download_url, "_blank");
    } catch (e) {
      setErr(e?.response?.data?.error || "Generate failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="pageWrap">
      <div className="header">
        <div>
          <h1 className="hTitle">Invoices (PDF)</h1>
          <div className="hSub">
            Generate invoice PDFs for approved + paid bookings, save to MySQL, and download instantly.
          </div>
          {err && <div className="err">{err}</div>}
          {ok && <div className="ok">{ok}</div>}
        </div>
        <button className="btnGhost" onClick={() => nav("/admin")}>← Back</button>
      </div>

      <div className="row" style={{ gridTemplateColumns: "420px 1fr" }}>
        <div className="panel">
          <h4>Generate Invoice</h4>
          <p>Enter the booking ID, then generate PDF.</p>

          <form className="form" onSubmit={generate}>
            <div>
              <div className="label">Booking ID</div>
              <input
                className="input"
                value={bookingId}
                onChange={(e) => setBookingId(e.target.value)}
                placeholder="e.g. 12"
                required
              />
            </div>

            <button className="btn" disabled={busy}>
              {busy ? "Generating..." : "Generate PDF"}
            </button>
          </form>

          <button className="btnGhost" onClick={load} style={{ marginTop: 12 }}>
            Refresh List
          </button>
        </div>

        <div className="panel">
          <h4>Invoice List</h4>
          <p>Click Download to open the PDF. If missing, click Generate.</p>

          <div className="tableWrap">
            <table>
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Booking</th>
                  <th>Guest</th>
                  <th>Room</th>
                  <th>Amount</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>

              <tbody>
                {items.map((i) => (
                  <tr key={i.id}>
                    <td>{i.invoice_number}</td>
                    <td>#{i.booking_id} ({i.code})</td>
                    <td>{i.name}</td>
                    <td>{i.room_type}</td>
                    <td>{i.amount}</td>
                    <td style={{ textAlign: "right" }}>
                      <div style={{ display: "inline-flex", gap: 8 }}>
                        <button
                          className="btnGhost"
                          onClick={() => window.open(i.download_url, "_blank")}
                        >
                          Download
                        </button>

                        <button
                          className="btnGhost"
                          disabled={busyId === i.booking_id}
                          onClick={() => generateFromRow(i.booking_id)}
                        >
                          {busyId === i.booking_id ? "..." : "Re-Generate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {!items.length && (
                  <tr>
                    <td colSpan={6} style={{ opacity: 0.7 }}>
                      No invoices yet. Generate one from an approved booking.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
