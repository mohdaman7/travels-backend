import express from 'express';
import { protect } from '../middleware/auth.js';
import Customer from '../models/Customer.js';
import Supplier from '../models/Supplier.js';
import Booking from '../models/Booking.js';
import Quotation from '../models/Quotation.js';
import Invoice from '../models/Invoice.js';
import Payment from '../models/Payment.js';
import Application from '../models/Application.js';
import Expense from '../models/Expense.js';
import Employee from '../models/Employee.js';
import Settings from '../models/Settings.js';

const router = express.Router();
router.use(protect);

function normalizeLean(doc) {
  if (!doc || typeof doc !== 'object') return doc;
  if (Array.isArray(doc)) return doc.map(normalizeLean);

  const out = {};
  for (const [k, v] of Object.entries(doc)) {
    if (k === '__v' || k === 'password') continue;
    if (k === '_id') {
      out.id = v ? String(v) : v;
      continue;
    }
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      if (v._bsontype === 'ObjectId') {
        out[k] = String(v);
      } else {
        out[k] = normalizeLean(v);
      }
    } else {
      out[k] = v;
    }
  }
  return out;
}

function normalizeBooking(b) {
  const doc = normalizeLean(b);
  if (!doc.issuedDate && doc.bookingDate) {
    const d = new Date(doc.bookingDate);
    if (!Number.isNaN(d.getTime())) {
      doc.issuedDate = d.toISOString().split('T')[0];
    }
  }
  doc.margin = (doc.price || 0) - (doc.cost || 0);
  doc.serviceCharge =
    doc.status === 'Cancelled'
      ? 0
      : Math.max(0, Number(doc.price || 0) - Number(doc.cost || 0));
  return doc;
}

// GET /api/bootstrap
router.get('/', async (req, res) => {
  const limitNum = Math.min(5000, Math.max(1, Number(req.query.limit) || 2000));

  const [
    customers,
    suppliers,
    bookings,
    quotations,
    invoices,
    payments,
    applications,
    expenses,
    employees,
    settingsDoc,
  ] = await Promise.all([
    Customer.find().sort({ createdAt: -1 }).limit(limitNum).lean(),
    Supplier.find().sort({ createdAt: -1 }).limit(limitNum).lean(),
    Booking.find()
      .populate('customerId', 'name phone city')
      .populate('supplierId', 'name category')
      .sort({ bookingDate: -1, createdAt: -1 })
      .limit(limitNum)
      .lean(),
    Quotation.find()
      .populate('customerId', 'name phone email')
      .sort({ date: -1 })
      .limit(limitNum)
      .lean(),
    Invoice.find()
      .populate('customerId', 'name phone')
      .populate('bookingId', 'reference service')
      .sort({ date: -1, createdAt: -1 })
      .limit(limitNum)
      .lean(),
    Payment.find()
      .populate('customerId', 'name phone')
      .populate('invoiceId', 'reference amount status')
      .populate('bookingId', 'reference')
      .sort({ date: -1, createdAt: -1 })
      .limit(limitNum)
      .lean(),
    Application.find()
      .populate('customerId', 'name phone')
      .sort({ date: -1 })
      .limit(limitNum)
      .lean(),
    Expense.find().sort({ date: -1 }).limit(limitNum).lean(),
    Employee.find().sort({ createdAt: -1 }).lean(),
    Settings.findOne().lean(),
  ]);

  const settings = settingsDoc
    ? normalizeLean(settingsDoc)
    : (await Settings.create({})).toJSON();

  res.json({
    success: true,
    data: {
      customers: customers.map(normalizeLean),
      suppliers: suppliers.map(normalizeLean),
      bookings: bookings.map(normalizeBooking),
      quotations: quotations.map(normalizeLean),
      invoices: invoices.map(normalizeLean),
      payments: payments.map(normalizeLean),
      applications: applications.map(normalizeLean),
      expenses: expenses.map(normalizeLean),
      employees: employees.map(normalizeLean),
      settings,
      me: req.user?.toJSON ? req.user.toJSON() : normalizeLean(req.user),
    },
  });
});

export default router;
