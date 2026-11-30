import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  worker: { type: mongoose.Schema.Types.ObjectId, ref: 'Worker', required: true },
  workerName: { type: String, required: true, trim: true },
  workDate: { type: Date, required: true },
  status: { type: String, enum: ['Full Day', 'Half Day', 'Absent'], required: true },
  dailyRate: { type: Number, required: true, min: 0 },
  wage: { type: Number, required: true, min: 0 },
  transcript: { type: String, maxlength: 2000, default: '' }
}, { timestamps: true });

attendanceSchema.index({ project: 1, workDate: -1, worker: 1 }, { unique: true });

export default mongoose.models.Attendance || mongoose.model('Attendance', attendanceSchema);
