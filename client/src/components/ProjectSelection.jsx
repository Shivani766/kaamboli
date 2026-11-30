import { useMemo, useState } from 'react';
import { Archive, CalendarDays, HardHat, MapPin, Pencil, Plus, Search, Trash2, FolderOpen, LogOut, X } from 'lucide-react';
import { api } from '../api.js';

const blankProject = {
  name: '', location: '', clientName: '', clientPhone: '', description: '',
  startDate: '', expectedCompletionDate: '', budget: '', status: 'Active'
};

const dateLabel = (value) => value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : 'Not set';
const inputDate = (value) => value ? new Date(value).toISOString().slice(0, 10) : '';

export default function ProjectSelection({ user, projects, onProjectsChange, onOpenProject, onLogout }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [modal, setModal] = useState(null);
  const [draft, setDraft] = useState(blankProject);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const filtered = useMemo(() => projects.filter((project) => {
    const matchesText = `${project.name} ${project.location} ${project.clientName}`.toLowerCase().includes(query.toLowerCase());
    return matchesText && (filter === 'All' || project.status === filter);
  }), [projects, query, filter]);

  function openForm(project = null) {
    setDraft(project ? {
      ...blankProject,
      ...project,
      startDate: inputDate(project.startDate),
      expectedCompletionDate: inputDate(project.expectedCompletionDate),
      budget: project.budget ?? ''
    } : blankProject);
    setModal(project ? 'edit' : 'create');
    setError('');
  }

  async function saveProject(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const creating = modal === 'create';
      const saved = await api(creating ? '/api/projects' : `/api/projects/${draft._id}`, {
        method: creating ? 'POST' : 'PUT',
        body: JSON.stringify({ ...draft, budget: draft.budget === '' ? '' : Number(draft.budget) })
      });
      onProjectsChange((previous) => creating ? [saved, ...previous] : previous.map((item) => item._id === saved._id ? saved : item));
      setModal(null);
      setNotice(creating ? 'Project created successfully.' : 'Project details updated.');
      if (creating) setDraft({ ...blankProject, _id: saved._id });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function archiveProject(project) {
    if (!window.confirm(`Archive “${project.name}”? It will be hidden from the active project list.`)) return;
    try {
      const saved = await api(`/api/projects/${project._id}`, { method: 'PUT', body: JSON.stringify({ status: 'Archived' }) });
      onProjectsChange((previous) => previous.filter((item) => item._id !== saved._id));
      setNotice('Project archived.');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function deleteProject(project) {
    const confirmation = window.prompt(`Permanently delete "${project.name}" and all its records? Type DELETE to confirm.`);
    if (confirmation !== 'DELETE') return;
    try {
      await api(`/api/projects/${project._id}`, { method: 'DELETE' });
      onProjectsChange((previous) => previous.filter((item) => item._id !== project._id));
      setNotice('Project and its records deleted.');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-ink text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-safety text-ink"><HardHat size={25} /></span><div><h1 className="text-xl font-black">KaamBoli</h1><p className="text-xs text-slate-300">Speak it. Log it. Track it.</p></div></div>
          <div className="flex items-center gap-3"><span className="hidden text-sm font-bold text-slate-200 sm:block">{user.fullName}</span><button type="button" onClick={onLogout} className="touch-button gap-2 rounded-lg border border-slate-600 px-3 text-sm font-bold text-white hover:bg-slate-800"><LogOut size={17} />Log out</button></div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div><p className="text-xs font-black uppercase tracking-[.16em] text-amber-700">Your workspace</p><h2 className="mt-1 text-3xl font-black tracking-tight text-ink">Welcome, {user.fullName.split(' ')[0]}</h2><p className="mt-2 text-slate-600">Choose a project to open its site desk, or create a new project.</p></div>
          <button type="button" onClick={() => openForm()} className="touch-button justify-center gap-2 rounded-xl bg-safety px-5 font-black text-ink shadow-sm hover:bg-amber-400"><Plus size={19} />Create New Project</button>
        </div>

        {notice && <p role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900">{notice}</p>}
        {error && <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-900">{error}</p>}

        <section className="panel-card p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <label className="flex min-h-12 items-center gap-2 rounded-xl border border-slate-300 px-3"><Search size={18} className="text-slate-400" /><span className="sr-only">Search projects</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search project, location, or client" className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none placeholder:text-slate-400" /></label>
            <label className="flex min-h-12 items-center gap-2 rounded-xl border border-slate-300 px-3 text-sm font-bold text-slate-600">Status<select value={filter} onChange={(event) => setFilter(event.target.value)} className="bg-transparent font-extrabold text-ink outline-none"><option>All</option><option>Active</option><option>On Hold</option><option>Completed</option></select></label>
          </div>
        </section>

        {projects.length === 0 ? (
          <section className="panel-card flex min-h-72 flex-col items-center justify-center px-5 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-800"><FolderOpen size={31} /></span>
            <h3 className="mt-5 text-xl font-black text-ink">No projects yet</h3>
            <p className="mt-2 max-w-md text-slate-600">No projects yet. Create your first construction project to get started.</p>
            <button type="button" onClick={() => openForm()} className="touch-button mt-5 gap-2 rounded-xl bg-ink px-5 font-extrabold text-white hover:bg-slate-800"><Plus size={18} />Create your first project</button>
          </section>
        ) : filtered.length === 0 ? (
          <div className="panel-card px-5 py-12 text-center font-semibold text-slate-600">No projects match your search. Try another name or status.</div>
        ) : (
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((project) => (
              <article key={project._id} className="panel-card flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
                <div className="h-2 bg-safety" />
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-black ${project.status === 'Active' ? 'bg-emerald-100 text-emerald-800' : project.status === 'Completed' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-900'}`}>{project.status}</span><h3 className="mt-3 line-clamp-2 text-xl font-black text-ink">{project.name}</h3></div>
                    <div className="flex shrink-0">
                      <button type="button" title="Edit project" aria-label={`Edit ${project.name}`} onClick={() => openForm(project)} className="touch-button h-10 w-10 justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-ink"><Pencil size={17} /></button>
                      <button type="button" title="Archive project" aria-label={`Archive ${project.name}`} onClick={() => archiveProject(project)} className="touch-button h-10 w-10 justify-center rounded-lg text-slate-500 hover:bg-amber-50 hover:text-amber-800"><Archive size={17} /></button>
                      <button type="button" title="Delete project" aria-label={`Delete ${project.name}`} onClick={() => deleteProject(project)} className="touch-button h-10 w-10 justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700"><Trash2 size={17} /></button>
                    </div>
                  </div>
                  <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-slate-600"><MapPin size={16} className="shrink-0 text-amber-700" />{project.location}</p>
                  <p className="mt-2 text-sm text-slate-600">Client <span className="font-bold text-slate-800">{project.clientName || 'Not specified'}</span></p>
                  <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-slate-500"><CalendarDays size={15} />Start {dateLabel(project.startDate)}<span className="text-slate-300">·</span>{project.expectedCompletionDate ? `Due ${dateLabel(project.expectedCompletionDate)}` : 'No due date'}</p>
                  <button type="button" onClick={() => onOpenProject(project)} className="touch-button mt-5 w-full justify-center gap-2 rounded-xl bg-ink px-4 font-black text-white hover:bg-slate-800"><FolderOpen size={18} />Open Project</button>
                </div>
              </article>
            ))}
          </section>
        )}
      </main>
      {modal && <ProjectForm modal={modal} draft={draft} setDraft={setDraft} busy={busy} error={error} onSave={saveProject} onClose={() => setModal(null)} />}
    </div>
  );
}

function ProjectForm({ modal, draft, setDraft, busy, error, onSave, onClose }) {
  function field(key, label, options = {}) {
    const common = {
      value: draft[key] ?? '',
      onChange: (event) => setDraft((previous) => ({ ...previous, [key]: event.target.value })),
      className: 'field-input',
      required: options.required,
      maxLength: options.maxLength
    };
    return <label className={options.className || ''}><span className="field-label">{label}</span>{options.textarea ? <textarea {...common} rows={3} /> : <input {...common} type={options.type || 'text'} min={options.min} />}</label>;
  }
  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-ink/70 p-3 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="project-form-title">
      <form onSubmit={onSave} className="mx-auto my-4 max-w-3xl rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-200 bg-ink px-5 py-5 text-white sm:px-7"><div><p className="text-xs font-black uppercase tracking-[.16em] text-amber-300">Project details</p><h2 id="project-form-title" className="mt-1 text-2xl font-black">{modal === 'create' ? 'Create new project' : 'Edit project'}</h2></div><button type="button" onClick={onClose} aria-label="Close form" className="touch-button h-10 w-10 justify-center rounded-lg text-slate-300 hover:bg-white/10"><X /></button></div>
        <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-7">
          {field('name', 'Project name', { required: true, maxLength: 120 })}
          {field('location', 'Project location', { required: true, maxLength: 200 })}
          {field('clientName', 'Client name', { maxLength: 120 })}
          {field('clientPhone', 'Client phone number', { maxLength: 30 })}
          {field('startDate', 'Project start date', { type: 'date' })}
          {field('expectedCompletionDate', 'Expected completion date', { type: 'date' })}
          {field('budget', 'Project budget (₹)', { type: 'number', min: 0 })}
          <label><span className="field-label">Project status</span><select value={draft.status} onChange={(event) => setDraft((previous) => ({ ...previous, status: event.target.value }))} className="field-input"><option>Active</option><option>On Hold</option><option>Completed</option></select></label>
          {field('description', 'Project description', { textarea: true, maxLength: 3000, className: 'sm:col-span-2' })}
          {error && <p role="alert" className="sm:col-span-2 rounded-lg bg-rose-50 px-3 py-2 text-sm font-bold text-rose-800">{error}</p>}
          <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-4 sm:col-span-2 sm:flex-row sm:justify-end"><button type="button" onClick={onClose} className="touch-button justify-center rounded-xl border border-slate-300 px-5 font-bold text-slate-700">Cancel</button><button type="submit" disabled={busy} className="touch-button justify-center gap-2 rounded-xl bg-safety px-6 font-black text-ink disabled:opacity-60"><Plus size={18} />{busy ? 'Saving…' : modal === 'create' ? 'Create Project' : 'Save Changes'}</button></div>
        </div>
      </form>
    </div>
  );
}
