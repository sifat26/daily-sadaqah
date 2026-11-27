# Daily Sadaqah (ডেইলি সাদাকা) — Production-Oriented Full-Stack Platform

> **"প্রতিদিনের ছোট্ট দান, কারও জীবনে বড় পরিবর্তন।"**  
> *Small Daily Giving. Lasting Impact.*

**Daily Sadaqah** is a Bengali-first Islamic charity and community welfare full-stack platform designed for ordinary people in Bangladesh. It supports manual **Send Money** donations (`bKash` and `Nagad` personal accounts) with administrative verification, immutable financial transparency accounting, reminder-based Daily Sadaqah preferences, a privacy-first blood donor directory, and verified community help requests.

## 1. Required Software

- **Node.js**: `>= 18.18.0` (LTS recommended; tested on Windows, macOS, and Linux)
- **Package Manager**: `pnpm >= 9.x` (or `npm >= 9.x`)
- **Database**: **PostgreSQL 16** (via Docker Desktop / `docker-compose.yml` or native Windows/Linux PostgreSQL installer)

## 2. How to Install Dependencies

From the project root (`daily-sadaqah-fullstack/`):

```bash
pnpm install
```

## 3. How to Configure Environment Variables

Copy `.env.example` to `.env` in the repository root:

```bash
# Windows PowerShell:
Copy-Item .env.example .env

# macOS / Linux / Git Bash:
cp .env.example .env
```

Update `.env` with your PostgreSQL credentials, cryptographic secrets (`SESSION_SECRET`, `CSRF_SECRET`, `FILE_SIGNING_SECRET`), and receiving numbers (`BKASH_RECEIVING_NUMBER`, `NAGAD_RECEIVING_NUMBER`). Never commit `.env` to version control.

If you want the **Google একাউন্ট দিয়ে প্রবেশ** button to work, also set `GOOGLE_CLIENT_ID` to the web client ID from Google Cloud Console. Google sign-in verifies every ID token with Google before creating a session (see §19).

## 4. How to Start PostgreSQL

Using Docker Compose:

```bash
docker compose up -d postgres
```

## 5. How to Run Migrations

Generate the Prisma client and apply the schema to your database:

```bash
pnpm db:generate
pnpm db:push
```

> This project targets a hosted database (NeonDB / Supabase), so it uses
> `prisma db push` rather than shipped migration files.

## 6. How to Seed Initial Data

Seeding is strictly opt-in (`--confirm-seed`) and blocked in production (`NODE_ENV=production`) so no fake financial records are ever inserted into a live database:

```bash
pnpm db:seed
```

This creates only what the app needs to function:

- the 3 roles (`USER`, `ADMIN`, `MODERATOR`),
- **139 website text defaults** (every heading, button label and paragraph on the public site) in the `site_content` table,
- **one** zero-value starter project, `সাধারণ সাদাকা`.

No donations, expenses, blood donors, help requests or audit logs are created — those tables stay empty until real entries arrive.

### Removing demo / test data at any time

```bash
pnpm db:reset-demo            # dry run: shows what would be deleted
pnpm db:reset-demo --confirm  # actually delete it
```

It clears donations, expenses, blood donors, help requests and audit logs, and archives/deletes demo projects. Users, roles and the website text are always kept.

## 7. How to Run the Frontend

```bash
pnpm dev:web
```

The Next.js App Router frontend runs at `http://localhost:3000`.

## 8. How to Run the Backend

**The web app on `http://localhost:3000` is the API.** All endpoints live in a Next.js
Route Handler at `apps/web/app/api/[...slug]/route.ts` and talk to the database directly
through Prisma, so a single process serves both the site and the REST API.

```bash
pnpm dev:web     # site + API on :3000  ← use this
pnpm dev         # starts every workspace package, including apps/api
```

`apps/api/` is a **legacy in-memory Express mock** kept only because the automated test
suite drives it. It does not and never did persist to the database. Do not point the
browser at `:4000`.

Next.js can optionally proxy `/api/*` to that legacy server, but the rewrite is
**off by default** and must be opted into explicitly:

```dotenv
API_REWRITE_ENABLED=1
```

Leave it unset for a real, working backend.

## 9. Ports & Troubleshooting ("another project shows up in the browser")

Ports are fixed on purpose: web `3000` (which also serves the API), and `4000` for the
legacy Express mock. If a **different** app already listens on one of them — normally a
leftover dev server from another project on the same machine — the browser would show
that app.

This repository therefore **refuses to start** when a required port is taken:

```
[ports] web port 3000 is in use by node (PID 21420)

[ports] Cannot start Daily Sadaqah - it needs these ports:

  x web port 3000
```

Check ports at any time, or free them:

```bash
pnpm check:ports   # report only
pnpm free:ports    # stop the processes holding 3000/4000
```

If you would rather move this project than kill the other one, set in `.env`:

```dotenv
WEB_PORT=3100
API_PORT=4100
```

Then also update `NEXT_PUBLIC_SITE_URL` (and `CORS_ALLOWED_ORIGINS` if you run the legacy
`apps/api` package) to the matching ports. The dev servers read `WEB_PORT` / `API_PORT`,
so no source change is needed.

Notes:
- Run commands from the repository root (`daily-sadaqah/`), not from its parent folder.
- `apps/web/.next` and `apps/api/dist` are build output; deleting them is safe.
- If Prisma reports a missing client, run `pnpm db:generate`.

## 10. How to Run Tests

Execute the automated test suite (covering Authentication, Manual Donations, Transaction ID Uniqueness, Financial Accounting, Concurrency Locking, Privacy, Admin Audit Logs, and Frontend compilation):

```bash
npm test
# or:
node scripts/run-tests.mjs
```

Run TypeScript typechecking and linting:

```bash
npm run typecheck
npm run lint
```

## 11. How to Build for Production

```bash
npm run build
```

## 12. How to Configure OTP

Configure these variables in `.env`:
- `OTP_PROVIDER="console-dev"`: For local development/testing only. Strictly blocked when `NODE_ENV=production`.
- `OTP_PROVIDER="sms-gateway"`: Uses `SmsGatewayOtpProvider` (`apps/api/src/services/otp.ts`). Set `SMS_GATEWAY_API_URL`, `SMS_GATEWAY_API_KEY`, and `SMS_GATEWAY_SENDER_ID`.

## 13. How to Configure File Storage

Configure `STORAGE_DRIVER` in `.env`:
- `STORAGE_DRIVER="local"`: Stores private help request documents in `LOCAL_PRIVATE_STORAGE_DIR` (outside any public web root) and public receipts in `LOCAL_PUBLIC_STORAGE_DIR`.
- `STORAGE_DRIVER="s3"`: Uses S3-compatible object storage (`S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET_PRIVATE`, `S3_BUCKET_PUBLIC`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`).
- Only `application/pdf`, `image/jpeg`, `image/png`, and `image/webp` up to `MAX_UPLOAD_FILE_SIZE_BYTES` (5 MB) are accepted; executable files (`.exe`, `.sh`, `.bat`, `.js`, `.php`) are rejected.

## 14. How to Configure Donation Receiving Numbers

Because Daily Sadaqah currently uses manual **Send Money** rather than a merchant gateway, configure your designated personal numbers in `.env`:

```env
BKASH_RECEIVING_NUMBER="01XXXXXXXXX"
NAGAD_RECEIVING_NUMBER="01XXXXXXXXX"
```

## 15. Editing Website Text from the Admin Panel

Every visible Bengali heading, button label and paragraph on the public site is stored in
the database, so an administrator can change it without touching code and without a
developer.

1. Open `http://localhost:3000/admin` and sign in.
2. Choose **সাইটের লেখা** in the left sidebar.
3. Text is grouped into 9 collapsible sections — সাইট, মেনু, হোমপেজ, স্বচ্ছতা, প্রকল্প,
   দান, রক্তদাতা, সাহায্য এবং ফুটার. Each field has a Bengali label, a plain-language hint
   and a character counter.
4. Edit and press **সংরক্ষণ করুন**. Only the fields you actually changed are sent to the
   server.

A field left blank falls back to the built-in default, so the site never shows an empty
heading. **আগের অবস্থায় ফিরিয়ে নিন** restores the shipped default for a section.

The defaults live in [registry.ts](packages/shared/src/content/registry.ts) — that file is
the single source of truth, and `pnpm db:seed` loads any missing keys into the database.

## 16. How to Create the First Admin Safely

There is no public admin registration page. To bootstrap the first administrator:
1. Set `ADMIN_BOOTSTRAP_ENABLED="true"`, `ADMIN_BOOTSTRAP_TOKEN="<at-least-16-char-secret>"`, and `ADMIN_INITIAL_PHONE="01XXXXXXXXX"` in `.env`.
2. Run:
   ```bash
   pnpm admin:bootstrap --token="<at-least-16-char-secret>"
   ```
3. Immediately set `ADMIN_BOOTSTRAP_ENABLED="false"` in `.env`. Once one admin exists, the bootstrap guard permanently locks further CLI bootstrap attempts.

> **Development only:** on a non-production build the admin login tab shows a demo
> administrator (ID `01681253714` / `admin@dailysadaqah.org`, password `Admin@Sadaqah2026!`)
> and prefills the fields, so the panel is testable without setup. In a production build
> that box is not rendered and the fields start empty
> ([login/page.tsx](apps/web/app/login/page.tsx)) — but **change this password anyway**
> before going live.

## 17. Accounts, Roles & Permissions

### The three roles

| Role | Bengali label in the panel | What it means |
| --- | --- | --- |
| `ADMIN` | সুপার অ্যাডমিন | Full control of the whole platform |
| `MODERATOR` | মডারেটর | Day-to-day review work only — no projects, no audit log |
| `USER` | সাধারণ ব্যবহারকারী | Ordinary donor; cannot open `/admin` at all |

### Which permission each role has

| Permission key | Meaning | ADMIN | MODERATOR |
| --- | --- | --- | :---: |
| `project:manage` | Create / edit / delete welfare projects | ✅ | ❌ |
| `donation:review` | Verify or reject manual donations | ✅ | ✅ |
| `expense:manage` | Add and approve expense records | ✅ | ✅ |
| `helpRequest:review` | Review and publish help requests | ✅ | ✅ |
| `bloodDonor:manage` | See and manage the blood donor list | ✅ | ✅ |
| `content:edit` | Edit every text on the public site | ✅ | ✅ |
| `audit:view` | Read the full audit log | ✅ | ❌ |

The single source of truth is
[permissions.ts](packages/shared/src/auth/permissions.ts). Both the API and the admin UI
import from it, so a role change there changes enforcement **and** the sidebar at once.

### How it is enforced

- Every admin API route calls `requirePermission(request, PERMISSIONS.X)` (or
  `requireAnyPermission` where several are acceptable) before touching the database.
  A restricted account gets `403` even if it calls the endpoint directly.
- `GET /api/auth/me` returns `{ user, permissions, canAccessAdmin }`, so the browser never
  has to guess what it may show.
- The admin sidebar only renders the sections the signed-in account can actually use, and
  lists its permissions in plain Bengali under
  **"✅ এই একাউন্টে যা যা করার অনুমতি আছে"**.

### Changing who is what

The panel has no user-management screen yet, so a role change is a database operation:

```sql
-- Promote a donor to moderator (look the role id up first)
UPDATE users
SET role_id = (SELECT id FROM roles WHERE name = 'MODERATOR')
WHERE phone = '01XXXXXXXXX';
```

Ask the person to sign out and back in afterwards, because the sidebar is built from the
session's role at load time.

## 18. Financial Accounting Model & Known Limitations

- **Formula**: `Remaining Balance = Verified Donations (VERIFIED) - Approved Expenses (APPROVED)`.
- `PENDING` and `REJECTED` donations are excluded from public totals.
- `PENDING` and `REJECTED` expenses are excluded from public totals.
- **Limitations**:
  1. Personal `bKash`/`Nagad` Send Money transactions cannot be verified automatically without merchant webhook APIs; verification is performed manually by administrators in `/admin`.
  2. Daily Sadaqah is a reminder and streak-tracking preference system; it never auto-debits user accounts, and external SMS reminder delivery requires configuring `SMS_GATEWAY_*` credentials.
  3. Financial summaries reflect internal database records verified by platform administrators and do not constitute an external third-party statutory audit.

## 19. Login & Session Security

What the login system does today (all of it lives in
[route.ts](apps/web/app/api/[...slug]/route.ts) and
[password.ts](apps/web/lib/password.ts)):

- **Passwords** are stored as salted `scrypt` hashes (`scrypt$N$r$p$salt$hash`), never
  plain text and never bare `sha256`. Verification uses a constant-time compare.
  Old `sha256` rows keep working and are silently upgraded to `scrypt` on the next
  successful sign-in.
- **Unknown accounts** are compared against a decoy hash, so a wrong phone number and a
  wrong password take the same time — an attacker cannot probe which accounts exist.
- **Accounts with no password set** are refused. They can never be signed into with an
  arbitrary password.
- **Login throttling**: 8 failed attempts per phone/email and 60 per IP address inside a
  15-minute window, then `429 Too Many Requests`. A successful login clears the counter.
- **Cross-site requests**: any request whose `Origin` host differs from the `Host` header
  is rejected with `403`, which blocks drive-by login attempts from other websites.
- **Google sign-in** verifies the ID token against Google's `tokeninfo` endpoint. The
  token payload is never trusted on its own, an unsigned/forged token is rejected,
  unverified e-mail addresses are rejected, and Google sign-in can only ever create or
  link a plain `USER` account — never an admin.
- **Sessions** are random 32-byte tokens in an `httpOnly`, `sameSite=lax` cookie; only
  their `sha256` hash is stored in the database, so a database leak does not leak live
  sessions. Sessions are 30 days and are revoked on logout.

> **Still missing:** the per-session `csrfToken` is generated and stored but no route
> validates it yet. The origin check above covers the common attack, but a proper CSRF
> token check is the remaining hardening step.

## 20. Free Cloud Deployment Guide (Vercel + NeonDB / Supabase)

### Step 1: Create a Free PostgreSQL Database (NeonDB or Supabase)
1. Go to [Neon.tech](https://neon.tech) (recommended, 100% free serverless PostgreSQL) or [Supabase.com](https://supabase.com).
2. Create a free project and copy your database connection string (`DATABASE_URL`).
3. Push schema and seed initial data in one step:
   ```bash
   pnpm db:push "your-neon-or-supabase-database-url"
   ```

### Step 2: Deploy to Vercel
1. Install and login to Vercel CLI:
   ```bash
   vercel login
   ```
2. Deploy the project:
   ```bash
   vercel --prod
   ```
3. Set your production environment variables in your Vercel Project Settings (reference: `.env.production.example`):
   - `DATABASE_URL`: Your Neon or Supabase PostgreSQL connection string
   - `SESSION_SECRET`: 32+ character random string
   - `CSRF_SECRET`: 32+ character random string
   - `BKASH_RECEIVING_NUMBER`: `01681253714`
   - `NAGAD_RECEIVING_NUMBER`: `01681253714`
