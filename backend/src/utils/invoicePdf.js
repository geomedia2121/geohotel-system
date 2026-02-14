import fs from "fs";
import path from "path";
import PDFDocument from "pdfkit";
import { toNumber } from "./money.js";

export async function generateInvoicePdf({ invoiceNumber, booking }) {
  const dir = path.resolve("invoices");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir);

  const filename = `invoice-${invoiceNumber}.pdf`;
  const filepath = path.join(dir, filename);

  const doc = new PDFDocument({ margin: 50 });
  const stream = fs.createWriteStream(filepath);
  doc.pipe(stream);

  doc.fontSize(20).text("Geo Hotel", { align: "left" });
  doc.moveDown(0.5);
  doc.fontSize(12).text("INVOICE", { align: "left" });
  doc.text(`Invoice #: ${invoiceNumber}`);
  doc.text(`Booking Code: ${booking.code}`);
  doc.text(`Customer: ${booking.name}`);
  doc.text(`Email: ${booking.email}`);
  doc.text(`Stay Plan: ${booking.stay_plan}`);
  doc.text(`Check-in: ${new Date(booking.checkin_at).toLocaleString()}`);
  doc.text(`Check-out: ${new Date(booking.checkout_at).toLocaleString()}`);
  doc.moveDown();

  doc.fontSize(12).text("Charges", { underline: true });
  doc.moveDown(0.5);

  const amount = toNumber(booking.amount);
  doc.text(`Room (${booking.room_type}) - ${booking.stay_plan}: $${amount.toFixed(2)}`);

  doc.moveDown();
  doc.fontSize(14).text(`TOTAL: $${amount.toFixed(2)}`, { align: "right" });

  doc.moveDown(2);
  doc.fontSize(10).text("Thank you for choosing Geo Hotel.", { align: "center" });

  doc.end();

  await new Promise((resolve, reject) => {
    stream.on("finish", resolve);
    stream.on("error", reject);
  });

  return { filepath, filename };
}
