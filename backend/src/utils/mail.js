import nodemailer from "nodemailer";
import "dotenv/config";

function bool(v) {
  return String(v || "").toLowerCase() === "true";
}

function getTransporter() {
  const host = process.env.MAIL_HOST;
  const port = Number(process.env.MAIL_PORT || 587);

  // If no mail config, return null (app still runs)
  if (!host || !process.env.MAIL_USER || !process.env.MAIL_PASS) return null;

  return nodemailer.createTransport({
    host,
    port,
    secure: bool(process.env.MAIL_SECURE) || port === 465, // 465 usually secure
    auth: {
      user: process.env.MAIL_USER,
      pass: process.env.MAIL_PASS,
    },
  });
}

export async function sendMail({ to, subject, html }) {
  const transporter = getTransporter();

  // ✅ No email configured → just skip silently
  if (!transporter) {
    console.log("MAIL: skipped (MAIL_HOST/USER/PASS not fully set)");
    return { ok: true, skipped: true };
  }

  try {
    const from = process.env.MAIL_FROM || process.env.MAIL_USER;

    const info = await transporter.sendMail({
      from,
      to,
      subject,
      html,
    });

    return { ok: true, messageId: info.messageId };
  } catch (err) {
    // ✅ IMPORTANT: don't throw (so booking won't fail)
    console.log("MAIL ERROR (ignored):", err?.message || err);
    return { ok: false, error: err?.message || String(err) };
  }
}
