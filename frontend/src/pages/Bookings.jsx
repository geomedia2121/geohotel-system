import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, setAuth } from "../lib/api";
import "./StaffManagement.css"; // reuse your existing styling

export default function Bookings() {
  const nav = useNavigate();

  const [items, setItems] = useState([]);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busyId, setBusyId] = useState(null);

  async function load() {
    setErr("");
    setOk("");

    const token = localStorage.getItem("geo_admin_token");
    if (!token) return nav("/login", { replace: true });
    setAuth(token);

    try {
      const res = await api.get("/api/admin/bookings?limit=60");
      setItems(res.data.items || []);
    } catch (e) {
      setErr(e?.response?.data?.error || "Failed to load bookings");
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function approve(id) {
    setBusyId(id);
    setErr("");
    setOk("");
    try {
      await api.post(`/api/admin/bookings/${id}/approve`);
      setOk("Booking approved ✅");
      await load();
    } catch (e) {
      setErr(e?.response?.data?.error || "Approve failed");
    } finally {
      setBusyId(null);
    }
  }

  async function generateInvoice(id) {
    setBusyId(id);
    setErr("");
    setOk("");
    try {
      const res = await api.post(`/api/admin/invoices/generate/${id}`);
      setOk(res.data.already ? "Invoice already exists ✅" : "Invoice generated ✅");
      await load();

      if (res.data.download_url) {
        window.open(res.data.download_url, "_blank");
      }
    } catch (e) {
      setErr(e?.response?.data?.error || "Invoice generation failed");
    } finally {
      setBusyId(null);
    }
  }

  function badge(text) {
    return (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          padding: "6px 10px",
          borderRadius: 999,
          fontSize: 12,
          border: "1px solid rgba(255,255,255,0.18)",
          background: "rgba(255,255,255,0.08)",
          opacity: 0.95,
        }}
      >
        {text}
      </span>
    );
  }

  function invoiceBadge(b) {
    if (b.invoice_exists && b.invoice_number) return badge(`Invoice: ${b.invoice_number}`);
    if (b.status === "approved" && (b.payment_status === "paid" || !b.payment_status)) return badge("Invoice Ready");
    return badge("No Invoice");
  }

  return (
    <div className="pageWrap">
      <div className="header">
        <div>
          <h1 className="hTitle">Bookings</h1>
          <div className="hSub">
            Approve bookings, generate invoice PDFs, and download instantly.
          </div>
          {err && <div className="err">{err}</div>}
          {ok && <div className="ok">{ok}</div>}
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <button className="btnGhost" onClick={() => nav("/admin")}>
            ← Back
          </button>
          <button className="btnGhost" onClick={load}>
            Refresh
          </button>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 18 }}>
        <h4>Latest Bookings</h4>

        <div className="tableWrap">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Guest</th>
                <th>Room</th>
                <th>Dates</th>
                <th>Status</th>
                <th>Invoice</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>

            <tbody>
              {items.map((b) => (
                <tr key={b.id}>
                  <td>{b.code || `#${b.id}`}</td>

                  <td>
                    <div style={{ fontWeight: 700 }}>{b.name}</div>
                    <div style={{ opacity: 0.7, fontSize: 12 }}>{b.email}</div>
                  </td>

                  <td>
                    <div style={{ fontWeight: 700 }}>{b.room_type}</div>
                    <div style={{ opacity: 0.7, fontSize: 12 }}>₦ / $: {b.amount}</div>
                  </td>

                  <td style={{ fontSize: 12, opacity: 0.85 }}>
                     {String(b.checkin_at || "").slice(0, 10)} → {String(b.checkout_at || "").slice(0, 10)}
                  </td>


                  <td>{badge(b.status)}</td>

                  <td>{invoiceBadge(b)}</td>

                  <td style={{ textAlign: "right" }}>
                    <div style={{ display: "inline-flex", gap: 8 }}>
                      {/* Approve */}
                      {b.status === "pending" ? (
                        <button
                          className="btnGhost"
                          disabled={busyId === b.id}
                          onClick={() => approve(b.id)}
                        >
                          {busyId === b.id ? "Working..." : "Approve"}
                        </button>
                      ) : (
                        <button className="btnGhost" disabled style={{ opacity: 0.5 }}>
                          Approved
                        </button>
                      )}

                      {/* Generate / Download Invoice */}
                      {b.invoice_exists && b.invoice_download_url ? (
                        <button
                          className="btnGhost"
                          onClick={() => window.open(b.invoice_download_url, "_blank")}
                        >
                          Download PDF
                        </button>
                      ) : (
                        <button
                          className="btnGhost"
                          disabled={
                            busyId === b.id ||
                            b.status !== "approved" ||
                            (b.payment_status && b.payment_status !== "paid")
                          }
                          onClick={() => generateInvoice(b.id)}
                        >
                          {busyId === b.id ? "..." : "Generate PDF"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}

              {!items.length && (
                <tr>
                  <td colSpan={7} style={{ opacity: 0.7 }}>
                    No bookings found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div style={{ marginTop: 10, opacity: 0.7, fontSize: 12 }}>
          Note: “Generate PDF” is enabled only when booking is <b>approved</b> and payment is <b>paid</b>.
        </div>
      </div>
    </div>
  );
}
