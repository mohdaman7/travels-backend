import express from 'express';
import { protect } from '../middleware/auth.js';
import Expense from '../models/Expense.js';

const router = express.Router();
router.use(protect);

// GET /api/expenses
router.get('/', async (req, res) => {
  const { category, method, dateFrom, dateTo, page = 1, limit = 50 } = req.query;
  const query = {};

  if (category) query.category = category;
  if (method) query.method = method;
  if (dateFrom || dateTo) {
    query.date = {};
    if (dateFrom) query.date.$gte = new Date(dateFrom);
    if (dateTo) query.date.$lte = new Date(dateTo);
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Number(limit) || 50);

  const [count, expenses, categoryAgg] = await Promise.all([
    Expense.countDocuments(query),
    Expense.find(query)
      .sort({ date: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Expense.aggregate([
      { $match: query },
      { $group: { _id: '$category', total: { $sum: '$amount' } } },
    ]),
  ]);

  const byCategory = {};
  let totalAmount = 0;
  for (const row of categoryAgg) {
    byCategory[row._id] = row.total;
    totalAmount += row.total;
  }

  res.json({
    success: true,
    count,
    page: pageNum,
    limit: limitNum,
    summary: {
      totalAmount,
      byCategory,
    },
    data: expenses,
  });
});

// POST /api/expenses
router.post('/', async (req, res) => {
  const { category, description, date, amount, method } = req.body;
  if (!category || !description || !date || amount === undefined || !method) {
    return res.status(400).json({
      success: false,
      message: 'category, description, date, amount and method are required',
    });
  }

  const { reference, attachments, recordedBy } = req.body;
  const expense = await Expense.create({
    category,
    description,
    date,
    amount,
    method,
    reference,
    attachments,
    recordedBy: recordedBy || req.user?.name || 'System',
  });

  res.status(201).json({ success: true, data: expense });
});

// PUT /api/expenses/:id
router.put('/:id', async (req, res) => {
  const allowed = [
    'category',
    'description',
    'date',
    'amount',
    'method',
    'reference',
    'attachments',
    'recordedBy',
  ];
  const updates = {};
  for (const field of allowed) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  const expense = await Expense.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });

  if (!expense) {
    return res
      .status(404)
      .json({ success: false, message: 'Expense not found' });
  }

  res.json({ success: true, data: expense });
});

// DELETE /api/expenses/:id
router.delete('/:id', async (req, res) => {
  const expense = await Expense.findByIdAndDelete(req.params.id);
  if (!expense) {
    return res
      .status(404)
      .json({ success: false, message: 'Expense not found' });
  }
  res.json({ success: true, message: 'Expense removed' });
});

export default router;
