import mongoose from 'mongoose';

const permissionSchema = new mongoose.Schema(
  {
    module: { type: String },
    access: {
      type: String,
      enum: ['Full', 'View & Edit', 'View Only', 'None'],
    },
  },
  { _id: false }
);

const employeeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, unique: true },
    phone: { type: String, required: true },
    role: {
      type: String,
      required: true,
      enum: ['Admin', 'Travel Agent', 'Accountant', 'Operations', 'Visa Officer', 'Manager'],
    },
    password: { type: String, required: true, select: false },
    active: { type: Boolean, default: true },
    joined: { type: Date, default: Date.now },
    department: { type: String },
    permissions: [permissionSchema],
  },
  { timestamps: true }
);

employeeSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    delete ret.password;
    return ret;
  },
});

// Default permissions by role
export const DEFAULT_PERMISSIONS = {
  Admin: [
    'Bookings', 'Customers', 'Suppliers', 'Quotations', 'Invoices',
    'Payments', 'Applications', 'Reports', 'Expenses', 'Employees', 'Settings',
  ].map((module) => ({ module, access: 'Full' })),

  Manager: [
    ...['Bookings', 'Customers', 'Suppliers', 'Quotations', 'Invoices', 'Payments', 'Applications', 'Reports', 'Expenses'].map((m) => ({
      module: m, access: 'View & Edit',
    })),
    ...['Employees', 'Settings'].map((m) => ({ module: m, access: 'Full' })),
  ],

  'Travel Agent': [
    ...['Bookings', 'Customers', 'Quotations'].map((m) => ({ module: m, access: 'View & Edit' })),
    ...['Invoices', 'Applications', 'Suppliers'].map((m) => ({ module: m, access: 'View Only' })),
    ...['Reports', 'Expenses', 'Employees', 'Settings', 'Payments'].map((m) => ({ module: m, access: 'None' })),
  ],

  Accountant: [
    ...['Invoices', 'Payments', 'Expenses', 'Reports'].map((m) => ({ module: m, access: 'Full' })),
    ...['Bookings', 'Customers', 'Suppliers'].map((m) => ({ module: m, access: 'View Only' })),
    ...['Quotations', 'Applications', 'Employees', 'Settings'].map((m) => ({ module: m, access: 'None' })),
  ],

  Operations: [
    ...['Bookings', 'Suppliers', 'Applications'].map((m) => ({ module: m, access: 'View & Edit' })),
    ...['Customers', 'Quotations', 'Invoices'].map((m) => ({ module: m, access: 'View Only' })),
    ...['Reports', 'Expenses', 'Employees', 'Settings', 'Payments'].map((m) => ({ module: m, access: 'None' })),
  ],

  'Visa Officer': [
    { module: 'Applications', access: 'Full' },
    ...['Customers', 'Bookings'].map((m) => ({ module: m, access: 'View Only' })),
    ...['Quotations', 'Invoices', 'Payments', 'Reports', 'Expenses', 'Employees', 'Settings', 'Suppliers'].map((m) => ({ module: m, access: 'None' })),
  ],
};

const Employee = mongoose.model('Employee', employeeSchema);
export default Employee;
