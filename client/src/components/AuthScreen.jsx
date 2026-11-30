import { useState } from 'react';
import { Eye, EyeOff, HardHat, LoaderCircle, LockKeyhole, Mail, UserRound, Phone, ArrowLeft, KeyRound } from 'lucide-react';
import { api } from '../api.js';

const initialForm = { fullName: '', email: '', phoneNumber: '', password: '', confirmPassword: '' };

export default function AuthScreen({ onAuthenticated, initialMessage = '' }) {
  const resetToken = new URLSearchParams(window.location.search).get('resetToken');
  const [mode, setMode] = useState(resetToken ? 'reset' : 'login');
  const [form, setForm] = useState(initialForm);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialMessage);
  const [notice, setNotice] = useState('');

  function update(field, value) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setError('');
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (mode === 'register' && form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (['register', 'reset'].includes(mode) && !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/.test(form.password)) {
      setError('Use 8–128 characters with an uppercase letter, a lowercase letter, and a number.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'forgot') {
        const result = await api('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email: form.email }) });
        setNotice(result.message);
      } else if (mode === 'reset') {
        const result = await api('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ token: resetToken, password: form.password, confirmPassword: form.confirmPassword })
        });
        setNotice(result.message);
        window.history.replaceState({}, '', window.location.pathname);
        setMode('login');
        setForm(initialForm);
      } else {
        const path = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
        const result = await api(path, { method: 'POST', body: JSON.stringify(form) });
        onAuthenticated(result.user);
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  const titles = {
    login: ['Welcome back', 'Sign in to manage your construction projects.'],
    register: ['Create your account', 'Set up your KaamBoli workspace.'],
    forgot: ['Reset your password', 'We’ll send a secure reset link to your email.'],
    reset: ['Choose a new password', 'Your password must be at least 8 characters.']
  };
  const [title, subtitle] = titles[mode];

  return (
    <main className="flex min-h-screen bg-slate-100">
      <aside className="relative hidden w-[44%] flex-col justify-between overflow-hidden bg-ink p-12 text-white lg:flex">
        <div className="absolute -right-36 -top-28 h-[520px] w-[520px] rounded-full border border-white/10" />
        <div className="absolute -right-20 -top-12 h-[390px] w-[390px] rounded-full border border-amber-400/20" />
        <div className="relative flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-safety text-ink"><HardHat size={27} strokeWidth={2.5} /></div>
          <div><p className="text-2xl font-black">KaamBoli</p><p className="text-sm text-slate-300">Speak it. Log it. Track it.</p></div>
        </div>
        <div className="relative max-w-lg">
          <p className="mb-4 text-xs font-black uppercase tracking-[.2em] text-amber-300">Your site. Your records.</p>
          <h1 className="text-5xl font-black leading-[1.08]">Site work, <span className="text-amber-400">spoken</span> simply.</h1>
          <p className="mt-5 max-w-md text-lg leading-8 text-slate-300">Keep your workers, attendance, payments and material records together — project by project.</p>
        </div>
        <p className="relative text-xs font-semibold text-slate-400">Private workspaces for the people building India.</p>
      </aside>
      <section className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-safety text-ink"><HardHat size={25} /></div>
            <div><p className="text-xl font-black text-ink">KaamBoli</p><p className="text-xs font-medium text-slate-600">Speak it. Log it. Track it.</p></div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-panel sm:p-9">
            {mode !== 'login' && <button type="button" onClick={() => { setMode('login'); setError(''); setNotice(''); }} className="mb-5 inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-bold text-slate-600 hover:bg-slate-100"><ArrowLeft size={17} /> Back to login</button>}
            <div className="mb-7">
              <p className="text-xs font-black uppercase tracking-[.16em] text-amber-700">{mode === 'register' ? 'Get started' : mode === 'login' ? 'Project workspace' : 'Account recovery'}</p>
              <h2 className="mt-2 text-3xl font-black tracking-tight text-ink">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{subtitle}</p>
            </div>
            {error && <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-3 text-sm font-bold text-rose-800">{error}</p>}
            {notice && <p role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-3 text-sm font-bold text-emerald-800">{notice}</p>}
            <form onSubmit={submit} className="space-y-4">
              {mode === 'register' && <Field label="Full name" icon={UserRound} autoComplete="name" value={form.fullName} onChange={(value) => update('fullName', value)} required maxLength={100} />}
              {mode !== 'reset' && <Field label="Email address" icon={Mail} type="email" autoComplete="email" value={form.email} onChange={(value) => update('email', value)} required />}
              {mode === 'register' && <Field label="Phone number (optional)" icon={Phone} type="tel" autoComplete="tel" value={form.phoneNumber} onChange={(value) => update('phoneNumber', value)} maxLength={30} />}
              {['login', 'register', 'reset'].includes(mode) && <Field label={mode === 'reset' ? 'New password' : 'Password'} icon={LockKeyhole} type={visible ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={(value) => update('password', value)} required minLength={mode === 'login' ? undefined : 8} maxLength={128} trailing={<button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible((previous) => !previous)} className="touch-button min-h-10 justify-center rounded-lg px-2 text-slate-500 hover:bg-slate-100">{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>} />}
              {['register', 'reset'].includes(mode) && <Field label="Confirm password" icon={KeyRound} type={visible ? 'text' : 'password'} autoComplete="new-password" value={form.confirmPassword} onChange={(value) => update('confirmPassword', value)} required minLength={8} maxLength={128} />}
              {mode === 'login' && <div className="-mt-1 flex justify-end"><button type="button" onClick={() => { setMode('forgot'); setError(''); setNotice(''); }} className="min-h-10 px-1 text-sm font-bold text-amber-800 hover:underline">Forgot password?</button></div>}
              <button type="submit" disabled={busy} className="touch-button w-full justify-center gap-2 rounded-xl bg-ink px-5 text-base font-black text-white transition hover:bg-slate-800 disabled:cursor-wait disabled:opacity-70">
                {busy && <LoaderCircle className="animate-spin" size={19} />}
                {mode === 'login' ? 'Login' : mode === 'register' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Reset password'}
              </button>
            </form>
            {(mode === 'login' || mode === 'register') && <p className="mt-6 text-center text-sm text-slate-600">{mode === 'login' ? 'New to KaamBoli?' : 'Already have an account?'}{' '}<button type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); setNotice(''); }} className="min-h-10 font-black text-amber-800 hover:underline">{mode === 'login' ? 'Create account' : 'Login'}</button></p>}
            {mode === 'register' && <p className="mt-4 text-center text-xs leading-5 text-slate-500">Password must contain an uppercase letter, a lowercase letter and a number.</p>}
          </div>
          <p className="mt-5 text-center text-xs font-medium text-slate-500">Your projects are private to your account.</p>
        </div>
      </section>
    </main>
  );
}

function Field({ label, icon: Icon, trailing, type = 'text', value, onChange, ...attributes }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-extrabold text-slate-700">{label}</span>
      <span className="flex min-h-12 items-center gap-2 rounded-xl border border-slate-300 px-3 focus-within:border-amber-500 focus-within:ring-4 focus-within:ring-amber-500/10">
        <Icon size={18} className="shrink-0 text-slate-400" />
        <input type={type} value={value} onChange={(event) => onChange(event.target.value)} className="min-w-0 flex-1 bg-transparent py-2 text-sm font-semibold text-ink outline-none placeholder:text-slate-400" {...attributes} />
        {trailing}
      </span>
    </label>
  );
}
