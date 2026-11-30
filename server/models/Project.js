import mongoose from 'mongoose';

const projectSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  location: { type: String, required: true, trim: true, maxlength: 200 },
  clientName: { type: String, trim: true, maxlength: 120, default: '' },
  clientPhone: { type: String, trim: true, maxlength: 30, default: '' },
  description: { type: String, trim: true, maxlength: 3000, default: '' },
  startDate: { type: Date },
  expectedCompletionDate: { type: Date },
  budget: { type: Number, min: 0 },
  status: { type: String, enum: ['Active', 'Completed', 'On Hold', 'Archived'], default: 'Active' }
}, { timestamps: true });

projectSchema.index({ owner: 1, updatedAt: -1 });

export default mongoose.models.Project || mongoose.model('Project', projectSchema);
