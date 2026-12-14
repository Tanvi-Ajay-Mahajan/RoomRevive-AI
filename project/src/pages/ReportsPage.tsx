import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { FileText, Printer, Wallet, Wrench, Camera, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Button, Card, EmptyState, ErrorState, PageHeader, Select, Spinner } from '@/components/ui';
import { formatINR, ROOM_TYPE_LABELS, STYLE_LABELS } from '@/lib/format';
import type { Project } from '@/lib/types';

type TaskStatus = 'pending' | 'in_progress' | 'completed';

interface Expense {
  id: string;
  name: string;
  category: string;
  amount: string | number;
  spent_on: string;
}

interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  estimated_cost: string | number | null;
}

interface Allocation {
  id: string;
  category: string;
  amount: string | number;
}

interface ProgressPhoto {
  id: string;
  stage: 'before' | 'during' | 'after';
  caption: string | null;
  taken_on: string;
}

function titleCase(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function ReportsPage() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const [pRes, eRes, tRes, aRes, phRes] = await Promise.all([
          supabase.from('projects').select('*').order('name'),
          supabase.from('expenses').select('id, project_id, name, category, amount, spent_on'),
          supabase.from('renovation_tasks').select('id, project_id, title, status, estimated_cost'),
          supabase.from('budget_allocations').select('id, project_id, category, amount'),
          supabase.from('progress_photos').select('id, project_id, stage, caption, taken_on'),
        ]);
        if (pRes.error) throw pRes.error;
        if (eRes.error) throw eRes.error;
        if (tRes.error) throw tRes.error;
        if (aRes.error) throw aRes.error;
        if (phRes.error) throw phRes.error;
        if (cancelled) return;
        const loadedProjects = (pRes.data ?? []) as Project[];
        setProjects(loadedProjects);
        setExpenses((eRes.data ?? []) as (Expense & { project_id: string })[]);
        setTasks((tRes.data ?? []) as (Task & { project_id: string })[]);
        setAllocations((aRes.data ?? []) as (Allocation & { project_id: string })[]);
        setPhotos((phRes.data ?? []) as (ProgressPhoto & { project_id: string })[]);
        if (loadedProjects[0]) setSelectedProject(loadedProjects[0].id);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load report data.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const project = projects.find((item) => item.id === selectedProject) ?? null;
  const projectExpenses = expenses.filter((item) => (item as Expense & { project_id: string }).project_id === selectedProject);
  const projectTasks = tasks.filter((item) => (item as Task & { project_id: string }).project_id === selectedProject);
  const projectAllocations = allocations.filter((item) => (item as Allocation & { project_id: string }).project_id === selectedProject);
  const projectPhotos = photos.filter((item) => (item as ProgressPhoto & { project_id: string }).project_id === selectedProject);
  const spent = projectExpenses.reduce((sum, item) => sum + Number(item.amount), 0);
  const planned = projectAllocations.reduce((sum, item) => sum + Number(item.amount), 0);
  const completedTasks = projectTasks.filter((item) => item.status === 'completed').length;
  const progress = projectTasks.length ? Math.round((completedTasks / projectTasks.length) * 100) : 0;
  const expenseByCategory = useMemo(() => {
    const result: Record<string, number> = {};
    for (const expense of projectExpenses) result[expense.category] = (result[expense.category] ?? 0) + Number(expense.amount);
    return Object.entries(result).sort((a, b) => b[1] - a[1]);
  }, [projectExpenses]);

  if (loading) return <Spinner label="Preparing your report..." />;
  if (error && projects.length === 0) return <ErrorState message={error} />;
  if (projects.length === 0) {
    return <EmptyState icon={FileText} title="No projects to report on" description="Create a project and start tracking its budget, tasks and progress first." />;
  }

  return (
    <div className="print-report">
      <PageHeader
        title="Reports"
        subtitle="A live summary of your renovation plan and progress."
        action={<Button variant="secondary" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print / save as PDF</Button>}
      />
      {error && <ErrorState message={error} />}
      <div className="mb-6 print:hidden">
        <Card className="p-5"><Select label="Project" value={selectedProject} onChange={setSelectedProject} options={projects.map((item) => ({ value: item.id, label: item.name }))} /></Card>
      </div>

      {project && (
        <Card className="overflow-hidden print:border-0 print:shadow-none">
          <div className="bg-charcoal-900 px-6 py-8 text-white sm:px-10">
            <p className="text-xs uppercase tracking-[0.16em] text-primary-200">RoomRevive project report</p>
            <h2 className="mt-3 font-display text-3xl font-semibold">{project.name}</h2>
            <p className="mt-2 text-sm text-neutral-300">{ROOM_TYPE_LABELS[project.room_type]} · {STYLE_LABELS[project.style]} · Generated {new Date().toLocaleDateString('en-IN')}</p>
          </div>
          <div className="space-y-8 p-6 sm:p-10">
            <section>
              <h3 className="font-display text-lg font-semibold text-charcoal-900">Project overview</h3>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <ReportStat label="Project budget" value={formatINR(Number(project.budget))} />
                <ReportStat label="Room size" value={`${project.length} × ${project.width} × ${project.height} ${project.unit}`} />
                <ReportStat label="Renovation progress" value={`${progress}%`} />
              </div>
              {project.notes && <p className="mt-4 rounded-xl bg-neutral-50 p-4 text-sm leading-relaxed text-neutral-600">{project.notes}</p>}
            </section>

            <section className="grid gap-6 sm:grid-cols-2">
              <ReportSection icon={Wallet} title="Budget summary">
                <ReportRow label="Planned allocations" value={formatINR(planned)} />
                <ReportRow label="Actual spending" value={formatINR(spent)} />
                <ReportRow label="Remaining from project budget" value={formatINR(Number(project.budget) - spent)} />
                {expenseByCategory.length > 0 && <div className="mt-4 border-t border-neutral-100 pt-3">{expenseByCategory.map(([category, value]) => <ReportRow key={category} label={titleCase(category)} value={formatINR(value)} />)}</div>}
              </ReportSection>
              <ReportSection icon={Wrench} title="Task progress">
                <ReportRow label="Total tasks" value={String(projectTasks.length)} />
                <ReportRow label="Completed" value={String(completedTasks)} />
                <ReportRow label="In progress" value={String(projectTasks.filter((item) => item.status === 'in_progress').length)} />
                <ReportRow label="Pending" value={String(projectTasks.filter((item) => item.status === 'pending').length)} />
              </ReportSection>
            </section>

            <section>
              <h3 className="font-display text-lg font-semibold text-charcoal-900">Planned categories</h3>
              {projectAllocations.length === 0 ? <p className="mt-3 text-sm text-neutral-500">No planned budget categories have been added yet.</p> : <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{projectAllocations.map((item) => <div key={item.id} className="rounded-xl border border-neutral-100 p-4"><p className="text-sm font-medium text-charcoal-800">{titleCase(item.category)}</p><p className="mt-1 text-sm text-primary-800">{formatINR(Number(item.amount))}</p></div>)}</div>}
            </section>

            <section>
              <h3 className="font-display text-lg font-semibold text-charcoal-900">Renovation journal</h3>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {(['before', 'during', 'after'] as const).map((stage) => {
                  const count = projectPhotos.filter((item) => item.stage === stage).length;
                  return <div key={stage} className="flex items-center gap-3 rounded-xl bg-neutral-50 p-4"><Camera className="h-5 w-5 text-primary-700" /><div><p className="text-sm font-medium text-charcoal-800">{titleCase(stage)}</p><p className="text-xs text-neutral-500">{count} photo{count === 1 ? '' : 's'}</p></div></div>;
                })}
              </div>
            </section>

            <section>
              <h3 className="font-display text-lg font-semibold text-charcoal-900">Task checklist</h3>
              {projectTasks.length === 0 ? <p className="mt-3 text-sm text-neutral-500">No DIY tasks have been added yet.</p> : <div className="mt-4 divide-y divide-neutral-100 rounded-xl border border-neutral-100">{projectTasks.map((task) => <div key={task.id} className="flex items-center gap-3 px-4 py-3"><CheckCircle2 className={`h-4 w-4 ${task.status === 'completed' ? 'text-success-600' : 'text-neutral-300'}`} /><span className={`flex-1 text-sm ${task.status === 'completed' ? 'text-neutral-400 line-through' : 'text-charcoal-800'}`}>{task.title}</span><span className="text-xs text-neutral-400">{titleCase(task.status.replace('_', ' '))}</span></div>)}</div>}
            </section>
            <p className="border-t border-neutral-100 pt-5 text-xs leading-relaxed text-neutral-400">This report reflects the information currently saved in RoomRevive. Estimates are planning aids and should be confirmed with suppliers or qualified professionals before construction work.</p>
          </div>
        </Card>
      )}
    </div>
  );
}

function ReportStat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-neutral-50 p-4"><p className="text-xs text-neutral-500">{label}</p><p className="mt-1 text-lg font-semibold text-charcoal-900">{value}</p></div>;
}

function ReportSection({ icon: Icon, title, children }: { icon: typeof Wallet; title: string; children: React.ReactNode }) {
  return <div className="rounded-2xl border border-neutral-100 p-5"><h3 className="flex items-center gap-2 font-display text-base font-semibold text-charcoal-900"><Icon className="h-4 w-4 text-primary-700" />{title}</h3><div className="mt-3">{children}</div></div>;
}

function ReportRow({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center justify-between gap-4 py-1.5 text-sm"><span className="text-neutral-500">{label}</span><span className="font-medium text-charcoal-800">{value}</span></div>;
}
