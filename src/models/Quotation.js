import mongoose from 'mongoose';

const quotationItemSchema = new mongoose.Schema(
  {
    description: { type: String, required: true },
    amount: { type: Number, required: true },
  },
  { _id: true }
);

const quotationSchema = new mongoose.Schema(
  {
    reference: { type: String, unique: true, sparse: true },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
    },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
    date: { type: Date, default: Date.now },
    validUntil: { type: Date, required: true },
    service: { type: String, required: true },
    description: { type: String },
    items: [quotationItemSchema],
    amount: { type: Number, required: true },
    status: {
      type: String,
      enum: ['Draft', 'Sent', 'Accepted', 'Rejected', 'Expired'],
      default: 'Draft',
    },
    notes: { type: String },
    terms: { type: String },
    preparedBy: { type: String },
    sentAt: { type: Date },
    acceptedAt: { type: Date },
  },
  { timestamps: true }
);

quotationSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

const Quotation = mongoose.model('Quotation', quotationSchema);
export default Quotation;
