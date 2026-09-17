import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.mailtrap.io",
  port: process.env.SMTP_PORT || 2525,
  auth: {
    user: process.env.SMTP_USER || "test",
    pass: process.env.SMTP_PASS || "test"
  }
});

export const sendOrderConfirmationEmail = async (email, orderId, total) => {
  try {
    await transporter.sendMail({
      from: '"ZeeScents" <noreply@zeescents.com>',
      to: email,
      subject: "Order Confirmation - ZeeScents",
      html: `<h1>Thank you for your order!</h1><p>Your order #${orderId} for $${total} has been confirmed.</p>`
    });
  } catch (error) { console.error("Email error:", error); }
};

export const sendPasswordResetEmail = async (email, resetUrl) => {
  try {
    await transporter.sendMail({
      from: '"ZeeScents" <noreply@zeescents.com>',
      to: email,
      subject: "Reset your ZeeScents password",
      html: `<h1>Reset your password</h1>
        <p>We received a request to reset your password. This link expires in 1 hour.</p>
        <p><a href="${resetUrl}">${resetUrl}</a></p>
        <p>If you didn't request this, you can safely ignore this email.</p>`
    });
  } catch (error) { console.error("Email error:", error); }
};

export const sendContactAcknowledgementEmail = async (email, name) => {
  try {
    await transporter.sendMail({
      from: '"ZeeScents" <noreply@zeescents.com>',
      to: email,
      subject: "We received your message - ZeeScents",
      html: `<h1>Thanks for reaching out${name ? `, ${name}` : ""}!</h1>
        <p>We've received your message and a member of our team will get back to you shortly.</p>`
    });
  } catch (error) { console.error("Email error:", error); }
};