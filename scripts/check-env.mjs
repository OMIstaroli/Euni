// Runs first in the deploy build and explains missing settings in plain words,
// instead of the database tool's silent failure.
const missing = [];
if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL)
  missing.push("DATABASE_URL: no database is connected. In Vercel, open the Storage tab, create a Neon database (Frankfurt) and connect it to this project.");
if (!process.env.SMTP_HOST && !process.env.SMTP_URL)
  missing.push("SMTP_HOST: email is not set up. Add the Brevo settings under Settings > Environment Variables (see DEPLOY.md, Part D).");
if (!process.env.ADMIN_EMAILS) missing.push("ADMIN_EMAILS: add your email under Settings > Environment Variables.");
if (missing.length) {
  console.error("\n=== Euni: settings missing ===\n" + missing.map((m) => " - " + m).join("\n") + "\nAfter fixing, open Deployments and click Redeploy.\n");
  if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL) process.exit(1);
} else console.log("Euni: all settings present.");
