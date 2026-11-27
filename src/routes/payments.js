import express from 'express';
import { protect } from '../middleware/auth.js';
import Payment from '../models/Payment.js';
import Invoice from '../models/Invoice.js';
import Booking from '../models/Booking.js';
import {
  recalculateInvoicePaid,
  deriveInvoiceStatus,
} from '../utils/financials.js';

const router = express.Router();
router.use(protect);

// GET /api/payments
router.get('/', async (req, res) => {
  const {
    customerId,
    invoiceId,
    bookingId,
    direction,
    dateFrom,
    dateTo,
    page = 1,
    limit = 50,
  } = req.query;

  const query = {};
  if (customerId) query.customerId = customerId;
  if (invoiceId) query.invoiceId = invoiceId;
  if (bookingId) query.bookingId = bookingId;
  if (direction) query.direction = direction;

  if (dateFrom || dateTo) {
    query.date = {};
    if (dateFrom) query.date.$gte = new Date(dateFrom);
    if (dateTo) query.date.$lte = new Date(dateTo);
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Number(limit) || 50);

  const [count, payments] = await Promise.all([
    Payment.countDocuments(query),
    Payment.find(query)
      .populate('customerId', 'name phone')
      .populate('invoiceId', 'reference amount status')
      .populate('bookingId', 'reference')
      .sort({ date: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
  ]);

  const totalAmount = payments
    .filter((p) => p.receiptStatus !== 'Void')
    .reduce((sum, p) => sum + (p.amount || 0), 0);

  res.json({
    success: true,
    count,
    page: pageNum,
    limit: limitNum,
    totalAmount,
    data: payments,
  });
});

// GET /api/payments/:id
router.get('/:id', async (req, res) => {
  const payment = await Payment.findById(req.params.id)
    .populate('customerId')
    .populate('invoiceId')
    .populate('bookingId');

  if (!payment) {
    return res
      .status(404)
      .json({ success: false, message: 'Payment not found' });
  }

  res.json({ success: true, data: payment });
});

// PATCH /api/payments/:id/void
router.patch('/:id/void', async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) {
    return res
      .status(404)
      .json({ success: false, message: 'Payment not found' });
  }

  if (payment.receiptStatus === 'Void') {
    return res
      .status(400)
      .json({ success: false, message: 'Receipt is already void' });
  }

  payment.receiptStatus = 'Void';
  await payment.save();

  // Recalculate invoice.paid and re-derive status
  const invoice = await Invoice.findById(payment.invoiceId);
  if (invoice) {
    invoice.paid = await recalculateInvoicePaid(invoice._id);
    invoice.status = deriveInvoiceStatus(invoice);
    await invoice.save();
  }

  // Adjust booking.received if applicable
  if (payment.bookingId && payment.direction === 'Received') {
    await Booking.findByIdAndUpdate(payment.bookingId, {
      $inc: { received: -payment.amount },
    });
  }

  res.json({
    success: true,
    payment,
    invoice,
  });
});

export default router;
