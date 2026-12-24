import mongoose from 'mongoose';

const invoiceItemSchema = new mongoose.Schema(
  {
    description: { type: String, default: '' },
    passengerName: { type: String, trim: true },
    service: { type: String, trim: true },
    pnr: { type: String, trim: true },
    quantity: { type: Number, default: 1 },
    rate: { type: Number, default: 0 },
    amount: { type: Number, default: 0 },
  },
  { _id: true }
);

const invoiceSchema = new mongoose.Schema(
  {
    reference: { type: String, unique: true, sparse: true },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: false,
    },
    date: { type: Date, default: Date.now },
    dueDate: { type: Date, required: true },
    service: { type: String, trim: true },
    description: { type: String },
    serviceCharge: { type: Number, default: 0 },
    items: [invoiceItemSchema],
    amount: { type: Number, required: true },
    paid: { type: Number, default: 0 }, // recalculated from payments — never set by client
    status: {
      type: String,
      enum: ['Draft', 'Issued', 'Partially Paid', 'Paid', 'Due', 'Overdue', 'Cancelled'],
      default: 'Draft',
    },
    notes: { type: String },
    issuedAt: { type: Date },
  },
  { timestamps: true }
);

invoiceSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

const Invoice = mongoose.model('Invoice', invoiceSchema);
export default Invoice;
