import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Banknote, CalendarDays, Check, Clipboard, ClipboardList, FileText, HardHat, LoaderCircle, LogOut, Package, Plus, RefreshCw, Settings2, Users, Wallet, Mic, Pencil, Trash2 } from 'lucide-react';
import { api, today } from '../api.js';
import VoiceRecorder from './VoiceRecorder.jsx';
import VerificationModal from './VerificationModal.jsx';
import WhatsAppReport from './WhatsAppReport.jsx';
import { parseHinglishLocally } from '../hinglishParser.js';

const navigation = [
  { id: 'overview', label: 'Overview', Icon: ClipboardList },
  { id: 'voice', label: 'Voice Assistant', Icon: Mic },
  { id: 'workers', label: 'Workers Management', Icon: Users },
  { id: 'attendance', label: 'Attendance', Icon: CalendarDays },
  { id: 'payments', label: 'Advances & Payments', Icon: Wallet },
  { id: 'materials', label: 'Material Management', Icon: Package },
  { id: 'reports', label: 'Reports', Icon: FileText },
  { id: 'settings', label: 'Project Settings', Icon: Settings2 }
];
const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;
const dateLabel = (value) => value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—';

export default function ProjectDashboard({ project, projects, onSelectProject, onBack, onLogout }) {
  const [section, setSection] = useState('overview');
  const [workers, setWorkers] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [report, setReport] = useState(null);
  const [reportDate, setReportDate] = useState(today());
  const [attendanceDate, setAttendanceDate] = useState(today());
  const [attendanceDraft, setAttendanceDraft] = useState({});
  const [transcript, setTranscript] = useState('');
  const [parsed, setParsed] = useState(null);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [savingVoice, setSavingVoice] = useState(false);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [workerDraft, setWorkerDraft] = useState({ name: '', role: '', phoneNumber: '', dailyRate: '' });
  const [editingWorker, setEditingWorker] = useState('');
  const [paymentDraft, setPaymentDraft] = useState({ type: 'Advance', workerId: '', amount: '', transactionDate: today(), notes: '' });
  const [materialDraft, setMaterialDraft] = useState({ materialName: '', supplier: '', quantity: '', unit: 'bags', rate: '', deliveryDate: today(), notes: '' });
  const [settings, setSettings] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const base = `/api/projects/${project._id}`;
      const [workerRows, attendanceRows, transactionRows, materialRows, dailyReport] = await Promise.all([
        api(`${base}/workers`),
        api(`${base}/attendance?date=${attendanceDate}`),
        api(`${base}/transactions`),
        api(`${base}/materials`),
        api(`${base}/reports/daily?date=${reportDate}`)
      ]);
      setWorkers(workerRows);
      setAttendance(attendanceRows);
      setTransactions(transactionRows);
      setMaterials(materialRows);
      setReport(dailyReport);
      setSettings({
        name: project.name, location: project.location, clientName: project.clientName || '',
        clientPhone: project.clientPhone || '', description: project.description || '',
        startDate: project.startDate ? new Date(project.startDate).toISOString().slice(0, 10) : '',
        expectedCompletionDate: project.expectedCompletionDate ? new Date(project.expectedCompletionDate).toISOString().slice(0, 10) : '',
        budget: project.budget ?? '', status: project.status
      });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [project, attendanceDate, reportDate]);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    setAttendanceDraft(Object.fromEntries(workers.filter((worker) => worker.active).map((worker) => {
      const record = attendance.find((entry) => entry.worker === worker._id || entry.worker?._id === worker._id);
      return [worker._id, record?.status || 'Absent'];
    })));
  }, [workers, attendance]);

  const activeWorkers = workers.filter((worker) => worker.active);
  const presentToday = attendance.filter((entry) => entry.status !== 'Absent').length;
  const totalAdvances = transactions.filter((entry) => entry.type === 'Advance').reduce((sum, entry) => sum + Number(entry.amount), 0);
  const todayMaterials = materials.filter((entry) => new Date(entry.deliveryDate).toISOString().slice(0, 10) === today());

  function flash(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 3500);
  }

  async function submitWorker(event) {
    event.preventDefault();
    setWorking(true); setError('');
    try {
      const base = `/api/projects/${project._id}/workers`;
      const saved = await api(editingWorker ? `${base}/${editingWorker}` : base, {
        method: editingWorker ? 'PUT' : 'POST',
        body: JSON.stringify({ ...workerDraft, dailyRate: Number(workerDraft.dailyRate) })
      });
      setWorkers((previous) => editingWorker ? previous.map((item) => item._id === saved._id ? saved : item) : [...previous, saved]);
      setWorkerDraft({ name: '', role: '', phoneNumber: '', dailyRate: '' });
      setEditingWorker('');
      flash(editingWorker ? 'Worker details updated.' : 'Worker added to this project.');
    } catch (requestError) { setError(requestError.message); }
    finally { setWorking(false); }
  }

  function editWorker(worker) {
    setEditingWorker(worker._id);
    setWorkerDraft({ name: worker.name, role: worker.role, phoneNumber: worker.phoneNumber, dailyRate: String(worker.dailyRate) });
  }

  async function removeWorker(worker) {
    if (!window.confirm(`Remove ${worker.name} from this project? Past records remain in the ledgers.`)) return;
    try {
      await api(`/api/projects/${project._id}/workers/${worker._id}`, { method: 'DELETE' });
      setWorkers((previous) => previous.filter((item) => item._id !== worker._id));
      flash('Worker removed. Historical records are retained.');
    } catch (requestError) { setError(requestError.message); }
  }

  async function saveAttendance(event) {
    event.preventDefault(); setWorking(true); setError('');
    try {
      const records = activeWorkers.map((worker) => ({ workerId: worker._id, status: attendanceDraft[worker._id] || 'Absent' }));
      const saved = await api(`/api/projects/${project._id}/attendance`, { method: 'POST', body: JSON.stringify({ records, date: attendanceDate }) });
      setAttendance(saved);
      flash('Attendance saved. Wages were calculated from project worker rates.');
    } catch (requestError) { setError(requestError.message); }
    finally { setWorking(false); }
  }

  async function saveTransaction(event) {
    event.preventDefault(); setWorking(true); setError('');
    try {
      const saved = await api(`/api/projects/${project._id}/transactions`, {
        method: 'POST', body: JSON.stringify({ ...paymentDraft, amount: Number(paymentDraft.amount) })
      });
      setTransactions((previous) => [saved, ...previous]);
      setPaymentDraft((previous) => ({ ...previous, amount: '', notes: '' }));
      flash(`${saved.type} payment recorded.`);
    } catch (requestError) { setError(requestError.message); }
    finally { setWorking(false); }
  }

  async function saveMaterial(event) {
    event.preventDefault(); setWorking(true); setError('');
    try {
      const saved = await api(`/api/projects/${project._id}/materials`, {
        method: 'POST', body: JSON.stringify({
          ...materialDraft,
          quantity: Number(materialDraft.quantity),
          rate: materialDraft.rate === '' ? 0 : Number(materialDraft.rate)
        })
      });
      setMaterials((previous) => [saved, ...previous]);
      setMaterialDraft((previous) => ({ ...previous, materialName: '', supplier: '', quantity: '', rate: '', notes: '' }));
      flash('Material delivery recorded.');
    } catch (requestError) { setError(requestError.message); }
    finally { setWorking(false); }
  }

  async function understandVoice(queryWorkerName = '', queryDateOverride = '') {
    setVoiceBusy(true); setError(''); setNotice('');
    try {
      const result = await api(`/api/projects/${project._id}/parse-voice`, { method: 'POST', body: JSON.stringify({
        transcript, localDate: today(),
        ...(queryWorkerName ? { queryWorkerName } : {}),
        ...(queryDateOverride ? { queryDateOverride } : {})
      }) });
      setParsed(result);
      if (result.intent === 'report-query' || result.intent === 'payment-query') flash('Project information loaded. This command did not create or save any entries.');
      else if (result.intent === 'unrecognized') flash('Command not understood. Clarify the details or add the entries manually.');
      else flash(result.parser === 'gemini' ? 'Gemini parsed your update. Verify every entry before saving.' : 'Offline parser ready. Verify every entry before saving.');
    } catch (requestError) {
      setParsed({ ...parseHinglishLocally(transcript, activeWorkers), intent: 'entries', date: today(), clarification: 'The server parser was unavailable. Review every field carefully before saving.' });
      flash(`Using the offline parser because the server parser failed: ${requestError.message}`);
    } finally { setVoiceBusy(false); }
  }

  async function saveVoiceEntries(entries, voiceDate) {
    setSavingVoice(true); setError('');
    try {
      await api(`/api/projects/${project._id}/voice-actions`, {
        method: 'POST', body: JSON.stringify({ entries, transcript, date: voiceDate || today() })
      });
      setParsed(null); setTranscript('');
      await loadData();
      flash('Confirmed voice entries saved to this project.');
    } catch (requestError) { setError(requestError.message); }
    finally { setSavingVoice(false); }
  }

  async function saveSettings(event) {
    event.preventDefault(); setWorking(true); setError('');
    try {
      const saved = await api(`/api/projects/${project._id}`, {
        method: 'PUT', body: JSON.stringify({ ...settings, budget: settings.budget === '' ? '' : Number(settings.budget) })
      });
      onSelectProject(saved);
      flash('Project settings saved.');
    } catch (requestError) { setError(requestError.message); }
    finally { setWorking(false); }
  }

  const reportSummary = useMemo(() => report ? [
    `🏗️ *Daily Site Update — ${project.name}*`,
    `📍 ${project.location} | Client: ${project.clientName || '—'}`,
    `📅 ${new Date(`${reportDate}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`,
    `👷 *Workers present:* ${report.presentCount}`,
    `💸 *Advances given:* ${money(report.advanceTotal)}`,
    '📦 *Materials received:*',
    report.materials.length ? report.materials.map((item) => `• ${item.quantity} ${item.unit} ${item.materialName}`).join('\n') : '• No deliveries recorded',
    '',
    '_Update shared via KaamBoli_'
  ].join('\n') : '', [report, project, reportDate]);

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-ink text-white">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-safety text-ink"><HardHat size={25} /></span><div><h1 className="text-xl font-black">KaamBoli</h1><p className="text-xs text-slate-300">Speak it. Log it. Track it.</p></div></div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <label className="flex min-h-11 max-w-[250px] items-center gap-2 rounded-lg border border-slate-600 bg-slate-800 px-3 text-xs font-bold text-slate-300"><span className="sr-only">Switch project</span><select value={project._id} onChange={(event) => onSelectProject(projects.find((item) => item._id === event.target.value))} className="min-w-0 bg-transparent text-sm font-bold text-white outline-none">{projects.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label>
            <button type="button" onClick={onBack} className="touch-button gap-2 rounded-lg border border-slate-600 px-3 text-sm font-bold text-white hover:bg-slate-800"><ArrowLeft size={17} /><span className="hidden sm:inline">Projects</span></button>
            <button type="button" onClick={onLogout} aria-label="Log out" className="touch-button h-11 w-11 justify-center rounded-lg border border-slate-600 text-white hover:bg-slate-800"><LogOut size={18} /></button>
          </div>
        </div>
      </header>
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-[1500px] px-4 py-4 sm:px-6 lg:px-8"><p className="text-xs font-black uppercase tracking-[.15em] text-amber-700">Selected project</p><h2 className="mt-1 text-2xl font-black text-ink">{project.name}</h2><p className="mt-1 text-sm font-semibold text-slate-600">{project.location}{project.clientName ? ` · Client: ${project.clientName}` : ''}</p></div>
      </div>
      <main className="mx-auto max-w-[1500px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        <nav className="mb-5 flex gap-2 overflow-x-auto pb-2" aria-label="Project sections">
          {navigation.map(({ id, label, Icon }) => <button key={id} type="button" onClick={() => setSection(id)} aria-current={section === id ? 'page' : undefined} className={`touch-button shrink-0 gap-2 rounded-xl px-4 text-sm font-extrabold ${section === id ? 'bg-ink text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}><Icon size={17} />{label}</button>)}
        </nav>
        {error && <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-900"><span>{error}</span><button type="button" onClick={() => setError('')} aria-label="Dismiss error" className="font-black">×</button></div>}
        {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900">{notice}</p>}
        {loading ? <div className="panel-card flex min-h-56 items-center justify-center gap-3 font-bold text-slate-600"><LoaderCircle className="animate-spin" />Loading project records from MongoDB…</div> : (
          <>
            {section === 'overview' && <Overview project={project} workers={activeWorkers} attendance={attendance} transactions={transactions} materials={todayMaterials} report={report} reportSummary={reportSummary} onRefresh={loadData} onNavigate={setSection} />}
            {section === 'voice' && <section className="mx-auto max-w-3xl"><VoiceRecorder transcript={transcript} setTranscript={setTranscript} onParse={understandVoice} busy={voiceBusy} /></section>}
            {section === 'workers' && <WorkersSection workers={workers} draft={workerDraft} setDraft={setWorkerDraft} editingWorker={editingWorker} onSubmit={submitWorker} onEdit={editWorker} onDelete={removeWorker} onCancel={() => { setEditingWorker(''); setWorkerDraft({ name: '', role: '', phoneNumber: '', dailyRate: '' }); }} working={working} />}
            {section === 'attendance' && <AttendanceSection workers={activeWorkers} records={attendance} date={attendanceDate} setDate={setAttendanceDate} draft={attendanceDraft} setDraft={setAttendanceDraft} onSubmit={saveAttendance} working={working} />}
            {section === 'payments' && <PaymentsSection workers={workers} transactions={transactions} draft={paymentDraft} setDraft={setPaymentDraft} onSubmit={saveTransaction} working={working} />}
            {section === 'materials' && <MaterialsSection materials={materials} draft={materialDraft} setDraft={setMaterialDraft} onSubmit={saveMaterial} working={working} />}
            {section === 'reports' && <ReportsSection report={report} date={reportDate} setDate={setReportDate} summary={reportSummary} />}
            {section === 'settings' && settings && <SettingsSection settings={settings} setSettings={setSettings} onSubmit={saveSettings} working={working} />}
          </>
        )}
      </main>
      {parsed && <VerificationModal parsed={parsed} setParsed={setParsed} workers={activeWorkers} transcript={transcript} onConfirm={saveVoiceEntries} onResolveQuery={understandVoice} onClose={() => setParsed(null)} onAddWorker={() => { setParsed(null); setSection('workers'); }} saving={savingVoice} />}
    </div>
  );
}

function Overview({ project, workers, attendance, transactions, materials, report, reportSummary, onRefresh, onNavigate }) {
  const cards = [
    { label: 'Workers present', value: report?.presentCount || 0, icon: Users, tone: 'amber' },
    { label: 'Advances recorded', value: money(report?.advanceTotal), icon: Banknote, tone: 'rose' },
    { label: 'Material deliveries', value: materials.length, icon: Package, tone: 'emerald' }
  ];
  return <div className="space-y-5">
    <div className="grid gap-4 md:grid-cols-3">{cards.map(({ label, value, icon: Icon, tone }) => <article key={label} className="panel-card flex items-center gap-4 p-5"><div className={`flex h-14 w-14 items-center justify-center rounded-2xl ${tone === 'amber' ? 'bg-amber-100 text-amber-800' : tone === 'rose' ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'}`}><Icon size={25} /></div><div><p className="text-sm font-bold text-slate-600">{label}</p><p className="text-3xl font-black text-ink">{value}</p></div></article>)}</div>
    <div className="grid gap-5 xl:grid-cols-[1.1fr_.9fr]">
      <section className="panel-card overflow-hidden"><div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><p className="text-xs font-black uppercase tracking-wide text-amber-700">Project roster</p><h3 className="mt-1 text-lg font-black text-ink">Workers & today’s attendance</h3></div><button type="button" onClick={() => onNavigate('attendance')} className="touch-button rounded-lg px-3 text-sm font-extrabold text-amber-800 hover:bg-amber-50">Mark attendance</button></div><div className="overflow-x-auto"><table className="ledger-table"><thead><tr><th>Worker</th><th>Daily rate</th><th>Attendance</th><th>Wage</th></tr></thead><tbody>{workers.length ? workers.map((worker) => { const record = attendance.find((item) => item.worker === worker._id || item.worker?._id === worker._id); return <tr key={worker._id}><td className="font-extrabold text-ink">{worker.name}<small className="block font-medium text-slate-500">{worker.role}</small></td><td>{money(worker.dailyRate)}</td><td>{record?.status || 'Not marked'}</td><td className="font-bold">{money(record?.wage)}</td></tr>; }) : <EmptyRow text="No workers yet. Add your project roster to get started." colSpan={4} />}</tbody></table></div></section>
      <div className="space-y-5"><section className="panel-card p-5"><div className="flex items-center justify-between"><div><p className="text-xs font-black uppercase tracking-wide text-amber-700">Recent site activity</p><h3 className="mt-1 text-lg font-black text-ink">Today at {project.location}</h3></div><button type="button" aria-label="Refresh project data" onClick={onRefresh} className="touch-button h-10 w-10 justify-center rounded-lg text-slate-600 hover:bg-slate-100"><RefreshCw size={17} /></button></div><div className="mt-4 space-y-3">{report?.activities?.length ? report.activities.slice(0, 5).map((entry) => <div key={`${entry.action}-${entry.occurredAt}`} className="flex justify-between gap-3 border-t border-slate-100 pt-3 text-sm"><span className="font-bold text-slate-800">{entry.action}<small className="block font-medium text-slate-500">{entry.details}</small></span><time className="shrink-0 text-xs text-slate-500">{new Date(entry.occurredAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</time></div>) : <p className="border-t border-slate-100 pt-4 text-sm text-slate-500">No activity recorded today.</p>}</div></section><WhatsAppReport site={{ ...project, client: project.clientName }} logs={[...(report?.attendance || []).map((item) => ({ ...item, category: 'attendance', createdAt: item.workDate })), ...(report?.advances || []).map((item) => ({ ...item, category: 'advance', amount: item.amount, createdAt: item.transactionDate })), ...(report?.materials || []).map((item) => ({ ...item, category: 'material', createdAt: item.deliveryDate }))]} /></div>
    </div>
    <p className="text-center text-xs font-semibold text-slate-500">{transactions.length} payment records · {materials.length} deliveries today</p>
    <div className="hidden">{reportSummary}</div>
  </div>;
}

function WorkersSection({ workers, draft, setDraft, editingWorker, onSubmit, onEdit, onDelete, onCancel, working }) {
  const field = (name, label, type = 'text') => <label><span className="field-label">{label}</span><input type={type} required={name === 'name' || name === 'dailyRate'} min={type === 'number' ? '0' : undefined} step={type === 'number' ? '0.01' : undefined} value={draft[name]} onChange={(event) => setDraft((previous) => ({ ...previous, [name]: event.target.value }))} className="field-input" /></label>;
  return <div className="grid items-start gap-5 xl:grid-cols-[minmax(300px,.75fr)_minmax(0,1.25fr)]">
    <form onSubmit={onSubmit} className="panel-card space-y-4 p-5"><div><p className="text-xs font-black uppercase tracking-wide text-amber-700">Project roster</p><h3 className="mt-1 text-xl font-black text-ink">{editingWorker ? 'Edit worker' : 'Add a worker'}</h3></div>{field('name', 'Full name')}{field('role', 'Role')}{field('phoneNumber', 'Phone number', 'tel')}{field('dailyRate', 'Daily wage (₹)', 'number')}<div className="flex gap-2"><button type="submit" disabled={working} className="touch-button flex-1 justify-center gap-2 rounded-xl bg-ink px-4 font-black text-white"><Plus size={18} />{working ? 'Saving…' : editingWorker ? 'Save changes' : 'Add worker'}</button>{editingWorker && <button type="button" onClick={onCancel} className="touch-button justify-center rounded-xl border border-slate-300 px-4 font-bold">Cancel</button>}</div></form>
    <section className="panel-card overflow-hidden"><div className="border-b border-slate-200 px-5 py-4"><h3 className="text-lg font-black text-ink">Workers ({workers.length})</h3></div><div className="overflow-x-auto"><table className="ledger-table"><thead><tr><th>Name</th><th>Role</th><th>Contact</th><th>Daily rate</th><th>Actions</th></tr></thead><tbody>{workers.length ? workers.map((worker) => <tr key={worker._id}><td className="font-extrabold text-ink">{worker.name}</td><td>{worker.role || '—'}</td><td>{worker.phoneNumber || '—'}</td><td>{money(worker.dailyRate)}</td><td><button type="button" onClick={() => onEdit(worker)} title="Edit worker" className="touch-button h-10 w-10 justify-center rounded-lg hover:bg-slate-100"><Pencil size={16} /></button><button type="button" onClick={() => onDelete(worker)} title="Remove worker" className="touch-button h-10 w-10 justify-center rounded-lg text-rose-700 hover:bg-rose-50"><Trash2 size={16} /></button></td></tr>) : <EmptyRow text="Add your first worker to this project." colSpan={5} />}</tbody></table></div></section>
  </div>;
}

function AttendanceSection({ workers, records, date, setDate, draft, setDraft, onSubmit, working }) {
  return <section className="panel-card overflow-hidden"><div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 p-5"><div><p className="text-xs font-black uppercase tracking-wide text-amber-700">Daily workforce</p><h3 className="mt-1 text-xl font-black text-ink">Attendance & wages</h3></div><label className="flex items-center gap-2 text-sm font-bold">Work date<input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="field-input w-auto" /></label></div><form onSubmit={onSubmit}><div className="overflow-x-auto"><table className="ledger-table"><thead><tr><th>Worker</th><th>Role</th><th>Daily rate</th><th>Status</th><th>Calculated wage</th></tr></thead><tbody>{workers.length ? workers.map((worker) => { const record = records.find((item) => item.worker === worker._id || item.worker?._id === worker._id); const status = draft[worker._id] || 'Absent'; const wage = status === 'Full Day' ? worker.dailyRate : status === 'Half Day' ? Math.round(worker.dailyRate / 2) : 0; return <tr key={worker._id}><td className="font-extrabold text-ink">{worker.name}</td><td>{worker.role || '—'}</td><td>{money(worker.dailyRate)}</td><td><select value={status} onChange={(event) => setDraft((previous) => ({ ...previous, [worker._id]: event.target.value }))} className="field-input w-36"><option>Full Day</option><option>Half Day</option><option>Absent</option></select></td><td className="font-black text-ink">{money(record && record.status === status ? record.wage : wage)}</td></tr>; }) : <EmptyRow text="Add workers before taking attendance." colSpan={5} />}</tbody></table></div><div className="flex justify-end border-t border-slate-200 p-4"><button type="submit" disabled={!workers.length || working} className="touch-button justify-center gap-2 rounded-xl bg-ink px-5 font-black text-white disabled:opacity-50"><Check size={18} />{working ? 'Saving attendance…' : 'Save Attendance'}</button></div></form></section>;
}

function PaymentsSection({ workers, transactions, draft, setDraft, onSubmit, working }) {
  return <div className="space-y-5"><form onSubmit={onSubmit} className="panel-card p-5"><div className="mb-4"><p className="text-xs font-black uppercase tracking-wide text-amber-700">Cash ledger</p><h3 className="mt-1 text-xl font-black text-ink">Record an advance or salary payment</h3></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"><label><span className="field-label">Payment type</span><select value={draft.type} onChange={(event) => setDraft((previous) => ({ ...previous, type: event.target.value }))} className="field-input"><option>Advance</option><option>Salary</option></select></label><label><span className="field-label">Worker (optional)</span><select value={draft.workerId} onChange={(event) => setDraft((previous) => ({ ...previous, workerId: event.target.value }))} className="field-input"><option value="">General project expense</option>{workers.map((worker) => <option key={worker._id} value={worker._id}>{worker.name}</option>)}</select></label><label><span className="field-label">Amount (₹)</span><input type="number" required min="0.01" step="0.01" value={draft.amount} onChange={(event) => setDraft((previous) => ({ ...previous, amount: event.target.value }))} className="field-input" /></label><label><span className="field-label">Payment date</span><input type="date" required value={draft.transactionDate} onChange={(event) => setDraft((previous) => ({ ...previous, transactionDate: event.target.value }))} className="field-input" /></label><label><span className="field-label">Notes</span><input value={draft.notes} onChange={(event) => setDraft((previous) => ({ ...previous, notes: event.target.value }))} className="field-input" /></label></div><button type="submit" disabled={working} className="touch-button mt-4 justify-center gap-2 rounded-xl bg-ink px-5 font-black text-white"><Plus size={18} />{working ? 'Saving…' : 'Add payment record'}</button></form>
    <section className="panel-card overflow-hidden"><div className="border-b border-slate-200 px-5 py-4"><h3 className="text-lg font-black text-ink">Transaction history</h3></div><div className="overflow-x-auto"><table className="ledger-table"><thead><tr><th>Date</th><th>Type</th><th>Worker</th><th>Notes</th><th>Amount</th></tr></thead><tbody>{transactions.length ? transactions.map((item) => <tr key={item._id}><td>{dateLabel(item.transactionDate)}</td><td><span className={`rounded-full px-2.5 py-1 text-xs font-black ${item.type === 'Advance' ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'}`}>{item.type}</span></td><td className="font-bold text-ink">{item.workerName || 'Project'}</td><td>{item.notes || item.transcript || '—'}</td><td className="font-black text-ink">{money(item.amount)}</td></tr>) : <EmptyRow text="No payments recorded for this project." colSpan={5} />}</tbody></table></div></section></div>;
}

function MaterialsSection({ materials, draft, setDraft, onSubmit, working }) {
  const set = (key, value) => setDraft((previous) => ({ ...previous, [key]: value }));
  return <div className="space-y-5"><form onSubmit={onSubmit} className="panel-card p-5"><div className="mb-4"><p className="text-xs font-black uppercase tracking-wide text-amber-700">Inventory log</p><h3 className="mt-1 text-xl font-black text-ink">Record material delivery</h3></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><label><span className="field-label">Material</span><input required value={draft.materialName} onChange={(event) => set('materialName', event.target.value)} placeholder="Cement, sand, bricks…" className="field-input" /></label><label><span className="field-label">Supplier</span><input value={draft.supplier} onChange={(event) => set('supplier', event.target.value)} className="field-input" /></label><label><span className="field-label">Quantity</span><input type="number" min="0.001" step="any" required value={draft.quantity} onChange={(event) => set('quantity', event.target.value)} className="field-input" /></label><label><span className="field-label">Unit</span><input required list="material-units" value={draft.unit} onChange={(event) => set('unit', event.target.value)} className="field-input" /></label><label><span className="field-label">Rate per unit (₹)</span><input type="number" min="0" step="0.01" value={draft.rate} onChange={(event) => set('rate', event.target.value)} className="field-input" /></label><label><span className="field-label">Delivery date</span><input type="date" required value={draft.deliveryDate} onChange={(event) => set('deliveryDate', event.target.value)} className="field-input" /></label><label className="sm:col-span-2"><span className="field-label">Notes</span><input value={draft.notes} onChange={(event) => set('notes', event.target.value)} className="field-input" /></label></div><datalist id="material-units"><option>bags</option><option>trolley</option><option>brass</option><option>pieces</option><option>kg</option><option>ton</option><option>litres</option></datalist><p className="mt-3 text-sm font-bold text-slate-600">Estimated total: {money(Number(draft.quantity || 0) * Number(draft.rate || 0))}</p><button type="submit" disabled={working} className="touch-button mt-3 justify-center gap-2 rounded-xl bg-ink px-5 font-black text-white"><Plus size={18} />{working ? 'Saving…' : 'Add delivery'}</button></form>
    <section className="panel-card overflow-hidden"><div className="border-b border-slate-200 px-5 py-4"><h3 className="text-lg font-black text-ink">Material deliveries</h3></div><div className="overflow-x-auto"><table className="ledger-table"><thead><tr><th>Date</th><th>Material</th><th>Supplier</th><th>Quantity</th><th>Rate</th><th>Total cost</th></tr></thead><tbody>{materials.length ? materials.map((item) => <tr key={item._id}><td>{dateLabel(item.deliveryDate)}</td><td className="font-extrabold capitalize text-ink">{item.materialName}</td><td>{item.supplier || '—'}</td><td>{item.quantity} {item.unit}</td><td>{money(item.rate)}</td><td className="font-black">{money(item.totalCost)}</td></tr>) : <EmptyRow text="No deliveries logged for this project." colSpan={6} />}</tbody></table></div></section></div>;
}

function ReportsSection({ report, date, setDate, summary }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(summary); setCopied(true); window.setTimeout(() => setCopied(false), 2000); }
    catch (error) { console.error('Unable to copy the daily report.', error); window.prompt('Copy daily report:', summary); }
  }
  return <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(360px,.8fr)]"><section className="panel-card p-5"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-black uppercase tracking-wide text-amber-700">Project report</p><h3 className="mt-1 text-xl font-black text-ink">Daily site summary</h3></div><label className="text-sm font-bold">Report date<input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="field-input mt-1" /></label></div>{report && <div className="mt-5 grid gap-3 sm:grid-cols-2"><Metric label="Workers present" value={report.presentCount} /><Metric label="Advances" value={money(report.advanceTotal)} /><Metric label="Salary payments" value={money(report.salaryTotal)} /><Metric label="Material cost" value={money(report.materialCost)} /></div>}<button type="button" onClick={copy} className="touch-button mt-5 gap-2 rounded-xl border-2 border-ink px-4 font-extrabold text-ink"><Clipboard size={18} />{copied ? 'Copied' : 'Copy Summary'}</button><a href={`https://wa.me/?text=${encodeURIComponent(summary)}`} target="_blank" rel="noreferrer" className="touch-button ml-3 gap-2 rounded-xl bg-[#128C7E] px-4 font-black text-white"><Clipboard size={18} />Share on WhatsApp</a></section><section className="panel-card p-5"><h3 className="font-black text-ink">Daily report preview</h3><pre className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 font-sans text-sm leading-6 text-slate-700">{summary}</pre><div className="mt-5 border-t border-slate-200 pt-4"><h4 className="font-extrabold text-ink">Materials received</h4>{report?.materials?.length ? report.materials.map((item) => <p key={item._id} className="mt-2 text-sm text-slate-600">{item.quantity} {item.unit} {item.materialName} · {money(item.totalCost)}</p>) : <p className="mt-2 text-sm text-slate-500">No deliveries recorded for this date.</p>}</div></section></div>;
}

function SettingsSection({ settings, setSettings, onSubmit, working }) {
  const textField = (key, label, options = {}) => <label className={options.className || ''}><span className="field-label">{label}</span><input type={options.type || 'text'} value={settings[key] ?? ''} required={options.required} onChange={(event) => setSettings((previous) => ({ ...previous, [key]: event.target.value }))} className="field-input" /></label>;
  return <form onSubmit={onSubmit} className="panel-card mx-auto max-w-3xl p-5 sm:p-7"><p className="text-xs font-black uppercase tracking-wide text-amber-700">Workspace configuration</p><h3 className="mt-1 text-xl font-black text-ink">Project settings</h3><div className="mt-5 grid gap-4 sm:grid-cols-2">{textField('name', 'Project name', { required: true })}{textField('location', 'Location', { required: true })}{textField('clientName', 'Client name')}{textField('clientPhone', 'Client phone', { type: 'tel' })}{textField('startDate', 'Start date', { type: 'date' })}{textField('expectedCompletionDate', 'Expected completion', { type: 'date' })}{textField('budget', 'Budget (₹)', { type: 'number' })}<label><span className="field-label">Status</span><select value={settings.status} onChange={(event) => setSettings((previous) => ({ ...previous, status: event.target.value }))} className="field-input"><option>Active</option><option>On Hold</option><option>Completed</option></select></label><label className="sm:col-span-2"><span className="field-label">Description</span><textarea rows={4} value={settings.description} onChange={(event) => setSettings((previous) => ({ ...previous, description: event.target.value }))} className="field-input" /></label></div><button type="submit" disabled={working} className="touch-button mt-5 justify-center gap-2 rounded-xl bg-ink px-5 font-black text-white"><Check size={18} />{working ? 'Saving…' : 'Save project settings'}</button></form>;
}

function Metric({ label, value }) {
  return <div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><p className="text-sm font-bold text-slate-600">{label}</p><p className="mt-1 text-2xl font-black text-ink">{value}</p></div>;
}

function EmptyRow({ text, colSpan }) {
  return <tr><td colSpan={colSpan} className="py-10 text-center font-semibold text-slate-500">{text}</td></tr>;
}
