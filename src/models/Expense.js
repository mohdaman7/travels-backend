import mongoose from 'mongoose';

const attachmentSchema = new mongoose.Schema(
  {
    name: { type: String },
    size: { type: String },
    type: { type: String },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const expenseSchema = new mongoose.Schema(
  {
    category: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    date: { type: Date, required: true },
    amount: { type: Number, required: true, min: 0.01 },
    method: {
      type: String,
      required: true,
      enum: ['Cash', 'UPI', 'Bank Transfer', 'Card', 'Cheque', 'Payment Link', 'Other'],
    },
    reference: { type: String },
    attachments: [attachmentSchema],
    recordedBy: { type: String },
  },
  { timestamps: true }
);

expenseSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

const Expense = mongoose.model('Expense', expenseSchema);
export default Expense;
