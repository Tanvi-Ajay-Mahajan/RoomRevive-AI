import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Images, Sparkles, Trash2, ArrowRight, Palette, Sofa, Lamp, IndianRupee } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Button, Card, EmptyState, ErrorState, LinkButton, PageHeader, Select, Spinner } from '@/components/ui';
import { formatINR, ROOM_TYPE_LABELS, STYLE_LABELS } from '@/lib/format';
import { generateConcepts, type RoomAnalysis } from '@/lib/roomAnalysis';
import type { Project } from '@/lib/types';

interface ConceptRow {
  id: string;
  project_id: string;
  title: string;
  style: string;
  summary: string;
  palette: { hex: string; name: string; role: string }[];
  materials: string[];
  furniture: string[];
  lighting: string[];
  cost_tier: string;
  budget_share: number;
  effort: string;
  created_at: string;
}

interface AnalysisRow {
  id: string;
  dominant_colors: RoomAnalysis['dominantColors'];
  palette: RoomAnalysis['palette'];
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  lighting: string;
  tone: string;
  summary: string;
  recommendations: string[];
  created_at: string;
}

const COST_TIER_LABELS: Record<string, string> = {
  light: 'Light touch',
  balanced: 'Balanced',
  premium: 'Premium',
};

export function DesignGalleryPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState(searchParams.get('project') ?? '');
  const [concepts, setConcepts] = useState<ConceptRow[]>([]);
  const [analysis, setAnalysis] = useState<AnalysisRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [conceptsLoading, setConceptsLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error: loadError } = await supabase
        .from('projects')
        .select('*')
        .order('created_at', { ascending: false });
      if (!active) return;
      if (loadError) setError(loadError.message);
      const list = (data ?? []) as Project[];
      setProjects(list);
      setProjectId((current) => current || list[0]?.id || '');
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!projectId) return;
    let active = true;
    setConceptsLoading(true);
    (async () => {
      const [{ data: conceptRows, error: conceptError }, { data: analysisRows }] = await Promise.all([
        supabase
          .from('design_concepts')
          .select('*')
          .eq('project_id', projectId)
          .order('created_at', { ascending: false }),
        supabase
          .from('room_analyses')
          .select('*')
          .eq('project_id', projectId)
          .order('created_at', { ascending: false })
          .limit(1),
      ]);
      if (!active) return;
      if (conceptError) setError(conceptError.message);
      setConcepts((conceptRows ?? []) as ConceptRow[]);
      const latest = ((analysisRows ?? []) as AnalysisRow[])[0] ?? null;
      setAnalysis(latest);
      setConceptsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [projectId]);

  const project = projects.find((item) => item.id === projectId) ?? null;

  function handleProjectChange(value: string) {
    setProjectId(value);
    setSearchParams(value ? { project: value } : {});
  }

  async function generate() {
    if (!project || !analysis || !user) return;
    setGenerating(true);
    setError(null);
    try {
      const boards = generateConcepts(analysis as unknown as RoomAnalysis, project);
      const payload = boards.map((board) => ({
        project_id: project.id,
        user_id: user.id,
        title: board.title,
        style: board.style,
        summary: board.summary,
        palette: board.palette,
        materials: board.materials,
        furniture: board.furniture,
        lighting: board.lighting,
        cost_tier: board.costTier,
        budget_share: board.budgetShare,
        effort: board.effort,
      }));
      const { data, error: insertError } = await supabase
        .from('design_concepts')
        .insert(payload)
        .select('*');
      if (insertError) {
        setError(insertError.message);
      } else {
        setConcepts((current) => [...((data ?? []) as ConceptRow[]), ...current]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Concepts could not be generated.');
    } finally {
      setGenerating(false);
    }
  }

  async function removeConcept(id: string) {
    const { error: deleteError } = await supabase.from('design_concepts').delete().eq('id', id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setConcepts((current) => current.filter((concept) => concept.id !== id));
  }

  if (loading) return <Spinner label="Loading your projects…" />;

  if (!projects.length) {
    return (
      <div>
        <PageHeader title="Design Gallery" subtitle="Saved makeover directions for each room." />
        <EmptyState
          icon={Images}
          title="No projects yet"
          description="Design concepts are generated from a project's room analysis. Create a project and analyse a room photo first."
          action={<LinkButton to="/projects/new">Create a project</LinkButton>}
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Design Gallery"
        subtitle="Concrete makeover directions built from your room's measured palette and brief."
        action={
          <LinkButton to={`/analysis?project=${projectId}`} variant="secondary">
            Room analysis <ArrowRight className="h-4 w-4" />
          </LinkButton>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[320px,1fr]">
        <div className="space-y-4">
          <Card className="p-5">
            <Select
              label="Project"
              value={projectId}
              onChange={handleProjectChange}
              options={projects.map((item) => ({
                value: item.id,
                label: `${item.name} · ${ROOM_TYPE_LABELS[item.room_type] ?? item.room_type}`,
              }))}
            />
            {project && (
              <dl className="mt-4 space-y-1.5 text-xs text-neutral-500">
                <div className="flex justify-between gap-3">
                  <dt>Style</dt>
                  <dd className="font-medium text-charcoal-800">{STYLE_LABELS[project.style] ?? project.style}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>Budget</dt>
                  <dd className="font-medium text-charcoal-800">{formatINR(Number(project.budget) || 0)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>Analysis</dt>
                  <dd className="font-medium text-charcoal-800">
                    {analysis ? new Date(analysis.created_at).toLocaleDateString('en-IN') : 'Not run yet'}
                  </dd>
                </div>
              </dl>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold text-charcoal-900">Generate concepts</h2>
            {analysis ? (
              <>
                <p className="mt-2 text-xs leading-relaxed text-neutral-500">
                  Uses your saved measurement ({analysis.lighting} light, {analysis.tone} tone,
                  dominant {analysis.dominant_colors?.[0]?.name ?? 'colour'}) to build three
                  directions for this {ROOM_TYPE_LABELS[project?.room_type ?? 'other']?.toLowerCase() ?? 'room'}.
                </p>
                <Button className="mt-4 w-full" onClick={generate} loading={generating}>
                  <Sparkles className="h-4 w-4" />
                  {generating ? 'Building concepts…' : 'Generate 3 concept boards'}
                </Button>
              </>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-neutral-500">
                This project has no saved room analysis yet.{' '}
                <Link to={`/analysis?project=${projectId}`} className="font-medium text-primary-700 hover:underline">
                  Analyse a room photo
                </Link>{' '}
                first — concepts are derived from that measurement, never invented.
              </p>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          {error && <ErrorState message={error} />}

          {conceptsLoading ? (
            <Spinner label="Loading concepts…" />
          ) : concepts.length === 0 ? (
            <Card className="p-8 text-center">
              <Palette className="mx-auto h-8 w-8 text-primary-700" />
              <h2 className="mt-3 font-display text-lg font-semibold text-charcoal-900">
                No concepts saved for this project
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-neutral-500">
                Generate concept boards to get a palette, materials, furniture and lighting plan you
                can take to a painter or carpenter.
              </p>
            </Card>
          ) : (
            concepts.map((concept) => (
              <Card key={concept.id} className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-charcoal-900">{concept.title}</h2>
                    <p className="mt-1 max-w-2xl text-sm text-neutral-600">{concept.summary}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-medium text-primary-800">
                      {COST_TIER_LABELS[concept.cost_tier] ?? concept.cost_tier}
                    </span>
                    <button
                      onClick={() => removeConcept(concept.id)}
                      className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-error-600"
                      aria-label={`Delete ${concept.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {(concept.palette ?? []).map((entry) => (
                    <div key={`${concept.id}-${entry.role}-${entry.hex}`} className="flex items-center gap-2 rounded-xl border border-neutral-100 px-2 py-1.5">
                      <span className="h-6 w-6 rounded-lg border border-neutral-200" style={{ backgroundColor: entry.hex }} />
                      <span className="text-xs text-charcoal-800">{entry.name}</span>
                      <span className="text-[10px] uppercase text-neutral-400">{entry.role}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-3">
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-medium text-charcoal-800">
                      <Palette className="h-3.5 w-3.5" /> Materials
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs text-neutral-600">
                      {(concept.materials ?? []).map((item) => (
                        <li key={item}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-medium text-charcoal-800">
                      <Sofa className="h-3.5 w-3.5" /> Furniture
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs text-neutral-600">
                      {(concept.furniture ?? []).map((item) => (
                        <li key={item}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-medium text-charcoal-800">
                      <Lamp className="h-3.5 w-3.5" /> Lighting
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs text-neutral-600">
                      {(concept.lighting ?? []).map((item) => (
                        <li key={item}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-neutral-100 pt-4 text-xs text-neutral-500">
                  <span className="flex items-center gap-1.5">
                    <IndianRupee className="h-3.5 w-3.5" />
                    {concept.budget_share
                      ? `About ${formatINR(concept.budget_share)} of the project budget`
                      : 'Budget not set for this project'}
                  </span>
                  <span>Effort: {concept.effort}</span>
                  <span className="ml-auto text-neutral-400">
                    Saved {new Date(concept.created_at).toLocaleDateString('en-IN')}
                  </span>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
