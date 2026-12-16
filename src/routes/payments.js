import express from 'express';
import { protect } from '../middleware/auth.js';
import Payment from '../models/Payment.js';
import Invoice from '../models/Invoice.js';
import Booking from '../models/Booking.js';
import { generateReceiptRef } from '../utils/generateRef.js';
import {
  recalculateInvoicePaid,
  deriveInvoiceStatus,
} from '../utils/financials.js';

const router = express.Router();
router.use(protect);

// POST /api/payments (standalone / on-account credit / supplier payments)
router.post('/', async (req, res) => {
  const {
    invoiceId,
    customerId,
    bookingId,
    date,
    method,
    depositAccount,
    amount,
    direction = 'Received',
    reference: customRef,
    note = '',
    recordedBy,
  } = req.body;

  const payAmount = Number(amount);
  if (!payAmount || payAmount <= 0) {
    return res.status(400).json({
      success: false,
      message: 'Payment amount must be a positive number',
    });
  }

  if (!method) {
    return res
      .status(400)
      .json({ success: false, message: 'Payment method is required' });
  }

  const reference =
    customRef && customRef.trim() ? customRef.trim() : await generateReceiptRef();

  const payment = await Payment.create({
    reference,
    invoiceId: invoiceId || undefined,
    customerId: customerId || undefined,
    bookingId: bookingId || undefined,
    date: date ? new Date(date) : new Date(),
    method,
    depositAccount,
    amount: payAmount,
    direction,
    note,
    receiptStatus: 'Generated',
    recordedBy: recordedBy || req.user?.name || 'System',
  });

  if (payment.invoiceId && payment.direction === 'Received') {
    const invoice = await Invoice.findById(payment.invoiceId);
    if (invoice) {
      invoice.paid = await recalculateInvoicePaid(invoice._id);
      invoice.status = deriveInvoiceStatus(invoice);
      await invoice.save();
    }
  }

  if (payment.bookingId && payment.direction === 'Received') {
    await Booking.findByIdAndUpdate(payment.bookingId, {
      $inc: { received: payAmount },
    });
  }

  res.status(201).json({
    success: true,
    data: payment,
  });
});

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
      .sort({ date: -1, createdAt: -1 })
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
