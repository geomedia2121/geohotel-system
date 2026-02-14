import "dotenv/config";

/**
 * Adapter stub.
 * If you use Twilio: npm i twilio, then implement sendWhatsApp with Twilio client.
 * For now it just logs so your system still runs.
 */
export async function sendWhatsApp(message) {
  if (!process.env.TWILIO_ACCOUNT_SID) {
    console.log("[WhatsApp Stub]", message);
    return;
  }

  // Uncomment when you install twilio:
  // import twilio from "twilio";
  // const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
  // await client.messages.create({
  //   from: process.env.TWILIO_WHATSAPP_FROM,
  //   to: process.env.WHATSAPP_TO,
  //   body: message
  // });

  console.log("[WhatsApp Ready] Add Twilio implementation.");
}
