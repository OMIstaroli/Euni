import nodemailer from "nodemailer";

/**
 * Sends email through any SMTP service, configured with SMTP_URL, for example
 * smtps://user:password@smtp.example.eu:465. Pick a provider with EU data
 * centres. Without SMTP_URL (local development) the email is printed to the
 * server log instead, and devPreview returns the link so it can be shown on screen.
 */
export const emailConfigured = () => !!process.env.SMTP_URL;
export const devPreview = () => !emailConfigured() && process.env.NODE_ENV !== "production";

export function appUrl(path: string) {
  const base = process.env.APP_URL ?? "http://localhost:3000";
  return new URL(path, base).toString();
}

export async function sendEmail(to: string, subject: string, text: string) {
  if (!emailConfigured()) {
    if (process.env.NODE_ENV === "production") throw new Error("Email is not configured (SMTP_URL)");
    console.log(`\n[dev email] to: ${to}\nsubject: ${subject}\n\n${text}\n`);
    return;
  }
  const transport = nodemailer.createTransport(process.env.SMTP_URL);
  await transport.sendMail({ from: process.env.EMAIL_FROM ?? "Euni <no-reply@euni.eu>", to, subject, text });
}
