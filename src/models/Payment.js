import mongoose from 'mongoose';

const paymentItemSchema = new mongoose.Schema(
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

const paymentSchema = new mongoose.Schema(
  {
    reference: { type: String, unique: true, sparse: true },
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Invoice',
      required: false,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: false,
    },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
    date: { type: Date, default: Date.now },
    method: {
      type: String,
      required: true,
      enum: ['Cash', 'UPI', 'Bank Transfer', 'Card', 'Cheque', 'Payment Link', 'Other'],
    },
    depositAccount: { type: String, trim: true },
    amount: { type: Number, required: true, min: 0.01 },
    direction: {
      type: String,
      enum: ['Received', 'Supplier payment'],
      default: 'Received',
    },
    note: { type: String, default: '' },
    items: [paymentItemSchema],
    receiptStatus: {
      type: String,
      enum: ['Generated', 'Void'],
      default: 'Generated',
    },
    recordedBy: { type: String },
  },
  { timestamps: true }
);

paymentSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

const Payment = mongoose.model('Payment', paymentSchema);
export default Payment;
