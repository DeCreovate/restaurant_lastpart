# Restaurant Platform

One system for a Nigerian restaurant: a customer website with online ordering and Paystack payments, a cashier POS, a kitchen display, and an admin dashboard. All four share one database.

> The restaurant name ("Savora Kitchen"), menu, prices, address and review text are **placeholders**. Change them in **Admin > Settings** and **Admin > Menu**, and in `src/lib/site-content.ts` (about text and testimonials).

## What it does

| Area | URL | Who can use it |
|---|---|---|
| Customer website (home, menu, cart, checkout, order tracking) | `/` | Everyone |
| Cashier POS | `/pos` | Cashier, Manager, Admin |
| Kitchen display (KDS) | `/kds` | Kitchen, Manager, Admin |
| Admin dashboard (orders, menu, promotions, tables, settings) | `/admin` | Manager, Admin |
| Staff accounts | `/admin/staff` | Admin only |
| Receipt / kitchen ticket print pages | `/print/receipt/…`, `/print/ticket/…` | Staff (receipts also by customer's private link) |

Key rules built in:

- **Money is never trusted from the browser.** The browser sends item ids and quantities; the server recalculates every price from the database.
- **An order is only "paid" when the server confirms it**: Paystack verified server-side (amount and currency checked), cash with the amount received recorded, or a transfer/terminal payment confirmed by staff with a reference.
- **The kitchen only sees paid orders.**
- **Duplicate protection**: Paystack references are unique, webhook events are recorded once, and only one caller can flip a payment to PAID, so repeated callbacks never create duplicate paid orders.
- Order status moves in one direction only (NEW → ACCEPTED → PREPARING → READY → COMPLETED), and two screens clicking at the same moment cannot both succeed.
- Names and prices are copied into each order, so changing the menu later never changes old orders.

## Technology

Next.js 16 (App Router) · TypeScript · React 19 · Tailwind CSS 4 · Prisma 7 · Supabase (PostgreSQL, Auth, Realtime, Storage) · Paystack · Zod · Lucide icons. Hosted on Vercel. No custom server, no background workers.

## Folder structure

```
prisma/
  schema.prisma        All database tables
  seed.ts              Optional sample menu (npm run db:seed)
supabase/
  setup.sql            Run once in Supabase: security (RLS), realtime trigger, image bucket
scripts/
  create-admin.ts      Creates the first administrator
print-bridge/          OPTIONAL program for silent thermal printing
tests/                 Unit + integration tests
src/
  proxy.ts             Sends signed-out visitors away from staff areas
  app/
    (site)/            Customer website pages
    pos/  kds/  admin/ Staff areas (each checks the user's role on the server)
    print/             Printable receipt and kitchen ticket
    login/  auth/      Staff sign-in
    api/               Server endpoints (checkout, Paystack, POS, KDS, uploads...)
    actions/           Server actions (menu, staff, settings, promotions, tables)
  components/          Reusable UI, grouped by area
  lib/                 Business logic (pricing, orders, payments, auth, validation)
```

Rule of thumb: **screens are in `app/` and `components/`; the rules of the business are in `lib/`.**

## 1. Run it on your computer

You need Node.js 20.9+ and a free Supabase account and Paystack account.

```bash
npm install            # also generates the Prisma client
cp .env.example .env.local
```

Fill in `.env.local` using steps 2 and 3 below, then:

```bash
npx prisma migrate dev --name init   # creates the tables AND the prisma/migrations folder
npm run dev                          # http://localhost:3000
```

Then run `supabase/setup.sql` (step 2.4), create your admin (step 4), and optionally `npm run db:seed`.

## 2. Set up Supabase

1. Create a project at supabase.com. Save the database password.
2. **Project Settings > API**: copy the Project URL, the `anon` public key and the `service_role` key into `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`). The service role key is a secret: never put `NEXT_PUBLIC_` in front of it.
3. **Project Settings > Database > Connection string** (click "Connect"):
   - `DATABASE_URL` = the **Transaction pooler** string (port **6543**) with `?pgbouncer=true` at the end. The app uses this; it is the right choice for Vercel.
   - `DIRECT_URL` = the **Session pooler / direct** string (port **5432**). Only migrations use this.
4. After the tables exist (`prisma migrate dev` / `deploy`), open the **SQL Editor**, paste the whole of `supabase/setup.sql` and run it. It: turns on Row Level Security for every table (the browser gets no direct database access), creates the realtime signal the kitchen screen listens to (contains no customer data), and creates the public `menu-images` storage bucket. It is safe to run again.
5. **Authentication > Providers > Email**: turn **off** "Allow new users to sign up". Only the admin creates staff accounts.

## 3. Set up Paystack

1. Create a Paystack account. In **Settings > API Keys & Webhooks** copy the **test secret key** (`sk_test_…`) into `PAYSTACK_SECRET_KEY`. Use test keys until you have tested everything. Use the test cards from Paystack's documentation.
2. The customer is redirected back to `/checkout/callback` after paying and the server verifies the payment with Paystack. This works on localhost.
3. The **webhook** is the safety net (it confirms payments even if the customer closes the tab). To test it locally you need a tunnel such as ngrok. For production see step 6.

## 4. Create the first administrator

```bash
npm run create-admin -- "Your Name" you@example.com "a-long-password"
```

Sign in at `/login`. Add cashiers, kitchen staff and managers under **Admin > Staff**.

| Role | Can do |
|---|---|
| Admin | Everything, including staff accounts |
| Manager | Orders, reports, menu, promotions, tables, settings, cancel orders, unlimited discounts |
| Cashier | POS, take payments, print receipts, discounts up to the limit set in Settings |
| Kitchen | Kitchen display and status updates only |

## 5. Deploy to Vercel

1. Push the project to a GitHub repository (`.env.local` is ignored by git; never commit secrets).
2. In Vercel: **Add New > Project**, import the repository. The Next.js settings are detected automatically.
3. Add every variable from `.env.example` under **Settings > Environment Variables** (set `NEXT_PUBLIC_SITE_URL` to your real address, e.g. `https://your-restaurant.com`).
4. **Database migrations in production.** Commit the `prisma/migrations` folder (created by `prisma migrate dev`). Then either:
   - run once from your computer against the production database: set `DIRECT_URL` to the production value and run `npx prisma migrate deploy`; or
   - in Vercel **Settings > Build & Development > Build Command**, use `npx prisma migrate deploy && next build` (needs `DIRECT_URL` set in Vercel).
5. Click **Deploy**. Then run `supabase/setup.sql` on the production project (if production is a different Supabase project) and create the production admin with `create-admin` (with production values in your env).
6. **Paystack production webhook**: switch `PAYSTACK_SECRET_KEY` to your **live** key in Vercel and redeploy. In Paystack **Settings > API Keys & Webhooks**, set the **Live Webhook URL** to `https://YOUR-DOMAIN/api/paystack/webhook`. (You can set the Test Webhook URL the same way for your preview/staging site.)
7. **Custom domain**: Vercel **Settings > Domains > Add**, then add the DNS records Vercel shows at your domain registrar. Update `NEXT_PUBLIC_SITE_URL` to the new domain and redeploy.
8. **Final production tests** (use a real, small order):
   - Place a website order, pay on Paystack, confirm you land on "Payment received" and the order shows on the kitchen display.
   - Check the Paystack dashboard shows the webhook as delivered (HTTP 200).
   - Take a cash order and a transfer order at the POS; confirm the transfer.
   - Advance an order through the kitchen screen and watch the customer's order page update.
   - Print a receipt and a kitchen ticket from a restaurant computer.
   - Visit `/admin` while signed out: you should be sent to `/login`.

### If your Vercel deployment fails

Open the failed deployment in Vercel and read the **Build Logs** (build failures) or **Runtime Logs** (site opens but shows an error). Match what you see:

| What you see | Cause and fix |
|---|---|
| "No Next.js version detected" or "Couldn't find any `pages` or `app` directory" | The project sits inside an extra folder. Upload/push the contents of `restaurant-platform` so `package.json` is at the top of the repo, or set **Settings > General > Root Directory** to that folder. |
| `npm install` / `prisma generate` fails | Set **Node.js Version** to 22.x or 24.x in Settings > General. Do not delete `package-lock.json`. |
| Build Command `prisma migrate deploy && next build` fails with a connection error (`P1001`, "Can't reach database") | Supabase's direct host (`db.xxxx.supabase.co:5432`) is IPv6-only and Vercel builds can't reach it. Either run the migration from your own computer (step 4 above) and keep the Build Command as plain `next build`, or set `DIRECT_URL` to the **Session pooler** string (port 5432 on the `pooler.supabase.com` host). |
| Build passes but pages show "Something went wrong" | Open `https://YOUR-SITE/api/health`. It tells you which environment variables are missing and whether the database is reachable or its tables are missing. After changing a variable in Vercel you must **Redeploy**. |
| `/api/health` says `tables-missing` | Run `npx prisma migrate dev --name init` locally, then `npx prisma migrate deploy` against production (step 4). |
| `/api/health` says `unreachable` | `DATABASE_URL` is wrong. Use the **Transaction pooler** string (port 6543) with the correct password (special characters in the password must be URL-encoded). |

If it still fails, copy the last 30 lines of the Build Logs and share them.

Vercel tip: set the function region close to your Supabase region in the Vercel project settings to keep database calls fast.

## 6. Using the system

### The POS (`/pos`)

1. Sign in as a cashier. Pick a category, tap a meal (meals with sizes or extras open a small customise window).
2. Choose the order type. Dine-in needs a table; delivery needs a phone number and address.
3. Adjust quantities with the big +/- buttons, add an order note, apply a discount (limited for cashiers).
4. Press **Charge**, then choose how the customer pays:
   - **Cash**: enter the amount received; the change is calculated. The sale completes immediately.
   - **Bank transfer / card terminal**: the order is created **unpaid**. Check your bank app or the terminal slip, then enter the bank reference or approval code and press **Confirm payment received**. Not sure yet? Close the window and confirm later from **Orders**.
   - **Paystack**: enter the customer's email; a Paystack page opens for them to pay. The POS waits and updates automatically.
5. After payment, print the receipt and the kitchen ticket. **Orders** (top right) searches previous orders, shows transactions, reprints, and confirms pending transfers.

### The kitchen display (`/kds`)

Open `/kds` on a screen in the kitchen and leave it open. Click **Turn sound on** once (browsers need a click before they can play sound). New paid orders appear with a chime. Each card has one big button for the next step (Accept, Start preparing, Mark ready, Complete). Orders waiting longer than 15 minutes (`KDS_DELAY_MINUTES` in `src/lib/constants.ts`) are highlighted red. The "Live" label means realtime is connected; if it says "Polling", the screen still refreshes every 15 seconds.

### Printing receipts and kitchen tickets

Printing uses the browser's normal print feature, which works everywhere with no extra software.

- Click **Receipt** / **Kitchen ticket** (POS), or **Reprint** (Orders). A print page opens. Choose **80mm thermal**, **58mm thermal** or **A4** at the top (your choice is remembered on that computer), then **Print**. Buttons and menus do not print.
- Browsers always ask permission to print, and a website on Vercel **cannot** silently control a USB or network printer. Two options if you do not want the print dialog:
  1. **Chrome kiosk printing** (simple): on the restaurant computer, start Chrome with the `--kiosk-printing` flag and set the thermal printer as the default printer. Chrome then prints without a dialog. The print pages accept `?auto=1` to print as soon as they open.
  2. **Local print bridge** (advanced): a small Node program in `print-bridge/` that runs on a restaurant computer and prints queued jobs straight to an ESC/POS thermal printer. See `print-bridge/README.md`.

## 7. Tests

```bash
npm run typecheck
npm test                 # unit tests: webhook signatures, validation, status rules
npm run test:integration # needs a throwaway PostgreSQL database (it is WIPED)
```

For the integration tests, create an empty local database, apply the tables to it, and run:

```bash
TEST_DATABASE_URL=postgresql://postgres@localhost:5432/restaurant_test npm run test:integration
```

They cover pricing, the cash/transfer/Paystack flows (Paystack itself is mocked), duplicate and concurrent payment protection, webhook replays, amount mismatch, status rules and customer privacy.

## 8. What is NOT verified yet

Be honest with yourself before taking real money:

- **Not tested against real Supabase**: Auth sign-in, the Realtime connection, Storage uploads, and `supabase/setup.sql` as a whole. (The trigger inside it was tested on plain PostgreSQL.)
- **Not tested against the real Paystack**: only a mock was used. Run test payments with your test key, including the webhook, before going live.
- **Not tested on a physical printer**: print layouts and the print bridge need a check on your actual hardware.
- **No browser end-to-end tests**: the screens were type-checked and built, not clicked through automatically. Click through every screen once in a browser.
- **Not deployed to Vercel from here.** The production build (`npm run build`) passes.
- Card payments at a physical terminal are a manual workflow (staff confirm the terminal approved it); there is no terminal integration.
- Photos, logo, real menu, opening hours, about text and reviews are placeholders you must supply.
- Email/SMS notifications are not included.

## Environment variables

See `.env.example`. Variables starting with `NEXT_PUBLIC_` are visible to browsers; everything else is server-only.
