import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FolderKanban,
  Activity,
  Wallet,
  IndianRupee,
  Plus,
  ArrowRight,
  Sparkles,
  Images,
  Calculator,
  Wrench,
  TrendingUp,
  Clock,
  Search,
  Bell,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from 'recharts';
import { useAuth } from '@/context/AuthContext';
import { loadDashboardData, type DashboardData } from '@/lib/dashboardData';
import { Card, LinkButton, Spinner, ErrorState } from '@/components/ui';
import { formatINR, ROOM_TYPE_LABELS, STATUS_LABELS, STYLE_LABELS } from '@/lib/format';
import type { Project } from '@/lib/types';
import { supabase } from '@/lib/supabase';

const heroImg =
  'https://images.pexels.com/photos/5998023/pexels-photo-5998023.jpeg?auto=compress&cs=tinysrgb&h=650&w=940';

const inspiration = [
  {
    title: 'Modern Bedroom',
    description: 'Clean lines, warm wood and soft lighting for a restful space.',
    img: 'https://images.pexels.com/photos/30767888/pexels-photo-30767888.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  },
  {
    title: 'Minimalist Living Room',
    description: 'Less, but better — calm and clutter-free living.',
    img: 'https://images.pexels.com/photos/8251251/pexels-photo-8251251.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  },
  {
    title: 'Budget-Friendly Study Room',
    description: 'A focused workspace that costs little to build.',
    img: 'https://images.pexels.com/photos/6265942/pexels-photo-6265942.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  },
  {
    title: 'Scandinavian Interior',
    description: 'Light woods, white walls and cosy textures.',
    img: 'https://images.pexels.com/photos/19966766/pexels-photo-19966766.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  },
  {
    title: 'Small Space Makeover',
    description: 'Smart storage ideas that make tiny rooms feel large.',
    img: 'https://images.pexels.com/photos/8251400/pexels-photo-8251400.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  },
];

const quickActions = [
  { to: '/analysis', icon: Sparkles, label: 'Analyse My Room', description: 'Upload room photographs for AI analysis.' },
  { to: '/designs', icon: Images, label: 'Generate New Design', description: 'Create room makeover concepts.' },
  { to: '/materials', icon: Calculator, label: 'Calculate Materials', description: 'Quantities and cost estimates.' },
  { to: '/budget', icon: Wallet, label: 'Optimise My Budget', description: 'Find the best combination.' },
  { to: '/tasks', icon: Wrench, label: 'DIY Guide', description: 'Step-by-step instructions.' },
  { to: '/expenses', icon: IndianRupee, label: 'Track Expenses', description: 'Record renovation purchases.' },
];

const activityMeta: Record<string, { color: string; label: string }> = {
  project_created: { color: 'bg-primary-500', label: 'Project' },
  photos_uploaded: { color: 'bg-neutral-400', label: 'Photos' },
  task_completed: { color: 'bg-success-500', label: 'Task' },
  expense_added: { color: 'bg-warning-500', label: 'Expense' },
};

const statusBadge: Record<string, string> = {
  planning: 'bg-warning-50 text-warning-700',
  in_progress: 'bg-primary-50 text-primary-800',
  completed: 'bg-success-50 text-success-700',
};

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatDay(d: Date): string {
  return d.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function timeAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} day${d > 1 ? 's' : ''} ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function StatCard({
  icon: Icon,
  label,
  value,
  description,
}: {
  icon: typeof FolderKanban;
  label: string;
  value: string;
  description: string;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">{label}</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-charcoal-900">{value}</p>
        </div>
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
          <Icon className="h-5 w-5" />
        </span>
      </div>
      <p className="mt-3 text-xs text-neutral-500">{description}</p>
    </Card>
  );
}

function ProjectCard({
  project,
  photoUrl,
  spent,
  progressPct,
}: {
  project: Project;
  photoUrl: string | null;
  spent: number;
  progressPct: number;
}) {
  return (
    <Card className="overflow-hidden transition-shadow hover:shadow-lifted">
      <div className="relative h-36 bg-neutral-100">
        {photoUrl ? (
          <img
            src={photoUrl}
            alt={`${project.name} room photo`}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-neutral-400">
            No photo
          </div>
        )}
        <span
          className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-xs font-medium ${statusBadge[project.status]}`}
        >
          {STATUS_LABELS[project.status]}
        </span>
      </div>
      <div className="p-5">
        <h3 className="font-display text-base font-semibold text-charcoal-900">
          {project.name}
        </h3>
        <p className="mt-0.5 text-xs text-neutral-500">
          {ROOM_TYPE_LABELS[project.room_type]} · {STYLE_LABELS[project.style]} · updated {timeAgo(project.updated_at)}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg bg-neutral-50 px-3 py-2">
            <dt className="text-neutral-400">Planned</dt>
            <dd className="font-semibold text-charcoal-800">{formatINR(Number(project.budget))}</dd>
          </div>
          <div className="rounded-lg bg-neutral-50 px-3 py-2">
            <dt className="text-neutral-400">Spent</dt>
            <dd className="font-semibold text-charcoal-800">{formatINR(spent)}</dd>
          </div>
        </dl>
        <div className="mt-3">
          <div className="flex justify-between text-xs text-neutral-500">
            <span>Progress</span>
            <span>{progressPct}%</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-neutral-100">
            <div
              className="h-full rounded-full bg-primary-600 transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          <LinkButton to={`/projects/${project.id}`} className="flex-1 px-3 py-2 text-xs">
            View Project
          </LinkButton>
          <LinkButton to={`/projects/${project.id}`} variant="secondary" className="flex-1 px-3 py-2 text-xs">
            Continue Planning
          </LinkButton>
        </div>
      </div>
    </Card>
  );
}

export function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    loadDashboardData(user.id)
      .then((d) => {
        if (cancelled) return;
        setData(d);
        // signed URLs for project card thumbnails
        const paths = Object.values(d.firstPhotoByProject).map((i) => i.storage_path);
        return Promise.all(
          paths.map(async (p) => {
            const { data: sd, error: se } = await supabase.storage
              .from('room-photos')
              .createSignedUrl(p, 3600);
            if (!se && sd?.signedUrl) return [p, sd.signedUrl] as const;
            return null;
          })
        ).then((pairs) => {
          if (cancelled) return;
          const map: Record<string, string> = {};
          for (const pair of pairs) if (pair) map[pair[0]] = pair[1];
          setPhotoUrls(map);
        });
      })
      .catch((err) => {
        if (!cancelled)
          setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const spentByProject = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of data?.expenses ?? []) {
      map[e.project_id] = (map[e.project_id] ?? 0) + Number(e.amount);
    }
    return map;
  }, [data]);

  const totals = useMemo(() => {
    const projects = data?.projects ?? [];
    const planned = projects.reduce((s, p) => s + Number(p.budget), 0);
    const spent = Object.values(spentByProject).reduce((s, v) => s + v, 0);
    const tasks = data?.taskCounts;
    return {
      planned,
      spent,
      remaining: planned - spent,
      utilisation: planned > 0 ? Math.min(100, Math.round((spent / planned) * 100)) : 0,
      overBudget: planned > 0 && spent > planned,
      progressPct:
        tasks && tasks.total > 0 ? Math.round((tasks.completed / tasks.total) * 100) : 0,
    };
  }, [data, spentByProject]);

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data?.projects ?? [];
    return (data?.projects ?? []).filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        ROOM_TYPE_LABELS[p.room_type].toLowerCase().includes(q)
    );
  }, [data, query]);

  const taskChartData = useMemo(
    () => [
      { name: 'Completed', value: data?.taskCounts.completed ?? 0 },
      { name: 'In Progress', value: data?.taskCounts.in_progress ?? 0 },
      { name: 'Pending', value: data?.taskCounts.pending ?? 0 },
    ],
    [data]
  );

  const budgetChartData = useMemo(
    () => [
      { name: 'Spent', value: totals.spent },
      { name: 'Remaining', value: Math.max(0, totals.remaining) },
    ],
    [totals]
  );

  const spendingTrend = useMemo(() => {
    if (!data) return [];
    const byMonth = new Map<string, number>();
    for (const e of data.expenses) {
      const key = new Date(e.spent_on).toLocaleDateString('en-IN', {
        month: 'short',
        year: '2-digit',
      });
      byMonth.set(key, (byMonth.get(key) ?? 0) + Number(e.amount));
    }
    return Array.from(byMonth.entries()).map(([month, amount]) => ({ month, amount }));
  }, [data]);

  if (loading) return <Spinner label="Loading your dashboard..." />;
  if (error) return <ErrorState message={error} />;
  if (!data) return null;

  const displayName = user?.email?.split('@')[0] ?? 'there';
  const firstName = displayName.charAt(0).toUpperCase() + displayName.slice(1);

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-charcoal-900">
            {greeting()}, {firstName}!
          </h1>
          <p className="mt-0.5 text-sm text-neutral-500">
            {formatDay(new Date())} · Let's make your space beautiful without overspending.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="relative hidden sm:block">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects..."
              className="w-52 rounded-xl border border-neutral-200 bg-white py-2 pl-9 pr-3 text-sm placeholder:text-neutral-400 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-100"
            />
          </label>
          <button
            className="relative rounded-xl border border-neutral-200 bg-white p-2.5 text-charcoal-600 shadow-sm hover:bg-neutral-50"
            aria-label="Notifications"
            onClick={() => navigate('/dashboard')}
          >
            <Bell className="h-4.5 w-4.5 h-[18px] w-[18px]" />
          </button>
          <LinkButton to="/projects/new">
            <Plus className="h-4 w-4" />
            New Renovation Project
          </LinkButton>
        </div>
      </header>

      {/* Hero */}
      <Card className="overflow-hidden">
        <div className="grid lg:grid-cols-2">
          <div className="flex flex-col justify-center p-8 lg:p-10">
            <h2 className="font-display text-3xl font-semibold text-charcoal-900">
              Your dream room starts here.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-charcoal-600">
              Transform your existing space with AI-powered renovation planning —
              reuse what you own, spend within your means, and track every step.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <LinkButton to="/projects/new">
                Start New Project
                <ArrowRight className="h-4 w-4" />
              </LinkButton>
              <LinkButton to="/designs" variant="secondary">
                Explore Design Ideas
              </LinkButton>
            </div>
          </div>
          <div className="hidden lg:block">
            <img
              src={heroImg}
              alt="A warm, well-planned living room"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </Card>

      {/* Stats */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={FolderKanban}
          label="Total Projects"
          value={String(data.projects.length)}
          description="All renovation projects you've created."
        />
        <StatCard
          icon={Activity}
          label="Active Projects"
          value={String(data.projects.filter((p) => p.status !== 'completed').length)}
          description="Projects not yet marked complete."
        />
        <StatCard
          icon={Wallet}
          label="Total Planned Budget"
          value={formatINR(totals.planned)}
          description="Combined budgets across all projects."
        />
        <StatCard
          icon={IndianRupee}
          label="Total Money Spent"
          value={formatINR(totals.spent)}
          description="Actual expenses recorded so far."
        />
      </section>

      {/* Budget overview */}
      <section>
        <h2 className="mb-4 font-display text-lg font-semibold text-charcoal-900">
          Budget Overview
        </h2>
        {totals.overBudget && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            You have spent {formatINR(totals.spent - totals.planned)} more than planned.
            Consider reviewing your expenses.
          </div>
        )}
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="p-6 lg:col-span-2">
            <div className="flex h-48 items-center gap-8">
              <div className="relative h-40 w-40 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={budgetChartData}
                      dataKey="value"
                      innerRadius={48}
                      outerRadius={70}
                      paddingAngle={2}
                      strokeWidth={0}
                    >
                      <Cell fill="#4d6e3d" />
                      <Cell fill="#e7e7e5" />
                    </Pie>
                    <Tooltip formatter={(v) => formatINR(Number(v))} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-semibold text-charcoal-900">
                    {totals.utilisation}%
                  </span>
                  <span className="text-[10px] uppercase tracking-wide text-neutral-400">
                    used
                  </span>
                </div>
              </div>
              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="text-xs text-neutral-400">Planned budget</dt>
                  <dd className="font-semibold text-charcoal-900">{formatINR(totals.planned)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-neutral-400">Spent</dt>
                  <dd className="font-semibold text-charcoal-900">{formatINR(totals.spent)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-neutral-400">Remaining</dt>
                  <dd
                    className={`font-semibold ${
                      totals.remaining < 0 ? 'text-error-600' : 'text-success-600'
                    }`}
                  >
                    {formatINR(totals.remaining)}
                  </dd>
                </div>
              </dl>
            </div>
          </Card>
          <Card className="p-6">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-charcoal-900">
              <TrendingUp className="h-4 w-4 text-primary-700" />
              Spending trend
            </h3>
            {spendingTrend.length === 0 ? (
              <p className="mt-6 text-sm text-neutral-400">
                No expenses recorded yet. Add expenses to see your trend here.
              </p>
            ) : (
              <div className="mt-4 h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={spendingTrend}>
                    <Area
                      type="monotone"
                      dataKey="amount"
                      stroke="#4d6e3d"
                      fill="#e5ecdf"
                      strokeWidth={2}
                    />
                    <Tooltip formatter={(v) => formatINR(Number(v))} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </div>
      </section>

      {/* Projects */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-charcoal-900">
            My Renovation Projects
          </h2>
          <Link
            to="/projects"
            className="flex items-center gap-1 text-sm font-medium text-primary-700 hover:underline"
          >
            View All Projects
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
        {data.projects.length === 0 ? (
          <Card className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
              <FolderKanban className="h-6 w-6" />
            </span>
            <h3 className="mt-4 font-display text-base font-semibold text-charcoal-900">
              Start your first renovation
            </h3>
            <p className="mt-1 max-w-sm text-sm text-neutral-500">
              Create a project, add room photos and let RoomRevive plan a beautiful
              makeover within your budget.
            </p>
            <LinkButton to="/projects/new" className="mt-5">
              <Plus className="h-4 w-4" />
              Create Your First Project
            </LinkButton>
          </Card>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {filteredProjects.slice(0, 6).map((p) => {
              const photo = data.firstPhotoByProject[p.id];
              const projectTasks = data.tasks.filter((t) => t.project_id === p.id);
              const done = projectTasks.filter((t) => t.status === 'completed').length;
              const pct = projectTasks.length
                ? Math.round((done / projectTasks.length) * 100)
                : 0;
              return (
                <ProjectCard
                  key={p.id}
                  project={p}
                  photoUrl={photo ? photoUrls[photo.storage_path] ?? null : null}
                  spent={spentByProject[p.id] ?? 0}
                  progressPct={pct}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* Progress + Activity */}
      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-charcoal-900">
              Renovation Progress
            </h3>
            <Link to="/progress" className="text-sm font-medium text-primary-700 hover:underline">
              Full tracker
            </Link>
          </div>
          {data.taskCounts.total === 0 ? (
            <p className="mt-6 text-sm text-neutral-400">
              No DIY tasks yet. Tasks appear here as you plan and complete them.
            </p>
          ) : (
            <>
              <div className="mt-5 flex items-center gap-6">
                <div className="relative h-28 w-28 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={taskChartData}
                        dataKey="value"
                        innerRadius={34}
                        outerRadius={52}
                        strokeWidth={0}
                      >
                        <Cell fill="#22a05e" />
                        <Cell fill="#d9902b" />
                        <Cell fill="#d1d1cd" />
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-display text-lg font-semibold text-charcoal-900">
                      {totals.progressPct}%
                    </span>
                  </div>
                </div>
                <ul className="space-y-2 text-sm">
                  <li className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-success-500" />
                    {data.taskCounts.completed} completed
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-warning-500" />
                    {data.taskCounts.in_progress} in progress
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
                    {data.taskCounts.pending} pending
                  </li>
                </ul>
              </div>
            </>
          )}
        </Card>

        <Card className="p-6">
          <h3 className="font-display text-base font-semibold text-charcoal-900">
            Recent Activity
          </h3>
          {data.activity.length === 0 ? (
            <p className="mt-6 text-sm text-neutral-400">
              Your recent actions — created projects, uploads, completed tasks and
              expenses — will show up here.
            </p>
          ) : (
            <ul className="mt-4 space-y-4">
              {data.activity.slice(0, 6).map((a, i) => (
                <li key={`${a.type}-${a.at}-${i}`} className="flex gap-3 text-sm">
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      activityMeta[a.type]?.color ?? 'bg-neutral-300'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="font-medium text-charcoal-800">{a.label}</p>
                    <p className="truncate text-xs text-neutral-500">
                      {a.detail} · {timeAgo(a.at)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      {/* Quick actions */}
      <section>
        <h2 className="mb-4 font-display text-lg font-semibold text-charcoal-900">
          Quick Actions
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quickActions.map((a) => (
            <Link key={a.to} to={a.to}>
              <Card className="flex h-full items-start gap-4 p-5 transition-all hover:-translate-y-0.5 hover:shadow-lifted">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                  <a.icon className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-charcoal-900">{a.label}</h3>
                  <p className="mt-1 text-xs text-neutral-500">{a.description}</p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* Inspiration */}
      <section>
        <h2 className="mb-4 font-display text-lg font-semibold text-charcoal-900">
          Get Inspired
        </h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {inspiration.map((i) => (
            <Card key={i.title} className="overflow-hidden transition-shadow hover:shadow-lifted">
              <img src={i.img} alt={i.title} className="h-40 w-full object-cover" loading="lazy" />
              <div className="p-5">
                <h3 className="font-display text-base font-semibold text-charcoal-900">
                  {i.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-neutral-500">{i.description}</p>
                <Link
                  to="/designs"
                  className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary-700 hover:underline"
                >
                  Explore
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <p className="flex items-center gap-1.5 pb-4 text-xs text-neutral-400">
        <Clock className="h-3.5 w-3.5" />
        All figures update automatically as you add projects, tasks and expenses.
      </p>
    </div>
  );
}
