import { useMemo, useState } from 'react';
import { Check, Headphones, Plus, Trash2, Users, Wallet, Package, X } from 'lucide-react';
import { summarizeParsed } from '../hinglishParser.js';

const categoryConfig = [
  { key: 'attendance', label: 'Labour attendance', Icon: Users },
  { key: 'advances', label: 'Cash advances', Icon: Wallet },
  { key: 'materials', label: 'Material deliveries', Icon: Package }
];

export default function VerificationModal({ parsed, setParsed, workers, transcript, onConfirm, onClose, onAddWorker, onResolveQuery, saving }) {
  const [speechMessage, setSpeechMessage] = useState('');
  const [validationMessage, setValidationMessage] = useState('');
  const [queryWorkerSelection, setQueryWorkerSelection] = useState('');
  const [queryDateSelection, setQueryDateSelection] = useState(parsed.date || '');
  const summary = useMemo(() => summarizeParsed(parsed), [parsed]);

  function updateItem(category, index, field, value) {
    const selectedWorker = field === 'workerName' ? workers.find((worker) => worker.name === value) : null;
    setParsed((previous) => ({
      ...previous,
      [category]: previous[category].map((item, itemIndex) => itemIndex === index
        ? {
          ...item,
          [field]: ['amount', 'quantity', 'wage', 'dailyRate'].includes(field) ? Number(value) : value,
          ...(field === 'workerName' ? { needsWorkerConfirmation: false, suggestedWorkerName: '' } : {}),
          ...(field === 'workerName' && category === 'attendance' && selectedWorker ? {
            role: selectedWorker.role || '',
            dailyRate: Number(selectedWorker.dailyRate || 0),
            wage: item.dayType === 'Absent' ? 0 : Math.round(Number(selectedWorker.dailyRate || 0) * (item.dayType === 'Half Day' ? 0.5 : 1))
          } : {}),
          ...(field === 'unit' ? { needsUnit: false } : {})
        }
        : item)
    }));
  }

  function addItem(category) {
    const firstWorker = workers[0];
    const defaults = {
      attendance: { workerName: firstWorker?.name || '', role: firstWorker?.role || '', dayType: 'Full Day', dailyRate: firstWorker?.dailyRate || 0, wage: firstWorker?.dailyRate || 0 },
      advances: { workerName: firstWorker?.name || '', amount: 0 },
      materials: { materialName: '', quantity: 1, unit: 'bags' }
    };
    setParsed((previous) => ({ ...previous, [category]: [...previous[category], defaults[category]] }));
  }

  function removeItem(category, index) {
    setParsed((previous) => ({ ...previous, [category]: previous[category].filter((_, itemIndex) => itemIndex !== index) }));
  }

  function updateDayType(index, dayType) {
    const item = parsed.attendance[index];
    const wage = dayType === 'Absent' ? 0 : Math.round(Number(item.dailyRate) * (dayType === 'Half Day' ? 0.5 : 1));
    setParsed((previous) => ({
      ...previous,
      attendance: previous.attendance.map((row, itemIndex) => itemIndex === index ? { ...row, dayType, wage } : row)
    }));
  }

  function listenAndVerify() {
    if (!('speechSynthesis' in window)) {
      setSpeechMessage('Speech readout is not supported in this browser. Please review the text below.');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(summary);
    utterance.lang = /[\u0900-\u097F]/.test(transcript) ? 'hi-IN' : 'en-IN';
    const preferred = window.speechSynthesis.getVoices().find((voice) => voice.lang.toLowerCase().startsWith(utterance.lang.toLowerCase().slice(0, 2)));
    if (preferred) utterance.voice = preferred;
    utterance.onerror = () => setSpeechMessage('Could not play speech verification. Please review the summary text.');
    utterance.onend = () => setSpeechMessage('');
    setSpeechMessage('Playing your site update…');
    window.speechSynthesis.speak(utterance);
  }

  function confirm() {
    if (parsed.dateClarification) {
      setValidationMessage('Choose the correct date before saving this update.');
      return;
    }
    const entries = [
      ...parsed.attendance.map((item) => ({ ...item, category: 'attendance' })),
      ...parsed.advances.map((item) => ({ ...item, category: 'advance' })),
      ...parsed.materials.map((item) => ({ ...item, category: 'material' }))
    ];
    const invalid = entries.some((item) => (
      (item.category === 'attendance' && (!item.workerName.trim() || item.needsWorkerConfirmation || !Number.isFinite(item.wage) || item.wage < 0)) ||
      (item.category === 'advance' && (!item.workerName.trim() || item.needsWorkerConfirmation || !Number.isFinite(item.amount) || item.amount <= 0)) ||
      (item.category === 'material' && (!item.materialName.trim() || !Number.isFinite(item.quantity) || item.quantity <= 0 || !item.unit.trim() || item.needsUnit))
    ));
    if (!entries.length || invalid) {
      setValidationMessage(invalid ? 'Resolve every worker suggestion, choose any unclear units, and check names, amounts, and quantities before saving.' : 'Add at least one entry before saving.');
      return;
    }
    setValidationMessage('');
    onConfirm(entries, parsed.date);
  }

  const queryOnly = parsed.intent === 'report-query' || parsed.intent === 'payment-query';
  const queryResult = parsed.queryResult;
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-ink/70 p-3 backdrop-blur-sm sm:p-6" role="dialog" aria-modal="true" aria-labelledby="verify-title">
      <div className="mx-auto my-2 max-w-5xl rounded-2xl bg-white shadow-2xl sm:my-6">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-ink px-5 py-5 text-white sm:px-7">
          <div>
            <p className="mb-1 text-xs font-black uppercase tracking-[.16em] text-amber-300">Mandatory review before save</p>
            <h2 id="verify-title" className="text-xl font-black sm:text-2xl">{queryOnly ? 'Project information' : 'Verify your site entries'}</h2>
            <p className="mt-1 text-sm text-slate-300">Edit every detail. Nothing is saved until you confirm.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close verification" className="touch-button h-11 w-11 shrink-0 justify-center rounded-xl text-slate-200 hover:bg-white/10"><X size={21} /></button>
        </div>
        <div className="space-y-6 p-4 sm:p-7">
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
            <p className="mb-1 text-xs font-black uppercase tracking-wide text-amber-900">Read-back summary</p>
            <p className="text-sm font-semibold leading-6 text-slate-800">{summary}</p>
            {speechMessage && <p role="status" className="mt-2 text-sm font-bold text-amber-800">{speechMessage}</p>}
            <button type="button" onClick={listenAndVerify} className="touch-button mt-3 gap-2 rounded-lg border border-amber-600 bg-white px-4 text-sm font-extrabold text-amber-900 hover:bg-amber-100">
              <Headphones size={17} /> Listen & Verify
            </button>
          </div>

          {parsed.clarification && <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm font-bold leading-6 text-rose-900">
            <p>{parsed.clarification}</p>
            {onAddWorker && <button type="button" onClick={onAddWorker} className="mt-2 underline underline-offset-2">Go to Workers Management</button>}
          </div>}
          {parsed.dateClarification && <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-950">{parsed.dateClarification}</p>}

          {queryOnly ? (
            <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="font-black text-ink">{parsed.intent === 'report-query' ? 'Daily project report' : 'Worker payment summary'}</h3>
              {!queryResult ? <>
                <p className="mt-2 text-sm text-slate-600">{parsed.clarification || parsed.dateClarification || 'No matching project data was found for this request.'}</p>
                {parsed.intent === 'payment-query' && onResolveQuery && <div className="mt-3 flex flex-wrap items-end gap-3">
                  <label><span className="field-label">Project worker</span><select value={queryWorkerSelection} onChange={(event) => setQueryWorkerSelection(event.target.value)} className="field-input"><option value="">Select worker</option>{workers.map((worker) => <option key={worker._id} value={worker.name}>{worker.name}</option>)}</select></label>
                  <button type="button" disabled={!queryWorkerSelection} onClick={() => onResolveQuery(queryWorkerSelection)} className="touch-button min-h-11 rounded-lg bg-ink px-4 font-bold text-white disabled:opacity-50">Show payment summary</button>
                </div>}
                {parsed.intent === 'report-query' && parsed.dateClarification && onResolveQuery && <div className="mt-3 flex flex-wrap items-end gap-3">
                  <label><span className="field-label">Report date</span><input type="date" value={queryDateSelection} onChange={(event) => setQueryDateSelection(event.target.value)} className="field-input" /></label>
                  <button type="button" disabled={!queryDateSelection} onClick={() => onResolveQuery('', queryDateSelection)} className="touch-button min-h-11 rounded-lg bg-ink px-4 font-bold text-white disabled:opacity-50">Show report for this date</button>
                </div>}
              </> : parsed.intent === 'report-query' ? (
                <div className="mt-3 space-y-2 text-sm font-semibold text-slate-700">
                  <p>Date: {queryResult.date}</p>
                  <p>Workers present: {queryResult.presentCount}</p>
                  <p>Advances given: ₹{Number(queryResult.advances || 0).toLocaleString('en-IN')}</p>
                  <p>Materials received: {queryResult.materials.length ? queryResult.materials.map((item) => `${item.quantity} ${item.unit} ${item.materialName}`).join(', ') : 'None recorded'}</p>
                </div>
              ) : (
                <div className="mt-3 space-y-2 text-sm font-semibold text-slate-700">
                  <p>Worker: {queryResult.workerName}</p>
                  <p>Recorded wages: ₹{Number(queryResult.earnedWages || 0).toLocaleString('en-IN')}</p>
                  <p>Salary paid: ₹{Number(queryResult.salaryPaid || 0).toLocaleString('en-IN')}</p>
                  <p>Advances: ₹{Number(queryResult.advances || 0).toLocaleString('en-IN')}</p>
                </div>
              )}
            </section>
          ) : (
          <>
          <label className="block max-w-xs"><span className="field-label">Entry date</span><input type="date" value={parsed.date || ''} onChange={(event) => {
            setParsed((previous) => ({ ...previous, date: event.target.value, dateClarification: '' }));
            setValidationMessage('');
          }} className="field-input" /></label>
          {categoryConfig.map(({ key, label, Icon }) => (
            <section key={key} className="rounded-xl border border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
                <h3 className="flex items-center gap-2 font-black text-ink"><Icon size={18} className="text-amber-600" />{label}</h3>
                <button type="button" onClick={() => addItem(key)} className="touch-button gap-1 rounded-lg px-3 text-sm font-extrabold text-amber-800 hover:bg-amber-100"><Plus size={16} /> Add row</button>
              </div>
              {parsed[key].length === 0 ? (
                <p className="px-4 py-5 text-sm text-slate-500">No entries detected. Add one if needed.</p>
              ) : (
                <div className="space-y-3 p-3 sm:p-4">
                  {parsed[key].map((item, index) => (
                    <div key={`${key}-${index}`} className="grid gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-12 sm:items-end">
                      {key === 'attendance' && <>
                        <label className="sm:col-span-4"><span className="field-label">Worker name</span>{item.needsWorkerConfirmation ? <><span className="mb-1 block text-xs font-bold text-amber-800">Possible match: {item.suggestedWorkerName}</span><select value={item.workerName} onChange={(event) => updateItem(key, index, 'workerName', event.target.value)} className="field-input"><option value="">Select registered worker</option>{workers.map((worker) => <option key={worker._id} value={worker.name}>{worker.name}</option>)}</select></> : <input list="worker-names" value={item.workerName} onChange={(event) => updateItem(key, index, 'workerName', event.target.value)} className="field-input" />}</label>
                        <label className="sm:col-span-2"><span className="field-label">Role</span><input value={item.role} onChange={(event) => updateItem(key, index, 'role', event.target.value)} className="field-input" /></label>
                        <label className="sm:col-span-2"><span className="field-label">Attendance</span><select value={item.dayType} onChange={(event) => updateDayType(index, event.target.value)} className="field-input"><option>Full Day</option><option>Half Day</option><option>Absent</option></select></label>
                        <label className="sm:col-span-2"><span className="field-label">Daily rate ₹</span><input type="number" min="0" value={item.dailyRate} onChange={(event) => updateItem(key, index, 'dailyRate', event.target.value)} className="field-input" /></label>
                        <label className="sm:col-span-1"><span className="field-label">Wage ₹</span><input type="number" min="0" value={item.wage} onChange={(event) => updateItem(key, index, 'wage', event.target.value)} className="field-input" /></label>
                      </>}
                      {key === 'advances' && <>
                        <label className="sm:col-span-6"><span className="field-label">Worker name</span>{item.needsWorkerConfirmation ? <><span className="mb-1 block text-xs font-bold text-amber-800">Possible match: {item.suggestedWorkerName}</span><select value={item.workerName} onChange={(event) => updateItem(key, index, 'workerName', event.target.value)} className="field-input"><option value="">Select registered worker</option>{workers.map((worker) => <option key={worker._id} value={worker.name}>{worker.name}</option>)}</select></> : <input list="worker-names" value={item.workerName} onChange={(event) => updateItem(key, index, 'workerName', event.target.value)} className="field-input" />}</label>
                        <label className="sm:col-span-4"><span className="field-label">Amount ₹</span><input type="number" min="1" value={item.amount} onChange={(event) => updateItem(key, index, 'amount', event.target.value)} className="field-input" /></label>
                      </>}
                      {key === 'materials' && <>
                        <label className="sm:col-span-5"><span className="field-label">Material</span><input list="material-names" value={item.materialName} onChange={(event) => updateItem(key, index, 'materialName', event.target.value)} className="field-input" /></label>
                        <label className="sm:col-span-3"><span className="field-label">Quantity</span><input type="number" min="0.01" step="any" value={item.quantity} onChange={(event) => updateItem(key, index, 'quantity', event.target.value)} className="field-input" /></label>
                        <label className="sm:col-span-3"><span className="field-label">Unit</span><input list="unit-options" value={item.unit} onChange={(event) => updateItem(key, index, 'unit', event.target.value)} className="field-input" /></label>
                      </>}
                      <button type="button" onClick={() => removeItem(key, index)} aria-label={`Delete ${label} row ${index + 1}`} className="touch-button h-11 justify-center rounded-lg px-3 text-rose-700 hover:bg-rose-100 sm:col-span-1"><Trash2 size={18} /></button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
          <datalist id="worker-names">{workers.map((worker) => <option key={worker.name} value={worker.name} />)}</datalist>
          <datalist id="material-names">{['Cement', 'Sand', 'Bricks', 'Sariya', 'Steel', 'Aggregate', 'Water'].map((name) => <option key={name} value={name} />)}</datalist>
          <datalist id="unit-options">{['bags', 'trolley', 'brass', 'pieces', 'kg', 'ton', 'litres', 'units'].map((unit) => <option key={unit} value={unit} />)}</datalist>
          </>
          )}
          {validationMessage && <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm font-bold text-rose-800">{validationMessage}</p>}
          <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="touch-button justify-center rounded-xl border border-slate-300 px-5 font-extrabold text-slate-700 hover:bg-slate-50">{queryOnly ? 'Close' : 'Keep editing later'}</button>
            {!queryOnly && <button type="button" onClick={confirm} disabled={saving} className="touch-button justify-center gap-2 rounded-xl bg-emerald-700 px-6 font-black text-white hover:bg-emerald-800 disabled:opacity-60">
              <Check size={19} /> {saving ? 'Saving confirmed entries…' : 'Confirm & Save to Site Log'}
            </button>}
          </div>
        </div>
      </div>
    </div>
  );
}
