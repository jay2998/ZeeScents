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
      html: `<h1>Thank you for your order!</h1><p>Your order #${orderId} for $${total} has been confirmed.</p>`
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
