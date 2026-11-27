import mongoose from 'mongoose';

const checklistItemSchema = new mongoose.Schema(
  {
    label: { type: String, required: true },
    status: {
      type: String,
      enum: ['Pending', 'Received', 'Verified', 'Rejected'],
      default: 'Pending',
    },
    notes: { type: String },
  },
  { _id: true }
);

const activityHistorySchema = new mongoose.Schema(
  {
    date: { type: Date, default: Date.now },
    action: { type: String, required: true },
    note: { type: String },
    agent: { type: String },
  },
  { _id: true }
);

const applicationSchema = new mongoose.Schema(
  {
    reference: { type: String, unique: true, sparse: true },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
    },
    kind: { type: String, required: true, enum: ['Visa', 'Passport'] },
    destination: { type: String, trim: true },
    applicationType: { type: String, required: true, trim: true },
    date: { type: Date, default: Date.now },
    submissionDate: { type: Date },
    expectedCompletion: { type: Date },
    travelDate: { type: Date },
    due: { type: Date, required: true },
    status: {
      type: String,
      enum: [
        'Documents Pending',
        'Ready for Submission',
        'Submitted',
        'Under Processing',
        'Approved',
        'Rejected',
        'Completed',
      ],
      default: 'Documents Pending',
    },
    fee: { type: Number, required: true },
    collectedAmount: { type: Number, default: 0 },
    paid: { type: Boolean, default: false },
    passportNumber: { type: String },
    trackingNumber: { type: String },
    notes: { type: String },
    checklistItems: [checklistItemSchema],
    activityHistory: [activityHistorySchema],
  },
  { timestamps: true }
);

applicationSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

const Application = mongoose.model('Application', applicationSchema);
export default Application;
