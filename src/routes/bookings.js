import express from 'express';
import { protect } from '../middleware/auth.js';
import Booking from '../models/Booking.js';
import Invoice from '../models/Invoice.js';
import { generateBookingRef } from '../utils/generateRef.js';

const router = express.Router();
router.use(protect);

const STAGE_TO_STATUS = {
  enquiry: 'Inquiry',
  supplier_comparison: 'Inquiry',
  quotation: 'Quotation Sent',
  confirmation: 'Confirmed',
  invoiced: 'Confirmed',
  travel_document: 'Document Issued',
  completed: 'Completed',
};

// GET /api/bookings
router.get('/', async (req, res) => {
  const {
    customerId,
    supplierId,
    status,
    stage,
    service,
    careOf,
    dateFrom,
    dateTo,
    page = 1,
    limit = 50,
  } = req.query;

  const query = {};
  if (customerId) query.customerId = customerId;
  if (supplierId) query.supplierId = supplierId;
  if (status) query.status = status;
  if (stage) query.stage = stage;
  if (service) query.service = service;
  if (careOf !== undefined) {
    if (careOf === 'Direct' || careOf === '') {
      query.careOf = { $in: ['', null] };
    } else {
      query.careOf = careOf;
    }
  }

  if (dateFrom || dateTo) {
    query.bookingDate = {};
    if (dateFrom) query.bookingDate.$gte = new Date(dateFrom);
    if (dateTo) query.bookingDate.$lte = new Date(dateTo);
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Number(limit) || 50);

  const [count, bookings] = await Promise.all([
    Booking.countDocuments(query),
    Booking.find(query)
      .populate('customerId', 'name phone city')
      .populate('supplierId', 'name category')
      .sort({ bookingDate: -1, createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
  ]);

  res.json({
    success: true,
    count,
    page: pageNum,
    limit: limitNum,
    data: bookings,
  });
});

// POST /api/bookings
router.post('/', async (req, res) => {
  const { customerId, service } = req.body;
  if (!customerId || !service) {
    return res.status(400).json({
      success: false,
      message: 'customerId and service are required',
    });
  }

  const reference = await generateBookingRef(req.body.reference);
  const {
    supplierId,
    stage,
    status,
    bookingDate,
    issuedDate,
    travelDate,
    origin,
    destination,
    description,
    supplierReference,
    cost,
    price,
    serviceCharge,
    received,
    careOf,
    careOfRate,
    notes,
    travelDocumentStatus,
    passengers,
    lineItems,
  } = req.body;

  const cleanCareOf = (careOf || '').trim();
  const resolvedCareOfRate =
    careOfRate !== undefined
      ? Number(careOfRate)
      : cleanCareOf
        ? 25
        : 0;

  const fallbackIssuedDate = (() => {
    if (issuedDate) return issuedDate;
    const d = bookingDate ? new Date(bookingDate) : new Date();
    return Number.isNaN(d.getTime())
      ? new Date().toISOString().split('T')[0]
      : d.toISOString().split('T')[0];
  })();

  const finalCost = Number(cost || 0);
  const finalPrice = Number(price || 0);
  const isCancelled = status === 'Cancelled';
  const normalizedLineItems = Array.isArray(lineItems)
    ? lineItems.map((item) => ({
        ...item,
        cost: Number(item.cost || 0),
        price: Number(item.price || 0),
        serviceCharge: isCancelled
          ? 0
          : Math.max(0, Number(item.price || 0) - Number(item.cost || 0)),
      }))
    : undefined;

  const booking = await Booking.create({
    reference,
    customerId,
    supplierId: supplierId || undefined,
    service,
    stage,
    status,
    bookingDate,
    issuedDate: fallbackIssuedDate,
    travelDate,
    origin,
    destination,
    description,
    supplierReference,
    cost: finalCost,
    price: finalPrice,
    serviceCharge: isCancelled ? 0 : Math.max(0, finalPrice - finalCost),
    received: received !== undefined ? Number(received) : 0,
    careOf: cleanCareOf,
    careOfRate: resolvedCareOfRate,
    notes,
    travelDocumentStatus,
    passengers,
    lineItems: normalizedLineItems,
    activityLog: [
      {
        action: 'Booking created',
        agent: req.user?.name || 'System',
        date: new Date(),
      },
    ],
  });

  res.status(201).json({ success: true, data: booking });
});

// GET /api/bookings/:id
router.get('/:id', async (req, res) => {
  const booking = await Booking.findById(req.params.id)
    .populate('customerId')
    .populate('supplierId');

  if (!booking) {
    return res
      .status(404)
      .json({ success: false, message: 'Booking not found' });
  }

  res.json({ success: true, data: booking });
});

// PUT /api/bookings/:id
router.put('/:id', async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) {
    return res
      .status(404)
      .json({ success: false, message: 'Booking not found' });
  }

  const allowed = [
    'customerId',
    'supplierId',
    'service',
    'status',
    'stage',
    'bookingDate',
    'issuedDate',
    'travelDate',
    'origin',
    'destination',
    'description',
    'supplierReference',
    'cost',
    'price',
    'serviceCharge',
    'received',
    'careOf',
    'careOfRate',
    'notes',
    'travelDocumentStatus',
    'passengers',
    'lineItems',
  ];

  const prevStatus = booking.status;
  const prevDocStatus = booking.travelDocumentStatus;
  for (const field of allowed) {
    if (req.body[field] !== undefined) {
      if (field === 'supplierId' && !req.body[field]) {
        booking.supplierId = undefined;
      } else if (field === 'careOf') {
        booking.careOf = (req.body.careOf || '').trim();
      } else if (field === 'careOfRate') {
        booking.careOfRate = Number(req.body.careOfRate);
      } else {
        booking[field] = req.body[field];
      }
    }
  }

  // Auto-adjust careOfRate when careOf is updated without explicit careOfRate
  if (req.body.careOf !== undefined && req.body.careOfRate === undefined) {
    booking.careOfRate = booking.careOf ? 25 : 0;
  }

  // Always auto-calculate serviceCharge = max(0, price - cost) (0 if Cancelled)
  const isCancelled = booking.status === 'Cancelled';
  booking.serviceCharge = isCancelled
    ? 0
    : Math.max(0, Number(booking.price || 0) - Number(booking.cost || 0));
  if (Array.isArray(booking.lineItems) && booking.lineItems.length > 0) {
    for (const item of booking.lineItems) {
      item.serviceCharge = isCancelled
        ? 0
        : Math.max(0, Number(item.price || 0) - Number(item.cost || 0));
    }
  }

  if (req.body.status === 'Cancelled' && prevStatus !== 'Cancelled') {
    booking.activityLog.push({
      action: 'Booking cancelled',
      agent: req.user?.name || 'System',
      date: new Date(),
    });
    await Invoice.updateMany(
      { bookingId: req.params.id, paid: 0 },
      { status: 'Cancelled' }
    );
  }

  if (
    req.body.travelDocumentStatus &&
    req.body.travelDocumentStatus !== prevDocStatus
  ) {
    booking.activityLog.push({
      action: `Travel document status updated to ${req.body.travelDocumentStatus}`,
      agent: req.user?.name || 'System',
      date: new Date(),
    });
  }

  await booking.save();
  res.json({ success: true, data: booking });
});

// PATCH /api/bookings/:id/stage
router.patch('/:id/stage', async (req, res) => {
  const { stage, note } = req.body;
  if (!stage || !STAGE_TO_STATUS[stage]) {
    return res.status(400).json({
      success: false,
      message: `Invalid stage. Allowed: ${Object.keys(STAGE_TO_STATUS).join(', ')}`,
    });
  }

  const booking = await Booking.findById(req.params.id);
  if (!booking) {
    return res
      .status(404)
      .json({ success: false, message: 'Booking not found' });
  }

  booking.stage = stage;
  booking.status = STAGE_TO_STATUS[stage];
  booking.activityLog.push({
    action: `Stage advanced to ${stage}`,
    note,
    agent: req.user?.name || 'System',
    date: new Date(),
  });

  await booking.save();
  res.json({ success: true, data: booking });
});

// POST /api/bookings/:id/supplier-option
router.post('/:id/supplier-option', async (req, res) => {
  const {
    supplierId,
    supplierName,
    price,
    baggage,
    hotelCategory,
    cancellationConditions,
    validity,
    serviceDetails,
  } = req.body;

  if (price === undefined || Number(price) <= 0) {
    return res.status(400).json({
      success: false,
      message: 'price is required and must be greater than 0',
    });
  }

  const booking = await Booking.findById(req.params.id);
  if (!booking) {
    return res
      .status(404)
      .json({ success: false, message: 'Booking not found' });
  }

  booking.supplierOptions.push({
    supplierId,
    supplierName,
    price: Number(price),
    baggage,
    hotelCategory,
    cancellationConditions,
    validity,
    serviceDetails,
    selected: false,
  });

  booking.activityLog.push({
    action: `Supplier option added: ${supplierName || supplierId || 'Supplier'}`,
    agent: req.user?.name || 'System',
    date: new Date(),
  });

  await booking.save();
  res.json({ success: true, data: booking });
});

// PATCH /api/bookings/:id/select-supplier
router.patch('/:id/select-supplier', async (req, res) => {
  const { optionId } = req.body;
  if (!optionId) {
    return res
      .status(400)
      .json({ success: false, message: 'optionId is required' });
  }
  const booking = await Booking.findById(req.params.id);
  if (!booking) {
    return res
      .status(404)
      .json({ success: false, message: 'Booking not found' });
  }

  const targetOption = booking.supplierOptions.id(optionId);
  if (!targetOption) {
    return res
      .status(404)
      .json({ success: false, message: 'Supplier option not found' });
  }

  for (const opt of booking.supplierOptions) {
    opt.selected = opt._id.toString() === optionId;
  }

  booking.cost = targetOption.price;
  if (targetOption.supplierId) {
    booking.supplierId = targetOption.supplierId;
  }

  booking.activityLog.push({
    action: `Supplier selected: ${targetOption.supplierName || 'Supplier'} at ₹${targetOption.price}`,
    agent: req.user?.name || 'System',
    date: new Date(),
  });

  await booking.save();
  res.json({ success: true, data: booking });
});

// DELETE /api/bookings/:id (permanently remove booking + unpaid linked invoices)
router.delete('/:id', async (req, res) => {
  const booking = await Booking.findByIdAndDelete(req.params.id);
  if (!booking) {
    return res
      .status(404)
      .json({ success: false, message: 'Booking not found' });
  }

  await Invoice.deleteMany({ bookingId: req.params.id, paid: 0 });

  res.json({
    success: true,
    deletedId: req.params.id,
    data: booking,
    message: 'Booking permanently deleted',
  });
});

// POST /api/bookings/:id/passenger
router.post('/:id/passenger', async (req, res) => {
  const { name, type, phone, passportNumber, seatPreference } = req.body;
  if (!name) {
    return res
      .status(400)
      .json({ success: false, message: 'Passenger name is required' });
  }

  const booking = await Booking.findById(req.params.id);
  if (!booking) {
    return res
      .status(404)
      .json({ success: false, message: 'Booking not found' });
  }

  booking.passengers.push({
    name,
    type,
    phone,
    passportNumber,
    seatPreference,
  });

  await booking.save();
  res.json({ success: true, data: booking });
});

export default router;
