import mongoose from 'mongoose';

const workerSchema = new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  role: { type: String, trim: true, maxlength: 80, default: '' },
  phoneNumber: { type: String, trim: true, maxlength: 30, default: '' },
  dailyRate: { type: Number, required: true, min: 0 },
  active: { type: Boolean, default: true }
}, { timestamps: true });

workerSchema.index({ project: 1, name: 1 });

export default mongoose.models.Worker || mongoose.model('Worker', workerSchema);
