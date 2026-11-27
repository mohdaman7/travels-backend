import mongoose from 'mongoose';

const passengerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    type: { type: String, enum: ['Adult', 'Child', 'Infant'], default: 'Adult' },
    phone: { type: String },
    passportNumber: { type: String },
    seatPreference: { type: String },
  },
  { _id: true }
);

const supplierOptionSchema = new mongoose.Schema(
  {
    supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier' },
    supplierName: { type: String },
    price: { type: Number, required: true },
    baggage: { type: String },
    hotelCategory: { type: String },
    cancellationConditions: { type: String },
    validity: { type: String },
    serviceDetails: { type: String },
    selected: { type: Boolean, default: false },
  },
  { _id: true }
);

const activityLogSchema = new mongoose.Schema(
  {
    date: { type: Date, default: Date.now },
    action: { type: String, required: true },
    note: { type: String },
    agent: { type: String },
  },
  { _id: true }
);

const bookingSchema = new mongoose.Schema(
  {
    reference: { type: String, unique: true, sparse: true },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
    },
    supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier' },
    service: {
      type: String,
      required: true,
      enum: ['Air', 'Bus', 'Train', 'Hotel', 'Holiday Package', 'Tour Package'],
    },
    status: {
      type: String,
      enum: [
        'Inquiry',
        'Quotation Sent',
        'Confirmed',
        'Document Issued',
        'Completed',
        'Cancelled',
      ],
      default: 'Inquiry',
    },
    stage: {
      type: String,
      enum: [
        'enquiry',
        'supplier_comparison',
        'quotation',
        'confirmation',
        'invoiced',
        'travel_document',
        'completed',
      ],
      default: 'enquiry',
    },
    bookingDate: { type: Date, default: Date.now },
    travelDate: { type: Date },
    origin: { type: String, trim: true },
    destination: { type: String, trim: true },
    description: { type: String },
    supplierReference: { type: String },
    cost: { type: Number, default: 0 },
    price: { type: Number, default: 0 },
    received: { type: Number, default: 0 },
    notes: { type: String, default: '' },
    travelDocumentStatus: {
      type: String,
      enum: ['Draft', 'Confirmed Details', 'Issued to Customer'],
    },
    passengers: [passengerSchema],
    supplierOptions: [supplierOptionSchema],
    activityLog: [activityLogSchema],
  },
  { timestamps: true }
);

// Virtual: margin
bookingSchema.virtual('margin').get(function () {
  return this.price - this.cost;
});

bookingSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

const Booking = mongoose.model('Booking', bookingSchema);
export default Booking;
