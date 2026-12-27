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

const lineItemSchema = new mongoose.Schema(
  {
    id: { type: String },
    memberName: { type: String, trim: true },
    passengerType: {
      type: String,
      enum: ['Adult', 'Child', 'Infant'],
      default: 'Adult',
    },
    service: { type: String, trim: true },
    supplierId: { type: String },
    supplierReference: { type: String },
    origin: { type: String, trim: true },
    destination: { type: String, trim: true },
    cost: { type: Number, default: 0 },
    price: { type: Number, default: 0 },
    serviceCharge: { type: Number, default: 0 },
  },
  { _id: false }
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
      trim: true,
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
    issuedDate: { type: String, default: '' },
    travelDate: { type: Date },
    origin: { type: String, trim: true },
    destination: { type: String, trim: true },
    description: { type: String },
    supplierReference: { type: String },
    cost: { type: Number, default: 0 },
    price: { type: Number, default: 0 },
    serviceCharge: { type: Number, default: 0 },
    received: { type: Number, default: 0 },
    careOf: {
      type: String,
      trim: true,
      default: '',
    },
    careOfRate: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    notes: { type: String, default: '' },
    travelDocumentStatus: {
      type: String,
      enum: ['Draft', 'Confirmed Details', 'Issued to Customer'],
    },
    passengers: [passengerSchema],
    lineItems: [lineItemSchema],
    supplierOptions: [supplierOptionSchema],
    activityLog: [activityLogSchema],
  },
  { timestamps: true }
);

// Auto-set issuedDate and careOfRate when careOf is provided/cleared
bookingSchema.pre('validate', function (next) {
  if (!this.issuedDate) {
    const baseDate = this.bookingDate ? new Date(this.bookingDate) : new Date();
    if (!Number.isNaN(baseDate.getTime())) {
      this.issuedDate = baseDate.toISOString().split('T')[0];
    }
  }

  const trimmedCareOf = (this.careOf || '').trim();
  this.careOf = trimmedCareOf;

  if (
    this.careOfRate === undefined ||
    this.careOfRate === null ||
    (trimmedCareOf &&
      this.isModified('careOf') &&
      !this.isModified('careOfRate') &&
      this.careOfRate === 0)
  ) {
    this.careOfRate = trimmedCareOf ? 25 : 0;
  }

  const isCancelled = this.status === 'Cancelled';
  if (Array.isArray(this.lineItems) && this.lineItems.length > 0) {
    for (const item of this.lineItems) {
      item.serviceCharge = isCancelled
        ? 0
        : Math.max(0, Number(item.price || 0) - Number(item.cost || 0));
    }
  }
  this.serviceCharge = isCancelled
    ? 0
    : Math.max(0, Number(this.price || 0) - Number(this.cost || 0));

  next();
});

// Virtual: margin
bookingSchema.virtual('margin').get(function () {
  return this.price - this.cost;
});

// Virtual: careOfCommission
bookingSchema.virtual('careOfCommission').get(function () {
  if (this.status === 'Cancelled' || !this.careOf) return 0;
  const profit = Math.max(0, (this.price || 0) - (this.cost || 0));
  const rate = this.careOfRate || 25;
  return Math.round(profit * (rate / 100));
});

bookingSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    if (!ret.issuedDate && ret.bookingDate) {
      const d = new Date(ret.bookingDate);
      if (!Number.isNaN(d.getTime())) {
        ret.issuedDate = d.toISOString().split('T')[0];
      }
    }
    ret.serviceCharge =
      ret.status === 'Cancelled'
        ? 0
        : Math.max(0, Number(ret.price || 0) - Number(ret.cost || 0));
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

const Booking = mongoose.model('Booking', bookingSchema);
export default Booking;
