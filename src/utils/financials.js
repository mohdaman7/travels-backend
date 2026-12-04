import mongoose from 'mongoose';
import Payment from '../models/Payment.js';

/**
 * Recalculate total paid amount on an invoice from all Generated Received payments.
 * Rule 1: Invoice.paid is ALWAYS derived from Payment records, never manually set.
 */
export async function recalculateInvoicePaid(invoiceId) {
  const id =
    typeof invoiceId === 'string'
      ? new mongoose.Types.ObjectId(invoiceId)
      : invoiceId;

  const result = await Payment.aggregate([
    {
      $match: {
        invoiceId: id,
        receiptStatus: 'Generated',
        direction: 'Received',
      },
    },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  return Math.round((result[0]?.total || 0) * 100) / 100;
}

/**
 * Derive Invoice.status from paid, amount, and dueDate.
 * Never set directly by client except Draft / Cancelled transitions.
 */
export function deriveInvoiceStatus(invoice) {
  if (invoice.status === 'Cancelled') return 'Cancelled';
  if (invoice.status === 'Draft') return 'Draft';
  const balance = invoice.amount - invoice.paid;
  if (invoice.paid <= 0) {
    if (invoice.dueDate && new Date(invoice.dueDate) < new Date()) {
      return 'Overdue';
    }
    return invoice.status === 'Due' ? 'Due' : 'Issued';
  }
  if (balance <= 0) return 'Paid';
  if (invoice.paid > 0 && balance > 0) {
    if (invoice.dueDate && new Date(invoice.dueDate) < new Date()) {
      return 'Overdue';
    }
    return 'Partially Paid';
  }
  return 'Issued';
}
