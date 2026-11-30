import { HardHat, MapPin, ChevronDown } from 'lucide-react';

export default function Header({ sites, siteId, onSiteChange }) {
  return (
    <header className="bg-ink text-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-safety text-ink">
            <HardHat size={27} strokeWidth={2.5} />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <h1 className="text-2xl font-black tracking-tight">KaamBoli</h1>
              <span className="hidden text-xs font-bold uppercase tracking-[.18em] text-amber-300 sm:inline">Site desk</span>
            </div>
            <p className="text-sm text-slate-300">Speak it. Log it. Track it.</p>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative min-w-0 flex-1 sm:min-w-[290px]">
            <span className="sr-only">Select active site</span>
            <MapPin className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-amber-400" size={18} />
            <select
              value={siteId}
              onChange={(event) => onSiteChange(event.target.value)}
              className="min-h-12 w-full appearance-none rounded-xl border border-slate-600 bg-slate-800 py-3 pl-10 pr-10 text-sm font-bold text-white outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30"
            >
              {sites.map((site) => <option key={site._id} value={site._id}>{site.name}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-300" size={17} />
          </label>
          <div className="inline-flex min-h-12 items-center gap-2 self-start rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 text-sm font-extrabold text-emerald-300 sm:self-auto">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400" />
            Site Active
          </div>
        </div>
      </div>
    </header>
  );
}
