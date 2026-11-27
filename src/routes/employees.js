import express from 'express';
import bcrypt from 'bcryptjs';
import { protect } from '../middleware/auth.js';
import Employee, { DEFAULT_PERMISSIONS } from '../models/Employee.js';

const router = express.Router();
router.use(protect);

// GET /api/employees
router.get('/', async (req, res) => {
  const employees = await Employee.find().sort({ createdAt: -1 });
  res.json({
    success: true,
    count: employees.length,
    data: employees,
  });
});

// POST /api/employees
router.post('/', async (req, res) => {
  const { name, email, phone, role, password, department, permissions } =
    req.body;

  if (!name || !email || !phone || !role || !password) {
    return res.status(400).json({
      success: false,
      message: 'name, email, phone, role and password are required',
    });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const employeePermissions = permissions || DEFAULT_PERMISSIONS[role] || [];

  const employee = await Employee.create({
    name,
    email,
    phone,
    role,
    password: hashedPassword,
    department,
    permissions: employeePermissions,
  });

  res.status(201).json({ success: true, data: employee });
});

// GET /api/employees/:id
router.get('/:id', async (req, res) => {
  const employee = await Employee.findById(req.params.id);
  if (!employee) {
    return res
      .status(404)
      .json({ success: false, message: 'Employee not found' });
  }
  res.json({ success: true, data: employee });
});

// PUT /api/employees/:id
router.put('/:id', async (req, res) => {
  const employee = await Employee.findById(req.params.id);
  if (!employee) {
    return res
      .status(404)
      .json({ success: false, message: 'Employee not found' });
  }

  if (req.body.email && req.body.email.toLowerCase() !== employee.email) {
    const exists = await Employee.findOne({
      email: req.body.email.toLowerCase(),
      _id: { $ne: employee._id },
    });
    if (exists) {
      return res.status(409).json({
        success: false,
        message: 'Duplicate field value: email already exists',
      });
    }
    employee.email = req.body.email.toLowerCase();
  }

  const allowed = ['name', 'phone', 'role', 'active', 'department', 'joined'];
  for (const field of allowed) {
    if (req.body[field] !== undefined) {
      employee[field] = req.body[field];
    }
  }

  if (req.body.password) {
    employee.password = await bcrypt.hash(req.body.password, 10);
  }

  await employee.save();
  res.json({ success: true, data: employee });
});

// PATCH /api/employees/:id/permissions
router.patch('/:id/permissions', async (req, res) => {
  const { permissions } = req.body;
  if (!Array.isArray(permissions)) {
    return res.status(400).json({
      success: false,
      message: 'permissions array is required',
    });
  }

  const employee = await Employee.findByIdAndUpdate(
    req.params.id,
    { permissions },
    { new: true, runValidators: true }
  );

  if (!employee) {
    return res
      .status(404)
      .json({ success: false, message: 'Employee not found' });
  }

  res.json({ success: true, data: employee });
});

// PATCH /api/employees/:id/toggle-active
router.patch('/:id/toggle-active', async (req, res) => {
  const employee = await Employee.findById(req.params.id);
  if (!employee) {
    return res
      .status(404)
      .json({ success: false, message: 'Employee not found' });
  }

  employee.active = !employee.active;
  await employee.save();
  res.json({ success: true, data: employee });
});

export default router;
