import mongoose from 'mongoose';

const materialDeliverySchema = new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  materialName: { type: String, required: true, trim: true, maxlength: 120 },
  supplier: { type: String, trim: true, maxlength: 120, default: '' },
  quantity: { type: Number, required: true, min: 0.001 },
  unit: { type: String, required: true, trim: true, maxlength: 40 },
  rate: { type: Number, min: 0, default: 0 },
  totalCost: { type: Number, min: 0, default: 0 },
  deliveryDate: { type: Date, required: true },
  notes: { type: String, trim: true, maxlength: 1000, default: '' },
  transcript: { type: String, maxlength: 2000, default: '' }
}, { timestamps: true });

materialDeliverySchema.index({ project: 1, deliveryDate: -1 });

export default mongoose.models.MaterialDelivery || mongoose.model('MaterialDelivery', materialDeliverySchema);
