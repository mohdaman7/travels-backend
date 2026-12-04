import express from 'express';
import { protect } from '../middleware/auth.js';
import Customer from '../models/Customer.js';

const router = express.Router();
router.use(protect);

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/customers
router.get('/', async (req, res) => {
  const { search, city, page = 1, limit = 50 } = req.query;
  const query = {};

  if (search) {
    const regex = { $regex: escapeRegex(search), $options: 'i' };
    query.$or = [{ name: regex }, { phone: regex }, { email: regex }];
  }
  if (city) {
    query.city = { $regex: escapeRegex(city), $options: 'i' };
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Number(limit) || 50);

  const [count, customers] = await Promise.all([
    Customer.countDocuments(query),
    Customer.find(query)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
  ]);

  res.json({
    success: true,
    count,
    page: pageNum,
    limit: limitNum,
    data: customers,
  });
});

// POST /api/customers
router.post('/', async (req, res) => {
  const { name, phone, email, city, address, notes } = req.body;
  if (!name || !phone) {
    return res.status(400).json({
      success: false,
      message: 'name and phone are required',
    });
  }

  const customer = await Customer.create({
    name,
    phone,
    email: email && email.trim() ? email.trim() : undefined,
    city,
    address,
    notes,
  });

  res.status(201).json({ success: true, data: customer });
});

// GET /api/customers/:id
router.get('/:id', async (req, res) => {
  const customer = await Customer.findById(req.params.id);
  if (!customer) {
    return res
      .status(404)
      .json({ success: false, message: 'Customer not found' });
  }
  res.json({ success: true, data: customer });
});

// PUT /api/customers/:id
router.put('/:id', async (req, res) => {
  const allowed = ['name', 'phone', 'city', 'address', 'notes'];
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

  const customer = await Customer.findByIdAndUpdate(req.params.id, updateOp, {
    new: true,
    runValidators: true,
  });

  if (!customer) {
    return res
      .status(404)
      .json({ success: false, message: 'Customer not found' });
  }

  res.json({ success: true, data: customer });
});

// DELETE /api/customers/:id
router.delete('/:id', async (req, res) => {
  const customer = await Customer.findByIdAndDelete(req.params.id);
  if (!customer) {
    return res
      .status(404)
      .json({ success: false, message: 'Customer not found' });
  }
  res.json({ success: true, message: 'Customer removed' });
});

// POST /api/customers/:id/communication
router.post('/:id/communication', async (req, res) => {
  const { type, notes, agent } = req.body;
  if (!type || !notes) {
    return res
      .status(400)
      .json({ success: false, message: 'type and notes are required' });
  }

  const customer = await Customer.findById(req.params.id);
  if (!customer) {
    return res
      .status(404)
      .json({ success: false, message: 'Customer not found' });
  }

  customer.communicationHistory.push({
    date: new Date().toISOString(),
    type,
    notes,
    agent: agent || req.user?.name,
  });

  await customer.save();
  res.json({ success: true, data: customer });
});

export default router;
