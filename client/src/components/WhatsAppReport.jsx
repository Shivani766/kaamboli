import { useMemo, useState } from 'react';
import { Clipboard, MessageCircle, Check, FileText } from 'lucide-react';
import { isToday } from './SiteLedgers.jsx';

export default function WhatsAppReport({ site, logs }) {
  const [copied, setCopied] = useState(false);
  const summary = useMemo(() => {
    const todays = logs.filter((log) => isToday(log.createdAt));
    const attendance = todays.filter((log) => log.category === 'attendance');
    const advances = todays.filter((log) => log.category === 'advance');
    const materials = todays.filter((log) => log.category === 'material');
    const workers = [...new Set(attendance.map((log) => log.workerName))];
    const advanceTotal = advances.reduce((sum, log) => sum + Number(log.amount || 0), 0);
    const materialLines = materials.length
      ? materials.map((log) => `• ${Number(log.quantity).toLocaleString('en-IN')} ${log.unit} ${log.materialName}`).join('\n')
      : '• No deliveries logged';
    return [
      `🏗️ *Daily Site Update — ${site.name}*`,
      `📍 ${site.location} | Client: ${site.client}`,
      `📅 ${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`,
      '',
      `👷 *Workers present:* ${workers.length}${workers.length ? ` (${workers.join(', ')})` : ''}`,
      `💸 *Cash advances given:* ₹${advanceTotal.toLocaleString('en-IN')}${advances.length ? ` (${advances.map((log) => `${log.workerName}: ₹${Number(log.amount).toLocaleString('en-IN')}`).join('; ')})` : ''}`,
      '📦 *Materials received:*',
      materialLines,
      '',
      '_Update shared via KaamBoli_'
    ].join('\n');
  }, [site, logs]);

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch (error) {
      console.error('Unable to copy the daily report.', error);
      window.prompt('Copy your daily site report:', summary);
    }
  }

  return (
    <section className="panel-card overflow-hidden">
      <div className="border-b border-slate-200 bg-slate-50 px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-emerald-100 p-2.5 text-emerald-800"><FileText size={20} /></div>
          <div><h2 className="text-lg font-black text-ink">Daily client report</h2><p className="text-sm text-slate-600">Ready to share with the property owner</p></div>
        </div>
      </div>
      <div className="p-5 sm:p-6">
        <pre className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 font-sans text-sm leading-6 text-slate-800">{summary}</pre>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <button type="button" onClick={copySummary} className="touch-button justify-center gap-2 rounded-xl border-2 border-ink bg-white px-4 font-extrabold text-ink hover:bg-slate-100">
            {copied ? <Check size={19} className="text-emerald-700" /> : <Clipboard size={19} />}
            {copied ? 'Copied to clipboard' : 'Copy Summary'}
          </button>
          <a href={`https://wa.me/?text=${encodeURIComponent(summary)}`} target="_blank" rel="noreferrer" className="touch-button justify-center gap-2 rounded-xl bg-[#128C7E] px-4 font-black text-white hover:bg-[#0f766e]">
            <MessageCircle size={20} /> Share on WhatsApp
          </a>
        </div>
      </div>
    </section>
  );
}
