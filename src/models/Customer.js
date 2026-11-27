import mongoose from 'mongoose';

const communicationHistorySchema = new mongoose.Schema(
  {
    date: { type: String }, // ISO date string
    type: {
      type: String,
      enum: ['Call', 'WhatsApp', 'Email', 'Meeting', 'Note'],
      required: true,
    },
    notes: { type: String, required: true },
    agent: { type: String },
  },
  { _id: true }
);

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      unique: true,
      sparse: true,
    },
    city: { type: String, required: true, trim: true },
    address: { type: String, trim: true },
    notes: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
    communicationHistory: [communicationHistorySchema],
  },
  { timestamps: false }
);

customerSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

const Customer = mongoose.model('Customer', customerSchema);
export default Customer;
