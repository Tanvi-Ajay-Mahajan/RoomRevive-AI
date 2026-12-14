import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Plus, Trash2, Wallet } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Button, Card, EmptyState, ErrorState, Input, PageHeader, Select, Spinner } from '@/components/ui';
import { formatINR } from '@/lib/format';
import type { Project } from '@/lib/types';

interface Allocation {
  id: string;
  project_id: string;
  category: string;
  amount: string | number;
}

interface Expense {
  id: string;
  project_id: string;
  category: string;
  amount: string | number;
}

const categories = [
  'paint',
  'primer',
  'wallpaper',
  'lighting',
  'decorations',
  'storage',
  'furniture',
  'tools',
  'labour',
  'miscellaneous',
];

function titleCase(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function BudgetPlannerPage() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [category, setCategory] = useState('paint');
  const [amount, setAmount] = useState('');
  const [editing, setEditing] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const [pRes, aRes, eRes] = await Promise.all([
          supabase.from('projects').select('*').order('name'),
          supabase
            .from('budget_allocations')
            .select('id, project_id, category, amount')
            .order('category'),
          supabase.from('expenses').select('id, project_id, category, amount'),
        ]);
        if (pRes.error) throw pRes.error;
        if (aRes.error) throw aRes.error;
        if (eRes.error) throw eRes.error;
        if (cancelled) return;
        const loadedProjects = (pRes.data ?? []) as Project[];
        setProjects(loadedProjects);
        setAllocations((aRes.data ?? []) as Allocation[]);
        setExpenses((eRes.data ?? []) as Expense[]);
        if (loadedProjects[0]) setSelectedProject(loadedProjects[0].id);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load budget data.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const project = projects.find((item) => item.id === selectedProject) ?? null;
  const projectAllocations = allocations.filter((item) => item.project_id === selectedProject);
  const projectExpenses = expenses.filter((item) => item.project_id === selectedProject);
  const plannedTotal = projectAllocations.reduce((sum, item) => sum + Number(item.amount), 0);
  const actualTotal = projectExpenses.reduce((sum, item) => sum + Number(item.amount), 0);
  const projectBudget = project ? Number(project.budget) : 0;
  const remaining = projectBudget - actualTotal;
  const utilisation = projectBudget > 0 ? Math.round((actualTotal / projectBudget) * 100) : 0;

  const actualByCategory = useMemo(() => {
    const result: Record<string, number> = {};
    for (const expense of projectExpenses) {
      result[expense.category] = (result[expense.category] ?? 0) + Number(expense.amount);
    }
    return result;
  }, [projectExpenses]);

  async function addAllocation() {
    if (!selectedProject || !category || !amount) {
      setError('Choose a category and enter a planned amount.');
      return;
    }
    const value = Number(amount);
    if (!Number.isFinite(value) || value < 0) {
      setError('Planned amount must be zero or a positive number.');
      return;
    }
    setSaving(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('budget_allocations')
      .insert({ project_id: selectedProject, category, amount: value })
      .select('id, project_id, category, amount')
      .maybeSingle();
    setSaving(false);
    if (err) return setError(err.message.includes('duplicate') ? 'That category already has a planned amount for this project.' : err.message);
    if (data) setAllocations((items) => [...items, data as Allocation].sort((a, b) => a.category.localeCompare(b.category)));
    setAmount('');
  }

  async function updateAllocation(item: Allocation) {
    const value = Number(editing[item.id]);
    if (!Number.isFinite(value) || value < 0) {
      setError('Planned amount must be zero or a positive number.');
      return;
    }
    setSaving(true);
    setError(null);
    const { error: err } = await supabase
      .from('budget_allocations')
      .update({ amount: value })
      .eq('id', item.id);
    setSaving(false);
    if (err) return setError(err.message);
    setAllocations((items) => items.map((current) => (current.id === item.id ? { ...current, amount: value } : current)));
    setEditing((values) => {
      const next = { ...values };
      delete next[item.id];
      return next;
    });
  }

  async function deleteAllocation(item: Allocation) {
    if (!window.confirm(`Remove the planned ${titleCase(item.category)} allocation?`)) return;
    const { error: err } = await supabase.from('budget_allocations').delete().eq('id', item.id);
    if (err) return setError(err.message);
    setAllocations((items) => items.filter((current) => current.id !== item.id));
  }

  if (loading) return <Spinner label="Loading budget data..." />;

  if (error && projects.length === 0) {
    return (
      <div>
        <PageHeader title="Budget Planner" subtitle="Plan your renovation spend and compare it with actual expenses." />
        <ErrorState message={error} />
      </div>
    );
  }

  if (projects.length === 0) {
    return (
      <div>
        <PageHeader title="Budget Planner" subtitle="Plan your renovation spend and compare it with actual expenses." />
        <EmptyState
          icon={Wallet}
          title="Create a project first"
          description="Your project budget and expenses power this planner. Create a project to start planning."
          action={<Link to="/projects/new" className="rounded-xl bg-primary-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-primary-800">Create Project</Link>}
        />
      </div>
    );
  }

  const maxCategoryValue = Math.max(
    1,
    ...projectAllocations.map((item) => Math.max(Number(item.amount), actualByCategory[item.category] ?? 0))
  );

  return (
    <div>
      <PageHeader title="Budget Planner" subtitle="Plan your renovation spend and compare it with actual expenses." />
      {error && <ErrorState message={error} />}
      <div className="space-y-6">
        <Card className="p-5">
          <Select
            label="Project"
            value={selectedProject}
            onChange={setSelectedProject}
            options={projects.map((item) => ({ value: item.id, label: item.name }))}
          />
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard label="Project budget" value={formatINR(projectBudget)} />
          <SummaryCard label="Planned allocations" value={formatINR(plannedTotal)} />
          <SummaryCard label="Actual spending" value={formatINR(actualTotal)} />
          <SummaryCard label="Remaining budget" value={formatINR(remaining)} tone={remaining < 0 ? 'error' : 'success'} />
        </div>

        <Card className="p-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-charcoal-900">Budget utilisation</h2>
              <p className="mt-1 text-sm text-neutral-500">Actual spending against the budget set for {project?.name}.</p>
            </div>
            <span className={`text-2xl font-semibold ${utilisation > 100 ? 'text-error-600' : 'text-primary-800'}`}>{utilisation}%</span>
          </div>
          <div className="mt-5 h-3 overflow-hidden rounded-full bg-neutral-100">
            <div className={`h-full rounded-full transition-all ${utilisation > 100 ? 'bg-error-600' : 'bg-primary-700'}`} style={{ width: `${Math.min(utilisation, 100)}%` }} />
          </div>
          {utilisation > 100 && (
            <p className="mt-3 flex items-center gap-2 text-sm text-error-700"><AlertTriangle className="h-4 w-4" /> Actual spending is above the project budget.</p>
          )}
        </Card>

        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="p-6 lg:col-span-2">
            <h2 className="font-display text-base font-semibold text-charcoal-900">Add planned category</h2>
            <p className="mt-1 text-xs leading-relaxed text-neutral-500">These are your own planning figures. Add supplier quotes when you have them.</p>
            <div className="mt-5 space-y-4">
              <Select label="Category" value={category} onChange={setCategory} options={categories.filter((item) => !projectAllocations.some((allocation) => allocation.category === item)).map((item) => ({ value: item, label: titleCase(item) }))} />
              <Input label="Planned amount" type="number" min="0" step="any" value={amount} onChange={setAmount} suffix="INR" required />
              <Button onClick={addAllocation} loading={saving} className="w-full"><Plus className="h-4 w-4" /> Add category</Button>
            </div>
          </Card>

          <Card className="divide-y divide-neutral-100 lg:col-span-3">
            <div className="flex items-center justify-between px-5 py-4">
              <div>
                <h2 className="font-display text-base font-semibold text-charcoal-900">Planned vs actual</h2>
                <p className="mt-1 text-xs text-neutral-500">Actuals come from your Expense Tracker.</p>
              </div>
            </div>
            {projectAllocations.length === 0 ? (
              <div className="px-5 py-10 text-center"><p className="text-sm text-neutral-500">No planned categories yet.</p><p className="mt-1 text-xs text-neutral-400">Add your first allocation to start comparing spend.</p></div>
            ) : (
              projectAllocations.map((item) => {
                const planned = Number(item.amount);
                const actual = actualByCategory[item.category] ?? 0;
                const editValue = editing[item.id] ?? String(planned);
                return (
                  <div key={item.id} className="px-5 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div><p className="text-sm font-medium text-charcoal-900">{titleCase(item.category)}</p><p className="mt-0.5 text-xs text-neutral-500">Actual: {formatINR(actual)}</p></div>
                      <div className="flex items-center gap-2"><Input label="" type="number" min="0" step="any" value={editValue} onChange={(value) => setEditing((values) => ({ ...values, [item.id]: value }))} suffix="INR" /><Button variant="secondary" onClick={() => updateAllocation(item)} disabled={editing[item.id] === undefined}>Save</Button><button onClick={() => deleteAllocation(item)} className="rounded-lg p-2 text-error-600 hover:bg-error-50" aria-label={`Delete ${item.category} allocation`}><Trash2 className="h-4 w-4" /></button></div>
                    </div>
                    <div className="mt-3 space-y-2"><BudgetBar label="Planned" value={planned} max={maxCategoryValue} color="bg-primary-600" /><BudgetBar label="Actual" value={actual} max={maxCategoryValue} color={actual > planned ? 'bg-error-600' : 'bg-success-500'} /></div>
                  </div>
                );
              })
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ label, value, tone = 'default' }: { label: string; value: string; tone?: 'default' | 'success' | 'error' }) {
  const color = tone === 'error' ? 'text-error-600' : tone === 'success' ? 'text-success-700' : 'text-charcoal-900';
  return <Card className="p-5"><p className="text-xs text-neutral-500">{label}</p><p className={`mt-2 font-display text-xl font-semibold ${color}`}>{value}</p></Card>;
}

function BudgetBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  return <div className="flex items-center gap-3 text-xs"><span className="w-14 text-neutral-400">{label}</span><div className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-100"><div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min((value / max) * 100, 100)}%` }} /></div><span className="w-20 text-right font-medium text-charcoal-700">{formatINR(value)}</span></div>;
}
