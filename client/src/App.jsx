import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { api } from './api.js';
import AuthScreen from './components/AuthScreen.jsx';
import ProjectSelection from './components/ProjectSelection.jsx';
import ProjectDashboard from './components/ProjectDashboard.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [databaseError, setDatabaseError] = useState('');
  const [authError, setAuthError] = useState('');

  const loadProjects = useCallback(async () => {
    const result = await api('/api/projects');
    setProjects(result);
    return result;
  }, []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('resetToken')) {
      setLoading(false);
      return undefined;
    }
    let active = true;
    api('/api/auth/me')
      .then(async (result) => {
        if (!active) return;
        setUser(result.user);
        const ownedProjects = await api('/api/projects');
        if (active) setProjects(ownedProjects);
      })
      .catch((error) => {
        if (!active) return;
        if (error.message.includes('MongoDB is unavailable')) setDatabaseError(error.message);
        else if (!error.message.includes('log in') && !error.message.includes('session expired') && !error.message.includes('session is no longer valid')) {
          setDatabaseError(error.message);
        }
      })
      .finally(() => { if (active) setLoading(false); });
    const onExpired = () => {
      setUser(null);
      setSelectedProject(null);
      setProjects([]);
      setAuthError('Your session expired. Please log in again.');
    };
    window.addEventListener('kaamboli-session-expired', onExpired);
    return () => {
      active = false;
      window.removeEventListener('kaamboli-session-expired', onExpired);
    };
  }, []);

  async function logout() {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch (error) {
      console.error('Unable to notify the server about logout.', error);
    } finally {
      setUser(null);
      setProjects([]);
      setSelectedProject(null);
      setAuthError('');
    }
  }

  async function authenticated(authenticatedUser) {
    setUser(authenticatedUser);
    setAuthError('');
    setDatabaseError('');
    try {
      await loadProjects();
    } catch (error) {
      setDatabaseError(error.message);
    }
  }

  if (loading && !user) {
    return <><AuthScreen onAuthenticated={authenticated} initialMessage={authError} /><p aria-live="polite" className="fixed bottom-3 right-3 rounded-lg bg-white/90 px-3 py-2 text-xs font-semibold text-slate-500 shadow">Checking secure session…</p></>;
  }

  if (!user) {
    return <div>
      {databaseError && <div role="alert" className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 bg-rose-800 px-4 py-3 text-center text-sm font-bold text-white"><AlertTriangle size={18} /><span>Database unavailable: {databaseError}. Configure MongoDB and restart the API.</span></div>}
      <AuthScreen onAuthenticated={authenticated} initialMessage={authError} />
    </div>;
  }

  if (databaseError) {
    return <main className="flex min-h-screen items-center justify-center bg-slate-100 p-4"><div role="alert" className="panel-card max-w-xl p-7"><AlertTriangle size={28} className="text-rose-700" /><h1 className="mt-3 text-2xl font-black text-ink">Database unavailable</h1><p className="mt-2 text-slate-700">{databaseError}</p><p className="mt-2 text-sm text-slate-600">KaamBoli requires MongoDB for permanent storage. No local or JSON fallback is used.</p><button type="button" onClick={() => window.location.reload()} className="touch-button mt-5 gap-2 rounded-xl bg-ink px-5 font-bold text-white"><RefreshCw size={17} />Retry connection</button></div></main>;
  }

  if (selectedProject) {
    return <ProjectDashboard
      project={selectedProject}
      projects={projects}
      onSelectProject={(project) => {
        if (!project) return;
        setProjects((previous) => previous.map((item) => item._id === project._id ? project : item));
        setSelectedProject(project);
      }}
      onBack={() => setSelectedProject(null)}
      onLogout={logout}
    />;
  }

  return <ProjectSelection
    user={user}
    projects={projects}
    onProjectsChange={setProjects}
    onOpenProject={setSelectedProject}
    onLogout={logout}
  />;
}
