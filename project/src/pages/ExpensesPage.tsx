import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, Plus } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Select,
  Spinner,
} from '@/components/ui';
import { formatINR, ROOM_TYPE_LABELS } from '@/lib/format';
import type { Project } from '@/lib/types';

const EXPENSE_CATEGORIES = [
  'paint',
  'tiles',
  'lighting',
  'furniture',
  'tools',
  'fabric',
  'hardware',
  'labour',
  'other',
] as const;

export function ExpensesPage() {
  const { user } = useAuth();
  const [expenses, setExpenses] = useState<
    { id: string; name: string; category: string; amount: number; spent_on: string; project_id: string }[]
  >([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    project_id: '',
    name: '',
    category: 'paint',
    amount: '',
    spent_on: new Date().toISOString().slice(0, 10),
  });
  const [saving, setSaving] = useState(false);

  type ExpenseItem = {
    id: string;
    name: string;
    category: string;
    amount: number;
    spent_on: string;
    project_id: string;
  };

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const [pRes, eRes] = await Promise.all([
          supabase.from('projects').select('*').order('name'),
          supabase
            .from('expenses')
            .select('id, project_id, name, category, amount, spent_on')
            .order('spent_on', { ascending: false }),
        ]);
        if (pRes.error) throw pRes.error;
        if (eRes.error) throw eRes.error;
        if (cancelled) return;
        const ps = (pRes.data ?? []) as Project[];
        setProjects(ps);
        setExpenses(
          ((eRes.data ?? []) as (Omit<ExpenseItem, 'amount'> & { amount: string | number })[]).map((e) => ({
            ...e,
            amount: Number(e.amount),
          }))
        );
        if (ps.length && !form.project_id) {
          setForm((f) => ({ ...f, project_id: ps[0].id }));
        }
      } catch (err) {
        if (!cancelled)
          setError(err instanceof Error ? err.message : 'Failed to load expenses.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function handleAdd() {
    if (!form.project_id || !form.name.trim() || !form.amount) {
      setError('Please fill in project, expense name and amount.');
      return;
    }
    const amount = Number(form.amount);
    if (isNaN(amount) || amount <= 0) {
      setError('Amount must be a positive number.');
      return;
    }
    setSaving(true);
    setError(null);
    const { error: err } = await supabase.from('expenses').insert({
      project_id: form.project_id,
      name: form.name.trim(),
      category: form.category,
      amount,
      spent_on: form.spent_on,
    });
    setSaving(false);
    if (err) return setError(err.message);
    const { data: created } = await supabase
      .from('expenses')
      .select('id, project_id, name, category, amount, spent_on')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (created) {
      setExpenses((xs) => [
        {
          id: created.id,
          name: created.name,
          category: created.category,
          amount: Number(created.amount),
          spent_on: created.spent_on,
          project_id: created.project_id,
        },
        ...xs,
      ]);
    }
    setForm((f) => ({ ...f, name: '', amount: '' }));
  }

  async function handleDelete(id: string) {
    const { error: err } = await supabase.from('expenses').delete().eq('id', id);
    if (err) return setError(err.message);
    setExpenses((xs) => xs.filter((x) => x.id !== id));
  }

  if (loading) return <Spinner label="Loading expenses..." />;

  const projectName = (id: string) =>
    projects.find((p) => p.id === id)?.name ?? 'Unknown project';

  return (
    <div>
      <PageHeader
        title="Expenses"
        subtitle="Record what you actually spend on each project."
      />
      {error && <ErrorState message={error} />}

      {projects.length === 0 ? (
        <EmptyState
          icon={Plus}
          title="No projects yet"
          description="Create a renovation project first, then record expenses against it."
          action={
            <Link
              to="/projects/new"
              className="rounded-xl bg-primary-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-primary-800"
            >
              Create Project
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="p-6 lg:col-span-2">
            <h3 className="font-display text-base font-semibold text-charcoal-900">
              Add Expense
            </h3>
            <div className="mt-4 space-y-4">
              <Select
                label="Project"
                value={form.project_id}
                onChange={(v) => setForm((f) => ({ ...f, project_id: v }))}
                options={projects.map((p) => ({ value: p.id, label: p.name }))}
              />
              <Input
                label="Expense name"
                value={form.name}
                onChange={(v) => setForm((f) => ({ ...f, name: v }))}
                placeholder="e.g. Interior paint – 4L"
                required
              />
              <Select
                label="Category"
                value={form.category}
                onChange={(v) => setForm((f) => ({ ...f, category: v }))}
                options={EXPENSE_CATEGORIES.map((c) => ({
                  value: c,
                  label: c.charAt(0).toUpperCase() + c.slice(1),
                }))}
              />
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Amount"
                  type="number"
                  min="0"
                  step="any"
                  value={form.amount}
                  onChange={(v) => setForm((f) => ({ ...f, amount: v }))}
                  suffix="INR"
                  required
                />
                <Input
                  label="Date"
                  type="date"
                  value={form.spent_on}
                  onChange={(v) => setForm((f) => ({ ...f, spent_on: v }))}
                />
              </div>
              <Button onClick={handleAdd} loading={saving} className="w-full">
                <Plus className="h-4 w-4" />
                Add Expense
              </Button>
            </div>
          </Card>

          <div className="lg:col-span-3">
            {expenses.length === 0 ? (
              <EmptyState
                icon={Plus}
                title="No expenses recorded"
                description="Add your first purchase to start tracking actual spending against budget."
              />
            ) : (
              <Card className="divide-y divide-neutral-100">
                {expenses.map((e) => (
                  <div key={e.id} className="flex items-center justify-between gap-4 p-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-charcoal-900">{e.name}</p>
                      <p className="text-xs text-neutral-500">
                        {projectName(e.project_id)} · {e.category} · {e.spent_on}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="text-sm font-semibold text-charcoal-900">
                        {formatINR(e.amount)}
                      </span>
                      <button
                        onClick={() => handleDelete(e.id)}
                        className="rounded-lg p-2 text-error-600 hover:bg-error-50"
                        aria-label={`Delete ${e.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
