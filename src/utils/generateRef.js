// Reference number generators for all entities.
// Each function counts documents created in the current calendar year
// to produce a zero-padded sequence: PREFIX-WDT-YYYY-NNN

export async function generateBookingRef() {
  const { default: Booking } = await import('../models/Booking.js');
  const year = new Date().getFullYear();
  const count = await Booking.countDocuments({
    createdAt: {
      $gte: new Date(`${year}-01-01`),
      $lt: new Date(`${year + 1}-01-01`),
    },
  });
  return `BK-WDT-${year}-${String(count + 1).padStart(3, '0')}`;
}

export async function generateQuotationRef() {
  const { default: Quotation } = await import('../models/Quotation.js');
  const year = new Date().getFullYear();
  const count = await Quotation.countDocuments({
    createdAt: {
      $gte: new Date(`${year}-01-01`),
      $lt: new Date(`${year + 1}-01-01`),
    },
  });
  return `QT-WDT-${year}-${String(count + 1).padStart(3, '0')}`;
}

export async function generateInvoiceRef() {
  const { default: Invoice } = await import('../models/Invoice.js');
  const year = new Date().getFullYear();
  const count = await Invoice.countDocuments({
    createdAt: {
      $gte: new Date(`${year}-01-01`),
      $lt: new Date(`${year + 1}-01-01`),
    },
  });
  return `INV-WDT-${year}-${String(count + 1).padStart(3, '0')}`;
}

export async function generateReceiptRef() {
  const { default: Payment } = await import('../models/Payment.js');
  const year = new Date().getFullYear();
  const count = await Payment.countDocuments({
    createdAt: {
      $gte: new Date(`${year}-01-01`),
      $lt: new Date(`${year + 1}-01-01`),
    },
  });
  return `RCP-WDT-${year}-${String(count + 1).padStart(3, '0')}`;
}

export async function generateAppRef() {
  const { default: Application } = await import('../models/Application.js');
  const year = new Date().getFullYear();
  const count = await Application.countDocuments({
    createdAt: {
      $gte: new Date(`${year}-01-01`),
      $lt: new Date(`${year + 1}-01-01`),
    },
  });
  return `APP-WDT-${year}-${String(count + 1).padStart(3, '0')}`;
}
