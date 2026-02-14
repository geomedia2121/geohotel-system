import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import bcrypt from "bcrypt";
import { z } from "zod";
import { nanoid } from "nanoid";
import "dotenv/config";
import path from "path";

import { pool } from "./db.js";
import { signAdmin } from "./utils/auth.js";
import { sendMail } from "./utils/mail.js";
import { sendWhatsApp } from "./utils/whatsapp.js";
import { stayPlans, pickPriceFromRoom } from "./pricing.js";
import { generateInvoicePdf } from "./utils/invoicePdf.js";
import { requireAdmin } from "./middleware/requireAdmin.js";
import { requireRole } from "./middleware/requireRole.js";

const app = express();

// Middleware
app.use(cors({ origin: true, credentials: true }));
app.use(helmet());
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

// Serve invoices folder
app.use("/invoices", express.static(path.resolve("invoices")));

/** Health */
app.get("/api/health", (_, res) => res.json({ ok: true }));

/** Seed superadmin (run once) */
app.post("/api/admin/seed-superadmin", async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(8),
  });

  const body = schema.safeParse(req.body);
  if (!body.success) return res.status(400).json(body.error);

  const { name, email, password } = body.data;

  const [existing] = await pool.query("SELECT id FROM admins WHERE email=:email", { email });
  if (existing.length) return res.status(409).json({ error: "Admin already exists" });

  const password_hash = await bcrypt.hash(password, 12);
  await pool.query(
    "INSERT INTO admins (name,email,password_hash,role,is_active) VALUES (:name,:email,:password_hash,'superadmin',1)",
    { name, email, password_hash }
  );

  res.json({ ok: true, message: "Superadmin created", email });
});

/** Admin login */
app.post("/api/admin/login", async (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid payload", issues: parsed.error.issues });

  const { email, password } = parsed.data;

  const [rows] = await pool.query(
    "SELECT id, name, email, password_hash, role, is_active FROM admins WHERE email=? LIMIT 1",
    [email]
  );

  const admin = rows[0];
  if (!admin || !admin.is_active) return res.status(401).json({ error: "Invalid credentials" });

  const ok = await bcrypt.compare(password, admin.password_hash);
  if (!ok) return res.status(401).json({ error: "Invalid credentials" });

  const token = signAdmin(admin);

  res.json({
    token,
    admin: { id: admin.id, name: admin.name, email: admin.email, role: admin.role },
  });
});

/** Superadmin: create staff/admin user */
app.post("/api/admin/users", requireAdmin, requireRole("superadmin"), async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(8),
    role: z.enum(["superadmin", "staff"]).default("staff"),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid payload", issues: parsed.error.issues });

  const { name, email, password, role } = parsed.data;
  const password_hash = await bcrypt.hash(password, 12);

  try {
    await pool.query(
      "INSERT INTO admins (name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, 1)",
      [name, email, password_hash, role]
    );

    res.json({ ok: true, message: "Admin created", created: { name, email, role } });
  } catch (e) {
    if (String(e?.code) === "ER_DUP_ENTRY") return res.status(409).json({ error: "Email already exists" });
    console.error(e);
    res.status(500).json({ error: "Failed to create admin" });
  }
});

/** Superadmin: list users */
app.get("/api/admin/users", requireAdmin, requireRole("superadmin"), async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, name, email, role, is_active, created_at FROM admins ORDER BY created_at DESC LIMIT 200"
    );
    res.json({ items: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to list admins" });
  }
});

/** Superadmin: change status */
app.patch("/api/admin/users/:id/status", requireAdmin, requireRole("superadmin"), async (req, res) => {
  const id = Number(req.params.id);
  const schema = z.object({ is_active: z.boolean() });
  const parsed = schema.safeParse(req.body);

  if (!id) return res.status(400).json({ error: "Invalid id" });
  if (!parsed.success) return res.status(400).json({ error: "Invalid payload", issues: parsed.error.issues });

  if (req.admin.id === id) return res.status(400).json({ error: "You cannot disable your own account" });

  try {
    const [r] = await pool.query("UPDATE admins SET is_active=? WHERE id=?", [parsed.data.is_active ? 1 : 0, id]);
    if (!r.affectedRows) return res.status(404).json({ error: "Admin not found" });
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to update status" });
  }
});

/** Superadmin: change role */
app.patch("/api/admin/users/:id/role", requireAdmin, requireRole("superadmin"), async (req, res) => {
  const id = Number(req.params.id);
  const schema = z.object({ role: z.enum(["superadmin", "staff"]) });
  const parsed = schema.safeParse(req.body);

  if (!id) return res.status(400).json({ error: "Invalid id" });
  if (!parsed.success) return res.status(400).json({ error: "Invalid payload", issues: parsed.error.issues });

  if (req.admin.id === id && parsed.data.role !== "superadmin") {
    return res.status(400).json({ error: "You cannot remove your own superadmin role" });
  }

  try {
    const [r] = await pool.query("UPDATE admins SET role=? WHERE id=?", [parsed.data.role, id]);
    if (!r.affectedRows) return res.status(404).json({ error: "Admin not found" });
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to update role" });
  }
});

app.get("/api/admin/rooms", requireAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT * FROM rooms ORDER BY room_number ASC"
    );
    res.json({ items: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to load rooms" });
  }
});

app.post("/api/admin/rooms", requireAdmin, async (req, res) => {
  const schema = z.object({
    room_number: z.string().min(1),
    room_type: z.enum(["Standard", "Deluxe", "Suite"]),
    price_per_night: z.number().positive(),
    price_1hr: z.number().optional(),
    price_2hr: z.number().optional(),
    price_5hr: z.number().optional(),
    price_10hr: z.number().optional(),
    price_24hr: z.number().optional(),
    price_2days: z.number().optional(),
    price_1week: z.number().optional(),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid payload", issues: parsed.error.issues });
  }

  try {
    await pool.query(
      `
      INSERT INTO rooms
      (room_number, room_type, price_per_night,
       price_1hr, price_2hr, price_5hr, price_10hr,
       price_24hr, price_2days, price_1week)
      VALUES (?,?,?,?,?,?,?,?,?,?)
      `,
      [
        parsed.data.room_number,
        parsed.data.room_type,
        parsed.data.price_per_night,
        parsed.data.price_1hr || 0,
        parsed.data.price_2hr || 0,
        parsed.data.price_5hr || 0,
        parsed.data.price_10hr || 0,
        parsed.data.price_24hr || 0,
        parsed.data.price_2days || 0,
        parsed.data.price_1week || 0,
      ]
    );

    res.json({ ok: true });
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Room number already exists" });
    }
    console.error(e);
    res.status(500).json({ error: "Failed to create room" });
  }
});

app.put("/api/admin/rooms/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });

  try {
    await pool.query(
      `
      UPDATE rooms SET
        room_number=?,
        room_type=?,
        price_per_night=?,
        is_active=?
      WHERE id=?
      `,
      [
        req.body.room_number,
        req.body.room_type,
        req.body.price_per_night,
        req.body.is_active ? 1 : 0,
        id,
      ]
    );

    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to update room" });
  }
});

app.patch("/api/admin/rooms/:id/status", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const { is_active } = req.body;

  if (!id) return res.status(400).json({ error: "Invalid id" });

  try {
    await pool.query(
      "UPDATE rooms SET is_active=? WHERE id=?",
      [is_active ? 1 : 0, id]
    );
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to update room status" });
  }
});


/** Public: room availability checker */
app.get("/api/availability", async (req, res) => {
  const schema = z.object({
    room_type: z.string().min(1),
    checkin_at: z.string().min(8),
    checkout_at: z.string().min(8),
  });

  const parsed = schema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json(parsed.error);

  const { room_type, checkin_at, checkout_at } = parsed.data;

  const [rooms] = await pool.query(
    `
    SELECT r.*
    FROM rooms r
    WHERE r.is_active=1 AND r.room_type=:room_type
    AND r.id NOT IN (
      SELECT r2.id
      FROM rooms r2
      JOIN bookings b ON b.room_type=r2.room_type
      WHERE b.status='approved'
        AND b.room_type=:room_type
        AND NOT (b.checkout_at <= :checkin_at OR b.checkin_at >= :checkout_at)
    )
    `,
    { room_type, checkin_at, checkout_at }
  );

  res.json({ available: rooms.length, rooms });
});

// 🔹 Price preview (public)
app.get("/api/pricing/preview", async (req, res) => {
  const schema = z.object({
    room_type: z.string(),
    stay_plan: z.string(),
  });

  const parsed = schema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid query" });
  }

  const { room_type, stay_plan } = parsed.data;

  try {
    const [rows] = await pool.query(
      "SELECT * FROM rooms WHERE is_active=1 AND room_type=? LIMIT 1",
      [room_type]
    );

    if (!rows.length) {
      return res.status(404).json({ error: "Room not found" });
    }

    const price = pickPriceFromRoom(rows[0], stay_plan);

    res.json({ price });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to calculate price" });
  }
});

/** Public: create booking */
app.post("/api/bookings", async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    email: z.string().email(),
    phone: z.string().optional(),
    room_type: z.string().min(1),
    guests: z.number().int().min(1).max(20),
    stay_plan: z.enum(stayPlans),
    checkin_at: z.string().min(8),
    checkout_at: z.string().min(8),
    payment_provider: z.string().default("manual"),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error);

  const data = parsed.data;

  const [roomRows] = await pool.query(
    "SELECT * FROM rooms WHERE is_active=1 AND room_type=:room_type LIMIT 1",
    { room_type: data.room_type }
  );
  if (!roomRows.length) return res.status(404).json({ error: "Room type not found/active" });

  const basePrice = pickPriceFromRoom(roomRows[0], data.stay_plan);
  if (basePrice <= 0) return res.status(400).json({ error: "Pricing not configured for this plan." });

  const code = nanoid(10).toUpperCase();
  const amount = Number(basePrice.toFixed(2));

  const [result] = await pool.query(
    `
    INSERT INTO bookings (code,name,email,phone,room_type,guests,stay_plan,checkin_at,checkout_at,amount,status,payment_status)
    VALUES (:code,:name,:email,:phone,:room_type,:guests,:stay_plan,:checkin_at,:checkout_at,:amount,'pending','pending')
    `,
    { ...data, code, amount, phone: data.phone || null }
  );

  const bookingId = result.insertId;
  const reference = `GEO-${nanoid(12).toUpperCase()}`;

  await pool.query(
    `
    INSERT INTO payments (booking_id,provider,reference,amount,currency,status)
    VALUES (:booking_id,:provider,:reference,:amount,'USD','pending')
    `,
    { booking_id: bookingId, provider: data.payment_provider, reference, amount }
  );

  // ✅ booking should succeed even if email/whatsapp fails
try {
  await sendMail({
    to: data.email,
    subject: "Geo Hotel Booking Received",
    html: `<p>Hi ${data.name}, booking code: ${code}. Amount: $${amount}.</p>`,
  });
} catch (err) {
  console.log("EMAIL FAILED (booking still saved):", err?.message || err);
}

try {
  await sendWhatsApp(`New booking: ${code} | $${amount}`);
} catch (err) {
  console.log("WHATSAPP FAILED (booking still saved):", err?.message || err);
}

return res.json({ ok: true, booking_id: bookingId, code, amount, reference });
});

/** Admin: KPIs for dashboard */
app.get("/api/admin/kpis", requireAdmin, async (req, res) => {
  try {
    const [[totals]] = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM bookings) AS total_bookings,
        (SELECT COUNT(*) FROM bookings WHERE status='pending') AS pending_bookings,
        (SELECT COUNT(*) FROM bookings WHERE status='approved') AS approved_bookings,
        (SELECT COUNT(*) FROM bookings WHERE status='rejected') AS rejected_bookings,
        (SELECT IFNULL(SUM(amount),0) FROM bookings WHERE status='approved' AND payment_status='paid') AS total_money
    `);

    const [latest] = await pool.query(`
      SELECT id, code, name, room_type, amount, status, payment_status, created_at
      FROM bookings
      ORDER BY created_at DESC
      LIMIT 8
    `);

    res.json({ totals, latest });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to load KPIs" });
  }
});

/** Admin: latest bookings (with invoice status) */
app.get("/api/admin/bookings", requireAdmin, async (req, res) => {
  const limit = Math.min(Number(req.query.limit || 10), 50);

  try {
    const [rows] = await pool.query(
  `SELECT 
      b.id, b.code, b.name, b.email, b.room_type,
      b.checkin_at, b.checkout_at,
      b.amount, b.status, b.payment_status, b.created_at,
      b.room_id,
      r.room_number,
      i.invoice_number,
      i.pdf_filename
   FROM bookings b
   LEFT JOIN rooms r ON r.id = b.room_id
   LEFT JOIN invoices i ON i.booking_id = b.id
   ORDER BY b.created_at DESC
   LIMIT ?`,
  [limit]
);

    const items = rows.map((r) => ({
      ...r,
      invoice_exists: !!r.pdf_filename,
      invoice_download_url: r.pdf_filename
        ? `http://localhost:${process.env.PORT || 5050}/invoices/${r.pdf_filename}`
        : null,
    }));

    res.json({ items });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to load bookings" });
  }
});

/** Admin: approve booking */
app.post("/api/admin/bookings/:id/approve", requireAdmin, async (req, res) => {
  const bookingId = Number(req.params.id);
  if (!bookingId) return res.status(400).json({ error: "Invalid booking id" });

  try {
    // 1️⃣ Get booking
    const [bRows] = await pool.query(
      "SELECT * FROM bookings WHERE id=? LIMIT 1",
      [bookingId]
    );
    if (!bRows.length) {
      return res.status(404).json({ error: "Booking not found" });
    }

    const booking = bRows[0];

    // 2️⃣ Ensure payment verified
    if (booking.payment_status !== "paid" && booking.payment_status !== "verified") {
      return res.status(400).json({ error: "Payment not verified yet." });
    }

    // 3️⃣ FIND A FREE ROOM (🔥 THIS IS THE CODE YOU ASKED ABOUT 🔥)
    const [freeRooms] = await pool.query(
      `
      SELECT r.id
      FROM rooms r
      WHERE r.is_active=1
        AND r.room_type=?
        AND r.id NOT IN (
          SELECT b.room_id
          FROM bookings b
          WHERE b.status='approved'
            AND b.room_id IS NOT NULL
            AND NOT (b.checkout_at <= ? OR b.checkin_at >= ?)
        )
      ORDER BY r.room_number ASC
      LIMIT 1
      `,
      [booking.room_type, booking.checkin_at, booking.checkout_at]
    );

    if (!freeRooms.length) {
      return res.status(400).json({
        error: "No available room for this date range",
      });
    }

    const assignedRoomId = freeRooms[0].id;

    // 4️⃣ Approve booking + assign room
    await pool.query(
      `
      UPDATE bookings
      SET status='approved',
          payment_status='paid',
          room_id=?,
          approved_at=NOW()
      WHERE id=?
      `,
      [assignedRoomId, bookingId]
    );

    res.json({
      ok: true,
      message: "Booking approved and room assigned",
      room_id: assignedRoomId,
    });

  } catch (e) {
    console.error("APPROVE BOOKING ERROR:", e);
    res.status(500).json({ error: "Failed to approve booking" });
  }
});


/** Admin: reject booking */
app.post("/api/admin/bookings/:id/reject", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const reason = (req.body?.reason || "").toString().slice(0, 255);

  if (!id) return res.status(400).json({ error: "Invalid booking id" });

  try {
    const [r] = await pool.query(
      `UPDATE bookings
       SET status='rejected', notes=?
       WHERE id=?`,
      [reason || "Rejected by admin", id]
    );

    if (r.affectedRows === 0) return res.status(404).json({ error: "Booking not found" });
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to reject booking" });
  }
});

/** Admin: verify payment (accepts booking_id OR booking code) */
app.post("/api/admin/payments/verify", requireAdmin, async (req, res) => {
  const schema = z.object({
    booking_id: z.coerce.number().int().positive().optional(),
    code: z.string().min(4).optional(),
    amount: z.coerce.number().positive(),
    provider: z.string().optional(),
    reference: z.string().optional(),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid payload", issues: parsed.error.issues });
  }

  const { booking_id, code, amount } = parsed.data;
  const provider = (parsed.data.provider || "manual").toString();
  const reference = (parsed.data.reference || `MAN-${Date.now()}`).toString();

  if (!booking_id && !code) {
    return res.status(400).json({ error: "Provide booking_id or code" });
  }

  try {
    // 1) Find booking by ID or CODE
    let booking = null;

    if (booking_id) {
      const [bRows] = await pool.query("SELECT * FROM bookings WHERE id=? LIMIT 1", [booking_id]);
      booking = bRows[0];
    } else {
      const [bRows] = await pool.query("SELECT * FROM bookings WHERE code=? LIMIT 1", [code.trim()]);
      booking = bRows[0];
    }

    if (!booking) return res.status(404).json({ error: "Booking not found" });

    // 2) Update latest payment row (or create one) using your ACTUAL payments table columns
    const [pRows] = await pool.query(
      "SELECT id FROM payments WHERE booking_id=? ORDER BY created_at DESC LIMIT 1",
      [booking.id]
    );

    if (pRows.length) {
      await pool.query(
        "UPDATE payments SET status='verified', amount=?, provider=?, reference=? WHERE id=?",
        [amount, provider, reference, pRows[0].id]
      );
    } else {
      await pool.query(
        `INSERT INTO payments (booking_id, provider, reference, amount, currency, status)
         VALUES (?, ?, ?, ?, 'USD', 'verified')`,
        [booking.id, provider, reference, amount]
      );
    }

    // 3) Mark booking as paid
    await pool.query("UPDATE bookings SET payment_status='paid' WHERE id=?", [booking.id]);

    return res.json({ ok: true, booking_id: booking.id, code: booking.code, status: "verified" });
  } catch (e) {
    console.error("VERIFY PAYMENT ERROR:", e);
    res.status(500).json({ error: "Failed to verify payment" });
  }
});

/** Admin: room availability */
app.get("/api/admin/rooms/availability", requireAdmin, async (req, res) => {
  const schema = z.object({
    room_type: z.string().min(1),
    checkin_at: z.string().min(8),
    checkout_at: z.string().min(8),
  });

  const parsed = schema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid query", issues: parsed.error.issues });
  }

  const { room_type, checkin_at, checkout_at } = parsed.data;

  try {
    const [rooms] = await pool.query(
      `
      SELECT 
        r.id,
        r.room_number,
        r.room_type,
        r.price_per_night
      FROM rooms r
      WHERE r.is_active = 1
        AND r.room_type = ?
        AND r.id NOT IN (
          SELECT b.room_id
          FROM bookings b
          WHERE b.status = 'approved'
            AND NOT (b.checkout_at <= ? OR b.checkin_at >= ?)
        )
      ORDER BY r.room_number ASC
      `,
      [room_type, checkin_at, checkout_at]
    );

    res.json({
      available: rooms.length,
      rooms,
    });
  } catch (e) {
    console.error("ROOM AVAILABILITY ERROR:", e);
    res.status(500).json({ error: "Failed to check availability" });
  }
});


/** Admin: list invoices */
app.get("/api/admin/invoices", requireAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT i.id, i.booking_id, i.invoice_number, i.pdf_filename, i.created_at,
              b.code, b.name, b.email, b.room_type, b.amount, b.status, b.payment_status
       FROM invoices i
       JOIN bookings b ON b.id = i.booking_id
       ORDER BY i.created_at DESC
       LIMIT 300`
    );

    const items = rows.map((r) => ({
      ...r,
      download_url: r.pdf_filename
        ? `http://localhost:${process.env.PORT || 5050}/invoices/${r.pdf_filename}`
        : null,
    }));

    res.json({ items });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to load invoices" });
  }
});

/** Admin: generate invoice PDF */
app.post("/api/admin/invoices/generate/:bookingId", requireAdmin, async (req, res) => {
  const bookingId = Number(req.params.bookingId);
  if (!bookingId) return res.status(400).json({ error: "Invalid booking id" });

  try {
    const [bRows] = await pool.query("SELECT * FROM bookings WHERE id=? LIMIT 1", [bookingId]);
    if (!bRows.length) return res.status(404).json({ error: "Booking not found" });

    const booking = bRows[0];

    if (booking.status !== "approved") return res.status(400).json({ error: "Booking must be approved before invoice." });
    if (booking.payment_status && booking.payment_status !== "paid") {
      return res.status(400).json({ error: "Payment must be marked paid before invoice." });
    }

    const [existing] = await pool.query(
      "SELECT invoice_number, pdf_filename FROM invoices WHERE booking_id=? LIMIT 1",
      [bookingId]
    );

    if (existing.length) {
      return res.json({
        ok: true,
        invoice_number: existing[0].invoice_number,
        download_url: `http://localhost:${process.env.PORT || 5050}/invoices/${existing[0].pdf_filename}`,
        already: true,
      });
    }

    const invoiceNumber = `INV-${new Date().getFullYear()}-${String(bookingId).padStart(6, "0")}`;
    const { filepath, filename } = await generateInvoicePdf({ invoiceNumber, booking });

    await pool.query(
      `INSERT INTO invoices (booking_id, invoice_number, pdf_filename, pdf_path)
       VALUES (?, ?, ?, ?)`,
      [bookingId, invoiceNumber, filename, filepath]
    );

    res.json({
      ok: true,
      invoice_number: invoiceNumber,
      download_url: `http://localhost:${process.env.PORT || 5050}/invoices/${filename}`,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to generate invoice" });
  }
});

/** Reset admin password (dev tool) */
app.post("/api/admin/reset-password", async (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    newPassword: z.string().min(8),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid payload", issues: parsed.error.issues });

  const { email, newPassword } = parsed.data;

  const [rows] = await pool.query("SELECT id FROM admins WHERE email=:email LIMIT 1", { email });
  if (!rows.length) return res.status(404).json({ error: "Admin not found" });

  const password_hash = await bcrypt.hash(newPassword, 12);
  await pool.query("UPDATE admins SET password_hash=:password_hash WHERE email=:email", { password_hash, email });

  res.json({ ok: true, message: "Password updated successfully" });
});

const port = Number(process.env.PORT || 5050);
app.listen(port, () => console.log(`Backend running on http://localhost:${port}`));
