# localSeva

A hackathon prototype that bridges customers and local service providers (electricians, plumbers, tutors, etc.) — built with secure auth, an admin verification layer, request/accept-reject workflow, WhatsApp status notifications, and ratings & reviews.

## Project structure

```
localseva/
├── backend/           Node.js + Express + MongoDB API
│   ├── src/
│   │   ├── config/db.js         MongoDB connection
│   │   ├── models/              User, Provider, ServiceRequest, Review
│   │   ├── middleware/auth.js   JWT auth + role guards
│   │   ├── routes/              auth, customer, provider, admin
│   │   └── utils/
│   │       ├── generateToken.js
│   │       ├── whatsapp.js      Twilio WhatsApp notifications
│   │       └── seed.js          Demo data for the hackathon demo
│   ├── test-smoke.js            End-to-end route tests (in-memory Mongo)
│   └── .env                     Real secrets (not committed)
└── frontend/          Plain HTML/CSS/JS (no build step)
    ├── index.html             Landing page + login/register
    ├── pages/customer.html    Browse providers, send requests, rate
    ├── pages/provider.html    Accept/reject requests, toggle availability
    └── pages/admin.html       Verify providers, moderate users, stats
```

## Running locally

### Backend
```bash
cd backend
npm install
npm run seed     # populates demo providers/customers/admin
npm run dev      # starts on http://localhost:5000
```

Demo logins after seeding:
- Admin: `admin@localseva.com` / `admin123`
- Customer: `customer@localseva.com` / `password123`
- Provider: `ravi.electrician@localseva.com` / `password123`

### Frontend
Just open `frontend/index.html` in a browser, or serve it with any static server:
```bash
cd frontend
npx serve .
```
The frontend talks to `http://localhost:5000/api` by default. To point it at a deployed backend, set `window.LOCALSEVA_API_URL` before the other scripts load (see `js/api.js`).

### Running the smoke tests
```bash
cd backend
node test-smoke.js
```
This spins up an in-memory MongoDB and exercises the full flow: register → login → provider search → send request → accept/reject → complete → review → role-based access checks.

## Environment variables (backend/.env)

See `.env.example` for the full list: MongoDB URI, JWT secret, and Twilio credentials (Account SID, Auth Token, WhatsApp sandbox number).

## Notification flow

When a provider accepts, rejects, or completes a request, the backend calls Twilio's WhatsApp API to notify the customer automatically (`src/utils/whatsapp.js`). This currently runs on Twilio's sandbox, which requires each test recipient to have sent a `join <code>` message beforehand, and sandbox sessions expire after 3 days of inactivity.

## Deployment

- **Backend:** deploy to Render (or Railway) — set the same env vars as `.env`
- **Frontend:** deploy to Vercel/Netlify as a static site, setting `LOCALSEVA_API_URL` to the deployed backend URL
