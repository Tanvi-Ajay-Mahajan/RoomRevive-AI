import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Trash2, Pencil, Database, HardDrive } from 'lucide-react';
import { supabase, isLocalMode, storageModeLabel } from '@/lib/supabase';
import { clearLocalData } from '@/lib/localBackend';
import { useAuth } from '@/context/AuthContext';
import {
  Button,
  Card,
  ErrorState,
  Input,
  LinkButton,
  PageHeader,
  Spinner,
  Select,
} from '@/components/ui';
import { formatINR, ROOM_TYPE_LABELS, STYLE_LABELS } from '@/lib/format';
import type { Project, RoomImage } from '@/lib/types';

export function MyProjects() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from('projects')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data, error: err }) => {
        if (cancelled) return;
        if (err) setError(err.message);
        else setProjects((data ?? []) as Project[]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    const { error: err } = await supabase.from('projects').delete().eq('id', id);
    if (err) return setError(err.message);
    setProjects((p) => (p ? p.filter((x) => x.id !== id) : p));
  }

  if (projects === null && !error) return <Spinner label="Loading projects..." />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader title="My Projects" subtitle="All your renovation projects in one place." />
      {projects!.length === 0 ? (
        <ErrorState message="No projects yet. Create one from the Overview page." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects!.map((p) => (
            <Card key={p.id} className="p-5">
              <h3 className="font-display text-base font-semibold text-charcoal-900">
                {p.name}
              </h3>
              <p className="mt-1 text-xs text-neutral-500">
                {ROOM_TYPE_LABELS[p.room_type]} · {STYLE_LABELS[p.style]} ·{' '}
                {formatINR(Number(p.budget))}
              </p>
              <div className="mt-4 flex gap-2">
                <a
                  href={`/projects/${p.id}`}
                  className="flex-1 rounded-xl bg-primary-700 px-3 py-2 text-center text-xs font-medium text-white hover:bg-primary-800"
                >
                  View
                </a>
                <button
                  onClick={() => handleDelete(p.id, p.name)}
                  className="rounded-xl border border-neutral-200 p-2 text-error-600 hover:bg-error-50"
                  aria-label={`Delete ${p.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function Settings() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [resetting, setResetting] = useState(false);

  async function handleSignOut() {
    await signOut();
    navigate('/');
  }

  async function handleResetDeviceData() {
    const confirmed = window.confirm(
      'Delete every project, photo and account stored on this device? This cannot be undone.'
    );
    if (!confirmed) return;
    setResetting(true);
    clearLocalData();
    await signOut();
    navigate('/');
  }

  return (
    <div>
      <PageHeader title="Settings" subtitle="Your account, storage and planning defaults." />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="text-sm font-semibold text-charcoal-900">Account</h2>
          <p className="mt-4 text-xs uppercase tracking-wide text-neutral-400">Signed in as</p>
          <p className="mt-1 break-all font-medium text-charcoal-900">{user?.email}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={handleSignOut}>
              Sign out
            </Button>
            <LinkButton to="/projects" variant="ghost">
              My projects
            </LinkButton>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-2">
            {isLocalMode ? (
              <HardDrive className="h-4 w-4 text-primary-700" />
            ) : (
              <Database className="h-4 w-4 text-primary-700" />
            )}
            <h2 className="text-sm font-semibold text-charcoal-900">Data storage</h2>
          </div>
          <p className="mt-2 text-sm font-medium text-charcoal-800">{storageModeLabel}</p>
          <p className="mt-2 text-xs leading-relaxed text-neutral-500">
            {isLocalMode
              ? 'No cloud database is connected, so every project, photo and account is kept in this browser only. Clearing browser storage or switching devices will not carry your data over. Connect a Supabase project to switch to cloud sync.'
              : 'Projects, photos and reports are stored in your connected Supabase project, so they follow you across devices.'}
          </p>
          {isLocalMode && (
            <Button variant="danger" className="mt-4" onClick={handleResetDeviceData} loading={resetting}>
              <Trash2 className="h-4 w-4" />
              Erase on-device data
            </Button>
          )}
        </Card>

        <Card className="p-6 lg:col-span-2">
          <h2 className="text-sm font-semibold text-charcoal-900">Planning defaults</h2>
          <dl className="mt-3 grid gap-3 sm:grid-cols-3">
            <div>
              <dt className="text-xs uppercase tracking-wide text-neutral-400">Currency</dt>
              <dd className="mt-0.5 text-sm text-charcoal-800">Indian Rupee (INR)</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-neutral-400">Units</dt>
              <dd className="mt-0.5 text-sm text-charcoal-800">Metres or feet, set per project</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-neutral-400">Reports</dt>
              <dd className="mt-0.5 text-sm text-charcoal-800">Print or save as PDF from Reports</dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
