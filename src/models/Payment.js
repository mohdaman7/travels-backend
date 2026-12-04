import mongoose from 'mongoose';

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
