# Euni

One common profile for applying to bachelor programmes across Europe. Phase 1 pilot: Netherlands, Italy, Ireland, Spain, Romania.

Euni checks a student's profile against every programme on their list and shows which requirements are **met** and which are **outstanding**, plus tuition, selection type and scholarships.

## Stack

Next.js 16 (App Router, server actions) · TypeScript · PostgreSQL 16 · Drizzle ORM · Tailwind CSS 4 · Zod · Vitest.
Architecture and reasoning: see the "Euni: Architecture and MVP scaffold" doc.

## Run it locally

Needs Node 22 and Docker (or a local PostgreSQL 16).

```bash
docker compose up -d          # start Postgres on localhost:5432
cp .env.example .env
npm install
npm run db:push               # create tables (or apply drizzle/ migrations)
npm run db:import -- data/pilot-universities.json   # the researched pilot data (19 universities)
npm run dev                   # http://localhost:3000
npm test                      # requirement engine tests
```

Sign in with your email: without an email service set up, the sign-in link is shown on screen (development only). Emails listed in `ADMIN_EMAILS` (see `.env.example`) also get the **Admin** screen at `/admin`, where the team adds and edits universities, programmes, intakes, fees, scholarships and requirements through forms, no code needed.

## Layout

```
src/
  engine/        Pure requirement engine (no DB, no UI). The heart of Euni.
    types.ts     Profile snapshot, typed rules, statuses
    grades.ts    Grade comparison in the original scale (IB, A levels, Irish H-grades, CEFR)
    evaluate.ts  Evaluation steps and group roll-up (ALL / ANY / AT_LEAST)
    evaluate.test.ts  Worked examples from the data model
  db/
    schema.ts    PostgreSQL tables for the whole data model
    import-pilot.ts  Imports the researched pilot data
    seed.ts      Old sample catalogue (for tests only)
  lib/           Loading a profile snapshot, building requirement trees, session
  app/           Pages: /profile, /universities, /my-list, /my-list/[id]; actions.ts
drizzle/         SQL migrations
```

## Going online

See [DEPLOY.md](DEPLOY.md): a step-by-step guide for Vercel + Neon (Frankfurt), EU file storage and EU email.

## Not done yet

- Requirements are only partly entered for most programmes (students see a warning); the team completes them in /admin
- Privacy notice and terms are drafts and need review before real students use Euni
- Manual accessibility test with a keyboard and screen reader (the automated check passes)

## Licence

GNU AGPL-3.0, see [LICENSE](LICENSE). Open source supports the Erasmus+ open-access expectation.
