# Wanderdunes Travels — Backend API

> **Node.js · Express.js · MongoDB (Mongoose) · JWT Authentication**

This is the official backend REST API for the **Wanderdunes Travels Management System** — a commercial-grade travel agency management platform built for real Indian travel agencies to manage bookings, invoices, customers, suppliers, visa applications, and financial reporting.

---

## Project Structure

```
travel-backend/
├── src/
│   ├── config/
│   │   └── db.js                   # MongoDB Atlas connection
│   ├── models/
│   │   ├── Customer.js
│   │   ├── Supplier.js
│   │   ├── Booking.js
│   │   ├── Quotation.js
│   │   ├── Invoice.js
│   │   ├── Payment.js
│   │   ├── Application.js
│   │   ├── Expense.js
│   │   ├── Employee.js
│   │   └── Settings.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── customers.js
│   │   ├── suppliers.js
│   │   ├── bookings.js
│   │   ├── quotations.js
│   │   ├── invoices.js
│   │   ├── payments.js
│   │   ├── applications.js
│   │   ├── expenses.js
│   │   ├── employees.js
│   │   ├── settings.js
│   │   └── reports.js
│   ├── middleware/
│   │   ├── auth.js                 # JWT protect + authorize + checkPermission
│   │   ├── errorHandler.js
│   │   └── validate.js
│   └── utils/
│       ├── generateRef.js          # Reference number generators
│       ├── financials.js           # Shared financial helpers
│       └── seed.js                 # Seed default admin employee
├── .env                            # Never commit this
├── .env.example                    # Commit this as a template
├── .gitignore
├── package.json
├── server.js                       # Entry point
├── README.md                       # This file
└── MASTER_PROMPT.md                # Phase-by-phase AI coding prompts
```

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Copy env template and fill in your values
cp .env.example .env

# 3. Run development server
npm run dev

# 4. Test health check
curl http://localhost:5000/api/health
```

---

## Environment Variables

| Variable | Description |
|:---|:---|
| `PORT` | Server port (default: 5000) |
| `NODE_ENV` | `development` or `production` |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | Long random string for signing tokens |
| `JWT_EXPIRES_IN` | Token expiry e.g. `7d` |
| `FRONTEND_URL` | Your Vercel frontend URL for CORS |

---

## API Base URL

```
http://localhost:5000/api          (development)
https://your-app.onrender.com/api  (production)
```

---

## Build Phases

| Phase | Module | Status |
|:---|:---|:---|
| Phase 1 | Project Setup & Server Boilerplate | ✅ |
| Phase 2 | Customer & Supplier CRUD | ✅ |
| Phase 3 | Bookings — 7-Stage Lifecycle | ✅ |
| Phase 4 | Quotations — CRUD + Convert to Booking | ✅ |
| Phase 5 | Invoices + Payments + Auto Receipt | ✅ |
| Phase 6 | Visa & Passport Applications | ✅ |
| Phase 7 | Expenses & Employees | ✅ |
| Phase 8 | Reports & Financial Aggregations | ✅ |
| Phase 9 | JWT Authentication & Role-Based Access | ✅ |
| Phase 10 | Frontend Integration | ⬜ |

> See `MASTER_PROMPT.md` for the complete AI coding prompt for every phase.

---

## Hosting

| Service | Provider | Plan |
|:---|:---|:---|
| API Server | [Render](https://render.com) | Free Web Service |
| Database | [MongoDB Atlas](https://www.mongodb.com/atlas) | M0 Free Cluster |
| Frontend | [Vercel](https://vercel.com) | Hobby (Free) |

---

## Connected Frontend

**Repository:** `mohdaman7/wander-dunes-travel-desk`  
**Live URL:** `https://wander-dunes-travel-desk.vercel.app`

The frontend is built with TanStack Start, React 19, TypeScript, Tailwind CSS, and shadcn/ui. It currently uses browser `localStorage` for persistence. After Phase 10, it will connect to this API.
