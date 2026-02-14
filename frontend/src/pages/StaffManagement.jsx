import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, setAuth } from "../lib/api";
import "./StaffManagement.css";

export default function StaffManagement() {
  const nav = useNavigate();

  const [items, setItems] = useState([]);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("staff");

  function logout() {
    localStorage.removeItem("geo_admin_token");
    localStorage.removeItem("geo_admin_role");
    nav("/login", { replace: true });
  }

  async function load() {
    setErr(""); setOk("");
    const token = localStorage.getItem("geo_admin_token");
    if (!token) return nav("/login", { replace: true });
    setAuth(token);

    try {
      const res = await api.get("/api/admin/users");
      setItems(res.data.items || []);
    } catch (e) {
      const status = e?.response?.status;
      setErr(e?.response?.data?.error || "Failed to load users");
      if (status === 401) logout();
      if (status === 403) nav("/admin", { replace: true });
    }
  }

  useEffect(() => { load(); }, []);

  async function createUser(e) {
  e.preventDefault();
  setBusy(true);
  setErr("");
  setOk("");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000); // 15s timeout

  try {
    const payload = { name, email, password, role };

    const res = await api.post("/api/admin/users", payload, {
      signal: controller.signal,
    });

    setOk(res?.data?.message || "User created ✅");
    setName("");
    setEmail("");
    setPassword("");
    setRole("staff");

    await load(); // refresh list
  } catch (e2) {
    if (e2.name === "CanceledError" || e2.name === "AbortError") {
      setErr("Request timed out. Check backend is running on port 5050.");
    } else {
      setErr(e2?.response?.data?.error || e2?.message || "Create failed");
    }
  } finally {
    clearTimeout(timeout);
    setBusy(false);
  }
}

  async function setActive(id, is_active) {
    setErr(""); setOk("");
    try {
      await api.patch(`/api/admin/users/${id}/status`, { is_active: !is_active });
      setOk("Updated ✅");
      await load();
    } catch (e) {
      setErr(e?.response?.data?.error || "Update failed");
    }
  }

  async function setUserRole(id, newRole) {
    setErr(""); setOk("");
    try {
      await api.patch(`/api/admin/users/${id}/role`, { role: newRole });
      setOk("Role updated ✅");
      await load();
    } catch (e) {
      setErr(e?.response?.data?.error || "Role update failed");
    }
  }

  return (
    <div className="pageWrap">
      <div className="header">
        <div>
          <h1 className="hTitle">Superadmin — Staff Management 👑</h1>
          <div className="hSub">Create staff accounts, enable/disable, and manage roles.</div>
          {err && <div className="err">{err}</div>}
          {ok && <div className="ok">{ok}</div>}
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button className="btnGhost" onClick={() => nav("/admin")}>← Back</button>
          <button className="btnGhost btnDanger" onClick={logout}>Logout</button>
        </div>
      </div>

      <div className="row">
        <div className="panel">
          <h4>Admins</h4>

          <div className="tableWrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th><th>Email</th><th>Role</th><th>Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((u) => (
                  <tr key={u.id}>
                    <td>{u.name}</td>
                    <td>{u.email}</td>
                    <td>
                      <select value={u.role} onChange={(e) => setUserRole(u.id, e.target.value)}>
                        <option value="staff">staff</option>
                        <option value="superadmin">superadmin</option>
                      </select>
                    </td>
                    <td>{u.is_active ? "active" : "disabled"}</td>
                    <td>
                      <button className="btnGhost" onClick={() => setActive(u.id, !!u.is_active)}>
                        {u.is_active ? "Disable" : "Enable"}
                      </button>
                    </td>
                  </tr>
                ))}
                {!items.length && (
                  <tr><td colSpan={5} style={{ opacity: 0.7 }}>No users found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel">
          <h4>Create User</h4>
          <form className="form" onSubmit={createUser}>
            <div>
              <div className="label">Name</div>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <div className="label">Email</div>
              <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <div className="label">Password</div>
              <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <div>
              <div className="label">Role</div>
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="staff">staff</option>
                <option value="superadmin">superadmin</option>
              </select>
            </div>
            <button className="btn" disabled={busy}>
              {busy ? "Creating..." : "Create"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
