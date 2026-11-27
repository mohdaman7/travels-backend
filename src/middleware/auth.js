import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();

// Access level hierarchy
const ACCESS_LEVELS = ['None', 'View Only', 'View & Edit', 'Full'];

// protect — verifies JWT and sets req.user
export const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer ')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res
      .status(401)
      .json({ success: false, message: 'Not authorized — no token' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Dynamically import Employee to avoid top-level circular dep issues
    const { default: Employee } = await import('../models/Employee.js');

    const employee = await Employee.findById(decoded.id);

    if (!employee) {
      return res
        .status(401)
        .json({ success: false, message: 'User account not found' });
    }

    if (!employee.active) {
      return res
        .status(403)
        .json({ success: false, message: 'Account has been deactivated' });
    }

    req.user = employee;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized — token invalid or expired',
    });
  }
};

// authorize — role gate middleware factory
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Role ${req.user.role} is not authorized for this action`,
      });
    }
    next();
  };
};

// checkPermission — granular module permission middleware factory
export const checkPermission = (module, minimumAccess) => {
  return (req, res, next) => {
    // Admin bypasses all permission checks
    if (req.user.role === 'Admin') return next();

    const perm = req.user.permissions?.find((p) => p.module === module);
    const userAccess = perm?.access || 'None';

    const userIdx = ACCESS_LEVELS.indexOf(userAccess);
    const requiredIdx = ACCESS_LEVELS.indexOf(minimumAccess);

    if (userIdx < requiredIdx) {
      return res.status(403).json({
        success: false,
        message: `Insufficient permissions for ${module}. Required: ${minimumAccess}, Current: ${userAccess}`,
      });
    }

    next();
  };
};
