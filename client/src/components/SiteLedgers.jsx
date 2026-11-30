import { useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Package, Wallet, Users } from 'lucide-react';

const tabs = [
  { id: 'attendance', label: 'Attendance & Net Wages', Icon: Users },
  { id: 'advances', label: 'Cash Advances', Icon: Wallet },
  { id: 'materials', label: 'Material Deliveries', Icon: Package }
];

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

export function isToday(value) {
  const date = new Date(value);
  const now = new Date();
  return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
}

export default function SiteLedgers({ site, logs }) {
  const [tab, setTab] = useState('attendance');
  const todays = useMemo(() => logs.filter((log) => isToday(log.createdAt)), [logs]);
  const attendance = todays.filter((log) => log.category === 'attendance');
  const advances = todays.filter((log) => log.category === 'advance');
  const materials = todays.filter((log) => log.category === 'material');

  const workerLedger = useMemo(() => site.workers.map((worker) => {
    const attended = attendance.filter((log) => log.workerName.toLowerCase() === worker.name.toLowerCase());
    const advanced = advances.filter((log) => log.workerName.toLowerCase() === worker.name.toLowerCase());
    const wage = attended.reduce((total, log) => total + Number(log.wage || 0), 0);
    const advance = advanced.reduce((total, log) => total + Number(log.amount || 0), 0);
    return { ...worker, present: attended.length > 0, dayType: attended.map((log) => log.dayType).join(', ') || '—', earned: wage, advance, net: wage - advance };
  }), [site.workers, attendance, advances]);

  return (
    <section className="panel-card overflow-hidden">
      <div className="border-b border-slate-200 px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase tracking-[.15em] text-amber-700">Live site records</p>
            <h2 className="mt-1 text-xl font-black text-ink">Daily site ledgers</h2>
          </div>
          <p className="inline-flex items-center gap-2 text-sm font-bold text-slate-600"><CalendarDays size={16} />{new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</p>
        </div>
        <div className="mt-5 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Site ledgers">
          {tabs.map(({ id, label, Icon }) => (
            <button type="button" key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`touch-button shrink-0 gap-2 rounded-xl px-4 text-sm font-extrabold ${tab === id ? 'bg-ink text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
              <Icon size={17} />{label}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">
        {tab === 'attendance' && (
          <table className="ledger-table">
            <thead><tr><th>Worker</th><th>Role</th><th>Status</th><th>Daily rate</th><th>Earned</th><th>Advance deducted</th><th>Net payable</th></tr></thead>
            <tbody>{workerLedger.map((worker) => (
              <tr key={worker.name}>
                <td className="font-extrabold text-ink">{worker.name}</td><td>{worker.role}</td>
                <td><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-extrabold ${worker.present ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}><CheckCircle2 size={14} />{worker.present ? worker.dayType : 'Absent'}</span></td>
                <td>{money(worker.dailyRate)}</td><td className="font-bold">{money(worker.earned)}</td><td className="text-rose-700">{money(worker.advance)}</td><td className="font-black text-ink">{money(worker.net)}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
        {tab === 'advances' && (
          <table className="ledger-table">
            <thead><tr><th>Time</th><th>Worker</th><th>Amount</th><th>Voice note reference</th></tr></thead>
            <tbody>{advances.length ? advances.map((log) => <tr key={log._id}><td>{new Date(log.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</td><td className="font-extrabold text-ink">{log.workerName}</td><td className="font-black text-rose-700">{money(log.amount)}</td><td className="max-w-[360px] truncate text-slate-600">{log.transcript || '—'}</td></tr>) : <EmptyRow text="No cash advances logged today." columns={4} />}</tbody>
          </table>
        )}
        {tab === 'materials' && (
          <table className="ledger-table">
            <thead><tr><th>Time</th><th>Material</th><th>Quantity received</th><th>Voice note reference</th></tr></thead>
            <tbody>{materials.length ? materials.map((log) => <tr key={log._id}><td>{new Date(log.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</td><td className="font-extrabold capitalize text-ink">{log.materialName}</td><td className="font-black text-ink">{Number(log.quantity).toLocaleString('en-IN')} {log.unit}</td><td className="max-w-[360px] truncate text-slate-600">{log.transcript || '—'}</td></tr>) : <EmptyRow text="No material deliveries logged today." columns={4} />}</tbody>
          </table>
        )}
      </div>
    </section>
  );
}

function EmptyRow({ text, columns }) {
  return <tr><td colSpan={columns} className="py-10 text-center font-semibold text-slate-500">{text}</td></tr>;
}
