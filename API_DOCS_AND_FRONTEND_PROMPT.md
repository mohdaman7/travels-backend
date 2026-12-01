# Wanderdunes Travels — Complete API Documentation & Frontend Integration Prompt

> **Backend Stack:** Node.js (ESM) · Express.js · MongoDB (Mongoose) · JWT Auth  
> **Base URL (Local):** `http://localhost:5000/api`  
> **Base URL (Production - Render):** `https://<your-render-service>.onrender.com/api`  
> **Connected Frontend (Vercel):** `https://wander-dunes-travel-desk.vercel.app`

---

## 1. Authentication & Headers

All endpoints except `GET /api/health` and `POST /api/auth/login` require:

```http
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json
```

### Error Response Format
```json
{
  "success": false,
  "message": "Human-readable error message"
}
```
Common HTTP status codes:
- `400` — Missing required fields, validation error, or invalid business state
- `401` — Missing, invalid, or expired JWT token
- `403` — Deactivated account or insufficient role/module permissions
- `404` — Resource not found
- `409` — Duplicate unique field (e.g., email already exists)

---

## 2. Complete Endpoint Reference

### Health Check
| Method | Endpoint | Auth | Response |
|:---|:---|:---|:---|
| `GET` | `/api/health` | Public | `{ success: true, status: "ok", timestamp, environment }` |

---

### Auth (`/api/auth`)
| Method | Endpoint | Auth | Body / Query | Response |
|:---|:---|:---|:---|:---|
| `POST` | `/api/auth/login` | Public | `{ email, password }` | `{ success, token, employee: { id, name, email, role, permissions, active, joined } }` |
| `GET` | `/api/auth/me` | Bearer | — | `{ success, data: Employee }` |
| `POST` | `/api/auth/change-password` | Bearer | `{ currentPassword, newPassword }` (min 8 chars) | `{ success, message }` |

---

### Customers (`/api/customers`)
| Method | Endpoint | Query / Body | Response |
|:---|:---|:---|:---|
| `GET` | `/api/customers` | Query: `search`, `city`, `page=1`, `limit=50` | `{ success, count, page, limit, data: Customer[] }` |
| `POST` | `/api/customers` | Body: `{ name*, phone*, email*, city*, address?, notes? }` | `201` `{ success, data: Customer }` |
| `GET` | `/api/customers/:id` | — | `{ success, data: Customer }` |
| `PUT` | `/api/customers/:id` | Body: `{ name?, phone?, email?, city?, address?, notes? }` | `{ success, data: Customer }` |
| `DELETE` | `/api/customers/:id` | — | `{ success, message: "Customer removed" }` |
| `POST` | `/api/customers/:id/communication` | Body: `{ type*, notes*, agent? }` (`Call\|WhatsApp\|Email\|Meeting\|Note`) | `{ success, data: Customer }` |

---

### Suppliers (`/api/suppliers`)
| Method | Endpoint | Query / Body | Response |
|:---|:---|:---|:---|
| `GET` | `/api/suppliers` | Query: `search`, `category`, `active`, `page=1`, `limit=50` | `{ success, count, page, limit, data: Supplier[] }` |
| `POST` | `/api/suppliers` | Body: `{ name*, phone*, email*, category*, contact?, city?, active?, serviceCategories? }` | `201` `{ success, data: Supplier }` |
| `GET` | `/api/suppliers/:id` | — | `{ success, data: Supplier }` |
| `PUT` | `/api/suppliers/:id` | Body: `{ name?, category?, contact?, phone?, email?, city?, active?, serviceCategories? }` | `{ success, data: Supplier }` |
| `DELETE` | `/api/suppliers/:id` | — | `{ success, message: "Supplier removed" }` |

---

### Bookings (`/api/bookings`)
- Reference format: `BK-WDT-YYYY-NNN` (auto-generated)
- `service` enum: `"Air" | "Bus" | "Train" | "Hotel" | "Holiday Package" | "Tour Package"`
- `stage` enum: `"enquiry" | "supplier_comparison" | "quotation" | "confirmation" | "invoiced" | "travel_document" | "completed"`
- `status` enum: `"Inquiry" | "Quotation Sent" | "Confirmed" | "Document Issued" | "Completed" | "Cancelled"`

| Method | Endpoint | Query / Body | Response |
|:---|:---|:---|:---|
| `GET` | `/api/bookings` | Query: `customerId`, `supplierId`, `status`, `stage`, `service`, `dateFrom`, `dateTo`, `page=1`, `limit=50` | `{ success, count, page, limit, data: Booking[] }` *(populates `customerId`, `supplierId`)* |
| `POST` | `/api/bookings` | Body: `{ customerId*, service*, supplierId?, travelDate?, origin?, destination?, description?, supplierReference?, cost?, price?, notes?, passengers? }` | `201` `{ success, data: Booking }` |
| `GET` | `/api/bookings/:id` | — | `{ success, data: Booking }` *(includes `margin` virtual)* |
| `PUT` | `/api/bookings/:id` | Body: general booking fields (not `stage`) | `{ success, data: Booking }` |
| `PATCH` | `/api/bookings/:id/stage` | Body: `{ stage*, note? }` (auto-updates `status` + appends `activityLog`) | `{ success, data: Booking }` |
| `POST` | `/api/bookings/:id/supplier-option` | Body: `{ supplierId?, supplierName?, price* (>0), baggage?, hotelCategory?, cancellationConditions?, validity?, serviceDetails? }` | `{ success, data: Booking }` |
| `PATCH` | `/api/bookings/:id/select-supplier` | Body: `{ optionId* }` (sets `selected: true`, updates `cost` & `supplierId`) | `{ success, data: Booking }` |
| `POST` | `/api/bookings/:id/passenger` | Body: `{ name*, type?, phone?, passportNumber?, seatPreference? }` | `{ success, data: Booking }` |
| `DELETE` | `/api/bookings/:id` | Soft delete → sets `status: "Cancelled"` | `{ success, data: Booking }` |

---

### Quotations (`/api/quotations`)
- Reference format: `QT-WDT-YYYY-NNN` (auto-generated)
- `status` enum: `"Draft" | "Sent" | "Accepted" | "Rejected" | "Expired"`

| Method | Endpoint | Query / Body | Response |
|:---|:---|:---|:---|
| `GET` | `/api/quotations` | Query: `customerId`, `status`, `dateFrom`, `dateTo`, `search`, `page=1`, `limit=50` | `{ success, count, page, limit, data: Quotation[] }` |
| `POST` | `/api/quotations` | Body: `{ customerId*, service*, amount*, validUntil*, date?, description?, items?, status?, notes?, terms?, preparedBy? }` | `201` `{ success, data: Quotation }` |
| `GET` | `/api/quotations/:id` | — | `{ success, data: Quotation }` |
| `PUT` | `/api/quotations/:id` | Body: allowed fields (blocked if `status === "Accepted"`) | `{ success, data: Quotation }` |
| `POST` | `/api/quotations/:id/convert` | Body: `{ travelDate?, origin?, destination?, supplierId? }` | `201` `{ success, booking: Booking, quotation: Quotation }` |
| `DELETE` | `/api/quotations/:id` | Only allowed when `status === "Draft"` | `{ success, message: "Quotation removed" }` |

---

### Invoices (`/api/invoices`)
- Reference format: `INV-WDT-YYYY-NNN` (auto-generated)
- `status` enum: `"Draft" | "Issued" | "Partially Paid" | "Paid" | "Overdue" | "Cancelled"` (always server-derived)

| Method | Endpoint | Query / Body | Response |
|:---|:---|:---|:---|
| `GET` | `/api/invoices` | Query: `customerId`, `bookingId`, `status`, `dateFrom`, `dateTo`, `page=1`, `limit=50` | `{ success, count, page, limit, summary: { totalAmount, totalPaid, totalOutstanding }, data: Invoice[] }` |
| `POST` | `/api/invoices` | Body: `{ customerId*, bookingId*, amount*, dueDate*, date?, service?, description?, items?, notes? }` | `201` `{ success, data: Invoice }` *(auto-advances booking stage to `invoiced`)* |
| `GET` | `/api/invoices/:id` | — | `{ success, data: { ...Invoice, payments: Payment[], balance } }` |
| `PUT` | `/api/invoices/:id` | Body: `{ dueDate?, service?, description?, items?, amount?, notes?, status?: "Cancelled" }` | `{ success, data: Invoice }` |
| `POST` | `/api/invoices/:id/payment` | Body: `{ amount* (>0), method*, date?, note?, recordedBy? }` | `201` `{ success, payment: Payment, invoice: Invoice }` *(auto-generates `RCP-WDT-YYYY-NNN`)* |

---

### Payments & Receipts (`/api/payments`)
- Reference format: `RCP-WDT-YYYY-NNN` (auto-generated via `POST /api/invoices/:id/payment`)
- `method` enum: `"Cash" | "UPI" | "Bank Transfer" | "Card" | "Other"`

| Method | Endpoint | Query / Body | Response |
|:---|:---|:---|:---|
| `GET` | `/api/payments` | Query: `customerId`, `invoiceId`, `bookingId`, `direction`, `dateFrom`, `dateTo`, `page=1`, `limit=50` | `{ success, count, page, limit, totalAmount, data: Payment[] }` |
| `GET` | `/api/payments/:id` | — | `{ success, data: Payment }` |
| `PATCH` | `/api/payments/:id/void` | — | `{ success, payment: Payment, invoice: Invoice }` *(recalculates `invoice.paid` & `status`)* |

---

### Visa & Passport Applications (`/api/applications`)
- Reference format: `APP-WDT-YYYY-NNN` (auto-generated)
- `kind` enum: `"Visa" | "Passport"`

| Method | Endpoint | Query / Body | Response |
|:---|:---|:---|:---|
| `GET` | `/api/applications` | Query: `customerId`, `kind`, `status`, `dateFrom`, `dateTo`, `page=1`, `limit=50` | `{ success, count, page, limit, summary: { totalFees, totalCollected, totalOutstanding }, data: Application[] }` |
| `POST` | `/api/applications` | Body: `{ customerId*, kind*, applicationType*, fee*, destination?, due?, expectedCompletion?, travelDate?, passportNumber?, trackingNumber?, notes? }` | `201` `{ success, data: Application }` *(auto-populates `checklistItems`)* |
| `GET` | `/api/applications/:id` | — | `{ success, data: Application }` |
| `PUT` | `/api/applications/:id` | Body: allowed application fields | `{ success, data: Application }` |
| `PATCH` | `/api/applications/:id/checklist/:itemId` | Body: `{ status?, notes? }` (`Pending\|Received\|Verified\|Rejected`) | `{ success, data: Application }` |
| `POST` | `/api/applications/:id/payment` | Body: `{ amount* (>0) }` | `{ success, data: Application }` |

---

### Expenses (`/api/expenses`)
| Method | Endpoint | Query / Body | Response |
|:---|:---|:---|:---|
| `GET` | `/api/expenses` | Query: `category`, `method`, `dateFrom`, `dateTo`, `page=1`, `limit=50` | `{ success, count, page, limit, summary: { totalAmount, byCategory }, data: Expense[] }` |
| `POST` | `/api/expenses` | Body: `{ category*, description*, date*, amount*, method*, reference?, attachments?, recordedBy? }` | `201` `{ success, data: Expense }` |
| `PUT` | `/api/expenses/:id` | Body: allowed expense fields | `{ success, data: Expense }` |
| `DELETE` | `/api/expenses/:id` | — | `{ success, message: "Expense removed" }` |

---

### Employees (`/api/employees`)
| Method | Endpoint | Query / Body | Response |
|:---|:---|:---|:---|
| `GET` | `/api/employees` | — | `{ success, count, data: Employee[] }` *(password excluded)* |
| `POST` | `/api/employees` | Body: `{ name*, email*, phone*, role*, password*, department?, permissions? }` | `201` `{ success, data: Employee }` |
| `GET` | `/api/employees/:id` | — | `{ success, data: Employee }` |
| `PUT` | `/api/employees/:id` | Body: `{ name?, email?, phone?, role?, active?, department?, joined?, password? }` | `{ success, data: Employee }` |
| `PATCH` | `/api/employees/:id/permissions` | Body: `{ permissions: [{ module, access }] }` | `{ success, data: Employee }` |
| `PATCH` | `/api/employees/:id/toggle-active` | — | `{ success, data: Employee }` |

---

### Settings (`/api/settings`)
| Method | Endpoint | Query / Body | Response |
|:---|:---|:---|:---|
| `GET` | `/api/settings` | — | `{ success, data: Settings }` |
| `PUT` | `/api/settings` | Body: `{ agencyName?, agencyAddress?, agencyPhone?, agencyEmail?, agencyGST?, agencyLogo?, currency?, invoicePrefix?, bookingPrefix?, quotationPrefix?, receiptPrefix?, applicationPrefix?, invoiceFooter?, termsAndConditions? }` | `{ success, data: Settings }` |

---

### Reports (`/api/reports`)
| Method | Endpoint | Query | Response |
|:---|:---|:---|:---|
| `GET` | `/api/reports/summary` | `period` (`today\|week\|month\|year\|custom`), `dateFrom`, `dateTo` | `{ success, data: { bookingCounts, revenueStats, receivedPayments, supplierPayments, expenses, operatingProfit, overdueInvoices, pendingQuotations, pendingApplications, bookingsByService, revenueByMonth } }` |
| `GET` | `/api/reports/bookings` | `service`, `status`, `customerId`, `supplierId`, `dateFrom`, `dateTo`, `page=1`, `limit=50` | `{ success, count, page, limit, summary: { totalRevenue, totalCost, totalMargin }, data: Booking[] }` |
| `GET` | `/api/reports/financials` | `dateFrom`, `dateTo` | `{ success, data: { invoicesSummary, paymentsByMethod, expensesByCategory, topCustomers, customerReceivables, supplierPayables } }` |
| `GET` | `/api/reports/export` | `type*` (`bookings\|invoices\|payments\|expenses\|applications`), `dateFrom`, `dateTo` | `text/csv` attachment |

---

## 3. Copy-Paste Prompt for Your Frontend AI IDE (Phase 10)

> Open `wander-dunes-travel-desk` in your AI IDE, add `VITE_API_URL=https://<your-render-service>.onrender.com/api` to `.env` (and Vercel Environment Variables), and paste this prompt:

```text
You are a senior React/TypeScript engineer.

CONTEXT:
I am connecting the "Wanderdunes Travels Management System" frontend (TanStack Start, React 19, TypeScript, Tailwind CSS, shadcn/ui) to its live Express + MongoDB REST API.
All UI components read and mutate data through `useTravel()` in `src/context/travel-context.tsx`.

TASK:
Update ONLY `src/context/travel-context.tsx` (and add a clean Login UI if not already present) to replace all `localStorage` data persistence with real API calls to `import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api'`.
Keep every existing `useTravel()` return signature and helper function intact so zero UI components break.

CRITICAL INTEGRATION RULES (DO NOT SKIP):
1. AUTHENTICATION:
   - Store JWT in `localStorage` under key `wdt_auth_token`.
   - Attach `Authorization: Bearer <token>` on every request.
   - If any request returns 401, clear `wdt_auth_token`, reset state, and show the Login screen.
   - Expose `currentEmployee`, `isAuthenticated`, `isLoading`, `login(email, password)`, and `logout()`.
   - `POST /api/auth/login` returns `{ success, token, employee }`.
   - `GET /api/auth/me` returns `{ success, data: employee }`.

2. POPULATED REFERENCE NORMALIZATION (CRITICAL):
   - On `GET` list endpoints (`/bookings`, `/quotations`, `/invoices`, `/payments`, `/applications`), MongoDB populates fields like `customerId`, `supplierId`, `bookingId`, and `invoiceId` as objects (e.g. `{ id: "...", name: "..." }`), whereas `POST`/`PUT` return them as string IDs.
   - Write a small helper:
     `const extractId = (val: unknown): string => (val && typeof val === 'object' && 'id' in val ? String((val as { id: string }).id) : String(val ?? ''));`
   - Normalize `customerId`, `supplierId`, `bookingId`, and `invoiceId` with `extractId(...)` when loading or updating state so existing frontend lookups like `getCustomerById(booking.customerId)` work 100% identically.

3. SUBDOCUMENT ID NORMALIZATION:
   - Mongoose subdocuments (`supplierOptions`, `checklistItems`, `passengers`, `activityLog`, `activityHistory`) have `id` (and `_id`). Ensure `id` is always a string (`item.id ?? item._id`).

4. ENDPOINTS TO WIRE:
   - Initial load (when token exists): `Promise.all` for:
     - `GET /customers?limit=500`
     - `GET /suppliers?limit=500`
     - `GET /bookings?limit=500`
     - `GET /quotations?limit=500`
     - `GET /invoices?limit=500`
     - `GET /payments?limit=500`
     - `GET /applications?limit=500`
     - `GET /expenses?limit=500`
     - `GET /employees`
     - `GET /auth/me`
   - Standard CRUD:
     - Customers: `POST /customers`, `PUT /customers/:id`, `DELETE /customers/:id`, `POST /customers/:id/communication`
     - Suppliers: `POST /suppliers`, `PUT /suppliers/:id`, `DELETE /suppliers/:id`
     - Bookings: `POST /bookings`, `PUT /bookings/:id`, `DELETE /bookings/:id` (soft-cancels: update state with returned booking, do not remove), `PATCH /bookings/:id/stage`, `POST /bookings/:id/supplier-option`, `PATCH /bookings/:id/select-supplier`, `POST /bookings/:id/passenger`
     - Quotations: `POST /quotations`, `PUT /quotations/:id`, `DELETE /quotations/:id`, `POST /quotations/:id/convert` (updates both `quotations` and `bookings` state)
     - Invoices: `POST /invoices`, `PUT /invoices/:id`, `POST /invoices/:id/payment` (returns `{ payment, invoice }` — update both `payments` and `invoices` state; also refresh or update `bookings.received`)
     - Payments: `PATCH /payments/:id/void` (returns `{ payment, invoice }` — update both `payments` and `invoices` state)
     - Applications: `POST /applications`, `PUT /applications/:id`, `PATCH /applications/:id/checklist/:itemId`, `POST /applications/:id/payment`
     - Expenses: `POST /expenses`, `PUT /expenses/:id`, `DELETE /expenses/:id`
     - Employees: `POST /employees`, `PUT /employees/:id`, `PATCH /employees/:id/permissions`, `PATCH /employees/:id/toggle-active`

5. REMOVE ALL MOCK/SEED/LOCALSTORAGE DATA CODE:
   - Remove `seedInitialData()` and all `localStorage` data read/writes (keep only `wdt_auth_token`).
   - Show a loading spinner while `isLoading` is true, and show the Login form when `!isAuthenticated`.

Inspect `src/context/travel-context.tsx` first, map every existing function name and TypeScript type 1-to-1, and output the complete updated `src/context/travel-context.tsx`.
```
