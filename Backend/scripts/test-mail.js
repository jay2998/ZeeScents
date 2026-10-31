import "dotenv/config";
import { config } from "../src/config/env.js";
import nodemailer from "nodemailer";

// Sends a test email to ADMIN_EMAIL using the app's real SMTP config.
// Run on the server:  node scripts/test-mail.js
// Requires ADMIN_EMAIL (and SMTP_*) to be set in .env.production / cPanel env.
const recipient = process.env.ADMIN_EMAIL || config.mail.adminEmail;
if (!recipient) {
  throw new Error("ADMIN_EMAIL is not set. Add ADMIN_EMAIL=scentszee52@gmail.com to .env.production (or cPanel env), then restart the app.");
}

const required = ["host", "port", "user", "pass", "from"];
const missing = required.filter((key) => !config.mail[key]);
if (missing.length) {
  throw new Error(`Incomplete SMTP config: ${missing.join(", ")}. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM.`);
}

(async () => {
  const transport = nodemailer.createTransport({
    host: config.mail.host,
    port: config.mail.port,
    secure: config.mail.secure,
    auth: { user: config.mail.user, pass: config.mail.pass },
  });

  // Confirm the connection and login before sending.
  await transport.verify();
  console.log(`[smtp] Connected to ${config.mail.host}:${config.mail.port} (secure=${config.mail.secure}) as ${config.mail.user}`);

  const result = await transport.sendMail({
    from: config.mail.from,
    to: recipient,
    subject: "ZeeScents SMTP test — order notifications",
    text: "This is a test email from the ZeeScents backend using the real SMTP configuration.\n\nIf you received it, outbound order notification emails are working.",
    html: `<p>This is a test email from the ZeeScents backend using the real SMTP configuration.</p><p>If you received it, outbound order notification emails are working.</p>`,
  });

  console.log(`Test email accepted by SMTP server: ${result.messageId}`);
  console.log(`Delivered to: ${recipient}`);
})().catch((error) => {
  console.error("[smtp] test-mail failed:", error);
  process.exit(1);
});
