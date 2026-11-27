# Putting Euni online

Written for someone who doesn't code. About 30 minutes of clicking and copying.

You need **two sign-ups**:

| Sign-up | What it does | Where the data lives |
| --- | --- | --- |
| **Vercel** (sign in with your GitHub account) | Runs the website. The database (Neon) is added from inside Vercel, no separate account. Uploaded files are kept in the database. | Frankfurt |
| **Brevo** (French email service) | Sends sign-in links and letter requests | EU |

Both have free plans at pilot size as far as we know; check current prices and terms yourself.
Check each service's minimum age: if it is 18, an adult on the team (or a parent) should create and own the account.

## 1. Website and database (Vercel)
1. Go to vercel.com and choose **Continue with GitHub**.
2. Click **Add New > Project** and pick the **Euni** repository. Click **Deploy**.
   The first build **fails**, because there is no database yet. That is expected.
3. In the project, open the **Storage** tab, click **Create Database**, choose **Neon**, and set the region to
   **Frankfurt (eu-central-1)**. Connect it to the Euni project when asked. Vercel adds the database settings for you.

## 2. Email (Brevo)
1. Sign up at brevo.com.
2. Under **Senders, domains & dedicated IPs > Senders**, add and verify the email address the emails will come from.
3. Under **SMTP & API > SMTP**, note the **SMTP server**, **Login**, and create an **SMTP key**.

## 3. Settings
In Vercel, open the project's **Settings > Environment Variables** and add these six:

| Name | Value |
| --- | --- |
| `ADMIN_EMAILS` | The team's emails, separated by commas. These people can use the Admin page. |
| `SMTP_HOST` | `smtp-relay.brevo.com` (the SMTP server from Brevo) |
| `SMTP_PORT` | `587` |
| `SMTP_USER` | The Login from Brevo's SMTP page |
| `SMTP_PASSWORD` | The SMTP key you created |
| `EMAIL_FROM` | `Euni <the address you verified>` |

Then open **Deployments**, click the three dots on the latest one and choose **Redeploy**.
The build creates the database tables automatically.

## 4. Load the universities
Tell Claude the site is up. Claude can load the pilot data if you share the database connection string privately
(Vercel > Storage > your database > `.env.local` tab, the `DATABASE_URL` line). You can also ask Claude for another way.

## 5. Check it works
1. Open the site (the address is on the project's overview page), sign in with a team email, and click the link in the email.
2. Open **Admin** and check the universities are there.
3. Add a programme to your list, upload a test PDF, and request a recommendation letter from your own second email.

## Before real students use it
- Emails sent from a Gmail or Outlook address can land in spam. Before launch, buy a domain (for example `euni.eu`),
  verify it in Brevo, and send from it. You can also add the domain to Vercel so the site uses it.
- Have someone qualified review the privacy notice (`/privacy`) and terms. Both are drafts.
- Accept the data processing agreement each provider offers (usually a page in account settings).
- Never share passwords or keys in chat or put them on GitHub.

## Later, if it grows
Files are stored in the database to keep setup simple. Neon's free plan has limited space, so with many students
it is better to move files to an EU storage bucket (for example Scaleway, Paris). The code already supports this
through the optional `S3_*` settings in `.env.example`; ask Claude when the time comes.
