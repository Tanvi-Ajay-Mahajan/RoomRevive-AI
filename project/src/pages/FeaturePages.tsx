import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Trash2, Pencil } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import {
  Button,
  Card,
  ErrorState,
  Input,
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
  const { user } = useAuth();
  return (
    <div>
      <PageHeader title="Settings" subtitle="Your account and preferences." />
      <Card className="max-w-lg p-6">
        <p className="text-sm text-neutral-500">Signed in as</p>
        <p className="mt-1 font-medium text-charcoal-900">{user?.email}</p>
        <p className="mt-4 text-xs leading-relaxed text-neutral-400">
          More preference options (notification settings, default currency,
          measurement units) arrive in later phases.
        </p>
      </Card>
    </div>
  );
}

export function ComingSoon({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div>
      <PageHeader title={title} subtitle={description} />
      <Card className="p-8 text-center">
        <p className="text-sm text-neutral-500">
          This feature is part of an upcoming phase of RoomRevive AI and is not
          available yet. Your existing projects and photos are safe.
        </p>
      </Card>
    </div>
  );
}
