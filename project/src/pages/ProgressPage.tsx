import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Trash2, Plus, Images } from 'lucide-react';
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
import type { Project } from '@/lib/types';

type Stage = 'before' | 'during' | 'after';

interface ProgressPhoto {
  id: string;
  project_id: string;
  storage_path: string;
  stage: Stage;
  caption: string | null;
  taken_on: string;
}

const STAGES: { value: Stage; label: string }[] = [
  { value: 'before', label: 'Before' },
  { value: 'during', label: 'During' },
  { value: 'after', label: 'After' },
];

const STAGE_ACCENT: Record<Stage, string> = {
  before: 'bg-neutral-100 text-charcoal-700',
  during: 'bg-warning-50 text-warning-700',
  after: 'bg-success-50 text-success-700',
};

const MAX_FILE_BYTES = 5 * 1024 * 1024;

export function ProgressPage() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [compare, setCompare] = useState(false);

  const [selectedProject, setSelectedProject] = useState<string>('');
  const [uploadStage, setUploadStage] = useState<Stage>('before');
  const [caption, setCaption] = useState('');
  const [takenOn, setTakenOn] = useState(new Date().toISOString().slice(0, 10));
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const [pRes, phRes] = await Promise.all([
          supabase.from('projects').select('*').order('name'),
          supabase
            .from('progress_photos')
            .select('id, project_id, storage_path, stage, caption, taken_on')
            .order('taken_on', { ascending: true }),
        ]);
        if (pRes.error) throw pRes.error;
        if (phRes.error) throw phRes.error;
        if (cancelled) return;
        const ps = (pRes.data ?? []) as Project[];
        setProjects(ps);
        setPhotos((phRes.data ?? []) as ProgressPhoto[]);
        if (ps.length) {
          setSelectedProject((cur) => cur || ps[0].id);
        }
      } catch (err) {
        if (!cancelled)
          setError(err instanceof Error ? err.message : 'Failed to load progress photos.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const photoUrl = useCallback(
    (path: string) => {
      if (urls[path]) return urls[path];
      supabase.storage
        .from('room-photos')
        .createSignedUrl(path, 3600)
        .then(({ data }) => {
          if (data?.signedUrl) {
            setUrls((u) => ({ ...u, [path]: data.signedUrl }));
          }
        });
      return null;
    },
    [urls]
  );

  function onFileChosen(f: File | null) {
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      setError('Please choose an image file (JPG, PNG or WebP).');
      return;
    }
    if (f.size > MAX_FILE_BYTES) {
      setError('Image is too large. Maximum size is 5 MB.');
      return;
    }
    setError(null);
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
  }

  function clearFile() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function handleUpload() {
    if (!selectedProject || !file) {
      setError('Choose a photo to upload first.');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `${user!.id}/${selectedProject}/progress-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from('room-photos')
        .upload(path, file, { contentType: file.type });
      if (upErr) throw upErr;

      const { data: inserted, error: insErr } = await supabase
        .from('progress_photos')
        .insert({
          project_id: selectedProject,
          storage_path: path,
          stage: uploadStage,
          caption: caption.trim() || null,
          taken_on: takenOn,
        })
        .select('id, project_id, storage_path, stage, caption, taken_on')
        .single();
      if (insErr) throw insErr;

      setPhotos((ps) => [...ps, inserted as ProgressPhoto]);
      clearFile();
      setCaption('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(photo: ProgressPhoto) {
    if (!window.confirm('Remove this photo from your progress journal?')) return;
    const { error: delErr } = await supabase
      .from('progress_photos')
      .delete()
      .eq('id', photo.id);
    if (delErr) return setError(delErr.message);
    const { error: storErr } = await supabase.storage
      .from('room-photos')
      .remove([photo.storage_path]);
    if (storErr) console.warn('Storage cleanup failed:', storErr.message);
    setPhotos((ps) => ps.filter((p) => p.id !== photo.id));
  }

  const projectPhotos = useMemo(
    () => photos.filter((p) => p.project_id === selectedProject),
    [photos, selectedProject]
  );

  const byStage = (s: Stage) => projectPhotos.filter((p) => p.stage === s);
  const beforeShots = byStage('before');
  const afterShots = byStage('after');

  const projectName = (id: string) =>
    projects.find((p) => p.id === id)?.name ?? 'Unknown project';

  if (loading) return <Spinner label="Loading progress journal..." />;

  return (
    <div>
      <PageHeader
        title="Progress Tracker"
        subtitle="A photo journal of your renovation — before, during and after."
        action={
          projectPhotos.length > 0 ? (
            <Button variant="secondary" onClick={() => setCompare((v) => !v)}>
              {compare ? 'Hide comparison' : 'Compare before / after'}
            </Button>
          ) : undefined
        }
      />
      {error && <ErrorState message={error} />}

      {projects.length === 0 ? (
        <EmptyState
          icon={Camera}
          title="No projects yet"
          description="Create a renovation project first, then document its transformation here."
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
        <div className="space-y-6">
          <Card className="p-5">
            <div className="grid gap-4 sm:grid-cols-3">
              {STAGES.map((s) => {
                const n = byStage(s.value).length;
                return (
                  <div key={s.value} className="rounded-xl bg-neutral-50 p-4 text-center">
                    <p className="text-2xl font-semibold text-charcoal-900">{n}</p>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      {s.label} photos
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>

          {compare && beforeShots.length > 0 && afterShots.length > 0 && (
            <BeforeAfterSlider
              beforeUrl={photoUrl(beforeShots[0].storage_path)}
              afterUrl={photoUrl(afterShots[0].storage_path)}
            />
          )}

          <div className="grid gap-6 lg:grid-cols-5">
            <Card className="p-6 lg:col-span-2">
              <h3 className="font-display text-base font-semibold text-charcoal-900">
                Add Progress Photo
              </h3>
              <div className="mt-4 space-y-4">
                <Select
                  label="Project"
                  value={selectedProject}
                  onChange={setSelectedProject}
                  options={projects.map((p) => ({ value: p.id, label: p.name }))}
                />
                <Select
                  label="Stage"
                  value={uploadStage}
                  onChange={(v) => setUploadStage(v as Stage)}
                  options={STAGES}
                />
                <div>
                  <span className="mb-1.5 block text-sm font-medium text-charcoal-800">
                    Photo
                  </span>
                  {previewUrl ? (
                    <div className="relative overflow-hidden rounded-xl border border-neutral-200">
                      <img
                        src={previewUrl}
                        alt="Selected preview"
                        className="h-40 w-full object-cover"
                      />
                      <button
                        onClick={clearFile}
                        className="absolute right-2 top-2 rounded-lg bg-white/90 p-1.5 text-error-600 shadow-sm hover:bg-white"
                        aria-label="Remove selected photo"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 px-4 py-8 text-sm text-neutral-500 transition-colors hover:border-primary-400 hover:text-primary-700"
                    >
                      <Images className="h-6 w-6" />
                      Browse files (JPG, PNG or WebP, max 5 MB)
                    </button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => onFileChosen(e.target.files?.[0] ?? null)}
                  />
                </div>
                <Input
                  label="Caption"
                  value={caption}
                  onChange={setCaption}
                  placeholder="e.g. Feature wall primed, day 3"
                />
                <Input
                  label="Date"
                  type="date"
                  value={takenOn}
                  onChange={setTakenOn}
                />
                <Button onClick={handleUpload} loading={uploading} className="w-full">
                  <Plus className="h-4 w-4" />
                  Upload Photo
                </Button>
              </div>
            </Card>

            <div className="space-y-6 lg:col-span-3">
              {projectPhotos.length === 0 ? (
                <EmptyState
                  icon={Camera}
                  title="No photos for this project yet"
                  description="Capture the transformation — add a 'before' shot today and watch the room change as you work."
                />
              ) : (
                STAGES.map((s) => {
                  const shots = byStage(s.value);
                  if (shots.length === 0) return null;
                  return (
                    <Card key={s.value} className="p-5">
                      <div className="mb-4 flex items-center gap-3">
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${STAGE_ACCENT[s.value]}`}
                        >
                          {s.label}
                        </span>
                        <span className="text-xs text-neutral-400">
                          {shots.length} photo{shots.length === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        {shots.map((p) => (
                          <figure
                            key={p.id}
                            className="overflow-hidden rounded-xl border border-neutral-100"
                          >
                            {photoUrl(p.storage_path) ? (
                              <img
                                src={photoUrl(p.storage_path)!}
                                alt={p.caption ?? `${s.label} photo`}
                                className="h-40 w-full object-cover"
                                loading="lazy"
                              />
                            ) : (
                              <div className="h-40 w-full animate-pulse bg-neutral-100" />
                            )}
                            <figcaption className="flex items-start justify-between gap-2 p-3">
                              <div className="min-w-0">
                                <p className="truncate text-xs text-charcoal-800">
                                  {p.caption ?? 'No caption'}
                                </p>
                                <p className="mt-0.5 text-[11px] text-neutral-400">
                                  {p.taken_on}
                                </p>
                              </div>
                              <button
                                onClick={() => handleDelete(p)}
                                className="shrink-0 rounded-lg p-1.5 text-error-600 hover:bg-error-50"
                                aria-label="Remove photo"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </figcaption>
                          </figure>
                        ))}
                      </div>
                    </Card>
                  );
                })
              )}
              {projectPhotos.length > 0 && (
                <p className="text-xs text-neutral-400">
                  Journal for {projectName(selectedProject)} — photos are private to
                  your account.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
}: {
  beforeUrl: string | null;
  afterUrl: string | null;
}) {
  const [pos, setPos] = useState(50);
  return (
    <Card className="overflow-hidden p-0">
      <div className="relative h-72 w-full select-none sm:h-96">
        {afterUrl && (
          <img
            src={afterUrl}
            alt="After renovation"
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        {beforeUrl && (
          <div
            className="absolute inset-0 overflow-hidden"
            style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
          >
            <img
              src={beforeUrl}
              alt="Before renovation"
              className="h-full w-full object-cover"
            />
          </div>
        )}
        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-md"
          style={{ left: `${pos}%` }}
        >
          <span className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[10px] font-semibold text-charcoal-800 shadow-md">
            ⇔
          </span>
        </div>
        <span className="absolute left-3 top-3 rounded-full bg-black/60 px-3 py-1 text-[11px] font-medium text-white">
          Before
        </span>
        <span className="absolute right-3 top-3 rounded-full bg-black/60 px-3 py-1 text-[11px] font-medium text-white">
          After
        </span>
        <input
          type="range"
          min={0}
          max={100}
          value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
          className="absolute inset-x-0 bottom-3 mx-auto w-3/4 accent-white"
          aria-label="Before and after comparison slider"
        />
      </div>
    </Card>
  );
}
