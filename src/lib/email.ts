import nodemailer from "nodemailer";

/**
 * Sends email through any SMTP service with EU data centres (for example Brevo).
 * Configure either SMTP_HOST + SMTP_USER + SMTP_PASSWORD (+ SMTP_PORT, default 587),
 * which is easiest to copy from a provider's settings page, or one SMTP_URL such as
 * smtps://user:password@smtp.example.eu:465.
 * Without either (local development) the email is printed to the server log instead,
 * and devPreview returns the link so it can be shown on screen.
 */
export const emailConfigured = () => !!(process.env.SMTP_URL || process.env.SMTP_HOST);
export const devPreview = () => !emailConfigured() && process.env.NODE_ENV !== "production";

/** The site's public address: APP_URL if set, otherwise the production address Vercel provides. */
export function appUrl(path: string) {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const base = process.env.APP_URL || (vercel ? `https://${vercel}` : "http://localhost:3000");
  return new URL(path, base).toString();
}

function transport() {
  if (process.env.SMTP_URL) return nodemailer.createTransport(process.env.SMTP_URL);
  const port = Number(process.env.SMTP_PORT || 587);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465, // 587 upgrades to TLS with STARTTLS
    requireTLS: port !== 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
  });
}

export async function sendEmail(to: string, subject: string, text: string) {
  if (!emailConfigured()) {
    if (process.env.NODE_ENV === "production") throw new Error("Email is not configured (SMTP_HOST)");
    console.log(`\n[dev email] to: ${to}\nsubject: ${subject}\n\n${text}\n`);
    return;
  }
  await transport().sendMail({ from: process.env.EMAIL_FROM ?? "Euni <no-reply@euni.eu>", to, subject, text });
}
