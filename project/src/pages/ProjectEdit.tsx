import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2, ImagePlus } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import {
  Button,
  Card,
  ErrorState,
  Input,
  PageHeader,
  Select,
} from '@/components/ui';
import { ROOM_TYPE_LABELS, STATUS_LABELS } from '@/lib/format';
import type { MeasurementUnit, Project, ProjectStatus, RoomType, RoomImage } from '@/lib/types';

export function EditProject({ project }: { project: Project }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: project.name,
    room_type: project.room_type as RoomType,
    unit: project.unit as MeasurementUnit,
    budget: String(project.budget),
    status: project.status as ProjectStatus,
    location: project.location ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setSaving(true);
    setError(null);
    const { error: err } = await supabase
      .from('projects')
      .update({
        name: form.name.trim(),
        room_type: form.room_type,
        unit: form.unit,
        budget: Number(form.budget),
        status: form.status,
        location: form.location.trim() || null,
      })
      .eq('id', project.id);
    setSaving(false);
    if (err) return setError(err.message);
    navigate(`/projects/${project.id}`);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Card className="p-6 sm:p-8">
        <h2 className="mb-6 font-display text-lg font-semibold text-charcoal-900">
          Edit Project
        </h2>
        {error && <ErrorState message={error} />}
        <div className="space-y-5">
          <Input label="Project name" value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} required />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Select<RoomType>
              label="Room type"
              value={form.room_type}
              onChange={(v) => setForm((f) => ({ ...f, room_type: v }))}
              options={Object.entries(ROOM_TYPE_LABELS).map(([value, label]) => ({
                value: value as RoomType,
                label,
              }))}
            />
            <Select<MeasurementUnit>
              label="Measurement unit"
              value={form.unit}
              onChange={(v) => setForm((f) => ({ ...f, unit: v }))}
              options={[
                { value: 'm', label: 'Metres (m)' },
                { value: 'ft', label: 'Feet (ft)' },
              ]}
            />
            <Input
              label="Budget"
              type="number"
              min="0"
              step="any"
              value={form.budget}
              onChange={(v) => setForm((f) => ({ ...f, budget: v }))}
              suffix="INR"
              required
            />
            <Select<ProjectStatus>
              label="Status"
              value={form.status}
              onChange={(v) => setForm((f) => ({ ...f, status: v }))}
              options={Object.entries(STATUS_LABELS).map(([value, label]) => ({
                value: value as ProjectStatus,
                label,
              }))}
            />
          </div>
          <Input
            label="Location"
            value={form.location}
            onChange={(v) => setForm((f) => ({ ...f, location: v }))}
          />
          <div className="flex justify-end gap-3 border-t border-neutral-100 pt-6">
            <Button variant="secondary" onClick={() => navigate(`/projects/${project.id}`)}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              Save Changes
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

export function ProjectGallery({
  images,
  onAdd,
  onRemove,
  uploading,
}: {
  images: RoomImage[];
  onAdd: (files: FileList | null) => void;
  onRemove: (id: string, path: string) => void;
  uploading: boolean;
}) {
  const { user } = useAuth();
  const [urls, setUrls] = useState<Record<string, string>>({});

  // Signed URLs for display
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const map: Record<string, string> = {};
      await Promise.all(
        images.map(async (img) => {
          const { data, error } = await supabase.storage
            .from('room-photos')
            .createSignedUrl(img.storage_path, 3600);
          if (!error && data?.signedUrl) map[img.id] = data.signedUrl;
        })
      );
      if (!cancelled) setUrls(map);
    })();
    return () => {
      cancelled = true;
    };
  }, [images]);

  if (!user) return null;

  return (
    <div>
      <h2 className="mb-4 font-display text-lg font-semibold text-charcoal-900">
        Room Photographs
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {images.map((img) => (
          <figure
            key={img.id}
            className="group relative overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-sm"
          >
            {urls[img.id] ? (
              <img
                src={urls[img.id]}
                alt={img.angle_label || 'Room photograph'}
                className="h-40 w-full object-cover"
              />
            ) : (
              <div className="flex h-40 items-center justify-center bg-neutral-50 text-xs text-neutral-400">
                Loading...
              </div>
            )}
            <button
              onClick={() => onRemove(img.id, img.storage_path)}
              disabled={uploading}
              className="absolute right-2 top-2 rounded-lg bg-white/90 p-1.5 text-error-600 opacity-0 shadow-sm transition-opacity group-hover:opacity-100"
              aria-label="Remove photo"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <figcaption className="px-3 py-2 text-xs text-neutral-500">
              {img.angle_label || 'Unlabelled angle'}
            </figcaption>
          </figure>
        ))}
        {images.length < 8 && (
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-neutral-200 bg-neutral-50/60 px-6 py-10 text-center transition-colors hover:border-primary-400 hover:bg-primary-50/40">
            <ImagePlus className="h-6 w-6 text-neutral-400" />
            <span className="text-sm font-medium text-charcoal-700">Add photograph</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => {
                onAdd(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
        )}
      </div>
    </div>
  );
}
