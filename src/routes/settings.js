import express from 'express';
import { protect } from '../middleware/auth.js';
import Settings from '../models/Settings.js';

const router = express.Router();
router.use(protect);

// GET /api/settings
router.get('/', async (req, res) => {
  let settings = await Settings.findOne();
  if (!settings) {
    settings = await Settings.create({});
  }
  res.json({ success: true, data: settings });
});

// PUT /api/settings
router.put('/', async (req, res) => {
  const allowed = [
    'agencyName',
    'agencyAddress',
    'agencyPhone',
    'agencyEmail',
    'agencyGST',
    'agencyLogo',
    'currency',
    'invoicePrefix',
    'bookingPrefix',
    'quotationPrefix',
    'receiptPrefix',
    'applicationPrefix',
    'invoiceFooter',
    'termsAndConditions',
    'serviceCatalog',
  ];
  const updates = {};
  for (const field of allowed) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  let settings = await Settings.findOne();
  if (!settings) {
    settings = await Settings.create(updates);
  } else {
    Object.assign(settings, updates);
    await settings.save();
  }
  res.json({ success: true, data: settings });
});

export default router;
