import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Sparkles, ImagePlus, Trash2, ArrowRight, Gauge } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Button, Card, EmptyState, ErrorState, LinkButton, PageHeader, Select, Spinner } from '@/components/ui';
import { analyzeImageUrl } from '@/lib/imageAnalysis';
import type { RoomAnalysis } from '@/lib/roomAnalysis';
import { ROOM_TYPE_LABELS } from '@/lib/format';
import type { Project, RoomImage } from '@/lib/types';

interface AnalysisRow {
  id: string;
  project_id: string;
  image_id: string | null;
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  lighting: string;
  tone: string;
  summary: string;
  dominant_colors: RoomAnalysis['dominantColors'];
  palette: RoomAnalysis['palette'];
  recommendations: string[];
  created_at: string;
}

interface PhotoWithUrl extends RoomImage {
  url: string | null;
}

const METRICS: { key: 'brightness' | 'contrast' | 'saturation'; label: string; hint: string }[] = [
  { key: 'brightness', label: 'Brightness', hint: 'How much light the photo carries' },
  { key: 'contrast', label: 'Contrast', hint: 'Spread between light and dark areas' },
  { key: 'saturation', label: 'Colour intensity', hint: 'How vivid the palette is' },
];

export function AnalysisPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState(searchParams.get('project') ?? '');
  const [photos, setPhotos] = useState<PhotoWithUrl[]>([]);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<RoomAnalysis | null>(null);
  const [history, setHistory] = useState<AnalysisRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [photosLoading, setPhotosLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error: loadError } = await supabase
        .from('projects')
        .select('*')
        .order('created_at', { ascending: false });
      if (!active) return;
      if (loadError) {
        setError(loadError.message);
      } else {
        const list = (data ?? []) as Project[];
        setProjects(list);
        setProjectId((current) => current || list[0]?.id || '');
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!projectId) return;
    let active = true;
    setPhotosLoading(true);
    setAnalysis(null);
    setSelectedPhoto(null);
    (async () => {
      const [{ data: imageRows, error: imageError }, { data: analysisRows }] = await Promise.all([
        supabase
          .from('room_images')
          .select('*')
          .eq('project_id', projectId)
          .order('created_at', { ascending: false }),
        supabase
          .from('room_analyses')
          .select('*')
          .eq('project_id', projectId)
          .order('created_at', { ascending: false })
          .limit(8),
      ]);
      if (!active) return;
      if (imageError) {
        setError(imageError.message);
        setPhotosLoading(false);
        return;
      }
      const rows = (imageRows ?? []) as RoomImage[];
      const withUrls = await Promise.all(
        rows.map(async (row) => {
          const { data } = await supabase.storage
            .from('room-photos')
            .createSignedUrl(row.storage_path, 3600);
          return { ...row, url: data?.signedUrl ?? null } as PhotoWithUrl;
        })
      );
      if (!active) return;
      setPhotos(withUrls);
      setSelectedPhoto(withUrls[0]?.id ?? null);
      setHistory((analysisRows ?? []) as AnalysisRow[]);
      setPhotosLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [projectId]);

  const activePhoto = useMemo(
    () => photos.find((photo) => photo.id === selectedPhoto) ?? null,
    [photos, selectedPhoto]
  );

  const activeProject = projects.find((project) => project.id === projectId) ?? null;

  function handleProjectChange(value: string) {
    setProjectId(value);
    setSearchParams(value ? { project: value } : {});
  }

  async function runAnalysis() {
    if (!activePhoto?.url || !activeProject || !user) return;
    setAnalyzing(true);
    setError(null);
    try {
      const result = await analyzeImageUrl(activePhoto.url);
      setAnalysis(result);
      const { data, error: insertError } = await supabase
        .from('room_analyses')
        .insert({
          project_id: activeProject.id,
          user_id: user.id,
          image_id: activePhoto.id,
          storage_path: activePhoto.storage_path,
          brightness: result.brightness,
          contrast: result.contrast,
          saturation: result.saturation,
          warmth: result.warmth,
          lighting: result.lighting,
          tone: result.tone,
          summary: result.summary,
          dominant_colors: result.dominantColors,
          palette: result.palette,
          recommendations: result.recommendations,
        })
        .select('*')
        .single();
      if (insertError) {
        setError(`The analysis ran, but saving it failed: ${insertError.message}`);
      } else if (data) {
        setHistory((current) => [data as AnalysisRow, ...current].slice(0, 8));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The photo could not be analysed.');
    } finally {
      setAnalyzing(false);
    }
  }

  async function deleteAnalysis(row: AnalysisRow) {
    const { error: deleteError } = await supabase.from('room_analyses').delete().eq('id', row.id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setHistory((current) => current.filter((item) => item.id !== row.id));
  }

  if (loading) return <Spinner label="Loading your projects…" />;

  if (!projects.length) {
    return (
      <div>
        <PageHeader title="AI Room Analysis" subtitle="Measure the real colours and light in your room photos." />
        <EmptyState
          icon={ImagePlus}
          title="Create a project first"
          description="Room analysis works on the photographs attached to a project. Add a project with at least one room photo to get started."
          action={<LinkButton to="/projects/new">Create a project</LinkButton>}
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="AI Room Analysis"
        subtitle="Measure the actual colours, light and contrast of your uploaded room photos."
        action={<LinkButton to={`/designs?project=${projectId}`} variant="secondary">Design Gallery <ArrowRight className="h-4 w-4" /></LinkButton>}
      />

      <div className="grid gap-6 lg:grid-cols-[320px,1fr]">
        <div className="space-y-4">
          <Card className="p-5">
            <Select
              label="Project"
              value={projectId}
              onChange={handleProjectChange}
              options={projects.map((project) => ({
                value: project.id,
                label: `${project.name} · ${ROOM_TYPE_LABELS[project.room_type] ?? project.room_type}`,
              }))}
            />
            <p className="mt-3 text-xs leading-relaxed text-neutral-500">
              Analysis runs on this device from the pixels of the photo you pick. No external
              vision service is configured, so nothing leaves your browser.
            </p>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold text-charcoal-900">Room photos</h2>
            {photosLoading ? (
              <Spinner label="Loading photos…" />
            ) : photos.length === 0 ? (
              <div className="mt-3 text-xs text-neutral-500">
                No photos for this project yet.{' '}
                <Link to={`/projects/${projectId}`} className="font-medium text-primary-700 hover:underline">
                  Add room photos
                </Link>
                .
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {photos.map((photo) => (
                  <button
                    key={photo.id}
                    onClick={() => {
                      setSelectedPhoto(photo.id);
                      setAnalysis(null);
                    }}
                    className={`overflow-hidden rounded-xl border-2 transition ${
                      selectedPhoto === photo.id ? 'border-primary-700' : 'border-transparent hover:border-neutral-200'
                    }`}
                    title={photo.angle_label ?? 'Room photo'}
                  >
                    {photo.url ? (
                      <img src={photo.url} alt={photo.angle_label ?? 'Room photo'} className="h-20 w-full object-cover" />
                    ) : (
                      <span className="flex h-20 w-full items-center justify-center bg-neutral-100 text-[10px] text-neutral-400">
                        Missing
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
            <Button
              className="mt-4 w-full"
              onClick={runAnalysis}
              disabled={!activePhoto?.url}
              loading={analyzing}
            >
              <Sparkles className="h-4 w-4" />
              {analyzing ? 'Analysing photo…' : 'Analyse selected photo'}
            </Button>
          </Card>
        </div>

        <div className="space-y-6">
          {error && <ErrorState message={error} />}

          {!analysis && !error && (
            <Card className="p-8 text-center">
              <Gauge className="mx-auto h-8 w-8 text-primary-700" />
              <h2 className="mt-3 font-display text-lg font-semibold text-charcoal-900">
                Pick a photo and run the analysis
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-neutral-500">
                RoomRevive reads the selected photo, reports its dominant colours, brightness,
                contrast and warmth, then turns those measurements into paint and lighting guidance.
              </p>
            </Card>
          )}

          {analysis && (
            <>
              <Card className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-charcoal-900">Measured result</h2>
                    <p className="mt-1 max-w-xl text-sm text-neutral-600">{analysis.summary}</p>
                  </div>
                  <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-medium text-primary-800">
                    {analysis.lighting} light · {analysis.tone} tone
                  </span>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-3">
                  {METRICS.map((metric) => (
                    <div key={metric.key}>
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs font-medium text-charcoal-800">{metric.label}</span>
                        <span className="text-xs text-neutral-500">{analysis[metric.key]}%</span>
                      </div>
                      <div className="mt-1.5 h-2 w-full rounded-full bg-neutral-100">
                        <div
                          className="h-2 rounded-full bg-primary-700"
                          style={{ width: `${Math.max(3, analysis[metric.key])}%` }}
                        />
                      </div>
                      <p className="mt-1 text-[11px] text-neutral-400">{metric.hint}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-5">
                  <p className="text-xs font-medium text-charcoal-800">Dominant colours in this photo</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {analysis.dominantColors.map((color) => (
                      <div key={color.hex} className="flex items-center gap-2 rounded-xl border border-neutral-100 px-2 py-1.5">
                        <span className="h-6 w-6 rounded-lg border border-neutral-200" style={{ backgroundColor: color.hex }} />
                        <span className="text-xs text-charcoal-800">{color.name}</span>
                        <span className="text-[11px] text-neutral-400">{Math.round(color.share * 100)}%</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-5">
                  <p className="text-xs font-medium text-charcoal-800">Suggested scheme</p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-4">
                    {analysis.palette.map((entry) => (
                      <div key={`${entry.role}-${entry.hex}`} className="rounded-xl border border-neutral-100 p-2">
                        <span className="block h-10 w-full rounded-lg border border-neutral-200" style={{ backgroundColor: entry.hex }} />
                        <p className="mt-1.5 text-[11px] capitalize text-neutral-500">{entry.role}</p>
                        <p className="text-xs font-medium text-charcoal-900">{entry.name}</p>
                        <p className="text-[10px] uppercase text-neutral-400">{entry.hex}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-5">
                  <p className="text-xs font-medium text-charcoal-800">What to do next</p>
                  <ul className="mt-2 space-y-2">
                    {analysis.recommendations.map((item) => (
                      <li key={item} className="flex gap-2 text-sm text-neutral-600">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary-700" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <LinkButton to={`/designs?project=${projectId}`}>
                    Generate design concepts <ArrowRight className="h-4 w-4" />
                  </LinkButton>
                  <LinkButton to={`/budget?project=${projectId}`} variant="secondary">
                    Open budget planner
                  </LinkButton>
                </div>
                <p className="mt-3 text-[11px] text-neutral-400">
                  Measured from {analysis.pixelSample.toLocaleString('en-IN')} sampled pixels of a{' '}
                  {analysis.width}×{analysis.height} downscale.
                </p>
              </Card>

              <Card className="p-6">
                <h2 className="font-display text-base font-semibold text-charcoal-900">Recent analyses</h2>
                {history.length === 0 ? (
                  <p className="mt-2 text-sm text-neutral-500">Saved analyses for this project will appear here.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-neutral-100">
                    {history.map((row) => (
                      <li key={row.id} className="flex items-start justify-between gap-3 py-3">
                        <div>
                          <p className="text-sm text-charcoal-800">{row.summary}</p>
                          <p className="mt-1 text-[11px] text-neutral-400">
                            {new Date(row.created_at).toLocaleString('en-IN')} · brightness {row.brightness}% ·
                            contrast {row.contrast}% · {row.tone} tone
                          </p>
                        </div>
                        <button
                          onClick={() => deleteAnalysis(row)}
                          className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-error-600"
                          aria-label="Delete analysis"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </>
          )}

          {!analysis && history.length > 0 && (
            <Card className="p-6">
              <h2 className="font-display text-base font-semibold text-charcoal-900">Previous analyses</h2>
              <ul className="mt-3 divide-y divide-neutral-100">
                {history.map((row) => (
                  <li key={row.id} className="py-3">
                    <p className="text-sm text-charcoal-800">{row.summary}</p>
                    <p className="mt-1 text-[11px] text-neutral-400">
                      {new Date(row.created_at).toLocaleString('en-IN')}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
