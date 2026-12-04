import mongoose from 'mongoose';

const supplierSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, trim: true, default: '' },
    contact: { type: String, trim: true },
    phone: { type: String, required: true, trim: true },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      unique: true,
      sparse: true,
      set: (v) => (v && v.trim() ? v.trim().toLowerCase() : undefined),
      validate: {
        validator: (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
        message: 'Invalid email format',
      },
    },
    city: { type: String, trim: true },
    active: { type: Boolean, default: true },
    serviceCategories: [
      {
        type: String,
        trim: true,
      },
    ],
  },
  { timestamps: true }
);

supplierSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

const Supplier = mongoose.model('Supplier', supplierSchema);
export default Supplier;
