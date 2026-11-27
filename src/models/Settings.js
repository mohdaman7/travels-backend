import mongoose from 'mongoose';

const settingsSchema = new mongoose.Schema(
  {
    agencyName: { type: String, default: 'Wanderdunes Travels' },
    agencyAddress: { type: String },
    agencyPhone: { type: String },
    agencyEmail: { type: String },
    agencyGST: { type: String },
    agencyLogo: { type: String },
    currency: { type: String, default: 'INR' },
    invoicePrefix: { type: String, default: 'INV-WDT' },
    bookingPrefix: { type: String, default: 'BK-WDT' },
    quotationPrefix: { type: String, default: 'QT-WDT' },
    receiptPrefix: { type: String, default: 'RCP-WDT' },
    applicationPrefix: { type: String, default: 'APP-WDT' },
    invoiceFooter: { type: String, default: 'Thank you for your business!' },
    termsAndConditions: { type: String },
  },
  { timestamps: true }
);

settingsSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

const Settings = mongoose.model('Settings', settingsSchema);
export default Settings;
