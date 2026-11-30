import { Router } from 'express';
import Project from '../models/Project.js';
import Worker from '../models/Worker.js';
import Attendance from '../models/Attendance.js';
import Transaction from '../models/Transaction.js';
import MaterialDelivery from '../models/MaterialDelivery.js';
import SiteActivity from '../models/SiteActivity.js';
import { requireAuth, requireProjectOwner } from '../middleware/auth.js';
import { parseVoice } from '../services/parseVoice.js';

const router = Router();
const projectFields = ['name', 'location', 'clientName', 'clientPhone', 'description', 'startDate', 'expectedCompletionDate', 'budget', 'status'];
const validStatuses = new Set(['Active', 'Completed', 'On Hold', 'Archived']);
const validDate = (value) => value === undefined || value === '' || (typeof value === 'string' && !Number.isNaN(Date.parse(value)));
const dateOnly = (value) => {
  const date = value ? new Date(value) : new Date();
  date.setUTCHours(0, 0, 0, 0);
  return date;
};
const todayRange = (value) => {
  const start = dateOnly(value);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);
  return { $gte: start, $lt: end };
};
const text = (value, max = 120) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;
const amount = (value, allowZero = false) => Number.isFinite(Number(value)) && (allowZero ? Number(value) >= 0 : Number(value) > 0);

function projectPayload(body) {
  const result = {};
  for (const key of projectFields) if (body[key] !== undefined) result[key] = body[key];
  if (result.name !== undefined && !text(result.name)) return 'Project name is required and must be 120 characters or fewer.';
  if (result.location !== undefined && !text(result.location, 200)) return 'Project location is required and must be 200 characters or fewer.';
  for (const field of ['clientName', 'clientPhone', 'description']) {
    if (result[field] !== undefined && typeof result[field] !== 'string') return `${field} must be text.`;
  }
  if (!validDate(result.startDate) || !validDate(result.expectedCompletionDate)) return 'Enter valid project dates.';
  if (result.startDate && result.expectedCompletionDate && new Date(result.expectedCompletionDate) < new Date(result.startDate)) {
    return 'Expected completion date must be on or after the project start date.';
  }
  if (result.budget !== undefined && result.budget !== '' && !amount(result.budget, true)) return 'Budget must be a non-negative number.';
  if (result.status !== undefined && !validStatuses.has(result.status)) return 'Choose Active, Completed, or On Hold.';
  if (result.budget === '') result.budget = undefined;
  for (const field of ['startDate', 'expectedCompletionDate']) if (result[field] === '') result[field] = undefined;
  return result;
}

async function activity(project, user, action, details = '') {
  await SiteActivity.create({ project: project._id, actor: user._id, action, details });
}

async function findWorker(projectId, name) {
  const workers = await Worker.find({ project: projectId, active: true });
  const value = String(name || '').trim().toLowerCase();
  const matches = workers.filter((worker) => worker.name.toLowerCase() === value);
  if (matches.length === 1) return matches[0];
  const firstNameMatches = workers.filter((worker) => worker.name.split(/\s+/)[0].toLowerCase() === value);
  return firstNameMatches.length === 1 ? firstNameMatches[0] : null;
}

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const projects = await Project.find({ owner: req.user._id, status: { $ne: 'Archived' } }).sort({ updatedAt: -1 }).lean();
    res.json(projects);
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const payload = projectPayload(req.body || {});
    if (typeof payload === 'string') return res.status(400).json({ error: payload });
    if (!payload.name || !payload.location) return res.status(400).json({ error: 'Project name and location are required.' });
    const project = await Project.create({ ...payload, owner: req.user._id });
    await activity(project, req.user, 'Project created', project.name);
    res.status(201).json(project);
  } catch (error) {
    next(error);
  }
});

router.use('/:projectId', requireProjectOwner);

router.get('/:projectId', (req, res) => res.json(req.project));

router.put('/:projectId', async (req, res, next) => {
  try {
    const payload = projectPayload(req.body || {});
    if (typeof payload === 'string') return res.status(400).json({ error: payload });
    if (!Object.keys(payload).length) return res.status(400).json({ error: 'Provide at least one project field to update.' });
    Object.assign(req.project, payload);
    await req.project.save();
    await activity(req.project, req.user, 'Project updated', req.project.name);
    res.json(req.project);
  } catch (error) {
    next(error);
  }
});

router.delete('/:projectId', async (req, res, next) => {
  try {
    const projectId = req.project._id;
    await Promise.all([
      Worker.deleteMany({ project: projectId }),
      Attendance.deleteMany({ project: projectId }),
      Transaction.deleteMany({ project: projectId }),
      MaterialDelivery.deleteMany({ project: projectId }),
      SiteActivity.deleteMany({ project: projectId })
    ]);
    await Project.deleteOne({ _id: projectId, owner: req.user._id });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

router.route('/:projectId/workers')
  .get(async (req, res, next) => {
    try {
      res.json(await Worker.find({ project: req.project._id }).sort({ active: -1, name: 1 }));
    } catch (error) { next(error); }
  })
  .post(async (req, res, next) => {
    try {
      const { name, role = '', phoneNumber = '', dailyRate } = req.body || {};
      if (!text(name) || !amount(dailyRate, true)) return res.status(400).json({ error: 'Worker name and a valid non-negative daily rate are required.' });
      if (typeof role !== 'string' || typeof phoneNumber !== 'string') return res.status(400).json({ error: 'Role and phone number must be text.' });
      const worker = await Worker.create({ project: req.project._id, name: name.trim(), role: role.trim(), phoneNumber: phoneNumber.trim(), dailyRate: Number(dailyRate) });
      await activity(req.project, req.user, 'Worker added', worker.name);
      res.status(201).json(worker);
    } catch (error) { next(error); }
  });

router.route('/:projectId/workers/:workerId')
  .put(async (req, res, next) => {
    try {
      const worker = await Worker.findOne({ _id: req.params.workerId, project: req.project._id });
      if (!worker) return res.status(404).json({ error: 'Worker not found.' });
      const { name, role, phoneNumber, dailyRate, active } = req.body || {};
      if (name !== undefined && !text(name)) return res.status(400).json({ error: 'Worker name is required.' });
      if (dailyRate !== undefined && !amount(dailyRate, true)) return res.status(400).json({ error: 'Daily rate must be non-negative.' });
      if (name !== undefined) worker.name = name.trim();
      if (role !== undefined) worker.role = String(role).trim();
      if (phoneNumber !== undefined) worker.phoneNumber = String(phoneNumber).trim();
      if (dailyRate !== undefined) worker.dailyRate = Number(dailyRate);
      if (active !== undefined) worker.active = Boolean(active);
      await worker.save();
      await activity(req.project, req.user, 'Worker updated', worker.name);
      res.json(worker);
    } catch (error) { next(error); }
  })
  .delete(async (req, res, next) => {
    try {
      const worker = await Worker.findOneAndDelete({ _id: req.params.workerId, project: req.project._id });
      if (!worker) return res.status(404).json({ error: 'Worker not found.' });
      await activity(req.project, req.user, 'Worker removed', worker.name);
      res.status(204).end();
    } catch (error) { next(error); }
  });

router.get('/:projectId/attendance', async (req, res, next) => {
  try {
    if (req.query.date && !validDate(req.query.date)) return res.status(400).json({ error: 'Attendance date is invalid.' });
    res.json(await Attendance.find({
      project: req.project._id,
      ...(req.query.date ? { workDate: todayRange(req.query.date) } : {})
    }).sort({ workDate: -1, workerName: 1 }));
  } catch (error) { next(error); }
});

router.post('/:projectId/attendance', async (req, res, next) => {
  try {
    const { records, date, transcript = '' } = req.body || {};
    if (!Array.isArray(records) || !records.length) return res.status(400).json({ error: 'At least one attendance record is required.' });
    if (records.length > 500 || !validDate(date)) return res.status(400).json({ error: 'Attendance list or date is invalid.' });
    const workDate = dateOnly(date);
    const operations = [];
    const recordedWorkers = new Set();
    for (const row of records) {
      if (!['Full Day', 'Half Day', 'Absent'].includes(row.status)) return res.status(400).json({ error: 'Attendance status must be Full Day, Half Day, or Absent.' });
      if (!/^[a-f\d]{24}$/i.test(row.workerId || '')) return res.status(400).json({ error: 'An attendance record references an invalid worker.' });
      const worker = await Worker.findOne({ _id: row.workerId, project: req.project._id, active: true });
      if (!worker) return res.status(400).json({ error: 'An attendance worker does not belong to this project.' });
      if (recordedWorkers.has(String(worker._id))) return res.status(400).json({ error: 'A worker can only have one attendance status per date.' });
      recordedWorkers.add(String(worker._id));
      const wage = row.status === 'Full Day' ? worker.dailyRate : row.status === 'Half Day' ? Math.round(worker.dailyRate / 2) : 0;
      operations.push({
        updateOne: {
          filter: { project: req.project._id, worker: worker._id, workDate },
          update: { $set: { project: req.project._id, recordedBy: req.user._id, worker: worker._id, workerName: worker.name, workDate, status: row.status, dailyRate: worker.dailyRate, wage, transcript: String(transcript).slice(0, 2000) } },
          upsert: true
        }
      });
    }
    await Attendance.bulkWrite(operations, { ordered: true });
    await activity(req.project, req.user, 'Attendance recorded', workDate.toISOString().slice(0, 10));
    res.json(await Attendance.find({ project: req.project._id, workDate }).sort({ workerName: 1 }));
  } catch (error) { next(error); }
});

router.route('/:projectId/transactions')
  .get(async (req, res, next) => {
    try {
      res.json(await Transaction.find({ project: req.project._id }).sort({ transactionDate: -1, createdAt: -1 }).limit(500));
    } catch (error) { next(error); }
  })
  .post(async (req, res, next) => {
    try {
      const { type, workerId, workerName, amount: value, transactionDate, notes = '', transcript = '' } = req.body || {};
      if (!['Advance', 'Salary'].includes(type) || !amount(value) || !validDate(transactionDate)) return res.status(400).json({ error: 'Choose Advance or Salary, enter a positive amount, and provide a valid date.' });
      if (typeof notes !== 'string') return res.status(400).json({ error: 'Notes must be text.' });
      let worker = null;
      if (workerId) {
        if (!/^[a-f\d]{24}$/i.test(workerId)) return res.status(400).json({ error: 'Worker is invalid.' });
        worker = await Worker.findOne({ _id: workerId, project: req.project._id });
        if (!worker) return res.status(400).json({ error: 'Worker does not belong to this project.' });
      } else if (workerName) worker = await findWorker(req.project._id, workerName);
      if (workerName && !worker) return res.status(400).json({ error: 'Choose a worker from this project.' });
      const transaction = await Transaction.create({
        project: req.project._id, recordedBy: req.user._id, worker: worker?._id, workerName: worker?.name || '',
        type, amount: Number(value), transactionDate: dateOnly(transactionDate),
        notes: notes.trim(), transcript: String(transcript).slice(0, 2000)
      });
      await activity(req.project, req.user, `${type} recorded`, worker?.name || `₹${value}`);
      res.status(201).json(transaction);
    } catch (error) { next(error); }
  });

router.route('/:projectId/materials')
  .get(async (req, res, next) => {
    try {
      res.json(await MaterialDelivery.find({ project: req.project._id }).sort({ deliveryDate: -1, createdAt: -1 }).limit(500));
    } catch (error) { next(error); }
  })
  .post(async (req, res, next) => {
    try {
      const { materialName, supplier = '', quantity, unit, rate = 0, deliveryDate, notes = '', transcript = '' } = req.body || {};
      if (!text(materialName) || !text(unit, 40) || !amount(quantity) || !amount(rate, true) || !validDate(deliveryDate)) {
        return res.status(400).json({ error: 'Material, positive quantity, unit, non-negative rate, and valid delivery date are required.' });
      }
      const delivery = await MaterialDelivery.create({
        project: req.project._id, recordedBy: req.user._id, materialName: materialName.trim(), supplier: String(supplier).trim(),
        quantity: Number(quantity), unit: unit.trim(), rate: Number(rate),
        totalCost: Number((Number(quantity) * Number(rate)).toFixed(2)),
        deliveryDate: dateOnly(deliveryDate), notes: String(notes).trim(), transcript: String(transcript).slice(0, 2000)
      });
      await activity(req.project, req.user, 'Material delivery recorded', `${delivery.quantity} ${delivery.unit} ${delivery.materialName}`);
      res.status(201).json(delivery);
    } catch (error) { next(error); }
  });

router.get('/:projectId/parse-voice', (_req, res) => {
  res.status(405).json({ error: 'Use POST to parse a voice update.' });
});

router.post('/:projectId/parse-voice', async (req, res, next) => {
  try {
    const { transcript, localDate, queryWorkerName, queryDateOverride } = req.body || {};
    if (!text(transcript, 2000)) return res.status(400).json({ error: 'A non-empty transcript of 2000 characters or fewer is required.' });
    if (localDate !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(localDate)) return res.status(400).json({ error: 'Voice command date reference is invalid.' });
    const workers = await Worker.find({ project: req.project._id, active: true }).select('name role dailyRate').lean();
    const parsed = await parseVoice(transcript.trim(), workers, localDate);
    if (parsed.intent === 'report-query' && queryDateOverride) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(queryDateOverride) || !validDate(queryDateOverride)) {
        return res.status(400).json({ error: 'Choose a valid date for the report.' });
      }
      parsed.date = queryDateOverride;
      parsed.dateClarification = '';
    }
    if (parsed.intent === 'payment-query' && queryWorkerName) {
      const worker = workers.find((item) => item.name.toLowerCase() === String(queryWorkerName).trim().toLowerCase());
      if (!worker) return res.status(400).json({ error: 'Choose a worker registered in this project.' });
      parsed.query.workerName = worker.name;
      parsed.clarification = '';
    }
    if (parsed.intent === 'report-query' && !parsed.dateClarification) {
      const range = todayRange(parsed.date);
      const [attendance, transactions, materials] = await Promise.all([
        Attendance.find({ project: req.project._id, workDate: range }).lean(),
        Transaction.find({ project: req.project._id, transactionDate: range }).lean(),
        MaterialDelivery.find({ project: req.project._id, deliveryDate: range }).lean()
      ]);
      parsed.queryResult = {
        date: parsed.date,
        presentCount: attendance.filter((item) => item.status !== 'Absent').length,
        attendanceCount: attendance.length,
        advances: transactions.filter((item) => item.type === 'Advance').reduce((sum, item) => sum + item.amount, 0),
        materials: materials.map(({ materialName, quantity, unit }) => ({ materialName, quantity, unit }))
      };
    } else if (parsed.intent === 'payment-query' && parsed.query.workerName) {
      const worker = workers.find((item) => item.name === parsed.query.workerName);
      if (worker) {
        const [attendance, salaryTransactions, advanceTransactions] = await Promise.all([
          Attendance.find({ project: req.project._id, worker: worker._id }).select('wage').lean(),
          Transaction.find({ project: req.project._id, worker: worker._id, type: 'Salary' }).select('amount').lean(),
          Transaction.find({ project: req.project._id, worker: worker._id, type: 'Advance' }).select('amount').lean()
        ]);
        parsed.queryResult = {
          workerName: worker.name,
          earnedWages: attendance.reduce((sum, item) => sum + item.wage, 0),
          salaryPaid: salaryTransactions.reduce((sum, item) => sum + item.amount, 0),
          advances: advanceTransactions.reduce((sum, item) => sum + item.amount, 0)
        };
      }
    }
    res.json(parsed);
  } catch (error) { next(error); }
});

router.post('/:projectId/voice-actions', async (req, res, next) => {
  try {
    const { entries, transcript = '', date } = req.body || {};
    if (!Array.isArray(entries) || !entries.length || entries.length > 100) return res.status(400).json({ error: 'Confirm one to 100 reviewed voice entries before saving.' });
    if (date !== undefined && !validDate(date)) return res.status(400).json({ error: 'Voice update date is invalid.' });
    const workDate = dateOnly(date);
    const attendanceRows = [];
    const voiceAttendanceWorkers = new Set();
    const transactionRows = [];
    const materialRows = [];
    for (const entry of entries) {
      if (entry.category === 'attendance') {
        const worker = await findWorker(req.project._id, entry.workerName);
        if (!worker) return res.status(400).json({ error: `Worker "${entry.workerName}" is not in this project.` });
        if (voiceAttendanceWorkers.has(String(worker._id))) return res.status(400).json({ error: `${worker.name} appears more than once in this attendance update.` });
        voiceAttendanceWorkers.add(String(worker._id));
        const status = ['Half Day', 'Absent'].includes(entry.dayType) ? entry.dayType : 'Full Day';
        const wage = status === 'Half Day' ? Math.round(worker.dailyRate / 2) : status === 'Absent' ? 0 : worker.dailyRate;
        attendanceRows.push({
          updateOne: {
            filter: { project: req.project._id, worker: worker._id, workDate },
            update: { $set: { project: req.project._id, recordedBy: req.user._id, worker: worker._id, workerName: worker.name, workDate, status, dailyRate: worker.dailyRate, wage, transcript: String(transcript).slice(0, 2000) } },
            upsert: true
          }
        });
      } else if (entry.category === 'advance') {
        const worker = await findWorker(req.project._id, entry.workerName);
        if (!worker || !amount(entry.amount)) return res.status(400).json({ error: `Advance needs a project worker and positive amount.` });
        transactionRows.push({
          project: req.project._id, recordedBy: req.user._id, worker: worker._id, workerName: worker.name, type: 'Advance',
          amount: Number(entry.amount), transactionDate: workDate, transcript: String(transcript).slice(0, 2000)
        });
      } else if (entry.category === 'material') {
        if (!text(entry.materialName) || !text(entry.unit, 40) || !amount(entry.quantity)) return res.status(400).json({ error: 'Material entries need a name, positive quantity, and unit.' });
        materialRows.push({
          project: req.project._id, recordedBy: req.user._id, materialName: entry.materialName.trim(), quantity: Number(entry.quantity),
          unit: entry.unit.trim(), rate: 0, totalCost: 0, deliveryDate: workDate,
          transcript: String(transcript).slice(0, 2000)
        });
      } else return res.status(400).json({ error: 'Voice entry category is not supported.' });
    }
    if (attendanceRows.length) await Attendance.bulkWrite(attendanceRows, { ordered: true });
    const [transactions, materials] = await Promise.all([
      transactionRows.length ? Transaction.insertMany(transactionRows) : [],
      materialRows.length ? MaterialDelivery.insertMany(materialRows) : []
    ]);
    await activity(req.project, req.user, 'Voice update confirmed', `${entries.length} reviewed entries saved`);
    res.status(201).json({ transactions, materials, attendance: attendanceRows.length });
  } catch (error) { next(error); }
});

router.get('/:projectId/reports/daily', async (req, res, next) => {
  try {
    if (req.query.date && !validDate(req.query.date)) return res.status(400).json({ error: 'Report date is invalid.' });
    const range = todayRange(req.query.date);
    const [attendance, transactions, materials, activities] = await Promise.all([
      Attendance.find({ project: req.project._id, workDate: range }).sort({ workerName: 1 }),
      Transaction.find({ project: req.project._id, transactionDate: range }).sort({ createdAt: -1 }),
      MaterialDelivery.find({ project: req.project._id, deliveryDate: range }).sort({ createdAt: -1 }),
      SiteActivity.find({ project: req.project._id, occurredAt: range }).sort({ occurredAt: -1 }).limit(25)
    ]);
    res.json({
      project: req.project,
      date: dateOnly(req.query.date),
      attendance,
      presentCount: attendance.filter((item) => item.status !== 'Absent').length,
      advances: transactions.filter((item) => item.type === 'Advance'),
      salaryPayments: transactions.filter((item) => item.type === 'Salary'),
      advanceTotal: transactions.filter((item) => item.type === 'Advance').reduce((sum, item) => sum + item.amount, 0),
      salaryTotal: transactions.filter((item) => item.type === 'Salary').reduce((sum, item) => sum + item.amount, 0),
      materials,
      materialCost: materials.reduce((sum, item) => sum + item.totalCost, 0),
      activities
    });
  } catch (error) { next(error); }
});

export default router;
