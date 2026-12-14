import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Trash2,
  MapPin,
  Wallet,
  Ruler,
  Palette,
  Wrench,
  Flag,
  Pencil,
  ImagePlus,
  Sparkles,
  Images,
  FileText,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import type { Project, RoomImage } from '@/lib/types';
import { Button, Card, ErrorState, PageHeader, Select, Spinner } from '@/components/ui';
import { EditProject, ProjectGallery } from '@/pages/ProjectEdit';
import {
  EXPERIENCE_LABELS,
  formatINR,
  PRIORITY_LABELS,
  ROOM_TYPE_LABELS,
  STATUS_LABELS,
  STYLE_LABELS,
} from '@/lib/format';

const MAX_PHOTOS = 8;
const MAX_SIZE_MB = 10;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [project, setProject] = useState<Project | null>(null);
  const [images, setImages] = useState<RoomImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [statusSaving, setStatusSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id || !user) return;
    let cancelled = false;

    async function load() {
      try {
        const { data: p, error: pErr } = await supabase
          .from('projects')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (pErr) throw pErr;
        if (!p) {
          setError('This project could not be found.');
          return;
        }

        const { data: imgs, error: iErr } = await supabase
          .from('room_images')
          .select('*')
          .eq('project_id', id)
          .order('created_at');
        if (iErr) throw iErr;

        if (cancelled) return;
        setProject(p as Project);
        setImages((imgs ?? []) as RoomImage[]);
      } catch (err) {
        if (!cancelled)
          setError(err instanceof Error ? err.message : 'Failed to load project.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id, user]);

  async function handleDelete() {
    if (!project || !id) return;
    if (!window.confirm(`Delete "${project.name}"? This cannot be undone.`)) return;

    setDeleting(true);
    try {
      const paths = images.map((i) => i.storage_path);
      if (paths.length) {
        const { error: rmErr } = await supabase.storage
          .from('room-photos')
          .remove(paths);
        if (rmErr) throw rmErr;
      }
      const { error: delErr } = await supabase.from('projects').delete().eq('id', id);
      if (delErr) throw delErr;
      navigate('/projects');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete project.');
      setDeleting(false);
    }
  }

  async function handleStatusChange(nextStatus: string) {
    if (!project || nextStatus === project.status) return;
    setStatusSaving(true);
    setError(null);
    const { error: updateError } = await supabase
      .from('projects')
      .update({ status: nextStatus })
      .eq('id', project.id);
    if (updateError) {
      setError(updateError.message);
    } else {
      setProject({ ...project, status: nextStatus as Project['status'] });
    }
    setStatusSaving(false);
  }

  async function handleAddPhotos(files: FileList | null) {
    if (!files || !id || !user) return;
    setError(null);
    const room = MAX_PHOTOS - images.length;
    if (room <= 0) {
      setError(`A project can have at most ${MAX_PHOTOS} photographs.`);
      return;
    }
    setUploading(true);
    try {
      for (const file of Array.from(files).slice(0, room)) {
        if (!ALLOWED_TYPES.includes(file.type)) {
          throw new Error('Only JPG, PNG or WebP images are allowed.');
        }
        if (file.size > MAX_SIZE_MB * 1024 * 1024) {
          throw new Error(`Each image must be smaller than ${MAX_SIZE_MB} MB.`);
        }
        const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
        const path = `${user.id}/${id}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from('room-photos')
          .upload(path, file, { contentType: file.type });
        if (upErr) throw upErr;

        const { data: row, error: rowErr } = await supabase
          .from('room_images')
          .insert({ project_id: id, storage_path: path })
          .select()
          .single();
        if (rowErr) throw rowErr;
        setImages((xs) => [...xs, row as RoomImage]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload photos.');
    } finally {
      setUploading(false);
    }
  }

  async function handleRemovePhoto(imageId: string, path: string) {
    setError(null);
    try {
      const { error: rmErr } = await supabase.storage.from('room-photos').remove([path]);
      if (rmErr) throw rmErr;
      const { error: delErr } = await supabase
        .from('room_images')
        .delete()
        .eq('id', imageId);
      if (delErr) throw delErr;
      setImages((xs) => xs.filter((x) => x.id !== imageId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove photo.');
    }
  }

  if (loading) return <Spinner label="Loading project..." />;
  if (error && !project) return <ErrorState message={error} />;
  if (!project) return null;

  if (editing) {
    return (
      <div>
        <Link
          to={`/projects/${project.id}`}
          onClick={() => setEditing(true)}
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-neutral-500 hover:text-primary-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to project
        </Link>
        <EditProject project={project} />
      </div>
    );
  }

  const facts = [
    {
      icon: Ruler,
      label: 'Dimensions',
      value: `${project.length} × ${project.width} × ${project.height} ${project.unit === 'm' ? 'm' : 'ft'}`,
    },
    { icon: Wallet, label: 'Budget', value: formatINR(Number(project.budget)) },
    { icon: Palette, label: 'Style', value: STYLE_LABELS[project.style] },
    { icon: Wrench, label: 'DIY Experience', value: EXPERIENCE_LABELS[project.diy_experience] },
    { icon: Flag, label: 'Priority', value: PRIORITY_LABELS[project.priority] },
  ];

  return (
    <div>
      <Link
        to="/projects"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-neutral-500 transition-colors hover:text-primary-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to projects
      </Link>

      <PageHeader
        title={project.name}
        subtitle={`${ROOM_TYPE_LABELS[project.room_type]}${project.location ? ` · ${project.location}` : ''}`}
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" />
              Edit Project
            </Button>
            <Button variant="danger" onClick={handleDelete} loading={deleting}>
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
          </div>
        }
      />

      {error && <ErrorState message={error} />}

      <div className="mb-6 flex flex-wrap items-end gap-3">
        <span className="inline-flex rounded-full bg-primary-50 px-3.5 py-1.5 text-xs font-medium text-primary-800">
          {STATUS_LABELS[project.status]}
        </span>
        <div className="w-48">
          <Select
            label={statusSaving ? 'Saving status…' : 'Update status'}
            value={project.status}
            onChange={handleStatusChange}
            options={Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {facts.map((f) => (
          <Card key={f.label} className="p-4">
            <f.icon className="h-4 w-4 text-primary-700" />
            <p className="mt-2 text-xs font-medium uppercase tracking-wide text-neutral-400">
              {f.label}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-charcoal-900">{f.value}</p>
          </Card>
        ))}
      </div>

      {project.notes && (
        <Card className="mt-6 p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">
            Additional requirements
          </p>
          <p className="mt-2 text-sm leading-relaxed text-charcoal-700">{project.notes}</p>
        </Card>
      )}

      <div className="mt-10">
        <ProjectGallery
          images={images}
          onAdd={handleAddPhotos}
          onRemove={handleRemovePhoto}
          uploading={uploading}
        />
        {uploading && (
          <p className="mt-3 flex items-center gap-2 text-xs text-neutral-500">
            <ImagePlus className="h-3.5 w-3.5" />
            Uploading photograph...
          </p>
        )}
      </div>

      <div className="mt-10 grid gap-3 sm:grid-cols-3">
        <Link
          to={`/analysis?project=${project.id}`}
          className="group rounded-2xl border border-neutral-200 bg-white p-5 transition-colors hover:border-primary-300 hover:bg-primary-50/40"
        >
          <Sparkles className="h-4 w-4 text-primary-700" />
          <p className="mt-2 text-sm font-semibold text-charcoal-900">Room analysis</p>
          <p className="mt-0.5 text-xs text-neutral-500">
            Measure this room's palette, light and tone from a photograph.
          </p>
        </Link>
        <Link
          to={`/designs?project=${project.id}`}
          className="group rounded-2xl border border-neutral-200 bg-white p-5 transition-colors hover:border-primary-300 hover:bg-primary-50/40"
        >
          <Images className="h-4 w-4 text-primary-700" />
          <p className="mt-2 text-sm font-semibold text-charcoal-900">Design concepts</p>
          <p className="mt-0.5 text-xs text-neutral-500">
            Saved palettes, materials and lighting for this room.
          </p>
        </Link>
        <Link
          to={`/reports?project=${project.id}`}
          className="group rounded-2xl border border-neutral-200 bg-white p-5 transition-colors hover:border-primary-300 hover:bg-primary-50/40"
        >
          <FileText className="h-4 w-4 text-primary-700" />
          <p className="mt-2 text-sm font-semibold text-charcoal-900">Project report</p>
          <p className="mt-0.5 text-xs text-neutral-500">
            Full budget, task and progress report you can print.
          </p>
        </Link>
      </div>
    </div>
  );
}
