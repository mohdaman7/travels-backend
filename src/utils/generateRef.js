// Collision-proof reference number generators for all entities.
// Format: PREFIX-WDT-YYYY-NNN (zero-padded to at least 3 digits, e.g. BK-WDT-2026-001).

export async function generateUniqueReference(Model, prefix, preferredRef) {
  const trimmedPreferred =
    typeof preferredRef === 'string' ? preferredRef.trim() : '';
  if (trimmedPreferred) {
    const exists = await Model.exists({ reference: trimmedPreferred });
    if (!exists) return trimmedPreferred;
  }

  const year = new Date().getFullYear();
  const yearPrefix = `${prefix}-WDT-${year}-`;

  const docs = await Model.find({
    reference: { $regex: `^${yearPrefix}` },
  })
    .select('reference')
    .lean();

  let maxSeq = 0;
  for (const doc of docs) {
    const suffix = doc.reference.slice(yearPrefix.length);
    if (/^\d+$/.test(suffix)) {
      const num = parseInt(suffix, 10);
      if (num > maxSeq) maxSeq = num;
    }
  }

  let nextSeq = maxSeq + 1;
  let candidate = `${yearPrefix}${String(nextSeq).padStart(3, '0')}`;
  while (await Model.exists({ reference: candidate })) {
    nextSeq += 1;
    candidate = `${yearPrefix}${String(nextSeq).padStart(3, '0')}`;
  }

  return candidate;
}

export async function generateBookingRef(preferredRef) {
  const { default: Booking } = await import('../models/Booking.js');
  return generateUniqueReference(Booking, 'BK', preferredRef);
}

export async function generateQuotationRef(preferredRef) {
  const { default: Quotation } = await import('../models/Quotation.js');
  return generateUniqueReference(Quotation, 'QT', preferredRef);
}

export async function generateInvoiceRef(preferredRef) {
  const { default: Invoice } = await import('../models/Invoice.js');
  return generateUniqueReference(Invoice, 'INV', preferredRef);
}

export async function generateReceiptRef(preferredRef) {
  const { default: Payment } = await import('../models/Payment.js');
  return generateUniqueReference(Payment, 'RCP', preferredRef);
}

export async function generateAppRef(preferredRef) {
  const { default: Application } = await import('../models/Application.js');
  return generateUniqueReference(Application, 'APP', preferredRef);
}
