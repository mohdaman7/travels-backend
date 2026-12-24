import express from 'express';
import { protect } from '../middleware/auth.js';
import Invoice from '../models/Invoice.js';
import Payment from '../models/Payment.js';
import Booking from '../models/Booking.js';
import {
  generateInvoiceRef,
  generateReceiptRef,
} from '../utils/generateRef.js';
import {
  recalculateInvoicePaid,
  deriveInvoiceStatus,
} from '../utils/financials.js';

const router = express.Router();
router.use(protect);

// GET /api/invoices
router.get('/', async (req, res) => {
  const {
    customerId,
    bookingId,
    status,
    dateFrom,
    dateTo,
    page = 1,
    limit = 50,
  } = req.query;

  const query = {};
  if (customerId) query.customerId = customerId;
  if (bookingId) query.bookingId = bookingId;
  if (status) query.status = status;

  if (dateFrom || dateTo) {
    query.date = {};
    if (dateFrom) query.date.$gte = new Date(dateFrom);
    if (dateTo) query.date.$lte = new Date(dateTo);
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Number(limit) || 50);

  const [count, invoices] = await Promise.all([
    Invoice.countDocuments(query),
    Invoice.find(query)
      .populate('customerId', 'name phone')
      .populate('bookingId', 'reference service')
      .sort({ date: -1, createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
  ]);

  const now = new Date();
  let totalAmount = 0;
  let totalPaid = 0;

  for (const inv of invoices) {
    if (
      (inv.status === 'Issued' ||
        inv.status === 'Partially Paid' ||
        inv.status === 'Due') &&
      inv.dueDate &&
      new Date(inv.dueDate) < now
    ) {
      inv.status = 'Overdue';
      await inv.save();
    }
    if (inv.status !== 'Cancelled') {
      totalAmount += inv.amount || 0;
      totalPaid += inv.paid || 0;
    }
  }

  res.json({
    success: true,
    count,
    page: pageNum,
    limit: limitNum,
    summary: {
      totalAmount,
      totalPaid,
      totalOutstanding: totalAmount - totalPaid,
    },
    data: invoices,
  });
});

// POST /api/invoices
router.post('/', async (req, res) => {
  const { customerId, bookingId, amount, dueDate } = req.body;
  if (!customerId || amount === undefined || !dueDate) {
    return res.status(400).json({
      success: false,
      message: 'customerId, amount and dueDate are required',
    });
  }

  const reference = await generateInvoiceRef(req.body.reference);
  const { date, service, description, serviceCharge, items, notes, status } = req.body;
  const cleanBookingId = bookingId || undefined;
  const initialStatus = ['Draft', 'Issued', 'Due'].includes(status)
    ? status
    : 'Issued';

  const invoice = await Invoice.create({
    reference,
    customerId,
    bookingId: cleanBookingId,
    date,
    dueDate,
    service,
    description,
    serviceCharge: serviceCharge !== undefined ? Number(serviceCharge) : 0,
    items,
    amount,
    notes,
    paid: 0,
    status: initialStatus,
    issuedAt: initialStatus === 'Draft' ? undefined : new Date(),
  });

  // Advance linked booking stage to invoiced if bookingId is present
  if (cleanBookingId) {
    await Booking.findByIdAndUpdate(cleanBookingId, {
      stage: 'invoiced',
      $push: {
        activityLog: {
          action: `Invoice ${reference} issued`,
          agent: req.user?.name || 'System',
          date: new Date(),
        },
      },
    });
  }

  res.status(201).json({ success: true, data: invoice });
});

// GET /api/invoices/:id
router.get('/:id', async (req, res) => {
  const invoice = await Invoice.findById(req.params.id)
    .populate('customerId')
    .populate('bookingId');

  if (!invoice) {
    return res
      .status(404)
      .json({ success: false, message: 'Invoice not found' });
  }

  const payments = await Payment.find({ invoiceId: invoice._id }).sort({
    date: -1,
  });

  const invObj = invoice.toJSON();
  res.json({
    success: true,
    data: {
      ...invObj,
      payments,
      balance: invoice.amount - invoice.paid,
    },
  });
});

// PUT /api/invoices/:id
router.put('/:id', async (req, res) => {
  const invoice = await Invoice.findById(req.params.id);
  if (!invoice) {
    return res
      .status(404)
      .json({ success: false, message: 'Invoice not found' });
  }

  if (invoice.status === 'Cancelled') {
    return res
      .status(400)
      .json({ success: false, message: 'Cannot edit a cancelled invoice' });
  }

  if (
    invoice.status === 'Paid' &&
    req.body.amount !== undefined &&
    Number(req.body.amount) !== invoice.amount
  ) {
    return res.status(400).json({
      success: false,
      message: 'Cannot change amount of a paid invoice',
    });
  }

  const allowed = [
    'bookingId',
    'dueDate',
    'service',
    'description',
    'serviceCharge',
    'items',
    'amount',
    'paid',
    'notes',
  ];
  for (const field of allowed) {
    if (req.body[field] !== undefined) {
      if (field === 'bookingId' && !req.body[field]) {
        invoice.bookingId = undefined;
      } else if (field === 'paid') {
        invoice.paid = Math.max(0, Number(req.body.paid) || 0);
      } else {
        invoice[field] = req.body[field];
      }
    }
  }

  if (invoice.amount < invoice.paid) {
    return res.status(400).json({
      success: false,
      message: `Invoice amount cannot be less than already paid amount (₹${invoice.paid})`,
    });
  }

  const validStatuses = [
    'Draft',
    'Issued',
    'Partially Paid',
    'Paid',
    'Due',
    'Overdue',
    'Cancelled',
  ];
  if (req.body.status && validStatuses.includes(req.body.status)) {
    invoice.status = req.body.status;
  } else {
    invoice.status = deriveInvoiceStatus(invoice);
  }

  await invoice.save();
  res.json({ success: true, data: invoice });
});

// DELETE /api/invoices/:id
router.delete('/:id', async (req, res) => {
  const invoice = await Invoice.findByIdAndDelete(req.params.id);
  if (!invoice) {
    return res
      .status(404)
      .json({ success: false, message: 'Invoice not found' });
  }
  res.json({ success: true, data: invoice, message: 'Invoice removed' });
});

// POST /api/invoices/:id/payment  (Atomic Payment + Auto Receipt)
router.post('/:id/payment', async (req, res) => {
  const {
    amount,
    method,
    date,
    reference: customRef,
    depositAccount,
    note,
    items,
    recordedBy,
  } = req.body;

  const invoice = await Invoice.findById(req.params.id);
  if (!invoice) {
    return res
      .status(404)
      .json({ success: false, message: 'Invoice not found' });
  }

  if (invoice.status === 'Cancelled' || invoice.status === 'Paid') {
    return res.status(400).json({
      success: false,
      message: 'Cannot record payment on a cancelled or fully paid invoice',
    });
  }

  const payAmount = Number(amount);
  if (!payAmount || payAmount <= 0) {
    return res.status(400).json({
      success: false,
      message: 'Payment amount must be a positive number',
    });
  }

  const outstanding = Math.round((invoice.amount - invoice.paid) * 100) / 100;
  if (payAmount > outstanding) {
    return res.status(400).json({
      success: false,
      message: `Payment amount exceeds outstanding balance of ₹${outstanding}`,
    });
  }

  if (!method) {
    return res
      .status(400)
      .json({ success: false, message: 'Payment method is required' });
  }

  const reference = await generateReceiptRef(customRef);

  const paymentItems =
    Array.isArray(items) && items.length > 0
      ? items
      : Array.isArray(invoice.items) && invoice.items.length > 0
        ? invoice.items.map((it) => ({
            description: it.description,
            passengerName: it.passengerName,
            service: it.service,
            pnr: it.pnr,
            quantity: it.quantity,
            rate: it.rate,
            amount: it.amount,
          }))
        : undefined;

  const payment = await Payment.create({
    reference,
    invoiceId: invoice._id,
    customerId: invoice.customerId,
    bookingId: invoice.bookingId || undefined,
    date: date ? new Date(date) : new Date(),
    method,
    depositAccount,
    amount: payAmount,
    direction: 'Received',
    note: note || '',
    items: paymentItems,
    receiptStatus: 'Generated',
    recordedBy: recordedBy || req.user?.name || 'System',
  });

  // Rule 1: Always recalculate from actual Payment records
  invoice.paid = await recalculateInvoicePaid(invoice._id);
  invoice.status = deriveInvoiceStatus(invoice);
  await invoice.save();

  // Sync booking.received
  if (invoice.bookingId) {
    await Booking.findByIdAndUpdate(invoice.bookingId, {
      $inc: { received: payAmount },
    });
  }

  res.status(201).json({
    success: true,
    data: payment,
    payment,
    invoice,
  });
});

export default router;
