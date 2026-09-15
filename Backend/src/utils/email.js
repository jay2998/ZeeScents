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
