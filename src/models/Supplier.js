import mongoose from 'mongoose';

const supplierSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    contact: { type: String, trim: true },
    phone: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      unique: true,
      sparse: true,
    },
    city: { type: String, trim: true },
    active: { type: Boolean, default: true },
    serviceCategories: [
      {
        type: String,
        enum: ['Air', 'Bus', 'Train', 'Hotel', 'Holiday Package', 'Tour Package'],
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
