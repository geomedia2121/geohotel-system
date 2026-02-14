import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, setAuth } from "../lib/api";
import "./StaffManagement.css";

export default function Payments() {
  const nav = useNavigate();
  const [bookingId, setBookingId] = useState("");
  const [amount, setAmount] = useState("");
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);

  async function verify(e) {
    e.preventDefault();
    setErr("");
    setOk("");
    setBusy(true);

    try {
      const token = localStorage.getItem("geo_admin_token");
      if (!token) {
        setErr("Login required.");
        return;
      }
      setAuth(token);

      const bookingRef = bookingId.trim();
      if (!bookingRef) {
        setErr("Enter Booking ID or Booking Code.");
        return;
      }

      const cleanAmount = Number(String(amount).replace(/,/g, ""));
      if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
        setErr("Enter a valid amount.");
        return;
      }

      const payload = {
        amount: cleanAmount,
        provider: "manual",
        reference: `MAN-${Date.now()}`,
      };

      // numeric ID or booking code
      if (/^\d+$/.test(bookingRef)) {
        payload.booking_id = Number(bookingRef);
      } else {
        payload.code = bookingRef;
      }

      await api.post("/api/admin/payments/verify", payload);

      setOk("Payment verified ✅");
      setBookingId("");
      setAmount("");
    } catch (e2) {
      setErr(e2?.response?.data?.error || "Verification failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pageWrap">
      <div className="header">
        <div>
          <h1 className="hTitle">Payments</h1>
          <div className="hSub">
            Manual verification (webhook verification comes next).
          </div>
          {err && <div className="err">{err}</div>}
          {ok && <div className="ok">{ok}</div>}
        </div>

        <button className="btnGhost" onClick={() => nav("/admin")}>
          ← Back
        </button>
      </div>

      <div className="panel" style={{ marginTop: 18, maxWidth: 520 }}>
        <h4>Verify Payment</h4>

        <form className="form" onSubmit={verify}>
          <div>
            <div className="label">Booking ID or Code</div>
            <input
              className="input"
              value={bookingId}
              onChange={(e) => setBookingId(e.target.value)}
              placeholder="e.g. 4 or DJBE8IR..."
              required
            />
          </div>

          <div>
            <div className="label">Amount</div>
            <input
              className="input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 160 or 160.00"
              required
            />
          </div>

          <button className="btn" disabled={busy}>
            {busy ? "Verifying..." : "Verify Payment"}
          </button>
        </form>
      </div>
    </div>
  );
}
