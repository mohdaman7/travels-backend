import bcrypt from 'bcryptjs';
import Employee, { DEFAULT_PERMISSIONS } from '../models/Employee.js';

export async function seedAdmin() {
  const existing = await Employee.findOne({ role: 'Admin' });
  if (existing) {
    console.log('Admin user already exists — skipping seed');
    return;
  }

  const hashedPassword = await bcrypt.hash('Admin@123', 10);

  await Employee.create({
    name: 'Wanderdunes Admin',
    email: 'admin@wanderdunes.com',
    password: hashedPassword,
    phone: '9999999999',
    role: 'Admin',
    active: true,
    permissions: DEFAULT_PERMISSIONS['Admin'],
  });

  console.log('✅ Admin user seeded: admin@wanderdunes.com / Admin@123');
  console.log(
    '⚠️  IMPORTANT: Change this password immediately after first login!'
  );
}
