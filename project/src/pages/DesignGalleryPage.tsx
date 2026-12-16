import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Images, Sparkles, Trash2, ArrowRight, Palette, Sofa, Lamp, IndianRupee } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Button, Card, EmptyState, ErrorState, LinkButton, PageHeader, Select, Spinner } from '@/components/ui';
import { formatINR, ROOM_TYPE_LABELS, STYLE_LABELS } from '@/lib/format';
import { generateConcepts, type RoomAnalysis } from '@/lib/roomAnalysis';
import { planConceptBudget, renderConceptPhoto } from '@/lib/conceptRender';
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
  image_path?: string | null;
  estimated_cost?: number | null;
  cost_breakdown?: { label: string; amount: number }[] | null;
  within_budget?: boolean | null;
  created_at: string;
}

function rowToAnalysis(row: AnalysisRow): RoomAnalysis {
  return {
    dominantColors: row.dominant_colors ?? [],
    palette: row.palette ?? [],
    brightness: Number(row.brightness) || 0,
    contrast: Number(row.contrast) || 0,
    saturation: Number(row.saturation) || 0,
    warmth: Number(row.warmth) || 0,
    lighting: (row.lighting as RoomAnalysis['lighting']) ?? 'moderate',
    tone: (row.tone as RoomAnalysis['tone']) ?? 'neutral',
    summary: row.summary ?? '',
    recommendations: row.recommendations ?? [],
    pixelSample: 0,
    width: 0,
    height: 0,
  };
}

async function signedUrlFor(path: string): Promise<string | null> {
  const { data } = await supabase.storage.from('room-photos').createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

async function signedUrlsFor(rows: ConceptRow[]): Promise<Record<string, string>> {
  const entries = await Promise.all(
    rows.map(async (row) => [row.id, row.image_path ? await signedUrlFor(row.image_path) : null] as const)
  );
  const map: Record<string, string> = {};
  for (const [id, url] of entries) {
    if (url) map[id] = url;
  }
  return map;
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
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [conceptUrls, setConceptUrls] = useState<Record<string, string>>({});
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
    setConceptUrls({});
    (async () => {
      const [{ data: conceptRows, error: conceptError }, { data: analysisRows }, { data: imageRows }] =
        await Promise.all([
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
          supabase
            .from('room_images')
            .select('*')
            .eq('project_id', projectId)
            .order('created_at', { ascending: false })
            .limit(1),
        ]);
      if (!active) return;
      if (conceptError) setError(conceptError.message);
      const rows = (conceptRows ?? []) as ConceptRow[];
      const latest = ((analysisRows ?? []) as AnalysisRow[])[0] ?? null;
      const latestImage = ((imageRows ?? []) as { storage_path?: string | null }[])[0] ?? null;
      const [resolvedPhoto, urls] = await Promise.all([
        latestImage?.storage_path ? signedUrlFor(latestImage.storage_path) : Promise.resolve(null),
        signedUrlsFor(rows),
      ]);
      if (!active) return;
      setConcepts(rows);
      setAnalysis(latest);
      setPhotoUrl(resolvedPhoto);
      setConceptUrls((current) => ({ ...current, ...urls }));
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
      const roomAnalysis = rowToAnalysis(analysis);
      const boards = generateConcepts(roomAnalysis, project);
      const createdAt = Date.now();
      const prepared = await Promise.all(
        boards.map(async (board, index) => {
          const budget = planConceptBudget(board, project);
          let imagePath: string | null = null;
          try {
            const blob = await renderConceptPhoto({
              sourceUrl: photoUrl,
              analysis: roomAnalysis,
              project,
              board,
              index,
              budget,
            });
            const path = `concepts/${user.id}/${project.id}-${createdAt}-${index}.jpg`;
            const { error: uploadError } = await supabase.storage
              .from('room-photos')
              .upload(path, blob);
            if (!uploadError) imagePath = path;
          } catch {
            // The concept board still saves even if its photo could not be rendered.
          }
          return { board, budget, imagePath };
        })
      );
      const payload = prepared.map(({ board, budget, imagePath }) => ({
        project_id: project.id,
        user_id: user.id,
        analysis_id: analysis.id,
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
        image_path: imagePath,
        estimated_cost: budget.estimatedCost,
        cost_breakdown: budget.breakdown,
        within_budget: budget.withinBudget,
      }));
      const { data, error: insertError } = await supabase
        .from('design_concepts')
        .insert(payload)
        .select('*');
      if (insertError) {
        setError(insertError.message);
      } else {
        const inserted = (data ?? []) as ConceptRow[];
        const urls = await signedUrlsFor(inserted);
        setConceptUrls((current) => ({ ...current, ...urls }));
        setConcepts((current) => [...inserted, ...current]);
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
                <p className="mt-1.5 text-xs leading-relaxed text-neutral-500">
                  Each direction renders an AI concept photo from your room photo with its cost kept
                  within your {formatINR(Number(project?.budget) || 0)} renovation budget.
                </p>
                <Button className="mt-4 w-full" onClick={generate} loading={generating}>
                  <Sparkles className="h-4 w-4" />
                  {generating ? 'Generating AI photos…' : 'Generate 3 concept boards'}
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

                {concept.image_path && (
                  <div className="mt-4 overflow-hidden rounded-xl border border-neutral-100 bg-neutral-50">
                    {conceptUrls[concept.id] ? (
                      <img
                        src={conceptUrls[concept.id]}
                        alt={`AI concept photo for ${concept.title}`}
                        className="aspect-[16/10] w-full object-cover"
                      />
                    ) : (
                      <div className="flex aspect-[16/10] items-center justify-center">
                        <Spinner label="Loading concept photo…" />
                      </div>
                    )}
                  </div>
                )}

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
                    {concept.estimated_cost
                      ? `Estimated ${formatINR(concept.estimated_cost)}${concept.within_budget === false ? ' — over budget' : concept.within_budget ? ' — within budget' : ''}`
                      : concept.budget_share
                        ? `About ${formatINR(concept.budget_share)} of the project budget`
                        : 'Budget not set for this project'}
                  </span>
                  <span>Effort: {concept.effort}</span>
                  <span className="ml-auto text-neutral-400">
                    Saved {new Date(concept.created_at).toLocaleDateString('en-IN')}
                  </span>
                </div>

                {concept.cost_breakdown && concept.cost_breakdown.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-neutral-500">
                    {concept.cost_breakdown.map((line) => (
                      <span key={line.label}>
                        {line.label}:{' '}
                        <span className="font-medium text-charcoal-800">{formatINR(line.amount)}</span>
                      </span>
                    ))}
                  </div>
                )}
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
