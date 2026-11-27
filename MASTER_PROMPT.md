# MASTER ENGINEERING PROMPT
## Wanderdunes Travels — Backend API (Node.js + Express + MongoDB)

---

## HOW TO USE THIS FILE

This file is your **complete, phase-by-phase guide** for building the backend API for the Wanderdunes Travels Management System using an AI coding assistant (Cursor, Windsurf, GitHub Copilot, etc.).

**Instructions:**
1. Open this `travel-backend/` folder in your AI IDE.
2. Read **Section 1 (Project Brief)** first — this gives the AI full context about what this system is.
3. For each phase, **paste the entire prompt** for that phase into your AI chat.
4. The AI will generate the full working code. Review it, run it, test it.
5. Mark the phase done in `README.md` and move to the next.

> **Golden Rule:** Always start a new phase prompt with:  
> *"Phases 1 through N are complete and all files exist. Continue from Phase N+1."*

---

---

# SECTION 1 — PROJECT BRIEF
## Read This Before Starting Any Phase

---

## What is Wanderdunes Travels?

Wanderdunes Travels is a real Indian travel agency that sells:
- **Domestic and international air tickets** (IndiGo, Air India, SpiceJet, Emirates, etc.)
- **Hotel and resort bookings**
- **Holiday and tour packages** (Goa, Kerala, Dubai, Bali, etc.)
- **Bus and train bookings**
- **Visa processing** (UAE, UK, Schengen, Thailand, etc.)
- **Passport services** (fresh, renewal, Tatkal)

The agency has **employees** (travel agents, accountants, operations staff, a manager) who use an internal management system every day to run the business.

---

## Why Are We Building This Backend?

The frontend application (`wander-dunes-travel-desk`) already exists as a fully working React web app. It is currently storing all data in the browser's `localStorage` — meaning data is lost when the browser is cleared and cannot be shared between employees or devices.

This backend will:
1. **Persist all data** in a real MongoDB database (MongoDB Atlas, cloud-hosted).
2. **Allow multiple employees** to log in and access shared data simultaneously.
3. **Enforce financial integrity** — invoices, payments, and receipts calculated correctly server-side.
4. **Provide secure, role-based access** — an Accountant cannot create new bookings; a Travel Agent cannot see salary expenses.
5. **Power the reports** — booking summaries, profit/loss, outstanding receivables, supplier payables.

---

## Frontend Architecture (What the Backend Must Match)

The frontend is built with:
- **TanStack Start** (React SSR framework)
- **React 19 + TypeScript 5.8**
- **Tailwind CSS + shadcn/ui**
- Routing: file-based under `src/routes/`
- State: `src/context/travel-context.tsx` — a single React Context that all UI components read from

The frontend currently calls `useTravel()` hook to get and mutate all data. When we complete Phase 10, we will update `travel-context.tsx` to call this Express API instead of `localStorage`. **No other frontend file will change.**

---

## Data Models (From Frontend TypeScript Types)

These are the exact shapes the API responses must return. Field names, types, and relationships must match precisely.

```typescript
// CUSTOMER
interface Customer {
  id: string;               // MongoDB _id mapped to id
  name: string;
  phone: string;
  email: string;
  city: string;
  address?: string;
  notes: string;
  createdAt: string;
  communicationHistory?: {
    date: string;
    type: "Call" | "WhatsApp" | "Email" | "Meeting" | "Note";
    notes: string;
    agent?: string;
  }[];
}

// SUPPLIER
interface Supplier {
  id: string;
  name: string;
  category: string;         // "Airlines", "Hotel", "Transport", "Tour Operator", etc.
  contact: string;          // Contact person name
  phone: string;
  email: string;
  city: string;
  active: boolean;
  serviceCategories?: ("Air"|"Bus"|"Train"|"Hotel"|"Holiday Package"|"Tour Package")[];
}

// BOOKING
interface Booking {
  id: string;
  reference: string;        // "BK-WDT-2026-001"
  customerId: string;
  supplierId: string;
  service: "Air"|"Bus"|"Train"|"Hotel"|"Holiday Package"|"Tour Package";
  status: "Inquiry"|"Quotation Sent"|"Confirmed"|"Document Issued"|"Completed"|"Cancelled";
  stage: "enquiry"|"supplier_comparison"|"quotation"|"confirmation"|"invoiced"|"travel_document"|"completed";
  bookingDate: string;
  travelDate: string;
  origin: string;
  destination: string;
  description: string;
  supplierReference: string;
  cost: number;             // Supplier's net cost
  price: number;            // Selling price to customer
  received: number;         // Amount received from customer
  notes: string;
  travelDocumentStatus?: "Draft"|"Confirmed Details"|"Issued to Customer";
  passengers?: {
    name: string;
    type?: "Adult"|"Child"|"Infant";
    phone?: string;
    passportNumber?: string;
    seatPreference?: string;
  }[];
  supplierOptions?: {
    id: string;
    supplierId: string;
    supplierName?: string;
    price: number;
    baggage?: string;
    hotelCategory?: string;
    cancellationConditions?: string;
    validity?: string;
    serviceDetails?: string;
    selected?: boolean;
  }[];
  activityLog?: { date: string; action: string; note?: string }[];
}

// QUOTATION
interface Quotation {
  id: string;
  reference?: string;       // "QT-WDT-2026-001"
  customerId: string;
  bookingId?: string;       // Set after convert-to-booking
  date: string;
  validUntil: string;
  service: string;
  description: string;
  amount: number;
  status: "Draft"|"Sent"|"Accepted"|"Rejected"|"Expired";
}

// INVOICE
interface Invoice {
  id: string;
  reference?: string;       // "INV-WDT-2026-001"
  customerId: string;
  bookingId: string;
  date: string;
  dueDate: string;
  amount: number;
  paid: number;             // Sum of all payment receipts — NEVER manually set
  status: "Draft"|"Issued"|"Partially Paid"|"Paid"|"Overdue"|"Cancelled";
  service?: string;
  description?: string;
}

// PAYMENT (also acts as Receipt)
interface Payment {
  id: string;
  reference?: string;       // "RCP-WDT-2026-001"
  customerId: string;
  bookingId?: string;
  invoiceId?: string;       // Required for customer receipts
  date: string;
  method: "Cash"|"UPI"|"Bank Transfer"|"Card"|"Other";
  amount: number;
  direction: "Received"|"Supplier payment";
  note: string;
  receiptStatus?: "Generated"|"Void";
}

// APPLICATION (Visa / Passport)
interface Application {
  id: string;
  reference?: string;       // "APP-WDT-2026-001"
  customerId: string;
  kind: "Visa"|"Passport";
  destination: string;
  applicationType: string;
  date: string;
  submissionDate?: string;
  due: string;
  travelDate?: string;
  status: "Documents Pending"|"Ready for Submission"|"Submitted"|"Under Processing"|"Approved"|"Rejected"|"Completed";
  fee: number;
  paid: boolean;
  collectedAmount?: number;
  notes?: string;
  checklist: string[];
  checklistItems?: {
    id: string;
    label: string;
    status: "Pending"|"Received"|"Verified"|"Rejected";
    notes?: string;
  }[];
  activityHistory?: { date: string; action: string; note?: string; agent?: string }[];
  passportNumber?: string;
  trackingNumber?: string;
}

// EXPENSE
interface Expense {
  id: string;
  category: string;
  description: string;
  date: string;
  amount: number;
  method: "Cash"|"UPI"|"Bank Transfer"|"Card"|"Other";
  reference?: string;
  attachments?: { name: string; size: string; type: string; uploadedAt: string }[];
  recordedBy?: string;
}

// EMPLOYEE
interface Employee {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: "Admin"|"Travel Agent"|"Accountant"|"Operations"|"Visa Officer"|"Manager";
  active: boolean;
  joined: string;
  department?: string;
  permissions?: { module: string; access: "Full"|"View & Edit"|"View Only"|"None" }[];
}
```

---

## Critical Business Rules

The AI must enforce these in every route — no exceptions:

```
RULE 1 — FINANCIAL INTEGRITY (Most Important)
  Invoice.paid = SUM of all Payment.amount WHERE invoiceId = this invoice AND receiptStatus = "Generated"
  Invoice.status is ALWAYS auto-derived from paid/amount/dueDate — NEVER set by the client
  Voiding a receipt MUST immediately recalculate Invoice.paid and re-derive Invoice.status
  A payment against an invoice IS the receipt. No separate "receipt" creation endpoint.

RULE 2 — BOOKING LIFECYCLE
  Stage transitions are always appended to activityLog (never overwritten)
  Stage order: enquiry → supplier_comparison → quotation → confirmation → invoiced → travel_document → completed
  Bookings are NEVER hard-deleted. Set status = "Cancelled" and log it.

RULE 3 — SUPPLIER COMPARISON
  A booking can have multiple supplierOptions, but only ONE can have selected: true
  Selecting a supplier option auto-updates booking.cost and booking.supplierId

RULE 4 — QUOTATION CONVERSION
  Only "Sent" or "Accepted" quotations can be converted to bookings
  After conversion, set quotation.bookingId = newBooking._id
  New booking's price = quotation.amount

RULE 5 — REFERENCE NUMBERS
  Format: PREFIX-WDT-YYYY-NNN (zero-padded, e.g. BK-WDT-2026-001)
  Sequence resets each calendar year
  Prefixes: BK (Booking), QT (Quotation), INV (Invoice), RCP (Receipt/Payment), APP (Application)

RULE 6 — SOFT DELETES
  Bookings → status = "Cancelled"
  Invoices → status = "Cancelled" (recalculate customer receivables)
  Payments → receiptStatus = "Void" (recalculate invoice.paid and invoice.status)
```

---

## Reference Number Format

```javascript
// Example generator for bookings
async function generateBookingRef() {
  const year = new Date().getFullYear();
  const count = await Booking.countDocuments({
    createdAt: { $gte: new Date(`${year}-01-01`), $lte: new Date(`${year}-12-31`) }
  });
  const seq = String(count + 1).padStart(3, '0');
  return `BK-WDT-${year}-${seq}`;
}
// Same pattern for QT-, INV-, RCP-, APP-
```

---

## REST API Map

| Module | Routes |
|:---|:---|
| Auth | `POST /api/auth/login`, `GET /api/auth/me` |
| Customers | `GET /POST /api/customers`, `GET /PUT /DELETE /api/customers/:id` |
| Suppliers | `GET /POST /api/suppliers`, `GET /PUT /DELETE /api/suppliers/:id` |
| Bookings | `GET /POST /api/bookings`, `GET /PUT /DELETE /api/bookings/:id`, `PATCH /:id/stage`, `POST /:id/supplier-option`, `PATCH /:id/select-supplier` |
| Quotations | `GET /POST /api/quotations`, `GET /PUT /DELETE /api/quotations/:id`, `POST /:id/convert` |
| Invoices | `GET /POST /api/invoices`, `GET /PUT /api/invoices/:id`, `POST /:id/payment` |
| Payments | `GET /api/payments`, `GET /api/payments/:id`, `PATCH /:id/void` |
| Applications | `GET /POST /api/applications`, `GET /PUT /api/applications/:id`, `PATCH /:id/checklist/:itemId` |
| Expenses | `GET /POST /api/expenses`, `PUT /DELETE /api/expenses/:id` |
| Employees | `GET /POST /api/employees`, `GET /PUT /api/employees/:id`, `PATCH /:id/permissions` |
| Settings | `GET /PUT /api/settings` |
| Reports | `GET /api/reports/summary`, `/reports/bookings`, `/reports/financials`, `/reports/export` |

---

---

# SECTION 2 — PHASE PROMPTS
## Paste Each Prompt Into Your AI IDE Chat

---

## ═══════════════════════════════════════
## PHASE 1 — Project Setup & Server Boilerplate
## ═══════════════════════════════════════

**What this phase builds:**  
Complete project foundation — package.json, Express server, MongoDB connection, error handler, CORS, security headers, and a working health-check endpoint. No business logic yet.

**Files created this phase:**
- `package.json`
- `.env.example`
- `.gitignore`
- `server.js`
- `src/config/db.js`
- `src/middleware/errorHandler.js`
- `src/middleware/auth.js` (stub — completed in Phase 9)

---

### PROMPT — PHASE 1

```
You are a senior Node.js backend engineer.

I am building the backend REST API for a travel agency management system called "Wanderdunes Travels".
The project folder is: travel-backend/
This backend will serve a React (TanStack Start) frontend currently hosted on Vercel.

TECH STACK:
- Node.js (ES Modules — "type": "module" in package.json)
- Express.js (latest)
- MongoDB with Mongoose (latest)
- dotenv
- cors
- morgan (dev logging)
- helmet (security headers)
- express-async-errors (async error catching without try/catch)

TASK: Create the entire project foundation from scratch.

─── package.json ───
Create with:
- name: "wanderdunes-backend"
- version: "1.0.0"
- type: "module"
- main: "server.js"
- scripts:
    "start": "node server.js"
    "dev": "node --watch server.js"
- Dependencies: express, mongoose, dotenv, cors, morgan, helmet, express-async-errors, jsonwebtoken, bcryptjs
- DevDependencies: none needed

─── .env.example ───
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/wanderdunes?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_very_long_random_string_at_least_32_characters
JWT_EXPIRES_IN=7d
FRONTEND_URL=http://localhost:3000

─── .gitignore ───
node_modules/
.env
*.log
.DS_Store
dist/
.output/

─── src/config/db.js ───
- Import mongoose and dotenv
- Export default async function connectDB()
- Connect using process.env.MONGODB_URI
- On success: console.log("MongoDB Connected: <hostname>")
- On failure: console.error(error.message) then process.exit(1)

─── src/middleware/errorHandler.js ───
Export a standard Express error handler (4 args: err, req, res, next):
- If err.name is "CastError" (invalid MongoDB ObjectId): status 400, message "Resource not found"
- If err.code is 11000 (duplicate key): status 409, message "Duplicate field value: <key> already exists"
- If err.name is "ValidationError": status 400, message: join all Mongoose validation error messages
- Default: use err.statusCode (or 500), message: err.message
- In development (NODE_ENV=development): also include "stack": err.stack in response
- Response shape: { success: false, message: "...", stack: "..." }

─── src/middleware/auth.js ───
Export a function named "protect" (stub only — full implementation in Phase 9):
- For now: just call next() so all routes work without auth during development
- Add a comment: "// TODO Phase 9: implement JWT verification here"

─── server.js ───
- import 'express-async-errors'
- Import and call connectDB from src/config/db.js
- Create Express app
- Apply middleware in this order:
    1. helmet()
    2. cors({ origin: process.env.FRONTEND_URL, credentials: true })
    3. express.json()
    4. morgan('dev') only if NODE_ENV === 'development'
- Mount routes:
    GET /api/health → respond { success: true, status: "ok", timestamp: new Date().toISOString(), environment: process.env.NODE_ENV }
- Mount errorHandler as the LAST middleware
- Listen on process.env.PORT (default 5000)
- Log: "Server running in <NODE_ENV> mode on port <PORT>"

After creating all files:
1. Show me the exact npm install command.
2. Show me the command to start the dev server.
3. Show me how to test: curl http://localhost:5000/api/health
```

---

## ═══════════════════════════════════════
## PHASE 2 — Customers & Suppliers CRUD
## ═══════════════════════════════════════

**What this phase builds:**  
Full Create, Read, Update, Delete API for Customers and Suppliers. Schemas match the TypeScript interfaces from the frontend exactly. Includes search, filters, and pagination.

**Files created this phase:**
- `src/models/Customer.js`
- `src/models/Supplier.js`
- `src/routes/customers.js`
- `src/routes/suppliers.js`
- Updated `server.js` (mount new routes)

---

### PROMPT — PHASE 2

```
You are a senior Node.js/MongoDB engineer.

CONTEXT:
I am building the backend for "Wanderdunes Travels" — an Indian travel agency management system.
Phase 1 is complete. server.js, src/config/db.js, src/middleware/errorHandler.js, and src/middleware/auth.js (stub) all exist and work correctly.

TASK: Build the Customer and Supplier modules completely.

═══ IMPORTANT: toJSON TRANSFORM ═══
Both schemas must have this toJSON configuration so MongoDB's _id becomes "id" in every response:
  schema.set('toJSON', {
    virtuals: true,
    transform: (doc, ret) => {
      ret.id = ret._id.toString();
      delete ret._id;
      delete ret.__v;
      return ret;
    }
  });

═══ src/models/Customer.js ═══
Fields:
- name: String, required, trim
- phone: String, required, trim
- email: String, required, lowercase, trim, unique, sparse
- city: String, required, trim
- address: String, optional, trim
- notes: String, default ""
- createdAt: Date, default: Date.now
- communicationHistory: Array of subdocuments:
    - date: String (ISO date string)
    - type: String, enum: ["Call", "WhatsApp", "Email", "Meeting", "Note"], required
    - notes: String, required
    - agent: String, optional
Apply the toJSON transform above.

═══ src/models/Supplier.js ═══
Fields:
- name: String, required, trim
- category: String, required, trim (e.g. "Airlines", "Hotel", "Transport", "Tour Operator", "Bus Operator", "Rail")
- contact: String, trim (contact person name)
- phone: String, required, trim
- email: String, required, lowercase, trim, unique, sparse
- city: String, trim
- active: Boolean, default: true
- serviceCategories: Array of Strings, enum: ["Air","Bus","Train","Hotel","Holiday Package","Tour Package"]
Apply the toJSON transform above.

═══ src/routes/customers.js ═══
Import protect from '../middleware/auth.js'. Apply protect to ALL routes.
Import Customer model.

GET /
- Query params supported: search (match name, phone, or email with $regex, $options:'i'), city, page (default 1), limit (default 50)
- Build a MongoDB query object from the provided params
- Execute Customer.find(query).sort({ createdAt: -1 }).skip().limit()
- Return: { success: true, count: total matching, page, limit, data: [...customers] }

POST /
- Validate that name, phone, email are present — if any missing return 400 with { success: false, message: "name, phone and email are required" }
- Create customer
- Return 201: { success: true, data: customer }

GET /:id
- Find by _id, return 404 { success: false, message: "Customer not found" } if missing
- Return: { success: true, data: customer }

PUT /:id
- Find by _id (404 if missing)
- Update only allowed fields: name, phone, email, city, address, notes
- Run validators on update: { new: true, runValidators: true }
- Return: { success: true, data: updatedCustomer }

DELETE /:id
- Find and delete by _id (404 if missing)
- Return: { success: true, message: "Customer removed" }

POST /:id/communication
- Find customer by _id (404 if missing)
- Body: { type, notes, agent }
- Validate type and notes are present
- Push new entry to communicationHistory with date: new Date().toISOString()
- Save and return: { success: true, data: updatedCustomer }

═══ src/routes/suppliers.js ═══
Import protect from '../middleware/auth.js'. Apply protect to ALL routes.
Import Supplier model.

GET /
- Query params: search (match name, contact, city with $regex), category, active (true/false string), page (default 1), limit (default 50)
- Return: { success: true, count, page, limit, data: [...suppliers] }

POST /
- Validate name, phone, email required
- Return 201: { success: true, data: supplier }

GET /:id
- Return 404 if missing

PUT /:id
- Update allowed fields: name, category, contact, phone, email, city, active, serviceCategories
- Return updated supplier

DELETE /:id
- Hard delete (suppliers can be archived via active: false instead)
- Return: { success: true, message: "Supplier removed" }

═══ UPDATE server.js ═══
Add these imports and app.use() calls after the health route:
  import customersRouter from './src/routes/customers.js';
  import suppliersRouter from './src/routes/suppliers.js';
  app.use('/api/customers', customersRouter);
  app.use('/api/suppliers', suppliersRouter);

After completing, provide:
- Sample curl commands to test: create a customer, list customers, create a supplier, list suppliers.
```

---

## ═══════════════════════════════════════
## PHASE 3 — Bookings: 7-Stage Lifecycle + Supplier Comparison
## ═══════════════════════════════════════

**What this phase builds:**  
The most complex model in the system. Full booking lifecycle from enquiry through to completion, side-by-side supplier comparison with selection, passenger management, and an append-only activity log.

**Files created this phase:**
- `src/utils/generateRef.js`
- `src/models/Booking.js`
- `src/routes/bookings.js`
- Updated `server.js`

---

### PROMPT — PHASE 3

```
You are a senior Node.js/MongoDB engineer.

CONTEXT:
Building backend for "Wanderdunes Travels" — an Indian travel agency.
Phases 1 and 2 are complete. Customer and Supplier models + routes exist and work.

TASK: Build the Bookings module with the full 7-stage lifecycle and supplier comparison.

═══ src/utils/generateRef.js ═══
Export these async functions (each counts documents created in the current calendar year):

async function generateBookingRef() {
  const year = new Date().getFullYear();
  const count = await Booking.countDocuments({ 
    createdAt: { $gte: new Date(`${year}-01-01`), $lt: new Date(`${year+1}-01-01`) }
  });
  return `BK-WDT-${year}-${String(count + 1).padStart(3, '0')}`;
}

Export the same pattern for:
- generateQuotationRef() → "QT-WDT-YYYY-NNN"
- generateInvoiceRef()   → "INV-WDT-YYYY-NNN"
- generateReceiptRef()   → "RCP-WDT-YYYY-NNN"
- generateAppRef()       → "APP-WDT-YYYY-NNN"

NOTE: These functions import their respective models internally to avoid circular dependencies.

═══ src/models/Booking.js ═══
Fields:
- reference: String, unique, sparse
- customerId: ObjectId, ref: 'Customer', required
- supplierId: ObjectId, ref: 'Supplier'
- service: String, required, enum: ["Air","Bus","Train","Hotel","Holiday Package","Tour Package"]
- status: String, enum: ["Inquiry","Quotation Sent","Confirmed","Document Issued","Completed","Cancelled"], default: "Inquiry"
- stage: String, enum: ["enquiry","supplier_comparison","quotation","confirmation","invoiced","travel_document","completed"], default: "enquiry"
- bookingDate: Date, default: Date.now
- travelDate: Date
- origin: String, trim
- destination: String, trim
- description: String
- supplierReference: String (supplier's confirmation/PNR number)
- cost: Number, default: 0 (what we pay the supplier)
- price: Number, default: 0 (what we charge the customer)
- received: Number, default: 0
- notes: String, default: ""
- travelDocumentStatus: String, enum: ["Draft","Confirmed Details","Issued to Customer"]

passengers subdocument array:
  - name: String, required
  - type: String, enum: ["Adult","Child","Infant"], default: "Adult"
  - phone: String
  - passportNumber: String
  - seatPreference: String

supplierOptions subdocument array:
  - supplierId: ObjectId, ref: 'Supplier'
  - supplierName: String
  - price: Number, required
  - baggage: String
  - hotelCategory: String
  - cancellationConditions: String
  - validity: String
  - serviceDetails: String
  - selected: Boolean, default: false

activityLog subdocument array:
  - date: Date, default: Date.now
  - action: String, required
  - note: String
  - agent: String

Virtual: margin = this.price - this.cost

Timestamps: { createdAt: Date, updatedAt: Date } — use Mongoose timestamps: true option
Apply toJSON transform: _id → id, remove __v, include virtuals: true

═══ src/routes/bookings.js ═══
Import protect. Apply to ALL routes.

GET /
- Query params: customerId, supplierId, status, stage, service, dateFrom, dateTo, page (default 1), limit (default 50)
- Populate: customerId (name phone city), supplierId (name category)
- Sort: bookingDate descending
- Return: { success, count, data }

POST /
- Auto-generate reference with generateBookingRef()
- Required: customerId, service
- Append to activityLog: { action: "Booking created", agent: req.user?.name || "System" }
- Return 201: { success: true, data: booking }

GET /:id
- Populate customer (full) and supplier (full)
- Return with margin virtual included

PUT /:id
- Update general fields (not stage — use the PATCH /stage endpoint for that)
- If travelDocumentStatus changes, append activityLog: { action: "Travel document status updated to <value>" }
- Return updated booking

PATCH /:id/stage
- Body: { stage, note }
- Validate stage is a valid enum value
- Update booking.stage
- Also update booking.status automatically:
    "enquiry"           → status: "Inquiry"
    "supplier_comparison" → status: "Inquiry"
    "quotation"         → status: "Quotation Sent"
    "confirmation"      → status: "Confirmed"
    "invoiced"          → status: "Confirmed"
    "travel_document"   → status: "Document Issued"
    "completed"         → status: "Completed"
- Append activityLog: { action: "Stage advanced to <stage>", note: body.note, agent: req.user?.name }
- Return updated booking

POST /:id/supplier-option
- Body: { supplierId, supplierName, price, baggage, hotelCategory, cancellationConditions, validity, serviceDetails }
- Validate price is required and > 0
- Push new option to supplierOptions (selected: false by default)
- Append activityLog: { action: "Supplier option added: <supplierName>" }
- Return updated booking

PATCH /:id/select-supplier
- Body: { optionId }
- Find the supplierOptions subdocument with matching _id
- Return 404 if not found
- Set selected: false on ALL options
- Set selected: true on the matched option
- Update booking.cost = selected option's price
- Update booking.supplierId = selected option's supplierId
- Append activityLog: { action: "Supplier selected: <supplierName> at ₹<price>" }
- Return updated booking

DELETE /:id
- Do NOT hard delete — set status: "Cancelled"
- Append activityLog: { action: "Booking cancelled", agent: req.user?.name }
- Return updated booking

POST /:id/passenger
- Body: { name, type, phone, passportNumber, seatPreference }
- Push to passengers array
- Return updated booking

═══ UPDATE server.js ═══
import bookingsRouter from './src/routes/bookings.js';
app.use('/api/bookings', bookingsRouter);

Provide full working code for all files and curl test examples.
```

---

## ═══════════════════════════════════════
## PHASE 4 — Quotations: CRUD + Convert to Booking
## ═══════════════════════════════════════

**What this phase builds:**  
Complete quotation management with document lifecycle (Draft → Sent → Accepted/Rejected/Expired) and the critical "convert to booking" action that links the two records with a single API call.

**Files created this phase:**
- `src/models/Quotation.js`
- `src/routes/quotations.js`
- Updated `server.js`

---

### PROMPT — PHASE 4

```
You are a senior Node.js/MongoDB engineer.

CONTEXT:
Building backend for "Wanderdunes Travels".
Phases 1–3 are complete. Customer, Supplier, and Booking models all exist.
generateQuotationRef and generateBookingRef exist in src/utils/generateRef.js.

TASK: Build the Quotation module with the convert-to-booking action.

═══ src/models/Quotation.js ═══
Fields:
- reference: String, unique, sparse (auto-generated)
- customerId: ObjectId, ref: 'Customer', required
- bookingId: ObjectId, ref: 'Booking' (set after conversion, optional)
- date: Date, default: Date.now
- validUntil: Date, required
- service: String, required
- description: String
- items: Array of subdocuments:
    - description: String, required
    - amount: Number, required
- amount: Number, required (total)
- status: String, enum: ["Draft","Sent","Accepted","Rejected","Expired"], default: "Draft"
- notes: String
- terms: String
- preparedBy: String
- sentAt: Date
- acceptedAt: Date
Timestamps: true
Apply toJSON: _id → id, remove __v

═══ src/routes/quotations.js ═══
Import protect. Apply to ALL routes.

GET /
- Query: customerId, status, dateFrom, dateTo, search (match service or description), page (1), limit (50)
- Populate: customerId (name phone email)
- Sort: date descending
- Return: { success, count, data }

POST /
- Required: customerId, service, amount, validUntil
- Auto-generate reference with generateQuotationRef()
- Return 201

GET /:id
- Populate customer full details
- Also populate bookingId (reference status) if it exists
- Return: { success: true, data: quotation }

PUT /:id
- If status is "Accepted", return 400 "Cannot edit an accepted quotation"
- If status changes to "Sent" and sentAt is not yet set → set sentAt: Date.now()
- If status changes to "Accepted" → set acceptedAt: Date.now()
- Update allowed fields
- Return updated quotation

POST /:id/convert
- This is the MOST IMPORTANT endpoint in this module.
- Validation:
    * Find quotation by id — 404 if missing
    * If status is "Rejected" or "Expired" → return 400 "Cannot convert a rejected or expired quotation"
    * If quotation already has a bookingId → return 400 "This quotation has already been converted to a booking"
- Body: { travelDate, origin, destination, supplierId (optional) }
- Steps:
    1. Import Booking model and generateBookingRef
    2. Create a new Booking with:
        - reference: await generateBookingRef()
        - customerId: quotation.customerId
        - supplierId: body.supplierId (if provided, else undefined)
        - service: quotation.service
        - description: quotation.description
        - price: quotation.amount
        - travelDate: body.travelDate (if provided)
        - origin: body.origin (if provided)
        - destination: body.destination (if provided)
        - stage: "quotation"
        - status: "Quotation Sent"
        - activityLog: [{ action: "Created from quotation " + quotation.reference, date: new Date() }]
    3. Set quotation.bookingId = newBooking._id
    4. If quotation.status was "Sent", update it to "Accepted" and set acceptedAt: Date.now()
    5. If quotation.status was already "Accepted", leave it
    6. Save both
    7. Return: { success: true, booking: newBooking, quotation: updatedQuotation }

DELETE /:id
- Only allow if status is "Draft"
- If not Draft, return 400 "Only draft quotations can be deleted. Reject the quotation instead."
- Hard delete

═══ UPDATE server.js ═══
import quotationsRouter from './src/routes/quotations.js';
app.use('/api/quotations', quotationsRouter);

Provide complete working code and test examples for the convert endpoint.
```

---

## ═══════════════════════════════════════
## PHASE 5 — Invoices, Payments & Auto Receipt Generation
## ═══════════════════════════════════════

**What this phase builds:**  
The financial core. Invoice management with automatic status derivation, payment recording that recalculates the invoice balance in real time, and automatic receipt generation on every payment.

**Critical Rule:** A receipt is a payment against an invoice. The `POST /:id/payment` endpoint creates the payment AND updates the invoice atomically. There is no separate "create receipt" endpoint.

**Files created this phase:**
- `src/models/Invoice.js`
- `src/models/Payment.js`
- `src/routes/invoices.js`
- `src/routes/payments.js`
- Updated `server.js`

---

### PROMPT — PHASE 5

```
You are a senior Node.js/MongoDB engineer.

CONTEXT:
Building backend for "Wanderdunes Travels".
Phases 1–4 complete. All prior models exist. generateInvoiceRef and generateReceiptRef exist in src/utils/generateRef.js.

TASK: Build the Invoice and Payment modules with correct financial logic.

This is the most financially critical part of the system.
Key rule: Invoice.paid is ALWAYS recalculated from actual Payment records. It is NEVER set manually.

═══ STATUS DERIVATION LOGIC ═══
Implement this as a standalone function (use in route handlers after every payment):

function deriveInvoiceStatus(invoice) {
  if (invoice.status === 'Cancelled') return 'Cancelled';
  if (invoice.status === 'Draft') return 'Draft';
  const balance = invoice.amount - invoice.paid;
  if (invoice.paid <= 0) {
    // Check if overdue
    if (invoice.dueDate && new Date(invoice.dueDate) < new Date()) return 'Overdue';
    return 'Issued';
  }
  if (balance <= 0) return 'Paid';
  if (invoice.paid > 0 && balance > 0) {
    if (invoice.dueDate && new Date(invoice.dueDate) < new Date()) return 'Overdue';
    return 'Partially Paid';
  }
  return 'Issued';
}

═══ src/models/Invoice.js ═══
Fields:
- reference: String, unique, sparse
- customerId: ObjectId, ref: 'Customer', required
- bookingId: ObjectId, ref: 'Booking', required
- date: Date, default: Date.now
- dueDate: Date, required
- service: String
- description: String
- items: Array of:
    - description: String required
    - quantity: Number default 1
    - rate: Number required
    - amount: Number required
- amount: Number, required (total invoice value)
- paid: Number, default: 0 (recalculated from payments — do not let the client set this)
- status: String, enum: ["Draft","Issued","Partially Paid","Paid","Overdue","Cancelled"], default: "Draft"
- notes: String
- issuedAt: Date
Timestamps: true
toJSON: _id → id, remove __v

═══ src/models/Payment.js ═══
Fields:
- reference: String, unique, sparse
- invoiceId: ObjectId, ref: 'Invoice', required (every customer payment must link to an invoice)
- customerId: ObjectId, ref: 'Customer', required
- bookingId: ObjectId, ref: 'Booking'
- date: Date, default: Date.now
- method: String, required, enum: ["Cash","UPI","Bank Transfer","Card","Other"]
- amount: Number, required, min: 0.01
- direction: String, enum: ["Received","Supplier payment"], default: "Received"
- note: String, default: ""
- receiptStatus: String, enum: ["Generated","Void"], default: "Generated"
- recordedBy: String
Timestamps: true
toJSON: _id → id, remove __v

═══ src/routes/invoices.js ═══
Import protect. Apply to ALL routes.

Helper function (define in this file, not exported):
async function recalculateInvoicePaid(invoiceId) {
  const result = await Payment.aggregate([
    { $match: { invoiceId: invoiceId, receiptStatus: 'Generated' } },
    { $group: { _id: null, total: { $sum: '$amount' } } }
  ]);
  return result[0]?.total || 0;
}

GET /
- Query: customerId, bookingId, status, dateFrom, dateTo, page (1), limit (50)
- After fetching, check each invoice: if status is 'Issued' or 'Partially Paid' and dueDate < today → update status to 'Overdue' (save to DB)
- Populate: customerId (name phone), bookingId (reference service)
- Return: {
    success: true,
    count,
    summary: {
      totalAmount: sum of all invoice.amount,
      totalPaid: sum of all invoice.paid,
      totalOutstanding: totalAmount - totalPaid
    },
    data: [...]
  }

POST /
- Required: customerId, bookingId, amount, dueDate
- Auto-generate reference with generateInvoiceRef()
- Set status: "Issued", issuedAt: Date.now()
- Update the linked booking: set stage: "invoiced" (import Booking model)
- Return 201

GET /:id
- Populate customer (full) and booking (full)
- Also find all Payments WHERE invoiceId = this invoice._id — return as a "payments" array
- Return: { success: true, data: { ...invoice, payments, balance: invoice.amount - invoice.paid } }

PUT /:id
- Do not allow changing amount if status is 'Paid'
- Do not allow any edits if status is 'Cancelled'
- Update allowed fields

POST /:id/payment  ← THE MOST CRITICAL ENDPOINT
- Body: { amount, method, date, note, recordedBy }
- Validate:
    * Find invoice — 404 if missing
    * If invoice.status is 'Cancelled' or 'Paid' → 400 "Cannot record payment on a cancelled or fully paid invoice"
    * amount must be a positive number
    * amount must not exceed (invoice.amount - invoice.paid) → 400 "Payment amount exceeds outstanding balance of ₹X"
- Steps:
    1. Auto-generate receipt reference with generateReceiptRef()
    2. Create Payment document:
        { reference, invoiceId: invoice._id, customerId: invoice.customerId, bookingId: invoice.bookingId, date, method, amount, direction: 'Received', note, recordedBy, receiptStatus: 'Generated' }
    3. Recalculate invoice.paid = await recalculateInvoicePaid(invoice._id)
    4. invoice.status = deriveInvoiceStatus(invoice)
    5. Save invoice
    6. Also update booking.received += payment.amount (import Booking model)
    7. Return: { success: true, payment: newPayment, invoice: updatedInvoice }

═══ src/routes/payments.js ═══
Import protect. Apply to ALL routes.

GET /
- Query: customerId, invoiceId, bookingId, direction, dateFrom, dateTo, page (1), limit (50)
- Populate: customerId (name phone), invoiceId (reference amount status), bookingId (reference)
- Return: { success, count, totalAmount (sum of non-void amounts), data }

GET /:id
- Full payment/receipt detail
- Populate customer, invoice (full), booking

PATCH /:id/void
- Find payment — 404 if missing
- If already Void → 400 "Receipt is already void"
- Set receiptStatus: 'Void'
- Save payment
- Recalculate invoice.paid = await recalculateInvoicePaid(payment.invoiceId)
- Re-derive and save invoice.status
- Return: { success: true, payment: voidedPayment, invoice: updatedInvoice }

═══ UPDATE server.js ═══
import invoicesRouter from './src/routes/invoices.js';
import paymentsRouter from './src/routes/payments.js';
app.use('/api/invoices', invoicesRouter);
app.use('/api/payments', paymentsRouter);

Provide complete working code. The payment recording endpoint is the most important — make it bulletproof.
```

---

## ═══════════════════════════════════════
## PHASE 6 — Visa & Passport Applications
## ═══════════════════════════════════════

**What this phase builds:**  
A full visa and passport application tracking workspace with document checklists, status pipeline (7 states), submission dates, fees collection, and append-only activity history.

**Files created this phase:**
- `src/models/Application.js`
- `src/routes/applications.js`
- Updated `server.js`

---

### PROMPT — PHASE 6

```
You are a senior Node.js/MongoDB engineer.

CONTEXT:
Building backend for "Wanderdunes Travels".
Phases 1–5 complete. generateAppRef exists in src/utils/generateRef.js.

TASK: Build the Visa & Passport Applications module.

═══ src/models/Application.js ═══
Fields:
- reference: String, unique, sparse (auto-generated)
- customerId: ObjectId, ref: 'Customer', required
- kind: String, required, enum: ["Visa","Passport"]
- destination: String, trim
- applicationType: String, required, trim (e.g. "Tourist Visa 30 Days", "Fresh Passport", "Tatkal Renewal")
- date: Date, default: Date.now
- submissionDate: Date
- expectedCompletion: Date
- travelDate: Date
- due: Date, required (deadline date — same as expectedCompletion by default if not set separately)
- status: String, enum: ["Documents Pending","Ready for Submission","Submitted","Under Processing","Approved","Rejected","Completed"], default: "Documents Pending"
- fee: Number, required (total service fee charged to customer)
- collectedAmount: Number, default: 0
- paid: Boolean, default: false (true when collectedAmount >= fee)
- passportNumber: String
- trackingNumber: String
- notes: String

checklistItems subdocument array:
  - label: String, required
  - status: String, enum: ["Pending","Received","Verified","Rejected"], default: "Pending"
  - notes: String

activityHistory subdocument array:
  - date: Date, default: Date.now
  - action: String, required
  - note: String
  - agent: String

Timestamps: true
toJSON: _id → id, remove __v

═══ DEFAULT CHECKLISTS (use when creating new applications) ═══
Visa checklist:
  ["Passport Copy (last 6 months validity required)", "Passport Size Photographs (2 nos.)", "Bank Statement (3 months)", "Cover Letter / Leave Letter", "Travel Insurance", "Hotel Bookings Confirmation", "Flight Itinerary", "Visa Application Form"]

Passport checklist (Fresh):
  ["Birth Certificate / School Certificate", "Address Proof (Aadhaar Card)", "Passport Size Photographs (4 nos.)", "Proof of Identity", "Filled Passport Application Form"]

Passport checklist (Renewal / Tatkal):
  ["Old Passport (Original)", "Address Proof (Aadhaar Card)", "Passport Size Photographs (4 nos.)", "Court Affidavit (if name change)", "Police Clearance Certificate (Tatkal only)", "Filled Passport Application Form"]

═══ src/routes/applications.js ═══
Import protect. Apply to ALL routes.

GET /
- Query: customerId, kind, status, dateFrom, dateTo, page (1), limit (50)
- Populate: customerId (name phone)
- Return: {
    success, count,
    summary: { totalFees, totalCollected, totalOutstanding: totalFees - totalCollected },
    data
  }

POST /
- Required: customerId, kind, applicationType, fee
- Auto-generate reference with generateAppRef()
- Set default checklistItems based on kind and applicationType:
    * If kind === "Visa" → use Visa checklist
    * If kind === "Passport" and applicationType includes "Renew" or "Tatkal" → Renewal checklist
    * Else → Fresh checklist
- Append activityHistory: { action: "Application created", agent: req.user?.name || "System" }
- Return 201

GET /:id
- Populate customer full details
- Return full application with all subdocuments

PUT /:id
- Update allowed fields (not checklistItems via this route — use the PATCH checklist route)
- If status changes:
    * Append activityHistory: { action: "Status changed to <new_status>", agent: req.user?.name }
    * If new status is "Submitted" and submissionDate not set → set submissionDate: Date.now()
- Return updated application

PATCH /:id/checklist/:itemId
- Find the application — 404 if missing
- Find the checklistItem by _id — 400 if not found
- Body: { status, notes }
- Update the matching checklist item's status and notes
- After update: check if all items are "Received" or "Verified"
    If yes AND application.status is "Documents Pending":
        Append activityHistory: { action: "All documents received — application ready for submission" }
        Update status: "Ready for Submission"
- Save and return updated application

POST /:id/payment
- Body: { amount, method, note }
- Validate amount > 0
- Add amount to collectedAmount
- If collectedAmount >= fee: set paid: true, append activityHistory: { action: "Full fee collected ₹" + fee }
- Else: append activityHistory: { action: "Partial fee collected ₹" + amount + " (total: ₹" + newTotal + ")" }
- Return updated application

═══ UPDATE server.js ═══
import applicationsRouter from './src/routes/applications.js';
app.use('/api/applications', applicationsRouter);

Provide complete working code.
```

---

## ═══════════════════════════════════════
## PHASE 7 — Expenses & Employees
## ═══════════════════════════════════════

**What this phase builds:**  
Operating expense tracking with category summaries, and employee management with default role-based permissions. The Employee model also stores hashed passwords for the auth system in Phase 9.

**Files created this phase:**
- `src/models/Expense.js`
- `src/models/Employee.js`
- `src/routes/expenses.js`
- `src/routes/employees.js`
- Updated `server.js`

---

### PROMPT — PHASE 7

```
You are a senior Node.js/MongoDB engineer.

CONTEXT:
Building backend for "Wanderdunes Travels".
Phases 1–6 complete.

TASK: Build the Expenses and Employees modules.

═══ src/models/Expense.js ═══
Fields:
- category: String, required, trim
  (Common categories: "Office Rent", "Fuel & Travel", "Staff Salary", "Marketing", "Utilities", "Software & Subscriptions", "Telephone & Internet", "Bank Charges", "Miscellaneous")
- description: String, required
- date: Date, required
- amount: Number, required, min: 0.01
- method: String, required, enum: ["Cash","UPI","Bank Transfer","Card","Other"]
- reference: String (bill/voucher number)
- attachments: Array of:
    - name: String
    - size: String
    - type: String
    - uploadedAt: Date, default: Date.now
- recordedBy: String
Timestamps: true
toJSON: _id → id, remove __v

═══ src/models/Employee.js ═══
Fields:
- name: String, required, trim
- email: String, required, lowercase, unique
- phone: String, required
- role: String, required, enum: ["Admin","Travel Agent","Accountant","Operations","Visa Officer","Manager"]
- password: String, required (store hashed — do NOT return in API responses)
- active: Boolean, default: true
- joined: Date, default: Date.now
- department: String
- permissions: Array of:
    - module: String (e.g. "Bookings","Invoices","Customers","Suppliers","Applications","Reports","Expenses","Employees","Settings","Quotations","Payments")
    - access: String, enum: ["Full","View & Edit","View Only","None"]
Timestamps: true
toJSON: _id → id, remove __v, ALWAYS remove password from output:
  transform: (doc, ret) => { delete ret.password; delete ret.__v; ret.id = ret._id.toString(); delete ret._id; return ret; }

═══ DEFAULT PERMISSIONS BY ROLE ═══
Define this as a plain object in the Employee model file:

const DEFAULT_PERMISSIONS = {
  Admin: all modules → "Full",
  Manager: Bookings/Customers/Suppliers/Quotations/Invoices/Payments/Applications/Reports/Expenses → "View & Edit", Employees/Settings → "Full",
  "Travel Agent": Bookings/Customers/Quotations → "View & Edit", Invoices/Applications/Suppliers → "View Only", Reports/Expenses/Employees/Settings/Payments → "None",
  Accountant: Invoices/Payments/Expenses/Reports → "Full", Bookings/Customers/Suppliers → "View Only", Quotations/Applications/Employees/Settings → "None",
  Operations: Bookings/Suppliers/Applications → "View & Edit", Customers/Quotations/Invoices → "View Only", Reports/Expenses/Employees/Settings/Payments → "None",
  "Visa Officer": Applications → "Full", Customers/Bookings → "View Only", Quotations/Invoices/Payments/Reports/Expenses/Employees/Settings/Suppliers → "None"
};

Export DEFAULT_PERMISSIONS alongside the model.

═══ src/routes/expenses.js ═══
Import protect. Apply to ALL routes.

GET /
- Query: category, method, dateFrom, dateTo, page (1), limit (50)
- In the same query, run a MongoDB aggregation to compute byCategory (sum per category)
- Return: {
    success, count,
    summary: { totalAmount, byCategory: { "Office Rent": 12000, "Fuel & Travel": 4500, ... } },
    data: [...expenses]
  }

POST /
- Required: category, description, date, amount, method
- Return 201

PUT /:id — update expense fields
DELETE /:id — hard delete (expenses are hard-deleted with confirmation in the UI)

═══ src/routes/employees.js ═══
Import protect, bcryptjs, DEFAULT_PERMISSIONS from Employee model.
Apply protect to ALL routes.

GET /
- Return all employees (passwords automatically excluded by toJSON transform)

POST /
- Required: name, email, phone, role, password
- If permissions not provided in body → use DEFAULT_PERMISSIONS[role]
- Hash password: const hashed = await bcrypt.hash(body.password, 10)
- Create employee with hashed password
- Return 201 (without password)

GET /:id — return employee (without password)

PUT /:id
- If password is provided in body → hash it before saving
- Do not change email to one that already exists (409 error)
- Return updated employee (without password)

PATCH /:id/permissions
- Body: { permissions: [{ module, access }] }
- Replace entire permissions array
- Return updated employee

PATCH /:id/toggle-active
- Toggle employee.active (true → false, false → true)
- Return updated employee

═══ UPDATE server.js ═══
import expensesRouter from './src/routes/expenses.js';
import employeesRouter from './src/routes/employees.js';
app.use('/api/expenses', expensesRouter);
app.use('/api/employees', employeesRouter);

Provide complete working code.
```

---

## ═══════════════════════════════════════
## PHASE 8 — Reports & Financial Aggregations
## ═══════════════════════════════════════

**What this phase builds:**  
Server-side aggregation queries for the dashboard and reports page. All financial metrics computed with MongoDB `$aggregate` pipelines. CSV export for every entity.

**Files created this phase:**
- `src/routes/reports.js`
- Updated `server.js`

---

### PROMPT — PHASE 8

```
You are a senior Node.js/MongoDB engineer specializing in MongoDB aggregation pipelines.

CONTEXT:
Building backend for "Wanderdunes Travels".
Phases 1–7 complete. ALL models exist: Customer, Supplier, Booking, Quotation, Invoice, Payment, Application, Expense, Employee.

TASK: Build the Reports module using MongoDB aggregation pipelines. No mock data — real aggregations only.

═══ FINANCIAL RULES TO ENFORCE IN AGGREGATIONS ═══
- Customer receivables = SUM(Invoice.amount WHERE not Cancelled) - SUM(Payment.amount WHERE direction='Received' AND receiptStatus='Generated')
- Supplier payables = SUM(Booking.cost WHERE status='Confirmed') - SUM(Payment.amount WHERE direction='Supplier payment')
- Operating profit = totalReceived - totalSupplierPayments - totalExpenses
- Overdue check: Invoice where dueDate < today and status not in [Paid, Cancelled]

═══ DATE RANGE HELPER ═══
Write a helper function getDateRange(period, dateFrom, dateTo):
- period: "today" | "week" | "month" | "year" | "custom"
- Returns { start: Date, end: Date }
- today: start of today to now
- week: start of current week (Monday) to now
- month: start of current month to now
- year: start of current year to now
- custom: use dateFrom and dateTo params (parse as Date)

═══ src/routes/reports.js ═══
Import protect. Apply to ALL routes.

─── GET /api/reports/summary ───
Query params: period, dateFrom, dateTo

Run these aggregations IN PARALLEL using Promise.all():
1. bookingCounts: { total, confirmed, upcoming (travelDate > now and not Cancelled), cancelled }
2. revenueStats from Invoices (in date range):
   { totalInvoiced: sum(amount where not Cancelled), totalPaid: sum(Invoice.paid where not Cancelled) }
3. receivedPayments from Payments: sum(amount WHERE direction='Received' AND receiptStatus='Generated' in date range)
4. supplierPayments from Payments: sum(amount WHERE direction='Supplier payment' in date range)
5. expenses: sum(Expense.amount in date range)
6. overdueInvoices: { count, totalOutstanding (sum of amount-paid) } where dueDate < now and status not Paid/Cancelled
7. pendingQuotations: count WHERE status='Sent'
8. pendingApplications: count WHERE status not in [Approved,Rejected,Completed]
9. bookingsByService: group bookings by service field, count each
10. revenueByMonth: last 12 months — for each month: { month: "2026-01", invoiced: N, received: N }
   Use $dateToString with format "%Y-%m" on Invoice.date

Compute:
- totalOutstanding = totalInvoiced - totalPaid
- operatingProfit = receivedPayments - supplierPayments - expenses

Return one unified object with all these values.

─── GET /api/reports/bookings ───
Query: service, status, customerId, supplierId, dateFrom, dateTo, page, limit
- Populate customer (name) and supplier (name, category)
- Aggregate: totalRevenue (sum price), totalCost (sum cost), totalMargin (totalRevenue - totalCost)
- Return: { success, count, summary: { totalRevenue, totalCost, totalMargin }, data }

─── GET /api/reports/financials ───
Query: dateFrom, dateTo
Run IN PARALLEL:
1. invoicesSummary: count by status, sum amounts
2. paymentsByMethod: group payments by method, sum amounts (direction='Received' only)
3. expensesByCategory: group expenses by category, sum amounts
4. topCustomers: top 5 customers by totalBilled — use $lookup to join invoices, $group by customerId
5. customerReceivables: list of customers with outstanding > 0 (totalBilled - totalPaid)
6. supplierPayables: for each supplier in confirmed bookings, sum costs vs payments made

Return all in one object.

─── GET /api/reports/export ───
Query: type (bookings|invoices|payments|expenses|applications), plus relevant filters

Build the filtered dataset (same filters as individual list routes).
Convert to CSV using manual string building (no library needed):
- Build header row from column names
- Build one row per record, comma-separated, enclose strings in double quotes
- Handle commas inside values by escaping them

Column definitions:
- bookings: "Reference,Customer,Service,Origin,Destination,Travel Date,Selling Price,Cost,Margin,Status"
- invoices: "Reference,Customer,Booking,Invoice Date,Due Date,Total Amount,Amount Paid,Balance,Status"
- payments: "Reference,Customer,Invoice,Date,Method,Amount,Direction,Receipt Status"
- expenses: "Date,Category,Description,Amount,Method,Reference,Recorded By"
- applications: "Reference,Customer,Type,Kind,Destination,Status,Fee,Collected,Balance,Due Date"

Respond with:
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="wanderdunes-${type}-${Date.now()}.csv"`);
  res.send(csvString);

═══ UPDATE server.js ═══
import reportsRouter from './src/routes/reports.js';
app.use('/api/reports', reportsRouter);

Provide complete working code with all aggregation pipelines.
```

---

## ═══════════════════════════════════════
## PHASE 9 — JWT Auth & Role-Based Middleware
## ═══════════════════════════════════════

**What this phase builds:**  
Full employee login with JWT, bcrypt password verification, and role-based route protection. Also seeds the first Admin account automatically on server startup.

**Files created/updated this phase:**
- `src/routes/auth.js` (new)
- `src/middleware/auth.js` (fully replaced — was a stub)
- `src/utils/seed.js` (new)
- Updated `server.js`

---

### PROMPT — PHASE 9

```
You are a senior Node.js/MongoDB engineer specializing in authentication and security.

CONTEXT:
Building backend for "Wanderdunes Travels".
Phases 1–8 complete. All models and routes exist.
src/middleware/auth.js currently just calls next() — it needs to be fully replaced.
Employee model stores bcrypt-hashed passwords. The toJSON transform removes the password field.

TASK: Implement JWT authentication, role guards, and an admin seed script.

═══ src/utils/seed.js ═══
Export async function seedAdmin():
- Import Employee model and bcryptjs
- Check if any Employee with role="Admin" exists
- If yes: console.log("Admin user already exists — skipping seed") and return
- If no: create one Admin employee:
    name: "Wanderdunes Admin"
    email: "admin@wanderdunes.com"
    password: bcrypt.hash("Admin@123", 10)
    role: "Admin"
    phone: "9999999999"
    active: true
    permissions: all modules → "Full"
- console.log("Admin user seeded: admin@wanderdunes.com / Admin@123")
- console.log("IMPORTANT: Change this password immediately after first login!")

═══ src/middleware/auth.js (FULL REPLACEMENT) ═══
Import jsonwebtoken, Employee model, dotenv.

Export 1: protect middleware
- Read token from Authorization header: "Bearer <token>"
- If no token → 401 { success: false, message: "Not authorized — no token" }
- Verify token with jwt.verify(token, process.env.JWT_SECRET)
- If invalid/expired → 401 { success: false, message: "Not authorized — token invalid or expired" }
- Find Employee by decoded.id — select all fields EXCEPT password (+password excluded)
- If employee not found → 401 { success: false, message: "User account not found" }
- If employee.active === false → 403 { success: false, message: "Account has been deactivated" }
- Set req.user = employee
- Call next()

Export 2: authorize(...roles) — middleware factory
- Returns Express middleware
- Checks if req.user.role is included in the roles array
- If not → 403 { success: false, message: "Role <role> is not authorized for this action" }
- If yes → next()

Export 3: checkPermission(module, minimumAccess) — middleware factory
- Access level order: ["None", "View Only", "View & Edit", "Full"]
- If req.user.role === "Admin" → always next() (admin bypasses all permission checks)
- Find the permission for the given module in req.user.permissions
- If not found or access is "None" → 403
- If the user's access level index is below minimumAccess index → 403
  message: "Insufficient permissions for <module>. Required: <minimumAccess>, Current: <userAccess>"
- If sufficient → next()

═══ src/routes/auth.js ═══
No protect middleware on these routes (they are public).

POST /login
- Body: { email, password }
- Validate email and password present → 400 "Email and password are required"
- Find employee by email (using Employee.findOne({ email: body.email.toLowerCase() }).select('+password'))
- NOTE: since toJSON removes password, we need to explicitly select it here
- If not found → 401 "Invalid email or password"
- If employee.active === false → 403 "Account has been deactivated. Contact your administrator."
- Compare: const isMatch = await bcrypt.compare(body.password, employee.password)
- If no match → 401 "Invalid email or password"
- Sign JWT: jwt.sign({ id: employee._id, role: employee.role, name: employee.name }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN })
- Return: {
    success: true,
    token,
    employee: { id, name, email, role, permissions, active, joined }
  }

GET /me (requires protect middleware)
- Return { success: true, data: req.user }

POST /change-password (requires protect middleware)
- Body: { currentPassword, newPassword }
- Find employee by req.user._id WITH .select('+password')
- Verify currentPassword with bcrypt.compare
- If wrong → 400 "Current password is incorrect"
- newPassword must be at least 8 characters → 400 "New password must be at least 8 characters"
- Hash newPassword and save
- Return { success: true, message: "Password updated successfully" }

═══ UPDATE server.js ═══
1. Import and call seedAdmin after connectDB:
   await connectDB();
   await seedAdmin();

2. Mount auth router:
   import authRouter from './src/routes/auth.js';
   app.use('/api/auth', authRouter);

3. NOW ENABLE PROTECT ON ALL ROUTES:
   The protect middleware was a stub in Phases 2-8. Now that it is real,
   test that all existing routes still work by sending Authorization: Bearer <token> header.

Provide complete code. After this phase, test the full flow:
1. POST /api/auth/login with admin credentials
2. Copy the token
3. GET /api/customers with Authorization: Bearer <token>
4. GET /api/customers without token → should get 401
```

---

## ═══════════════════════════════════════
## PHASE 10 — Frontend Integration
## ═══════════════════════════════════════

**What this phase builds:**  
Connects the React frontend to this Express API. Only ONE file changes in the frontend: `src/context/travel-context.tsx`. All other UI files remain untouched.

**Before starting Phase 10:**
- Confirm the backend is deployed to Render
- Confirm MongoDB Atlas is connected
- Copy your Render backend URL (e.g. `https://wanderdunes-backend.onrender.com`)
- In the frontend project, add to `.env`: `VITE_API_URL=https://wanderdunes-backend.onrender.com/api`

---

### PROMPT — PHASE 10

```
You are a senior React/TypeScript engineer.

CONTEXT:
Project: Wanderdunes Travels Management System
Frontend: TanStack Start, React 19, TypeScript 5.8, Tailwind CSS, shadcn/ui
State management: src/context/travel-context.tsx — a React Context that all UI pages read via the useTravel() hook.
Backend: Express + MongoDB REST API running at the URL in VITE_API_URL environment variable.

The backend is fully built and running. All endpoints are documented and working.

CURRENT STATE of travel-context.tsx:
- Uses browser localStorage to persist all data
- Exports useTravel() hook with state arrays and action functions
- All 20+ UI components call useTravel() and must continue to work without any changes

TASK: Update ONLY src/context/travel-context.tsx to fetch data from the backend API.
Do NOT change any other file. All existing hook signatures must remain identical.

═══ STEP 1: Add API utility at the top of the file ═══

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api';

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const token = localStorage.getItem('wdt_auth_token');
  const res = await fetch(`${API_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    ...options
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error((err as { message: string }).message ?? 'API request failed');
  }
  return res.json() as Promise<T>;
}

═══ STEP 2: Add auth state ═══

Add these to the context:
- currentEmployee: Employee | null
- isAuthenticated: boolean
- isLoading: boolean (true while fetching initial data)
- login(email: string, password: string): Promise<void>
- logout(): void

login():
  const result = await apiFetch<{ token: string; employee: Employee }>('/auth/login', {
    method: 'POST', body: JSON.stringify({ email, password })
  });
  localStorage.setItem('wdt_auth_token', result.token);
  setCurrentEmployee(result.employee);
  setIsAuthenticated(true);

logout():
  localStorage.removeItem('wdt_auth_token');
  setCurrentEmployee(null);
  setIsAuthenticated(false);
  setBookings([]); setCustomers([]); // reset all state

═══ STEP 3: Load all data on mount ═══

useEffect(() => {
  const token = localStorage.getItem('wdt_auth_token');
  if (!token) { setIsLoading(false); return; }
  
  setIsLoading(true);
  Promise.all([
    apiFetch<{ data: Customer[] }>('/customers?limit=500').then(r => setCustomers(r.data)),
    apiFetch<{ data: Supplier[] }>('/suppliers?limit=500').then(r => setSuppliers(r.data)),
    apiFetch<{ data: Booking[] }>('/bookings?limit=500').then(r => setBookings(r.data)),
    apiFetch<{ data: Quotation[] }>('/quotations?limit=500').then(r => setQuotations(r.data)),
    apiFetch<{ data: Invoice[] }>('/invoices?limit=500').then(r => setInvoices(r.data)),
    apiFetch<{ data: Payment[] }>('/payments?limit=500').then(r => setPayments(r.data)),
    apiFetch<{ data: Application[] }>('/applications?limit=500').then(r => setApplications(r.data)),
    apiFetch<{ data: Expense[] }>('/expenses?limit=500').then(r => setExpenses(r.data)),
    apiFetch<{ data: Employee[] }>('/employees').then(r => setEmployees(r.data)),
    apiFetch<{ success: boolean; data: Employee }>('/auth/me').then(r => setCurrentEmployee(r.data)),
  ])
  .catch(err => {
    console.error('Failed to load data:', err);
    localStorage.removeItem('wdt_auth_token');
    toast.error('Session expired. Please log in again.');
  })
  .finally(() => setIsLoading(false));
}, []);

═══ STEP 4: Replace every action function ═══
Pattern for CREATE:
  const addCustomer = async (data: Omit<Customer,'id'|'createdAt'>) => {
    const res = await apiFetch<{ data: Customer }>('/customers', { method: 'POST', body: JSON.stringify(data) });
    setCustomers(prev => [res.data, ...prev]);
    return res.data;
  };

Pattern for UPDATE:
  const updateCustomer = async (id: string, data: Partial<Customer>) => {
    const res = await apiFetch<{ data: Customer }>(`/customers/${id}`, { method: 'PUT', body: JSON.stringify(data) });
    setCustomers(prev => prev.map(c => c.id === id ? res.data : c));
  };

Pattern for DELETE:
  const deleteCustomer = async (id: string) => {
    await apiFetch(`/customers/${id}`, { method: 'DELETE' });
    setCustomers(prev => prev.filter(c => c.id !== id));
  };

Apply this exact pattern for ALL entities:
Customers, Suppliers, Bookings, Quotations, Invoices, Payments, Applications, Expenses, Employees.

Special actions:
- recordPayment(invoiceId, paymentData):
    POST /invoices/:invoiceId/payment
    Update both payments state (prepend new payment) and invoices state (replace updated invoice)
    
- advanceBookingStage(bookingId, stage, note):
    PATCH /bookings/:id/stage
    Update bookings state with returned booking

- convertQuotationToBooking(quotationId, data):
    POST /quotations/:id/convert
    Update quotations state AND bookings state with returned records

- updateChecklistItem(applicationId, itemId, data):
    PATCH /applications/:id/checklist/:itemId
    Update applications state

═══ STEP 5: Add login screen ═══
In the context provider's render:
  if (isLoading) return <div className="flex items-center justify-center min-h-screen"><LoadingSpinner /></div>
  if (!isAuthenticated) return <LoginPage onLogin={login} />

Create a simple LoginPage component (can be in the same file):
- Centered card with Wanderdunes logo/name
- Email and password inputs
- Submit button
- Shows error message if login fails
- Calls onLogin(email, password) on submit

═══ STEP 6: Remove all localStorage data code ═══
Remove:
- The versioned localStorage loading logic
- The seedInitialData() function
- All localStorage.setItem calls for data
- Keep only: localStorage.getItem/setItem for 'wdt_auth_token'

═══ STEP 7: Keep all existing derived computations ═══
The context likely has computed values like:
- getCustomerById(id)
- getBookingsByCustomer(customerId)
- getInvoicesByBooking(bookingId)
Keep all these helper functions — they just operate on the state arrays now populated from the API.

Provide the complete updated travel-context.tsx. Ensure all TypeScript types remain correct.
After completing, test by:
1. Opening the frontend — should show login screen
2. Logging in with admin@wanderdunes.com / Admin@123
3. Verifying all pages load data from the API
```

---

---

# SECTION 3 — DEPLOYMENT CHECKLIST

## MongoDB Atlas Setup
- [ ] Create free account at [mongodb.com/atlas](https://www.mongodb.com/atlas)
- [ ] Create project: "wanderdunes"
- [ ] Create M0 Free Cluster — name: `WanderdunesCluster` — region: Mumbai (ap-south-1)
- [ ] Security → Database Access: Create user `wdt_user` with strong password
- [ ] Security → Network Access: Add `0.0.0.0/0` (allow from anywhere)
- [ ] Get connection string (looks like: `mongodb+srv://wdt_user:<password>@wanderdunes...`)
- [ ] Test connection string in `.env`

## Render Deployment
- [ ] Push `travel-backend/` to GitHub as a new repo: `wanderdunes-backend`
- [ ] Go to [render.com](https://render.com) → New Web Service
- [ ] Connect GitHub repo `wanderdunes-backend`
- [ ] Settings: Environment = Node, Build = `npm install`, Start = `node server.js`
- [ ] Select Plan: Free
- [ ] Add all environment variables from `.env.example`
- [ ] Deploy → copy the URL (e.g. `https://wanderdunes-backend.onrender.com`)
- [ ] Test: `curl https://wanderdunes-backend.onrender.com/api/health`

## Prevent Cold Starts (Free)
- [ ] Go to [uptimerobot.com](https://uptimerobot.com) → Create free account
- [ ] Add HTTP monitor → URL: `https://wanderdunes-backend.onrender.com/api/health`
- [ ] Set interval: 5 minutes
- [ ] This keeps Render's free server warm 24/7

## Frontend Connection
- [ ] In `wander-dunes-travel-desk/`, add to `.env`:  
      `VITE_API_URL=https://wanderdunes-backend.onrender.com/api`
- [ ] Update `src/context/travel-context.tsx` (Phase 10)
- [ ] Push to GitHub → Vercel auto-deploys
- [ ] Test full login flow on live URL

## Post-Deployment
- [ ] Log in with `admin@wanderdunes.com` / `Admin@123`
- [ ] **Change admin password immediately** via `/api/auth/change-password`
- [ ] Create employee accounts for each team member
- [ ] Import existing data or start fresh

---

# SECTION 4 — UPGRADE PATH

When the client's business grows and they need more capacity:

| Component | Free | Paid | Monthly Cost |
|:---|:---|:---|:---|
| Render API Server | Sleeps after 15 min | Render Starter (dedicated) | $7 |
| MongoDB Atlas | M0 — 512 MB shared | M10 — 2 GB dedicated, daily backups | ~$57 |
| Vercel Frontend | Hobby (free) | Pro (team collaboration) | $20 |
| **Total** | **$0** | **~$84** | 1-click upgrade |

**Zero migration cost** — same codebase, same data, just upgraded instance size.
