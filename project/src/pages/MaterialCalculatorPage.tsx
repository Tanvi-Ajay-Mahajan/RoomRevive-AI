import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calculator, Ruler, Sparkles } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Button, Card, EmptyState, ErrorState, Input, PageHeader, Select, Spinner } from '@/components/ui';
import type { Project } from '@/lib/types';
import { formatINR } from '@/lib/format';

type CalculatorType = 'paint' | 'tiles' | 'wallpaper' | 'curtains';

const calculatorOptions: { value: CalculatorType; label: string }[] = [
  { value: 'paint', label: 'Paint' },
  { value: 'tiles', label: 'Floor tiles' },
  { value: 'wallpaper', label: 'Wallpaper' },
  { value: 'curtains', label: 'Curtains' },
];

interface CalculatorForm {
  length: string;
  width: string;
  height: string;
  walls: string;
  openings: string;
  coats: string;
  coverage: string;
  waste: string;
  tileLength: string;
  tileWidth: string;
  packSize: string;
  rollCoverage: string;
  curtainWidth: string;
  curtainDrop: string;
  fullness: string;
  price: string;
}

const initialForm: CalculatorForm = {
  length: '',
  width: '',
  height: '',
  walls: '4',
  openings: '0',
  coats: '2',
  coverage: '100',
  waste: '10',
  tileLength: '0.6',
  tileWidth: '0.6',
  packSize: '4',
  rollCoverage: '5',
  curtainWidth: '',
  curtainDrop: '',
  fullness: '2',
  price: '',
};

function number(value: string): number {
  return Number(value) || 0;
}

function positive(value: string): number {
  return Math.max(number(value), 0);
}

function round(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.ceil(value * factor) / factor;
}

function ResultRow({ label, value, emphasis = false }: { label: string; value: string; emphasis?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-neutral-100 py-3 last:border-0">
      <dt className="text-sm text-neutral-500">{label}</dt>
      <dd className={emphasis ? 'text-sm font-semibold text-primary-800' : 'text-sm font-medium text-charcoal-900'}>
        {value}
      </dd>
    </div>
  );
}

export function MaterialCalculatorPage() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [type, setType] = useState<CalculatorType>('paint');
  const [form, setForm] = useState<CalculatorForm>(initialForm);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    supabase
      .from('projects')
      .select('*')
      .order('name')
      .then(({ data, error: err }) => {
        if (cancelled) return;
        if (err) setError(err.message);
        else {
          const loaded = (data ?? []) as Project[];
          setProjects(loaded);
          if (loaded[0]) {
            setSelectedProject(loaded[0].id);
            setForm((current) => ({
              ...current,
              length: String(loaded[0].length),
              width: String(loaded[0].width),
              height: String(loaded[0].height),
            }));
          }
        }
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const project = useMemo(
    () => projects.find((item) => item.id === selectedProject) ?? null,
    [projects, selectedProject]
  );
  const unit = project?.unit ?? 'm';
  const areaUnit = `${unit}²`;

  function updateField(field: keyof CalculatorForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function selectProject(id: string) {
    const next = projects.find((item) => item.id === id);
    setSelectedProject(id);
    if (next) {
      setForm((current) => ({
        ...current,
        length: String(next.length),
        width: String(next.width),
        height: String(next.height),
      }));
    }
  }

  if (loading) return <Spinner label="Loading your projects..." />;

  if (error) {
    return (
      <div>
        <PageHeader title="Material Calculator" subtitle="Estimate quantities before you buy." />
        <ErrorState message={error} />
      </div>
    );
  }

  if (projects.length === 0) {
    return (
      <div>
        <PageHeader title="Material Calculator" subtitle="Estimate quantities before you buy." />
        <EmptyState
          icon={Calculator}
          title="Create a project first"
          description="Your room dimensions make these calculations more useful. Create a project to get started."
          action={
            <Link to="/projects/new" className="rounded-xl bg-primary-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-primary-800">
              Create Project
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Material Calculator"
        subtitle="Use your room measurements to plan quantities with transparent formulas."
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
        <Card className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-primary-700">Plan materials</p>
              <h2 className="mt-1 font-display text-xl font-semibold text-charcoal-900">Choose a calculator</h2>
            </div>
            <span className="flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1.5 text-xs text-primary-800">
              <Ruler className="h-3.5 w-3.5" />
              Measurements in {unit}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {calculatorOptions.map((option) => (
              <button
                key={option.value}
                onClick={() => setType(option.value)}
                className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors ${
                  type === option.value
                    ? 'border-primary-600 bg-primary-700 text-white'
                    : 'border-neutral-200 bg-white text-charcoal-700 hover:border-primary-300 hover:bg-primary-50'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="mt-6 space-y-5">
            <Select
              label="Project"
              value={selectedProject}
              onChange={selectProject}
              options={projects.map((item) => ({ value: item.id, label: item.name }))}
            />
            {type === 'paint' && (
              <PaintForm form={form} unit={unit} areaUnit={areaUnit} updateField={updateField} />
            )}
            {type === 'tiles' && <TileForm form={form} unit={unit} updateField={updateField} />}
            {type === 'wallpaper' && <WallpaperForm form={form} unit={unit} updateField={updateField} />}
            {type === 'curtains' && <CurtainForm form={form} unit={unit} updateField={updateField} />}
          </div>
        </Card>

        <CalculatorResult type={type} form={form} unit={unit} areaUnit={areaUnit} project={project} />
      </div>
      <p className="mt-5 flex items-center gap-2 text-xs text-neutral-400">
        <Sparkles className="h-3.5 w-3.5" />
        Results are estimates. Confirm coverage, pack sizes and prices with your supplier before buying.
      </p>
    </div>
  );
}

function PaintForm({ form, unit, areaUnit, updateField }: { form: CalculatorForm; unit: string; areaUnit: string; updateField: (field: keyof CalculatorForm, value: string) => void }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Input label={`Room length (${unit})`} type="number" min="0" step="any" value={form.length} onChange={(value) => updateField('length', value)} />
        <Input label={`Room width (${unit})`} type="number" min="0" step="any" value={form.width} onChange={(value) => updateField('width', value)} />
        <Input label={`Wall height (${unit})`} type="number" min="0" step="any" value={form.height} onChange={(value) => updateField('height', value)} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Number of walls" type="number" min="1" step="1" value={form.walls} onChange={(value) => updateField('walls', value)} />
        <Input label={`Doors + windows area (${areaUnit})`} type="number" min="0" step="any" value={form.openings} onChange={(value) => updateField('openings', value)} />
        <Input label="Number of coats" type="number" min="1" step="1" value={form.coats} onChange={(value) => updateField('coats', value)} />
        <Input label={`Coverage (${areaUnit} per litre)`} type="number" min="0.1" step="any" value={form.coverage} onChange={(value) => updateField('coverage', value)} />
        <Input label="Wastage allowance (%)" type="number" min="0" step="1" value={form.waste} onChange={(value) => updateField('waste', value)} />
        <Input label="Price per litre (optional)" type="number" min="0" step="any" value={form.price} onChange={(value) => updateField('price', value)} suffix="INR" />
      </div>
    </>
  );
}

function TileForm({ form, unit, updateField }: { form: CalculatorForm; unit: string; updateField: (field: keyof CalculatorForm, value: string) => void }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={`Room length (${unit})`} type="number" min="0" step="any" value={form.length} onChange={(value) => updateField('length', value)} />
        <Input label={`Room width (${unit})`} type="number" min="0" step="any" value={form.width} onChange={(value) => updateField('width', value)} />
        <Input label={`Tile length (${unit})`} type="number" min="0.01" step="any" value={form.tileLength} onChange={(value) => updateField('tileLength', value)} />
        <Input label={`Tile width (${unit})`} type="number" min="0.01" step="any" value={form.tileWidth} onChange={(value) => updateField('tileWidth', value)} />
        <Input label="Wastage allowance (%)" type="number" min="0" step="1" value={form.waste} onChange={(value) => updateField('waste', value)} />
        <Input label="Tiles per box (optional)" type="number" min="1" step="1" value={form.packSize} onChange={(value) => updateField('packSize', value)} />
        <Input label="Price per tile (optional)" type="number" min="0" step="any" value={form.price} onChange={(value) => updateField('price', value)} suffix="INR" />
      </div>
    </>
  );
}

function WallpaperForm({ form, unit, updateField }: { form: CalculatorForm; unit: string; updateField: (field: keyof CalculatorForm, value: string) => void }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={`Room length (${unit})`} type="number" min="0" step="any" value={form.length} onChange={(value) => updateField('length', value)} />
        <Input label={`Room width (${unit})`} type="number" min="0" step="any" value={form.width} onChange={(value) => updateField('width', value)} />
        <Input label={`Wall height (${unit})`} type="number" min="0" step="any" value={form.height} onChange={(value) => updateField('height', value)} />
        <Input label="Number of walls" type="number" min="1" step="1" value={form.walls} onChange={(value) => updateField('walls', value)} />
        <Input label={`Coverage per roll (${unit}²)`} type="number" min="0.1" step="any" value={form.rollCoverage} onChange={(value) => updateField('rollCoverage', value)} />
        <Input label="Wastage allowance (%)" type="number" min="0" step="1" value={form.waste} onChange={(value) => updateField('waste', value)} />
        <Input label="Price per roll (optional)" type="number" min="0" step="any" value={form.price} onChange={(value) => updateField('price', value)} suffix="INR" />
      </div>
    </>
  );
}

function CurtainForm({ form, unit, updateField }: { form: CalculatorForm; unit: string; updateField: (field: keyof CalculatorForm, value: string) => void }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={`Window width (${unit})`} type="number" min="0" step="any" value={form.curtainWidth} onChange={(value) => updateField('curtainWidth', value)} />
        <Input label={`Curtain drop (${unit})`} type="number" min="0" step="any" value={form.curtainDrop} onChange={(value) => updateField('curtainDrop', value)} />
        <Input label="Fullness factor" type="number" min="1" step="0.1" value={form.fullness} onChange={(value) => updateField('fullness', value)} />
        <Input label="Price per area unit (optional)" type="number" min="0" step="any" value={form.price} onChange={(value) => updateField('price', value)} suffix="INR" />
      </div>
      <p className="rounded-xl bg-neutral-50 px-4 py-3 text-xs leading-relaxed text-neutral-500">
        Fullness controls how much extra fabric gathers across the rod. A factor of 2 means twice the window width in fabric.
      </p>
    </>
  );
}

function CalculatorResult({ type, form, unit, areaUnit, project }: { type: CalculatorType; form: CalculatorForm; unit: string; areaUnit: string; project: Project | null }) {
  const values = useMemo(() => {
    if (type === 'paint') {
      const wallArea = Math.max(positive(form.length) * positive(form.height) * positive(form.walls) - positive(form.openings), 0);
      const coats = Math.max(Math.floor(positive(form.coats)), 1);
      const litres = form.coverage ? wallArea * coats / positive(form.coverage) * (1 + positive(form.waste) / 100) : 0;
      return { title: 'Paint estimate', rows: [['Paintable wall area', `${round(wallArea)} ${areaUnit}`], ['Coverage needed', `${round(litres)} litres`], ['Suggested purchase', `${Math.ceil(litres)} litre${Math.ceil(litres) === 1 ? '' : 's'}`], ['Estimated cost', form.price && litres ? formatINR(Math.ceil(litres) * positive(form.price)) : 'Add a price per litre']] as [string, string][] };
    }
    if (type === 'tiles') {
      const floorArea = positive(form.length) * positive(form.width);
      const tileArea = positive(form.tileLength) * positive(form.tileWidth);
      const tiles = tileArea ? Math.ceil(floorArea / tileArea * (1 + positive(form.waste) / 100)) : 0;
      const boxes = positive(form.packSize) ? Math.ceil(tiles / positive(form.packSize)) : 0;
      return { title: 'Floor tile estimate', rows: [['Floor area', `${round(floorArea)} ${areaUnit}`], ['Tiles required', `${tiles} pieces`], ['Boxes required', boxes ? `${boxes} box${boxes === 1 ? '' : 'es'}` : 'Add tiles per box'], ['Estimated cost', form.price && tiles ? formatINR(tiles * positive(form.price)) : 'Add a price per tile']] as [string, string][] };
    }
    if (type === 'wallpaper') {
      const wallArea = positive(form.length) * positive(form.height) * positive(form.walls);
      const rolls = positive(form.rollCoverage) ? Math.ceil(wallArea / positive(form.rollCoverage) * (1 + positive(form.waste) / 100)) : 0;
      return { title: 'Wallpaper estimate', rows: [['Wall area', `${round(wallArea)} ${areaUnit}`], ['Rolls required', `${rolls} roll${rolls === 1 ? '' : 's'}`], ['Estimated cost', form.price && rolls ? formatINR(rolls * positive(form.price)) : 'Add a price per roll']] as [string, string][] };
    }
    const fabricWidth = positive(form.curtainWidth) * positive(form.fullness);
    const fabricArea = fabricWidth * positive(form.curtainDrop);
    return { title: 'Curtain fabric estimate', rows: [['Fabric width needed', `${round(fabricWidth)} ${unit}`], ['Fabric area', `${round(fabricArea)} ${areaUnit}`], ['Estimated cost', form.price && fabricArea ? formatINR(fabricArea * positive(form.price)) : 'Add a price per area unit']] as [string, string][] };
  }, [areaUnit, form, type, unit]);

  const hasDimensions = type === 'curtains'
    ? positive(form.curtainWidth) > 0 && positive(form.curtainDrop) > 0
    : type === 'paint' || type === 'wallpaper'
      ? positive(form.length) > 0 && positive(form.height) > 0
      : positive(form.length) > 0 && positive(form.width) > 0;

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-neutral-100 bg-charcoal-900 px-6 py-5 text-white">
        <p className="text-xs uppercase tracking-[0.14em] text-primary-200">Live estimate</p>
        <h2 className="mt-1 font-display text-xl font-semibold">{values.title}</h2>
        <p className="mt-1 text-xs text-neutral-300">{project?.name ?? 'Selected project'}</p>
      </div>
      <div className="p-6">
        {!hasDimensions ? (
          <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 px-5 py-10 text-center">
            <Calculator className="mx-auto h-7 w-7 text-neutral-400" />
            <p className="mt-3 text-sm font-medium text-charcoal-800">Enter your measurements</p>
            <p className="mt-1 text-xs text-neutral-500">The result will update as soon as the required dimensions are provided.</p>
          </div>
        ) : (
          <dl>
            {values.rows.map(([label, value], index) => (
              <ResultRow key={label} label={label} value={value} emphasis={index === 2 || (index === values.rows.length - 1 && Boolean(form.price))} />
            ))}
          </dl>
        )}
        <div className="mt-5 rounded-xl bg-primary-50 px-4 py-3 text-xs leading-relaxed text-primary-900">
          This is a planning estimate, not a purchase guarantee. Add your supplier&apos;s coverage and price to make it more useful.
        </div>
      </div>
    </Card>
  );
}
