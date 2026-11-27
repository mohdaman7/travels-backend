import express from 'express';
import { protect } from '../middleware/auth.js';
import Quotation from '../models/Quotation.js';
import Booking from '../models/Booking.js';
import {
  generateQuotationRef,
  generateBookingRef,
} from '../utils/generateRef.js';

const router = express.Router();
router.use(protect);

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/quotations
router.get('/', async (req, res) => {
  const {
    customerId,
    status,
    dateFrom,
    dateTo,
    search,
    page = 1,
    limit = 50,
  } = req.query;

  const query = {};
  if (customerId) query.customerId = customerId;
  if (status) query.status = status;

  if (dateFrom || dateTo) {
    query.date = {};
    if (dateFrom) query.date.$gte = new Date(dateFrom);
    if (dateTo) query.date.$lte = new Date(dateTo);
  }

  if (search) {
    const regex = { $regex: escapeRegex(search), $options: 'i' };
    query.$or = [{ service: regex }, { description: regex }];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Number(limit) || 50);

  const [count, quotations] = await Promise.all([
    Quotation.countDocuments(query),
    Quotation.find(query)
      .populate('customerId', 'name phone email')
      .sort({ date: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
  ]);

  res.json({
    success: true,
    count,
    page: pageNum,
    limit: limitNum,
    data: quotations,
  });
});

// POST /api/quotations
router.post('/', async (req, res) => {
  const { customerId, service, amount, validUntil } = req.body;
  if (!customerId || !service || amount === undefined || !validUntil) {
    return res.status(400).json({
      success: false,
      message: 'customerId, service, amount and validUntil are required',
    });
  }

  const reference = await generateQuotationRef();
  const {
    date,
    description,
    items,
    status,
    notes,
    terms,
    preparedBy,
  } = req.body;

  const quotation = await Quotation.create({
    reference,
    customerId,
    date,
    validUntil,
    service,
    description,
    items,
    amount,
    status,
    notes,
    terms,
    preparedBy: preparedBy || req.user?.name,
  });

  res.status(201).json({ success: true, data: quotation });
});

// GET /api/quotations/:id
router.get('/:id', async (req, res) => {
  const quotation = await Quotation.findById(req.params.id)
    .populate('customerId')
    .populate('bookingId', 'reference status');

  if (!quotation) {
    return res
      .status(404)
      .json({ success: false, message: 'Quotation not found' });
  }

  res.json({ success: true, data: quotation });
});

// PUT /api/quotations/:id
router.put('/:id', async (req, res) => {
  const quotation = await Quotation.findById(req.params.id);
  if (!quotation) {
    return res
      .status(404)
      .json({ success: false, message: 'Quotation not found' });
  }

  if (quotation.status === 'Accepted') {
    return res
      .status(400)
      .json({ success: false, message: 'Cannot edit an accepted quotation' });
  }

  const allowed = [
    'customerId',
    'date',
    'validUntil',
    'service',
    'description',
    'items',
    'amount',
    'status',
    'notes',
    'terms',
    'preparedBy',
  ];

  for (const field of allowed) {
    if (req.body[field] !== undefined) {
      quotation[field] = req.body[field];
    }
  }

  if (req.body.status === 'Sent' && !quotation.sentAt) {
    quotation.sentAt = new Date();
  }
  if (req.body.status === 'Accepted' && !quotation.acceptedAt) {
    quotation.acceptedAt = new Date();
  }

  await quotation.save();
  res.json({ success: true, data: quotation });
});

// POST /api/quotations/:id/convert
router.post('/:id/convert', async (req, res) => {
  const quotation = await Quotation.findById(req.params.id);
  if (!quotation) {
    return res
      .status(404)
      .json({ success: false, message: 'Quotation not found' });
  }

  if (quotation.status === 'Rejected' || quotation.status === 'Expired') {
    return res.status(400).json({
      success: false,
      message: 'Cannot convert a rejected or expired quotation',
    });
  }

  if (quotation.bookingId) {
    return res.status(400).json({
      success: false,
      message: 'This quotation has already been converted to a booking',
    });
  }

  const { travelDate, origin, destination, supplierId } = req.body;
  const bookingRef = await generateBookingRef();

  const newBooking = await Booking.create({
    reference: bookingRef,
    customerId: quotation.customerId,
    supplierId: supplierId || undefined,
    service: quotation.service,
    description: quotation.description,
    price: quotation.amount,
    travelDate: travelDate || undefined,
    origin: origin || undefined,
    destination: destination || undefined,
    stage: 'quotation',
    status: 'Quotation Sent',
    activityLog: [
      {
        action: `Created from quotation ${quotation.reference}`,
        agent: req.user?.name || 'System',
        date: new Date(),
      },
    ],
  });

  quotation.bookingId = newBooking._id;
  if (quotation.status === 'Sent' || quotation.status === 'Draft') {
    quotation.status = 'Accepted';
    quotation.acceptedAt = new Date();
  }

  await quotation.save();

  res.status(201).json({
    success: true,
    booking: newBooking,
    quotation,
  });
});

// DELETE /api/quotations/:id
router.delete('/:id', async (req, res) => {
  const quotation = await Quotation.findById(req.params.id);
  if (!quotation) {
    return res
      .status(404)
      .json({ success: false, message: 'Quotation not found' });
  }

  if (quotation.status !== 'Draft') {
    return res.status(400).json({
      success: false,
      message:
        'Only draft quotations can be deleted. Reject the quotation instead.',
    });
  }

  await quotation.deleteOne();
  res.json({ success: true, message: 'Quotation removed' });
});

export default router;
