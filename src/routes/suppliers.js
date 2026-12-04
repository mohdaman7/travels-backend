import express from 'express';
import { protect } from '../middleware/auth.js';
import Supplier from '../models/Supplier.js';

const router = express.Router();
router.use(protect);

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/suppliers
router.get('/', async (req, res) => {
  const { search, category, active, page = 1, limit = 50 } = req.query;
  const query = {};

  if (search) {
    const regex = { $regex: escapeRegex(search), $options: 'i' };
    query.$or = [{ name: regex }, { contact: regex }, { city: regex }];
  }
  if (category) {
    query.category = category;
  }
  if (active !== undefined) {
    query.active = active === 'true';
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Number(limit) || 50);

  const [count, suppliers] = await Promise.all([
    Supplier.countDocuments(query),
    Supplier.find(query)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
  ]);

  res.json({
    success: true,
    count,
    page: pageNum,
    limit: limitNum,
    data: suppliers,
  });
});

// POST /api/suppliers
router.post('/', async (req, res) => {
  const {
    name,
    category,
    contact,
    phone,
    email,
    city,
    active,
    serviceCategories,
  } = req.body;

  if (!name || !phone) {
    return res.status(400).json({
      success: false,
      message: 'name and phone are required',
    });
  }

  const supplier = await Supplier.create({
    name,
    category,
    contact,
    phone,
    email: email && email.trim() ? email.trim() : undefined,
    city,
    active,
    serviceCategories,
  });

  res.status(201).json({ success: true, data: supplier });
});

// GET /api/suppliers/:id
router.get('/:id', async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) {
    return res
      .status(404)
      .json({ success: false, message: 'Supplier not found' });
  }
  res.json({ success: true, data: supplier });
});

// PUT /api/suppliers/:id
router.put('/:id', async (req, res) => {
  const allowed = [
    'name',
    'category',
    'contact',
    'phone',
    'city',
    'active',
    'serviceCategories',
  ];
  const updates = {};
  for (const field of allowed) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  const updateOp = { $set: updates };
  if (req.body.email !== undefined) {
    if (req.body.email && req.body.email.trim()) {
      updates.email = req.body.email.trim().toLowerCase();
    } else {
      updateOp.$unset = { email: 1 };
    }
  }

  const supplier = await Supplier.findByIdAndUpdate(req.params.id, updateOp, {
    new: true,
    runValidators: true,
  });

  if (!supplier) {
    return res
      .status(404)
      .json({ success: false, message: 'Supplier not found' });
  }

  res.json({ success: true, data: supplier });
});

// DELETE /api/suppliers/:id
router.delete('/:id', async (req, res) => {
  const supplier = await Supplier.findByIdAndDelete(req.params.id);
  if (!supplier) {
    return res
      .status(404)
      .json({ success: false, message: 'Supplier not found' });
  }
  res.json({ success: true, message: 'Supplier removed' });
});

export default router;
