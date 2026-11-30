import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  worker: { type: mongoose.Schema.Types.ObjectId, ref: 'Worker' },
  workerName: { type: String, trim: true, maxlength: 120, default: '' },
  type: { type: String, enum: ['Advance', 'Salary'], required: true },
  amount: { type: Number, required: true, min: 0.01 },
  transactionDate: { type: Date, required: true },
  notes: { type: String, trim: true, maxlength: 1000, default: '' },
  transcript: { type: String, maxlength: 2000, default: '' }
}, { timestamps: true });

transactionSchema.index({ project: 1, transactionDate: -1 });

export default mongoose.models.Transaction || mongoose.model('Transaction', transactionSchema);
