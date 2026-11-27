# Putting Euni online

This guide is written for someone who doesn't code. It takes about an hour, and everything is clicking and copying.
You need four free accounts. Check each service's terms for a minimum age: if it is 18, an adult on the team
(or a parent) should create and own the account.

| Service | What it does | Where the data lives |
| --- | --- | --- |
| GitHub | Keeps the code | (code only, no student data) |
| Vercel | Runs the website | Frankfurt (we set this in `vercel.json`) |
| Neon | The database | Choose **Frankfurt** when creating it |
| Scaleway | Stores uploaded files | Choose **Paris** or **Amsterdam** |
| An email service with EU servers (for example Brevo, France) | Sends sign-in links and letter requests | EU |

Check current prices and terms yourself; at pilot size all of them have free plans as far as we know.

## 1. GitHub
1. Create an account and a new **empty** repository called `euni`.
2. Connect GitHub to Claude at https://claude.ai/connect-github, then tell Claude the repository name. Claude pushes the code.

## 2. Database (Neon)
1. Sign up at neon.tech and create a project. Region: **AWS Europe Central 1 (Frankfurt)**.
2. On the dashboard, click **Connect**, tick **Connection pooling**, and copy the connection string. It starts with `postgresql://`. This is your `DATABASE_URL`.

## 3. File storage (Scaleway)
1. Sign up at scaleway.com, open **Object Storage**, create a bucket (for example `euni-files`) in **Paris**. Keep it **private**.
2. Under **IAM > API keys**, create a key. Copy the access key and secret key.
3. Your values: `S3_BUCKET` = the bucket name, `S3_REGION` = `fr-par`, `S3_ENDPOINT` = `https://s3.fr-par.scw.cloud`, plus the two keys.

## 4. Email
1. Sign up with an EU email provider and verify the address you will send from.
2. Find the **SMTP** settings (server, port 465, login, password) and write them as
   `smtps://LOGIN:PASSWORD@SERVER:465`. This is your `SMTP_URL`. If the password contains special characters, ask Claude to format it.

## 5. Website (Vercel)
1. Sign up at vercel.com with your GitHub account and click **Add New > Project**, then pick the `euni` repository.
2. Before clicking Deploy, open **Environment Variables** and add every line from `.env.example`:
   `DATABASE_URL`, `APP_URL` (use the address Vercel gives you, e.g. `https://euni.vercel.app`; you can change it after the first deploy),
   `ADMIN_EMAILS` (the team's emails), `SMTP_URL`, `EMAIL_FROM`, `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.
3. Click **Deploy**. The build creates the database tables automatically.

## 6. Load the universities
Ask Claude to run the pilot data import against the new database (Claude needs the `DATABASE_URL` for this, shared privately),
or run it yourself: `DATABASE_URL=... npm run db:import -- data/pilot-universities.json`.

## 7. Check it works
1. Open the site, sign in with a team email, and click the link in the email.
2. Open **Admin** and check the universities are there.
3. Add a programme to your list, upload a test PDF, and request a recommendation letter from your own second email.

## Before real students use it
- Have someone qualified review the privacy notice (`/privacy`) and terms. Both are drafts.
- Sign the data processing agreements each provider offers (usually a checkbox or a page in account settings).
- Never share these keys in chat or commit them to GitHub.
