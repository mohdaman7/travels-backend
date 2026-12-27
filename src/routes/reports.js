import express from 'express';
import mongoose from 'mongoose';
import { protect } from '../middleware/auth.js';
import Booking from '../models/Booking.js';
import Invoice from '../models/Invoice.js';
import Payment from '../models/Payment.js';
import Expense from '../models/Expense.js';
import Quotation from '../models/Quotation.js';
import Application from '../models/Application.js';

const router = express.Router();
router.use(protect);

function getDateRange(period, dateFrom, dateTo) {
  const now = new Date();
  let start = null;
  let end = now;

  if (period === 'today') {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  } else if (period === 'week') {
    const day = now.getDay(); // 0=Sun..6=Sat
    const diff = day === 0 ? 6 : day - 1; // Monday start
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diff);
  } else if (period === 'month') {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
  } else if (period === 'year') {
    start = new Date(now.getFullYear(), 0, 1);
  } else if (period === 'custom' || dateFrom || dateTo) {
    if (dateFrom) start = new Date(dateFrom);
    if (dateTo) end = new Date(dateTo);
  }

  return { start, end };
}

function buildDateMatch(field, start, end) {
  if (!start && !end) return {};
  const range = {};
  if (start) range.$gte = start;
  if (end) range.$lte = end;
  return { [field]: range };
}

function escapeCsv(val) {
  const str = val === null || val === undefined ? '' : String(val);
  return `"${str.replace(/"/g, '""')}"`;
}

export function computeBookingCareOfCommission(b) {
  if (b.status === 'Cancelled' || !b.careOf) return 0;
  const profit = Math.max(0, (b.price || 0) - (b.cost || 0));
  const rate = b.careOfRate || 25;
  return Math.round(profit * (rate / 100));
}

function summarizeCareOf(bookings) {
  const careOfTotals = {
    Shanil: { bookings: 0, sales: 0, cost: 0, profit: 0, commission: 0 },
    Shahzad: { bookings: 0, sales: 0, cost: 0, profit: 0, commission: 0 },
    Direct: { bookings: 0, sales: 0, cost: 0, profit: 0, commission: 0 },
  };
  let totalCareOfCommission = 0;
  let totalServiceCharge = 0;

  for (const b of bookings) {
    const trimmed = (b.careOf || '').trim();
    const key = trimmed || 'Direct';
    if (!careOfTotals[key]) {
      careOfTotals[key] = { bookings: 0, sales: 0, cost: 0, profit: 0, commission: 0 };
    }
    const price = b.price || 0;
    const cost = b.cost || 0;
    const profit = b.status === 'Cancelled' ? 0 : price - cost;
    const commission = computeBookingCareOfCommission(b);

    careOfTotals[key].bookings += 1;
    if (b.status !== 'Cancelled') {
      careOfTotals[key].sales += price;
      careOfTotals[key].cost += cost;
      careOfTotals[key].profit += profit;
      careOfTotals[key].commission += commission;
      totalCareOfCommission += commission;
      totalServiceCharge += Math.max(0, price - cost);
    }
  }

  return { totalCareOfCommission, totalServiceCharge, careOfTotals };
}

// GET /api/reports/summary
router.get('/summary', async (req, res) => {
  const { period, dateFrom, dateTo } = req.query;
  const { start, end } = getDateRange(period, dateFrom, dateTo);
  const now = new Date();

  const invoiceDateMatch = buildDateMatch('date', start, end);
  const paymentDateMatch = buildDateMatch('date', start, end);
  const expenseDateMatch = buildDateMatch('date', start, end);
  const cancelledBookingIds = await Booking.find({ status: 'Cancelled' }).distinct('_id');
  const bookingDateMatch = buildDateMatch('bookingDate', start, end);

  const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);

  const activeInvoiceFilter = {
    status: { $ne: 'Cancelled' },
    bookingId: { $nin: cancelledBookingIds },
  };

  const [
    bookingCountsAgg,
    revenueAgg,
    receivedAgg,
    supplierPayAgg,
    expensesAgg,
    overdueAgg,
    pendingQuotations,
    pendingApplications,
    bookingsByServiceAgg,
    invoicedByMonthAgg,
    receivedByMonthAgg,
    careOfBookings,
  ] = await Promise.all([
    Booking.aggregate([
      { $match: bookingDateMatch },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          confirmed: {
            $sum: { $cond: [{ $eq: ['$status', 'Confirmed'] }, 1, 0] },
          },
          upcoming: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gt: ['$travelDate', now] },
                    { $ne: ['$status', 'Cancelled'] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          cancelled: {
            $sum: { $cond: [{ $eq: ['$status', 'Cancelled'] }, 1, 0] },
          },
        },
      },
    ]),
    Invoice.aggregate([
      { $match: { ...invoiceDateMatch, ...activeInvoiceFilter } },
      {
        $group: {
          _id: null,
          totalInvoiced: { $sum: '$amount' },
          totalPaid: { $sum: '$paid' },
        },
      },
    ]),
    Payment.aggregate([
      {
        $match: {
          ...paymentDateMatch,
          direction: 'Received',
          receiptStatus: 'Generated',
        },
      },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Payment.aggregate([
      {
        $match: {
          ...paymentDateMatch,
          direction: 'Supplier payment',
          receiptStatus: 'Generated',
        },
      },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Expense.aggregate([
      { $match: expenseDateMatch },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Invoice.aggregate([
      {
        $match: {
          dueDate: { $lt: now },
          status: { $nin: ['Paid', 'Cancelled'] },
          bookingId: { $nin: cancelledBookingIds },
        },
      },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          totalOutstanding: { $sum: { $subtract: ['$amount', '$paid'] } },
        },
      },
    ]),
    Quotation.countDocuments({ status: 'Sent' }),
    Application.countDocuments({
      status: { $nin: ['Approved', 'Rejected', 'Completed'] },
    }),
    Booking.aggregate([
      { $match: bookingDateMatch },
      { $group: { _id: '$service', count: { $sum: 1 } } },
    ]),
    Invoice.aggregate([
      {
        $match: {
          date: { $gte: twelveMonthsAgo },
          status: { $ne: 'Cancelled' },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$date' } },
          invoiced: { $sum: '$amount' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Payment.aggregate([
      {
        $match: {
          date: { $gte: twelveMonthsAgo },
          direction: 'Received',
          receiptStatus: 'Generated',
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$date' } },
          received: { $sum: '$amount' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Booking.find(bookingDateMatch).select('price cost status careOf careOfRate').lean(),
  ]);

  const bookingCounts = bookingCountsAgg[0] || {
    total: 0,
    confirmed: 0,
    upcoming: 0,
    cancelled: 0,
  };
  delete bookingCounts._id;

  const totalInvoiced = revenueAgg[0]?.totalInvoiced || 0;
  const totalPaid = revenueAgg[0]?.totalPaid || 0;
  const receivedPayments = receivedAgg[0]?.total || 0;
  const supplierPayments = supplierPayAgg[0]?.total || 0;
  const expenses = expensesAgg[0]?.total || 0;

  const overdueInvoices = {
    count: overdueAgg[0]?.count || 0,
    totalOutstanding: overdueAgg[0]?.totalOutstanding || 0,
  };

  const monthMap = new Map();
  for (const row of invoicedByMonthAgg) {
    monthMap.set(row._id, { month: row._id, invoiced: row.invoiced, received: 0 });
  }
  for (const row of receivedByMonthAgg) {
    const existing = monthMap.get(row._id) || {
      month: row._id,
      invoiced: 0,
      received: 0,
    };
    existing.received = row.received;
    monthMap.set(row._id, existing);
  }
  const revenueByMonth = Array.from(monthMap.values()).sort((a, b) =>
    a.month.localeCompare(b.month)
  );

  const { totalCareOfCommission, totalServiceCharge, careOfTotals } =
    summarizeCareOf(careOfBookings);

  res.json({
    success: true,
    data: {
      bookingCounts,
      revenueStats: {
        totalInvoiced,
        totalPaid,
        totalOutstanding: totalInvoiced - totalPaid,
      },
      receivedPayments,
      supplierPayments,
      expenses,
      operatingProfit: receivedPayments - supplierPayments - expenses,
      totalServiceCharge,
      totalCareOfCommission,
      netCompanyProfit:
        receivedPayments - supplierPayments - expenses - totalCareOfCommission,
      careOfTotals,
      overdueInvoices,
      pendingQuotations,
      pendingApplications,
      bookingsByService: bookingsByServiceAgg.map((r) => ({
        service: r._id,
        count: r.count,
      })),
      revenueByMonth,
    },
  });
});

// GET /api/reports/bookings
router.get('/bookings', async (req, res) => {
  const {
    service,
    status,
    careOf,
    customerId,
    supplierId,
    dateFrom,
    dateTo,
    page = 1,
    limit = 50,
  } = req.query;

  const query = {};
  if (service) query.service = service;
  if (status) query.status = status;
  if (careOf !== undefined) {
    if (careOf === 'Direct' || careOf === '') {
      query.careOf = { $in: ['', null] };
    } else {
      query.careOf = careOf;
    }
  }
  if (customerId) {
    query.customerId = mongoose.Types.ObjectId.isValid(customerId)
      ? new mongoose.Types.ObjectId(customerId)
      : customerId;
  }
  if (supplierId) {
    query.supplierId = mongoose.Types.ObjectId.isValid(supplierId)
      ? new mongoose.Types.ObjectId(supplierId)
      : supplierId;
  }
  if (dateFrom || dateTo) {
    query.bookingDate = {};
    if (dateFrom) query.bookingDate.$gte = new Date(dateFrom);
    if (dateTo) query.bookingDate.$lte = new Date(dateTo);
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Number(limit) || 50);

  const [count, bookings, agg, allMatchingBookings] = await Promise.all([
    Booking.countDocuments(query),
    Booking.find(query)
      .populate('customerId', 'name')
      .populate('supplierId', 'name category')
      .sort({ bookingDate: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Booking.aggregate([
      { $match: { ...query, status: { $ne: 'Cancelled' } } },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$price' },
          totalCost: { $sum: '$cost' },
        },
      },
    ]),
    Booking.find(query).select('price cost status careOf careOfRate').lean(),
  ]);

  const totalRevenue = agg[0]?.totalRevenue || 0;
  const totalCost = agg[0]?.totalCost || 0;
  const totalMargin = totalRevenue - totalCost;
  const { totalCareOfCommission, totalServiceCharge, careOfTotals } =
    summarizeCareOf(allMatchingBookings);

  res.json({
    success: true,
    count,
    page: pageNum,
    limit: limitNum,
    summary: {
      totalRevenue,
      totalCost,
      totalMargin,
      totalServiceCharge,
      totalCareOfCommission,
      netMargin: totalMargin - totalCareOfCommission,
      careOfTotals,
    },
    data: bookings,
  });
});

// GET /api/reports/financials
router.get('/financials', async (req, res) => {
  const { dateFrom, dateTo } = req.query;
  const { start, end } = getDateRange('custom', dateFrom, dateTo);

  const invoiceDateMatch = buildDateMatch('date', start, end);
  const paymentDateMatch = buildDateMatch('date', start, end);
  const expenseDateMatch = buildDateMatch('date', start, end);
  const cancelledBookingIds = await Booking.find({ status: 'Cancelled' }).distinct('_id');

  const [
    invoicesSummary,
    paymentsByMethod,
    expensesByCategory,
    topCustomers,
    customerReceivables,
    supplierCostsAgg,
    supplierPaymentsAgg,
    activeBookingsForServiceCharge,
  ] = await Promise.all([
    Invoice.aggregate([
      { $match: invoiceDateMatch },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalAmount: { $sum: '$amount' },
          totalPaid: { $sum: '$paid' },
        },
      },
    ]),
    Payment.aggregate([
      {
        $match: {
          ...paymentDateMatch,
          direction: 'Received',
          receiptStatus: 'Generated',
        },
      },
      {
        $group: {
          _id: '$method',
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]),
    Expense.aggregate([
      { $match: expenseDateMatch },
      {
        $group: {
          _id: '$category',
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]),
    Invoice.aggregate([
      {
        $match: {
          ...invoiceDateMatch,
          status: { $ne: 'Cancelled' },
          bookingId: { $nin: cancelledBookingIds },
        },
      },
      {
        $group: {
          _id: '$customerId',
          totalBilled: { $sum: '$amount' },
          totalPaid: { $sum: '$paid' },
        },
      },
      { $sort: { totalBilled: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'customers',
          localField: '_id',
          foreignField: '_id',
          as: 'customer',
        },
      },
      { $unwind: { path: '$customer', preserveNullAndEmptyArrays: true } },
    ]),
    Invoice.aggregate([
      {
        $match: {
          status: { $ne: 'Cancelled' },
          bookingId: { $nin: cancelledBookingIds },
        },
      },
      {
        $group: {
          _id: '$customerId',
          totalBilled: { $sum: '$amount' },
          totalPaid: { $sum: '$paid' },
        },
      },
      {
        $project: {
          totalBilled: 1,
          totalPaid: 1,
          outstanding: { $subtract: ['$totalBilled', '$totalPaid'] },
        },
      },
      { $match: { outstanding: { $gt: 0 } } },
      {
        $lookup: {
          from: 'customers',
          localField: '_id',
          foreignField: '_id',
          as: 'customer',
        },
      },
      { $unwind: { path: '$customer', preserveNullAndEmptyArrays: true } },
    ]),
    Booking.aggregate([
      { $match: { status: 'Confirmed', supplierId: { $ne: null } } },
      { $group: { _id: '$supplierId', totalCost: { $sum: '$cost' } } },
      {
        $lookup: {
          from: 'suppliers',
          localField: '_id',
          foreignField: '_id',
          as: 'supplier',
        },
      },
      { $unwind: { path: '$supplier', preserveNullAndEmptyArrays: true } },
    ]),
    Payment.aggregate([
      {
        $match: {
          direction: 'Supplier payment',
          receiptStatus: 'Generated',
        },
      },
      {
        $lookup: {
          from: 'bookings',
          localField: 'bookingId',
          foreignField: '_id',
          as: 'booking',
        },
      },
      { $unwind: { path: '$booking', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: '$booking.supplierId',
          totalPaid: { $sum: '$amount' },
        },
      },
    ]),
    Booking.find({ status: { $ne: 'Cancelled' } })
      .select('price cost status')
      .lean(),
  ]);

  const totalServiceCharge = activeBookingsForServiceCharge.reduce(
    (sum, b) => sum + Math.max(0, Number(b.price || 0) - Number(b.cost || 0)),
    0
  );

  const paidBySupplier = new Map();
  for (const row of supplierPaymentsAgg) {
    if (row._id) paidBySupplier.set(row._id.toString(), row.totalPaid);
  }

  const supplierPayables = supplierCostsAgg.map((row) => {
    const paid = paidBySupplier.get(row._id?.toString()) || 0;
    return {
      supplierId: row._id,
      supplierName: row.supplier?.name || 'Unknown',
      totalCost: row.totalCost,
      totalPaid: paid,
      payable: row.totalCost - paid,
    };
  });

  res.json({
    success: true,
    data: {
      invoicesSummary,
      paymentsByMethod,
      expensesByCategory,
      topCustomers,
      customerReceivables,
      supplierPayables,
      totalServiceCharge,
    },
  });
});

// GET /api/reports/export
router.get('/export', async (req, res) => {
  const { type, dateFrom, dateTo } = req.query;
  const rows = [];

  if (type === 'bookings') {
    const q = buildDateMatch('bookingDate', dateFrom ? new Date(dateFrom) : null, dateTo ? new Date(dateTo) : null);
    const items = await Booking.find(q).populate('customerId', 'name').sort({ bookingDate: -1 });
    rows.push('Reference,Customer,Service,Origin,Destination,Travel Date,Selling Price,Cost,Margin,Status');
    for (const b of items) {
      rows.push([
        escapeCsv(b.reference),
        escapeCsv(b.customerId?.name),
        escapeCsv(b.service),
        escapeCsv(b.origin),
        escapeCsv(b.destination),
        escapeCsv(b.travelDate ? new Date(b.travelDate).toISOString().split('T')[0] : ''),
        b.price || 0,
        b.cost || 0,
        (b.price || 0) - (b.cost || 0),
        escapeCsv(b.status),
      ].join(','));
    }
  } else if (type === 'invoices') {
    const q = buildDateMatch('date', dateFrom ? new Date(dateFrom) : null, dateTo ? new Date(dateTo) : null);
    const items = await Invoice.find(q).populate('customerId', 'name').populate('bookingId', 'reference').sort({ date: -1 });
    rows.push('Reference,Customer,Booking,Invoice Date,Due Date,Total Amount,Amount Paid,Balance,Status');
    for (const inv of items) {
      rows.push([
        escapeCsv(inv.reference),
        escapeCsv(inv.customerId?.name),
        escapeCsv(inv.bookingId?.reference),
        escapeCsv(inv.date ? new Date(inv.date).toISOString().split('T')[0] : ''),
        escapeCsv(inv.dueDate ? new Date(inv.dueDate).toISOString().split('T')[0] : ''),
        inv.amount || 0,
        inv.paid || 0,
        (inv.amount || 0) - (inv.paid || 0),
        escapeCsv(inv.status),
      ].join(','));
    }
  } else if (type === 'payments') {
    const q = buildDateMatch('date', dateFrom ? new Date(dateFrom) : null, dateTo ? new Date(dateTo) : null);
    const items = await Payment.find(q).populate('customerId', 'name').populate('invoiceId', 'reference').sort({ date: -1 });
    rows.push('Reference,Customer,Invoice,Date,Method,Amount,Direction,Receipt Status');
    for (const p of items) {
      rows.push([
        escapeCsv(p.reference),
        escapeCsv(p.customerId?.name),
        escapeCsv(p.invoiceId?.reference),
        escapeCsv(p.date ? new Date(p.date).toISOString().split('T')[0] : ''),
        escapeCsv(p.method),
        p.amount || 0,
        escapeCsv(p.direction),
        escapeCsv(p.receiptStatus),
      ].join(','));
    }
  } else if (type === 'expenses') {
    const q = buildDateMatch('date', dateFrom ? new Date(dateFrom) : null, dateTo ? new Date(dateTo) : null);
    const items = await Expense.find(q).sort({ date: -1 });
    rows.push('Date,Category,Description,Amount,Method,Reference,Recorded By');
    for (const e of items) {
      rows.push([
        escapeCsv(e.date ? new Date(e.date).toISOString().split('T')[0] : ''),
        escapeCsv(e.category),
        escapeCsv(e.description),
        e.amount || 0,
        escapeCsv(e.method),
        escapeCsv(e.reference),
        escapeCsv(e.recordedBy),
      ].join(','));
    }
  } else if (type === 'applications') {
    const q = buildDateMatch('date', dateFrom ? new Date(dateFrom) : null, dateTo ? new Date(dateTo) : null);
    const items = await Application.find(q).populate('customerId', 'name').sort({ date: -1 });
    rows.push('Reference,Customer,Type,Kind,Destination,Status,Fee,Collected,Balance,Due Date');
    for (const a of items) {
      rows.push([
        escapeCsv(a.reference),
        escapeCsv(a.customerId?.name),
        escapeCsv(a.applicationType),
        escapeCsv(a.kind),
        escapeCsv(a.destination),
        escapeCsv(a.status),
        a.fee || 0,
        a.collectedAmount || 0,
        (a.fee || 0) - (a.collectedAmount || 0),
        escapeCsv(a.due ? new Date(a.due).toISOString().split('T')[0] : ''),
      ].join(','));
    }
  } else {
    return res.status(400).json({
      success: false,
      message: 'Invalid export type. Allowed: bookings, invoices, payments, expenses, applications',
    });
  }

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="wanderdunes-${type}-${Date.now()}.csv"`
  );
  res.send(rows.join('\n'));
});

export default router;
