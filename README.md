# LOCO · Local Connect

LOCO is a Rwandan web app that connects buyers, sellers, workers and employers in every district. It has three parts:

| Section | What people do there |
| --- | --- |
| **Shop nearby** (`/shop`, `/services`) | Find everyday goods and local services from shops in their district, then message the seller on WhatsApp to agree on price, payment and delivery. LOCO holds no payments and takes no fees. |
| **Second-hand** (`/second-hand`) | Buy and sell used items at a lower price than new, with the original price shown so the saving is clear. |
| **Jobs** (`/jobs`) | Employers post daily or contract work (building sites, factories, farms, shops, homes). Workers apply with their phone number and get called. |
| **People** (`/people`) | Profiles of the people behind LOCO: shop owners and specialists with a photo, what they do, skills and district. The landing page opens with people nearby. Anyone can add a headline, bio and skills to their profile to appear here. |

Everything is local to Rwanda: the 30 districts, Rwandan phone numbers, RWF prices, and deals closed directly between people on WhatsApp. Shops and people carry their full place (district, sector, cell, village) and the search forms let buyers narrow down to their own village; a shop owner matches through their shop's place, a specialist through their profile. The landing page opens "near you": on a first visit the district is guessed from the network, and a **Use my location** button in the search bar finds the district from the device's GPS and sorts it nearest first. The place is remembered only on the device (localStorage), never on the account; searches send it to the API rounded to about 100 m, where it is neither stored nor logged by the app. Shops, people and jobs also carry coordinates: owners can pin the exact spot on a map (Leaflet + OpenStreetMap, loaded on demand) and, failing that, the centre of their sector or cell is used. With GPS on the device, lists accept `?near=lat,lng&radius=km`, rank by distance and show "x km away"; shop pages show a map and a directions link. The administrative tree (416 sectors, 2,149 cells, 14,837 villages) ships with the frontend in `frontend/src/data/rwanda-locations.json` (from the MIT-licensed `rwanda` dataset) and loads on demand.

## Stack

- Frontend: React 19, Vite, Tailwind CSS 4, React Router 7
- Backend: Node.js 20+, Express 5, Prisma 6, zod
- Database: PostgreSQL 17
- Hosting: Vercel (frontend and backend as separate projects)

## Repository layout

```
frontend/   React single-page app (Vite)
backend/    Express API, Prisma schema, migrations and seed
```

The root `package.json` is an npm workspace that runs both apps together.

## Run locally

1. Install Node.js 20+ and Docker Desktop.
2. Create the environment files and set `JWT_SECRET` in `backend/.env` to a long random string:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

3. Start PostgreSQL and install packages:

```bash
docker compose up -d
npm install
```

4. Create the tables and seed the categories (and the first admin if `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set in `backend/.env`):

```bash
npm run db:migrate
npm run db:seed
```

5. Start frontend and backend:

```bash
npm run dev
```

Frontend: http://localhost:5173
API health check: http://localhost:5000/api/health

## Connections

A connection is recorded each time a visitor taps **WhatsApp me** or the call button on a listing, a shop or a profile (`POST /api/connections`, deduplicated per person and listing within an hour; guests are tracked by an anonymous browser key). Every profile shows its viewers and connections, every listing shows how many people asked about it, sellers see who contacted them and buyers see the sellers they contacted on `/connections`, and the homepage shows the running totals from `GET /api/stats`.

## Nationwide showcase data

`backend/prisma/villages.js` (run by the build only with `SEED_VILLAGES=true`; builds without it delete this data) fills every one of Rwanda's 14,837 villages with a shop and 3–4 products or services, a specialist in every second village and an open job in every fourth, all with coordinates near their cell centre. Accounts use the `@village.loco.rw` domain and are labelled "Example" on the site, never verified, and have no phone number; `node prisma/villages.js --remove` deletes everything it created. Set `DEMO_WHATSAPP` to route every showcase WhatsApp button to one phone during demos.

## Demo data

Fill a database with demo content using `npm run db:demo` from `backend`, or set `SEED_DEMO=true` for deployments (without it, deployments remove the demo shops): 8 shops across Rwanda, 41 listings (new, second-hand and services with photos), 12 jobs and applications. Locally every demo account uses the password `Demo1234`. In production showcase and demo accounts cannot log in unless you set a private `DEMO_PASSWORD` in the backend project. For example:

| Account | Role |
| --- | --- |
| jeanne@demo.loco.rw | Seller (Mama Jeanne Boutique, Gasabo) |
| eric@demo.loco.rw | Seller (Imena Tech, Kicukiro) |
| diane@demo.loco.rw | Customer and employer (Gasabo) |
| innocent@demo.loco.rw | Worker with applications (Kicukiro) |

## Photos

Sellers upload photos for listings, shop logo and cover; everyone can set a profile photo. Photos are resized in the browser, then stored in PostgreSQL and served from `/api/images/:id`. Set `BLOB_READ_WRITE_TOKEN` (Vercel Blob) in the backend project to store files in object storage instead.

## Languages

The interface is available in Kinyarwanda, English and French. The language is detected from the browser, can be switched from the header or footer, and is remembered on the device. Dictionaries live in `frontend/src/i18n/`.

## Roles

- **Customer**: shop, post jobs, apply for jobs.
- **Seller**: everything a customer can do, plus one shop with listings (new, second-hand, services).
- **Admin**: verify shops, enable or disable users, see marketplace statistics. Created by the seed script only.

## API routes

All routes are under `/api`. "cookie" means the httpOnly session cookie set at login.

| Method | Path | Auth |
| --- | --- | --- |
| GET | /health | none |
| POST | /auth/register, /auth/login, /auth/logout | none |
| GET | /auth/me | cookie |
| PATCH | /accounts/profile, /accounts/change-password | cookie |
| POST | /accounts/forgot-password, /accounts/reset-password | none |
| GET | /categories?kind=GOODS,SERVICES,JOBS · /locations | none |
| GET | /shops?industry&dealerType&contact&district&sector&cell&village · /shops/:slug | none |
| GET, POST, PATCH | /shops/me · /shops · /shops/me | seller |
| GET | /shops, /listings, /people and /jobs accept `search`: every word must match (the site's /search page combines them) | none |
| GET | /listings?search&category&district&sector&cell&village&condition&type&minPrice&maxPrice&sort&page · /listings/:slug | none |
| GET, POST, PATCH, DELETE | /listings/mine · /listings · /listings/:id (admins may add `?shopId=` to manage any shop) | seller |
| GET | /jobs?search&category&district&jobType&page · /jobs/:slug | none |
| POST, PATCH | /jobs · /jobs/:id · /jobs/:id/toggle | cookie (owner) |
| GET | /jobs/mine · /applications/mine | cookie |
| POST | /jobs/:id/apply | cookie |
| GET, PATCH | /jobs/:id/applications · /jobs/:id/applications/:applicationId | cookie (owner) |
| GET | /whereami (coarse place from Vercel's IP geo headers) · /whereami?lat&lng (precise place from device GPS, snapped to the nearest cell using geoBoundaries/NISR centre points in `backend/src/data/rwanda-centroids.json`) | none |
| GET | /business-sectors?district&sector&cell&village (dealers per business sector) | none |
| GET, PATCH | /admin/stats · /admin/users?q · /admin/users/:id/active · /admin/shops · /admin/shops/:id/verify | admin |
| POST, GET, PATCH | /admin/shops (for an existing user or a new seller account) · /admin/shops/:id · /admin/shops/:id · /admin/shops/:id/owner (hand the shop to another person) | admin |

## Deploy to Vercel

Create two Vercel projects from this repository.

### Backend project

- Root directory: `backend`
- Database: open the project's **Storage** tab and create or connect a **Prisma Postgres** (or Neon) database. The integration injects the connection variables. Do not add a manual `DATABASE_URL` that points at localhost
- Environment variables: `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (first administrator), and the `SMTP_*` variables for password-reset email
- `CLIENT_URL` is optional. Only the production frontend is allowed by default; add other origins comma-separated (the first is used in password-reset links). Set `VERCEL_PREVIEW_PATTERN` to allow your own preview deployments
- The build command (`npm run build`) generates the Prisma client, applies migrations and runs the idempotent seed, so a fresh database is ready after the first deployment. The same can be run by hand with `npm run db:deploy` from `backend`

### Frontend project

- Root directory: `frontend`
- Framework preset: Vite
- `VITE_API_URL` should stay unset: the site calls its own `/api`, which `frontend/vercel.json` forwards to the backend. If the backend project is renamed, update the address there

The login cookie belongs to the frontend address, so it also works in browsers that block third-party cookies.

## Checks

```bash
npm run lint
TEST_DATABASE_URL=postgresql://martbaobab:martbaobab@localhost:5432/loco_test npm test
```

The API tests need an empty PostgreSQL database whose name ends in `_test`. Both run on every push (`.github/workflows/ci.yml`).

## Roadmap

Reporting and account deletion, reviews and ratings, real MoMo and Airtel payment prompts, moto rider accounts and live delivery tracking, in-app chat, seller subscriptions, and SMS notifications.
