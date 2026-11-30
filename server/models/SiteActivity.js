import mongoose from 'mongoose';

const siteActivitySchema = new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true, trim: true, maxlength: 120 },
  details: { type: String, trim: true, maxlength: 1000, default: '' },
  occurredAt: { type: Date, default: Date.now }
}, { timestamps: false });

siteActivitySchema.index({ project: 1, occurredAt: -1 });

export default mongoose.models.SiteActivity || mongoose.model('SiteActivity', siteActivitySchema);
