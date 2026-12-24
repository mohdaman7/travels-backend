import express from 'express';
import { protect } from '../middleware/auth.js';
import Payment from '../models/Payment.js';
import Invoice from '../models/Invoice.js';
import { generateReceiptRef } from '../utils/generateRef.js';
import { syncLinkedBalances } from '../utils/financials.js';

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
    items,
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

  const reference = await generateReceiptRef(customRef);

  let paymentItems = Array.isArray(items) && items.length > 0 ? items : undefined;
  if (!paymentItems && invoiceId) {
    const linkedInvoice = await Invoice.findById(invoiceId).select('items').lean();
    if (linkedInvoice?.items?.length) {
      paymentItems = linkedInvoice.items.map((it) => ({
        description: it.description,
        passengerName: it.passengerName,
        service: it.service,
        pnr: it.pnr,
        quantity: it.quantity,
        rate: it.rate,
        amount: it.amount,
      }));
    }
  }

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
    items: paymentItems,
    receiptStatus: 'Generated',
    recordedBy: recordedBy || req.user?.name || 'System',
  });

  if (payment.direction === 'Received') {
    await syncLinkedBalances(payment);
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

// PUT /api/payments/:id
router.put('/:id', async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) {
    return res
      .status(404)
      .json({ success: false, message: 'Payment not found' });
  }

  if (req.body.amount !== undefined) {
    const payAmount = Number(req.body.amount);
    if (!payAmount || payAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Payment amount must be a positive number',
      });
    }
    payment.amount = payAmount;
  }

  if (req.body.method !== undefined) payment.method = req.body.method;
  if (req.body.date !== undefined) payment.date = new Date(req.body.date);
  if (req.body.reference !== undefined) payment.reference = req.body.reference;
  if (req.body.depositAccount !== undefined)
    payment.depositAccount = req.body.depositAccount;
  if (req.body.note !== undefined) payment.note = req.body.note;
  if (req.body.items !== undefined) payment.items = req.body.items;

  await payment.save();

  if (payment.direction === 'Received') {
    await syncLinkedBalances(payment);
  }

  res.json({ success: true, data: payment });
});

// DELETE /api/payments/:id
router.delete('/:id', async (req, res) => {
  const payment = await Payment.findByIdAndDelete(req.params.id);
  if (!payment) {
    return res
      .status(404)
      .json({ success: false, message: 'Payment not found' });
  }

  if (payment.direction === 'Received') {
    await syncLinkedBalances(payment);
  }

  res.json({
    success: true,
    deletedId: req.params.id,
    message: 'Payment deleted',
  });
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

  const invoice =
    payment.direction === 'Received'
      ? await syncLinkedBalances(payment)
      : null;

  res.json({
    success: true,
    payment,
    invoice,
  });
});

export default router;
