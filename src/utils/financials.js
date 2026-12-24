import mongoose from 'mongoose';
import Payment from '../models/Payment.js';
import Invoice from '../models/Invoice.js';
import Booking from '../models/Booking.js';

/**
 * Recalculate total paid amount on an invoice from all non-Void Received payments.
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
        receiptStatus: { $ne: 'Void' },
        direction: 'Received',
      },
    },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  return Math.round((result[0]?.total || 0) * 100) / 100;
}

/**
 * Recalculate total received amount on a booking from all non-Void Received payments.
 */
export async function recalculateBookingReceived(bookingId) {
  const id =
    typeof bookingId === 'string'
      ? new mongoose.Types.ObjectId(bookingId)
      : bookingId;

  const result = await Payment.aggregate([
    {
      $match: {
        bookingId: id,
        receiptStatus: { $ne: 'Void' },
        direction: 'Received',
      },
    },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  return Math.round((result[0]?.total || 0) * 100) / 100;
}

/**
 * Recalculate linked Invoice (paid, status) and Booking (received) for a payment.
 */
export async function syncLinkedBalances(payment) {
  let updatedInvoice = null;

  if (payment?.invoiceId) {
    const invoice = await Invoice.findById(payment.invoiceId);
    if (invoice) {
      invoice.paid = await recalculateInvoicePaid(invoice._id);
      invoice.status = deriveInvoiceStatus(invoice);
      await invoice.save();
      updatedInvoice = invoice;
    }
  }

  if (payment?.bookingId) {
    const received = await recalculateBookingReceived(payment.bookingId);
    await Booking.findByIdAndUpdate(payment.bookingId, { received });
  }

  return updatedInvoice;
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
