import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { protect } from '../middleware/auth.js';
import Employee from '../models/Employee.js';

const router = express.Router();

// POST /api/auth/login (public)
router.post('/login', async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      message: 'Database is connecting — please retry in a few seconds.',
    });
  }

  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({
      success: false,
      message: 'Email and password are required',
    });
  }

  const employee = await Employee.findOne({
    email: email.toLowerCase().trim(),
  })
    .select('+password')
    .lean();

  if (!employee) {
    return res
      .status(401)
      .json({ success: false, message: 'Invalid email or password' });
  }

  if (!employee.active) {
    return res.status(403).json({
      success: false,
      message: 'Account has been deactivated. Contact your administrator.',
    });
  }

  const isMatch = await bcrypt.compare(password, employee.password);
  if (!isMatch) {
    return res
      .status(401)
      .json({ success: false, message: 'Invalid email or password' });
  }

  const token = jwt.sign(
    { id: employee._id, role: employee.role, name: employee.name },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

  res.json({
    success: true,
    token,
    employee: {
      id: employee._id.toString(),
      name: employee.name,
      email: employee.email,
      role: employee.role,
      permissions: employee.permissions,
      active: employee.active,
      joined: employee.joined,
    },
  });
});

// GET /api/auth/me (protected)
router.get('/me', protect, async (req, res) => {
  res.json({ success: true, data: req.user });
});

// POST /api/auth/change-password (protected)
router.post('/change-password', protect, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({
      success: false,
      message: 'currentPassword and newPassword are required',
    });
  }

  if (newPassword.length < 8) {
    return res.status(400).json({
      success: false,
      message: 'New password must be at least 8 characters',
    });
  }

  const employee = await Employee.findById(req.user._id).select('+password');
  const isMatch = await bcrypt.compare(currentPassword, employee.password);
  if (!isMatch) {
    return res
      .status(400)
      .json({ success: false, message: 'Current password is incorrect' });
  }

  employee.password = await bcrypt.hash(newPassword, 10);
  await employee.save();

  res.json({ success: true, message: 'Password updated successfully' });
});

export default router;
