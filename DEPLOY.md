# Putting Euni online, step by step

You don't need to know anything technical. Do **one step at a time**. Each step is one click or one small thing to type.
If something looks different from what is written here, take a screenshot and send it to Claude in the project.
You can't break anything.

If a website says you must be 18 or older, ask a parent, teacher or older team member to do the steps with you,
using their own email.

It takes about 30 minutes. You will create two free accounts: **Vercel** (puts the website online) and **Brevo** (sends emails).

---

## Part A: Put the website online (Vercel)

1. Open your browser and go to **vercel.com/signup**.
2. If it asks what you will use Vercel for, choose **Hobby** (the free one) and type your name.
3. Click the button **Continue with GitHub**.
4. If GitHub asks you to log in, log in with the GitHub account that owns **Euni**.
5. If GitHub asks "Authorize Vercel?", click the green **Authorize** button.
6. You are now in Vercel. Click **Add New...** (top right), then **Project**.
7. You see a list of your GitHub projects. Next to **Euni**, click **Import**.
   - If Euni is not in the list, click **Adjust GitHub App Permissions**, choose **All repositories**, click **Save**, and come back.
8. Don't change anything on the next page. Click **Deploy**.
9. Wait 1 to 2 minutes. It will say the build **failed** (red). **That is normal.** The website has no database yet.
10. Click **Continue to Dashboard** (or click the project name **euni** at the top).

## Part B: Add the database (still in Vercel)

11. At the top of the project page, click the **Storage** tab.
12. Click **Create Database**.
13. Choose **Neon** and click **Continue**.
14. For the region, choose **Frankfurt** (it may be written as "Europe Central 1" or "eu-central-1").
15. Choose the **Free** plan and click **Continue**, then **Create**. If it asks to accept terms, accept them.
16. If it asks which project to connect, choose **euni** and click **Connect**.

Done with Vercel for now. Leave the tab open.

## Part C: Set up email (Brevo)

17. In a new tab, go to **brevo.com** and click **Sign up free**.
18. Sign up with your email, then open the email Brevo sends you and click the link to confirm.
19. Brevo asks some questions about you. Answer them; any reasonable answer is fine. Choose the **Free** plan.
20. Click your name or the gear icon (top right), then **Senders, Domains & Dedicated IPs**, then **Senders**.
21. Click **Add a sender**. Name: `Euni`. Email: your own email. Click **Save**.
22. Brevo sends a code to that email. Type the code to confirm.
23. Again click your name or the gear icon (top right), then **SMTP & API**.
24. Click **Generate a new SMTP key**. Name it `euni`. Click **Generate**.
25. A long code appears. **Copy it and keep this tab open.** (Don't send it in chat.)

## Part D: Connect the two (back in Vercel)

26. Go back to the Vercel tab. Click the **Settings** tab, then **Environment Variables** on the left.
27. You add six lines. For each one, type the **Key** on the left and the **Value** on the right, then click **Save**:

| Key (type exactly) | Value |
| --- | --- |
| `ADMIN_EMAILS` | Your email (for more people: emails with commas between them) |
| `SMTP_HOST` | `smtp-relay.brevo.com` |
| `SMTP_PORT` | `587` |
| `SMTP_USER` | The **Login** shown on Brevo's SMTP page (it looks like an email address) |
| `SMTP_PASSWORD` | The long code from step 25 |
| `EMAIL_FROM` | `Euni <your email>`, for example `Euni <omi@gmail.com>` |

28. Click the **Deployments** tab. On the top line, click the **three dots (...)**, then **Redeploy**, then **Redeploy** again.
29. Wait 2 minutes. When it says **Ready** (green), click **Visit**. That is your website.
30. The universities are already loaded. Copy the website address from your browser and send it to Claude, who checks everything.

---

## Before real students use it (Claude will help with these)
- Emails from a Gmail or Outlook address can land in spam. Later, buy a web address (a domain, like `euni.eu`) so emails arrive reliably.
- Someone qualified should read the privacy page (`/privacy`) and terms. Both are drafts.
- Never share passwords or codes in chat or put them on GitHub.

## For later (technical note)
Uploaded files are stored in the database. With many students, move them to EU file storage (for example Scaleway)
using the optional `S3_*` settings in `.env.example`.
