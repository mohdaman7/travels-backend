import express from 'express';
import { protect } from '../middleware/auth.js';
import Application from '../models/Application.js';
import { generateAppRef } from '../utils/generateRef.js';

const router = express.Router();
router.use(protect);

const VISA_CHECKLIST = [
  'Passport Copy (last 6 months validity required)',
  'Passport Size Photographs (2 nos.)',
  'Bank Statement (3 months)',
  'Cover Letter / Leave Letter',
  'Travel Insurance',
  'Hotel Bookings Confirmation',
  'Flight Itinerary',
  'Visa Application Form',
];

const PASSPORT_FRESH_CHECKLIST = [
  'Birth Certificate / School Certificate',
  'Address Proof (Aadhaar Card)',
  'Passport Size Photographs (4 nos.)',
  'Proof of Identity',
  'Filled Passport Application Form',
];

const PASSPORT_RENEWAL_CHECKLIST = [
  'Old Passport (Original)',
  'Address Proof (Aadhaar Card)',
  'Passport Size Photographs (4 nos.)',
  'Court Affidavit (if name change)',
  'Police Clearance Certificate (Tatkal only)',
  'Filled Passport Application Form',
];

function getDefaultChecklist(kind, applicationType) {
  let labels = [];
  if (kind === 'Visa') {
    labels = VISA_CHECKLIST;
  } else if (
    /renew|tatkal/i.test(applicationType || '')
  ) {
    labels = PASSPORT_RENEWAL_CHECKLIST;
  } else {
    labels = PASSPORT_FRESH_CHECKLIST;
  }
  return labels.map((label) => ({ label, status: 'Pending' }));
}

// GET /api/applications
router.get('/', async (req, res) => {
  const {
    customerId,
    kind,
    status,
    dateFrom,
    dateTo,
    page = 1,
    limit = 50,
  } = req.query;

  const query = {};
  if (customerId) query.customerId = customerId;
  if (kind) query.kind = kind;
  if (status) query.status = status;

  if (dateFrom || dateTo) {
    query.date = {};
    if (dateFrom) query.date.$gte = new Date(dateFrom);
    if (dateTo) query.date.$lte = new Date(dateTo);
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Number(limit) || 50);

  const [count, applications] = await Promise.all([
    Application.countDocuments(query),
    Application.find(query)
      .populate('customerId', 'name phone')
      .sort({ date: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
  ]);

  const totalFees = applications.reduce((s, a) => s + (a.fee || 0), 0);
  const totalCollected = applications.reduce(
    (s, a) => s + (a.collectedAmount || 0),
    0
  );

  res.json({
    success: true,
    count,
    page: pageNum,
    limit: limitNum,
    summary: {
      totalFees,
      totalCollected,
      totalOutstanding: totalFees - totalCollected,
    },
    data: applications,
  });
});

// POST /api/applications
router.post('/', async (req, res) => {
  const { customerId, kind, applicationType, fee, due, expectedCompletion } =
    req.body;

  if (!customerId || !kind || !applicationType || fee === undefined) {
    return res.status(400).json({
      success: false,
      message: 'customerId, kind, applicationType and fee are required',
    });
  }

  const reference = await generateAppRef(req.body.reference);
  const checklistItems = getDefaultChecklist(kind, applicationType);
  const {
    destination,
    date,
    submissionDate,
    travelDate,
    passportNumber,
    trackingNumber,
    notes,
  } = req.body;

  const application = await Application.create({
    reference,
    customerId,
    kind,
    destination,
    applicationType,
    date,
    submissionDate,
    expectedCompletion,
    travelDate,
    due: due || expectedCompletion || new Date(),
    fee,
    passportNumber,
    trackingNumber,
    notes,
    checklistItems,
    activityHistory: [
      {
        action: 'Application created',
        agent: req.user?.name || 'System',
        date: new Date(),
      },
    ],
  });

  res.status(201).json({ success: true, data: application });
});

// GET /api/applications/:id
router.get('/:id', async (req, res) => {
  const application = await Application.findById(req.params.id).populate(
    'customerId'
  );
  if (!application) {
    return res
      .status(404)
      .json({ success: false, message: 'Application not found' });
  }
  res.json({ success: true, data: application });
});

// PUT /api/applications/:id
router.put('/:id', async (req, res) => {
  const application = await Application.findById(req.params.id);
  if (!application) {
    return res
      .status(404)
      .json({ success: false, message: 'Application not found' });
  }

  const prevStatus = application.status;
  const allowed = [
    'destination',
    'applicationType',
    'submissionDate',
    'expectedCompletion',
    'travelDate',
    'due',
    'status',
    'fee',
    'passportNumber',
    'trackingNumber',
    'notes',
  ];

  for (const field of allowed) {
    if (req.body[field] !== undefined) {
      application[field] = req.body[field];
    }
  }

  if (req.body.status && req.body.status !== prevStatus) {
    application.activityHistory.push({
      action: `Status changed to ${req.body.status}`,
      agent: req.user?.name || 'System',
      date: new Date(),
    });
    if (req.body.status === 'Submitted' && !application.submissionDate) {
      application.submissionDate = new Date();
    }
  }

  await application.save();
  res.json({ success: true, data: application });
});

// PATCH /api/applications/:id/checklist/:itemId
router.patch('/:id/checklist/:itemId', async (req, res) => {
  const application = await Application.findById(req.params.id);
  if (!application) {
    return res
      .status(404)
      .json({ success: false, message: 'Application not found' });
  }

  const item = application.checklistItems.id(req.params.itemId);
  if (!item) {
    return res
      .status(400)
      .json({ success: false, message: 'Checklist item not found' });
  }

  if (req.body.status !== undefined) item.status = req.body.status;
  if (req.body.notes !== undefined) item.notes = req.body.notes;

  const allDone =
    application.checklistItems.length > 0 &&
    application.checklistItems.every(
      (i) => i.status === 'Received' || i.status === 'Verified'
    );

  if (allDone && application.status === 'Documents Pending') {
    application.status = 'Ready for Submission';
    application.activityHistory.push({
      action: 'All documents received — application ready for submission',
      agent: req.user?.name || 'System',
      date: new Date(),
    });
  }

  await application.save();
  res.json({ success: true, data: application });
});

// POST /api/applications/:id/payment
router.post('/:id/payment', async (req, res) => {
  const { amount } = req.body;
  const payAmount = Number(amount);

  if (!payAmount || payAmount <= 0) {
    return res.status(400).json({
      success: false,
      message: 'Payment amount must be greater than 0',
    });
  }

  const application = await Application.findById(req.params.id);
  if (!application) {
    return res
      .status(404)
      .json({ success: false, message: 'Application not found' });
  }

  if (application.paid) {
    return res.status(400).json({
      success: false,
      message: 'Application fee is already fully paid',
    });
  }

  const remaining = Math.round((application.fee - (application.collectedAmount || 0)) * 100) / 100;
  if (payAmount > remaining) {
    return res.status(400).json({
      success: false,
      message: `Payment amount exceeds remaining fee of ₹${remaining}`,
    });
  }

  application.collectedAmount = (application.collectedAmount || 0) + payAmount;

  if (application.collectedAmount >= application.fee) {
    application.paid = true;
    application.activityHistory.push({
      action: `Full fee collected ₹${application.fee}`,
      agent: req.user?.name || 'System',
      date: new Date(),
    });
  } else {
    application.activityHistory.push({
      action: `Partial fee collected ₹${payAmount} (total: ₹${application.collectedAmount})`,
      agent: req.user?.name || 'System',
      date: new Date(),
    });
  }

  await application.save();
  res.json({ success: true, data: application });
});

export default router;
