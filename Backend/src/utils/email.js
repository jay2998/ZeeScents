import nodemailer from "nodemailer";
import { config } from "../config/env.js";

const isMailConfigured = () => Boolean(config.mail.host && config.mail.user && config.mail.pass && config.mail.from);
const getTransporter = () => {
  if (!isMailConfigured()) throw new Error("Email is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and MAIL_FROM.");
  return nodemailer.createTransport({ host: config.mail.host, port: config.mail.port, secure: config.mail.secure, auth: { user: config.mail.user, pass: config.mail.pass } });
};
const sendMail = async (message) => {
  const result = await getTransporter().sendMail({ from: config.mail.from, ...message });
  return { messageId: result.messageId };
};
export const verifyEmailConfiguration = async () => getTransporter().verify();

export const sendOrderConfirmationEmail = async (email, orderId, total) => {
  try {
    return await sendMail({
      to: email,
      subject: "Order Confirmation - ZeeScents",
      html: `<h1>Thank you for your order!</h1><p>Your order #${orderId} for Rs ${Number(total).toLocaleString("en-PK")} has been confirmed.</p>`
    });
  } catch (error) { console.error("Order email error:", error.message); return null; }
};

export const sendPasswordResetEmail = async (email, resetUrl) => {
  try {
    return await sendMail({
      to: email,
      subject: "Reset your ZeeScents password",
      html: `<h1>Reset your password</h1>
        <p>We received a request to reset your password. This link expires in 1 hour.</p>
        <p><a href="${resetUrl}">${resetUrl}</a></p>
        <p>If you didn't request this, you can safely ignore this email.</p>`
    });
  } catch (error) { console.error("Password-reset email error:", error.message); return null; }
};

export const sendContactAcknowledgementEmail = async (email, name) => {
  try {
    return await sendMail({
      to: email,
      subject: "We received your message - ZeeScents",
      html: `<h1>Thanks for reaching out${name ? `, ${name}` : ""}!</h1>
        <p>We've received your message and a member of our team will get back to you shortly.</p>`
    });
  } catch (error) { console.error("Contact email error:", error.message); return null; }
};

// Sent once, immediately after a visitor joins the newsletter. Keep this
// separate from campaign delivery so a new subscriber receives a clear
// confirmation even when there are no active promotions yet.
export const sendNewsletterWelcomeEmail = async (email) => {
  try {
    return await sendMail({
      to: email,
      subject: "Welcome to ZeeScents — you're subscribed!",
      html: `<h1>Welcome to ZeeScents!</h1>
        <p>You're now subscribed to the ZeeScents newsletter.</p>
        <p>We'll send you first access to new drops, exclusive promotions, and special offers straight to your inbox.</p>
        <p>Thank you for joining us.</p>`
    });
  } catch (error) {
    console.error("Newsletter welcome email error:", error.message);
    return null;
  }
};

export const sendSignupVerificationEmail = async (email, code) => {
  try {
    return await sendMail({
      to: email,
      subject: "Your ZeeScents verification code",
      text: `Your ZeeScents verification code is ${code}. It expires in 10 minutes. If you did not request this code, you can ignore this email.`,
      html: `<h1>Verify your email</h1>
        <p>Use this code to finish creating your ZeeScents account:</p>
        <p style="font-size: 28px; font-weight: 700; letter-spacing: 6px;">${code}</p>
        <p>This code expires in 10 minutes. If you did not request it, you can safely ignore this email.</p>`
    });
  } catch (error) {
    console.error("Signup verification email error:", error.message);
    return null;
  }
};

// Marketing messages are intentionally delivered one recipient at a time so
// subscribers are not exposed to one another. A failed delivery is reported
// in the server log but never interrupts publishing a product or promotion.
export const sendNewsletterEmail = async (recipients, { subject, html }) => {
  if (!recipients.length) return { sent: 0, failed: 0 };

  try {
    const results = await Promise.allSettled(
      recipients.map((to) => sendMail({ to, subject, html }))
    );
    const failed = results.filter((result) => result.status === "rejected").length;
    if (failed) console.error(`Newsletter delivery failed for ${failed} recipient(s).`);
    return { sent: recipients.length - failed, failed };
  } catch (error) {
    console.error("Newsletter email error:", error.message);
    return { sent: 0, failed: recipients.length };
  }
};
