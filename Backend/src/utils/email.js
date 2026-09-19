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
const escapeHtml = (value) => String(value || "").replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[character]));

// One reusable shell keeps every customer-facing email consistent across
// Gmail, Outlook, and mobile email clients.
const renderEmail = ({ title, previewText, bodyHtml }) => `<!doctype html>
<html lang="en"><body style="margin:0;padding:0;background:#f3f6fb;color:#172033;font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(previewText)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="padding:16px;background:#f3f6fb;"><tr><td align="center">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:666px;overflow:hidden;border-radius:14px;background:#ffffff;box-shadow:0 12px 35px rgba(24,44,80,.08);">
      <tr><td align="center" style="padding:36px 24px;background:#90EE90;color:#17301b;"><h1 style="margin:0;font-size:30px;line-height:1.2;font-weight:700;">${escapeHtml(title)}</h1></td></tr>
      <tr><td style="padding:48px 34px 52px;font-size:18px;line-height:1.55;color:#172033;">${bodyHtml}</td></tr>
      <tr><td align="center" style="padding:24px;border-top:1px solid #e8edf4;color:#6c7480;font-size:14px;line-height:1.5;">Need assistance? <a href="mailto:${escapeHtml(config.mail.user)}" style="color:#2e7d32;text-decoration:none;">Contact ZeeScents</a></td></tr>
    </table>
  </td></tr></table>
</body></html>`;

const button = (href, label) => `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:30px 0;"><tr><td style="border-radius:8px;background:#90EE90;"><a href="${escapeHtml(href)}" style="display:inline-block;padding:13px 22px;color:#17301b;font-size:16px;font-weight:700;text-decoration:none;">${escapeHtml(label)}</a></td></tr></table>`;
const codeBox = (code) => `<div style="margin:0 0 32px;padding:22px 16px;border:1.5px dashed #55a85b;border-radius:12px;background:#f2fff2;color:#235b27;font-size:29px;font-weight:700;letter-spacing:6px;line-height:1;text-align:center;">${escapeHtml(code)}</div>`;

export const verifyEmailConfiguration = async () => getTransporter().verify();

export const sendOrderConfirmationEmail = async (email, orderId, total) => {
  try {
    const order = escapeHtml(orderId);
    const amount = Number(total || 0).toLocaleString();
    return await sendMail({
      to: email,
      subject: "Order Confirmation - ZeeScents",
<<<<<<< HEAD
      text: `Thank you for your order! Your order #${orderId} for PKR ${amount} has been confirmed.`,
      html: renderEmail({ title: "Order Confirmed", previewText: `Your ZeeScents order #${orderId} is confirmed.`, bodyHtml: `<p style="margin:0 0 24px;">Thank you for your order!</p><p style="margin:0;">Your order <strong>#${order}</strong> for <strong>PKR ${amount}</strong> has been confirmed. We&rsquo;ll keep you updated as it moves through delivery.</p>` }),
=======
      html: `<h1>Thank you for your order!</h1><p>Your order #${orderId} for Rs ${Number(total).toLocaleString("en-PK")} has been confirmed.</p>`
>>>>>>> a9d9375336bc13fc4e67ccacd5712e6c7aec6e90
    });
  } catch (error) { console.error("Order email error:", error.message); return null; }
};

export const sendPasswordResetEmail = async (email, resetUrl) => {
  try {
    return await sendMail({
      to: email,
      subject: "Reset your ZeeScents password",
      text: `We received a request to reset your ZeeScents password. Open this link within one hour: ${resetUrl}`,
      html: renderEmail({ title: "Reset Your Password", previewText: "Use this link to reset your ZeeScents password.", bodyHtml: `<p style="margin:0;">We received a request to reset your password. This link expires in 1 hour.</p>${button(resetUrl, "Reset password")}<p style="margin:0;">If you didn&rsquo;t request this, you can safely ignore this email.</p>` }),
    });
  } catch (error) { console.error("Password-reset email error:", error.message); return null; }
};

export const sendContactAcknowledgementEmail = async (email, name) => {
  try {
    const safeName = escapeHtml(name || "there");
    return await sendMail({
      to: email,
      subject: "We received your message - ZeeScents",
      text: `Hi ${name || "there"}, we received your message. A member of our team will get back to you shortly.`,
      html: renderEmail({ title: "Message Received", previewText: "We received your message.", bodyHtml: `<p style="margin:0 0 24px;">Hi <strong>${safeName}</strong>,</p><p style="margin:0;">We&rsquo;ve received your message and a member of our team will get back to you shortly.</p>` }),
    });
  } catch (error) { console.error("Contact email error:", error.message); return null; }
};

export const sendNewsletterWelcomeEmail = async (email) => {
  try {
    return await sendMail({
      to: email,
      subject: "Welcome to ZeeScents — you're subscribed!",
      text: "You're now subscribed to the ZeeScents newsletter. Expect new drops, exclusive promotions, and special offers.",
      html: renderEmail({ title: "Welcome to ZeeScents", previewText: "You're subscribed to ZeeScents updates.", bodyHtml: "<p style=\"margin:0 0 24px;\">You&rsquo;re now subscribed to the ZeeScents newsletter.</p><p style=\"margin:0;\">We&rsquo;ll send you first access to new drops, exclusive promotions, and special offers straight to your inbox.</p>" }),
    });
  } catch (error) { console.error("Newsletter welcome email error:", error.message); return null; }
};

export const sendSignupVerificationEmail = async (email, code, firstName) => {
  try {
    const safeName = escapeHtml(firstName || "there");
    return await sendMail({
      to: email,
      subject: "Your ZeeScents verification code",
      text: `Hi ${firstName || "there"}, your ZeeScents verification code is ${code}. It expires in 10 minutes.`,
      html: renderEmail({ title: "Verify Your Email", previewText: `Your ZeeScents verification code: ${code}`, bodyHtml: `<p style="margin:0 0 25px;">Hi <strong>${safeName}</strong>,</p><p style="margin:0 0 32px;">Thanks for joining ZeeScents! To complete your registration, please use the verification code below:</p>${codeBox(code)}<p style="margin:0;">This code is valid for 10 minutes. If you didn&rsquo;t request this verification, no further action is needed.</p>` }),
    });
  } catch (error) { console.error("Signup verification email error:", error.message); return null; }
};

// Marketing messages are delivered individually, but their supplied content
// is still placed inside the same shared ZeeScents email shell.
export const sendNewsletterEmail = async (recipients, { subject, html }) => {
  if (!recipients.length) return { sent: 0, failed: 0 };
  try {
    const results = await Promise.allSettled(recipients.map((to) => sendMail({
      to,
      subject,
      html: renderEmail({ title: "ZeeScents", previewText: subject, bodyHtml: html }),
    })));
    const failed = results.filter((result) => result.status === "rejected").length;
    if (failed) console.error(`Newsletter delivery failed for ${failed} recipient(s).`);
    return { sent: recipients.length - failed, failed };
  } catch (error) { console.error("Newsletter email error:", error.message); return { sent: 0, failed: recipients.length }; }
};
