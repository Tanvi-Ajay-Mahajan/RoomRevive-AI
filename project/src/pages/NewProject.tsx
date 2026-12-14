import { useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, ImagePlus, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Button, Card, Input, Select } from '@/components/ui';
import {
  EXPERIENCE_LABELS,
  PRIORITY_LABELS,
  ROOM_TYPE_LABELS,
  STYLE_LABELS,
} from '@/lib/format';
import type {
  DiyExperience,
  MeasurementUnit,
  ProjectDraft,
  RenovationPriority,
  RoomType,
  StylePreference,
} from '@/lib/types';

const MAX_PHOTOS = 4;
const MIN_PHOTOS = 2;
const MAX_SIZE_MB = 10;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const steps = ['Room Details', 'Preferences', 'Room Photographs'];

const initialDraft: ProjectDraft = {
  name: '',
  room_type: 'bedroom',
  length: '',
  width: '',
  height: '',
  unit: 'm',
  location: '',
  budget: '',
  style: 'modern',
  diy_experience: 'beginner',
  priority: 'complete_makeover',
  notes: '',
};

interface PendingPhoto {
  file: File;
  previewUrl: string;
  angleLabel: string;
}

function StepIndicator({ current }: { current: number }) {
  return (
    <ol className="mb-8 flex items-center gap-2">
      {steps.map((label, i) => (
        <li key={label} className="flex flex-1 items-center gap-2">
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
              i < current
                ? 'bg-primary-700 text-white'
                : i === current
                  ? 'bg-primary-100 text-primary-800 ring-2 ring-primary-600'
                  : 'bg-neutral-100 text-neutral-400'
            }`}
          >
            {i < current ? <Check className="h-3.5 w-3.5" /> : i + 1}
          </span>
          <span
            className={`hidden text-sm font-medium sm:block ${
              i === current ? 'text-charcoal-900' : 'text-neutral-400'
            }`}
          >
            {label}
          </span>
          {i < steps.length - 1 && (
            <span className="h-px flex-1 bg-neutral-200" />
          )}
        </li>
      ))}
    </ol>
  );
}

export function NewProject() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<ProjectDraft>(initialDraft);
  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof ProjectDraft>(key: K, value: ProjectDraft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  function validateStep1(): string | null {
    if (!draft.name.trim()) return 'Please give your project a name.';
    const len = Number(draft.length);
    const wid = Number(draft.width);
    const hei = Number(draft.height);
    const budget = Number(draft.budget);
    if (!draft.length || isNaN(len) || len <= 0) return 'Room length must be a positive number.';
    if (!draft.width || isNaN(wid) || wid <= 0) return 'Room width must be a positive number.';
    if (!draft.height || isNaN(hei) || hei <= 0) return 'Room height must be a positive number.';
    if (!draft.budget || isNaN(budget) || budget < 0) return 'Please enter a valid budget (0 or more).';
    return null;
  }

  function validateStep3(): string | null {
    if (photos.length < MIN_PHOTOS)
      return `Please upload at least ${MIN_PHOTOS} photographs from different angles.`;
    return null;
  }

  function next() {
    setError(null);
    if (step === 0) {
      const err = validateStep1();
      if (err) return setError(err);
    }
    setStep((s) => Math.min(s + 1, steps.length - 1));
  }

  function back() {
    setError(null);
    setStep((s) => Math.max(s - 1, 0));
  }

  function addPhotos(files: FileList | null) {
    if (!files) return;
    setError(null);
    const room = MAX_PHOTOS - photos.length;
    if (room <= 0) {
      setError(`You can upload a maximum of ${MAX_PHOTOS} photographs.`);
      return;
    }
    const accepted: PendingPhoto[] = [];
    for (const file of Array.from(files).slice(0, room)) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setError('Only JPG, PNG or WebP images are allowed.');
        continue;
      }
      if (file.size > MAX_SIZE_MB * 1024 * 1024) {
        setError(`Each image must be smaller than ${MAX_SIZE_MB} MB.`);
        continue;
      }
      accepted.push({
        file,
        previewUrl: URL.createObjectURL(file),
        angleLabel: '',
      });
    }
    if (accepted.length) setPhotos((p) => [...p, ...accepted]);
  }

  function removePhoto(index: number) {
    setPhotos((p) => {
      const removed = p[index];
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      return p.filter((_, i) => i !== index);
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const err = validateStep3();
    if (err) return setError(err);
    if (!user) return setError('You must be signed in to create a project.');

    setSubmitting(true);
    try {
      const { data: project, error: insertError } = await supabase
        .from('projects')
        .insert({
          name: draft.name.trim(),
          room_type: draft.room_type,
          length: Number(draft.length),
          width: Number(draft.width),
          height: Number(draft.height),
          unit: draft.unit,
          location: draft.location.trim() || null,
          budget: Number(draft.budget),
          style: draft.style,
          diy_experience: draft.diy_experience,
          priority: draft.priority,
          notes: draft.notes.trim() || null,
        })
        .select()
        .single();
      if (insertError) throw insertError;

      for (const photo of photos) {
        const ext = photo.file.name.split('.').pop()?.toLowerCase() || 'jpg';
        const path = `${user.id}/${project.id}/${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from('room-photos')
          .upload(path, photo.file, { contentType: photo.file.type });
        if (uploadError) throw uploadError;

        const { error: imageRowError } = await supabase
          .from('room_images')
          .insert({
            project_id: project.id,
            storage_path: path,
            angle_label: photo.angleLabel.trim() || null,
          });
        if (imageRowError) throw imageRowError;
      }

      navigate(`/projects/${project.id}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong while creating the project.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-1 font-display text-2xl font-semibold text-charcoal-900">
        Create New Project
      </h1>
      <p className="mb-8 text-sm text-neutral-500">
        Tell us about your room and what you want to achieve.
      </p>

      <StepIndicator current={step} />

      {error && (
        <div className="mb-6 rounded-xl border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700">
          {error}
        </div>
      )}

      <Card className="p-6 sm:p-8">
        <form onSubmit={handleSubmit}>
          {step === 0 && (
            <div className="space-y-5">
              <Input
                label="Project name"
                value={draft.name}
                onChange={(v) => update('name', v)}
                placeholder="e.g. Master Bedroom Refresh"
                required
              />
              <Select<RoomType>
                label="Room type"
                value={draft.room_type}
                onChange={(v) => update('room_type', v)}
                options={Object.entries(ROOM_TYPE_LABELS).map(([value, label]) => ({
                  value: value as RoomType,
                  label,
                }))}
                required
              />
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <Input
                  label="Room length"
                  type="number"
                  min="0"
                  step="any"
                  value={draft.length}
                  onChange={(v) => update('length', v)}
                  placeholder="e.g. 4.2"
                  required
                />
                <Input
                  label="Room width"
                  type="number"
                  min="0"
                  step="any"
                  value={draft.width}
                  onChange={(v) => update('width', v)}
                  placeholder="e.g. 3.5"
                  required
                />
                <Input
                  label="Room height"
                  type="number"
                  min="0"
                  step="any"
                  value={draft.height}
                  onChange={(v) => update('height', v)}
                  placeholder="e.g. 2.7"
                  required
                />
                <Select<MeasurementUnit>
                  label="Measurement unit"
                  value={draft.unit}
                  onChange={(v) => update('unit', v)}
                  options={[
                    { value: 'm', label: 'Metres (m)' },
                    { value: 'ft', label: 'Feet (ft)' },
                  ]}
                  required
                />
              </div>
              <Input
                label="Location (optional)"
                value={draft.location}
                onChange={(v) => update('location', v)}
                placeholder="e.g. Pune, Maharashtra"
              />
              <Input
                label="Available renovation budget"
                type="number"
                min="0"
                step="any"
                value={draft.budget}
                onChange={(v) => update('budget', v)}
                placeholder="e.g. 25000"
                suffix="INR"
                required
              />
              <p className="rounded-xl bg-neutral-50 px-4 py-3 text-xs leading-relaxed text-neutral-500">
                Please measure your room manually with a tape measure. RoomRevive
                never estimates dimensions from photographs.
              </p>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <Select<StylePreference>
                label="Preferred style"
                value={draft.style}
                onChange={(v) => update('style', v)}
                options={Object.entries(STYLE_LABELS).map(([value, label]) => ({
                  value: value as StylePreference,
                  label,
                }))}
                required
              />
              <Select<DiyExperience>
                label="Your DIY experience"
                value={draft.diy_experience}
                onChange={(v) => update('diy_experience', v)}
                options={Object.entries(EXPERIENCE_LABELS).map(([value, label]) => ({
                  value: value as DiyExperience,
                  label,
                }))}
                required
              />
              <Select<RenovationPriority>
                label="Renovation priority"
                value={draft.priority}
                onChange={(v) => update('priority', v)}
                options={Object.entries(PRIORITY_LABELS).map(([value, label]) => ({
                  value: value as RenovationPriority,
                  label,
                }))}
                required
              />
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-charcoal-800">
                  Additional requirements (optional)
                </span>
                <textarea
                  value={draft.notes}
                  onChange={(e) => update('notes', e.target.value)}
                  rows={4}
                  placeholder="e.g. Need more storage for books, keep the study desk, warm lighting preferred."
                  className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-neutral-400 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-100"
                />
              </label>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <p className="text-sm font-medium text-charcoal-800">
                  Room photographs
                  <span className="text-error-600"> *</span>
                </p>
                <p className="mt-1 text-xs text-neutral-500">
                  Upload {MIN_PHOTOS}–{MAX_PHOTOS} photos from different angles (JPG,
                  PNG or WebP, up to {MAX_SIZE_MB} MB each).
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {photos.map((photo, i) => (
                  <div
                    key={photo.previewUrl}
                    className="overflow-hidden rounded-xl border border-neutral-200 bg-white"
                  >
                    <img
                      src={photo.previewUrl}
                      alt={`Room photo ${i + 1} preview`}
                      className="h-36 w-full object-cover"
                    />
                    <div className="flex items-center gap-2 p-2">
                      <input
                        value={photo.angleLabel}
                        onChange={(e) =>
                          setPhotos((p) =>
                            p.map((ph, idx) =>
                              idx === i ? { ...ph, angleLabel: e.target.value } : ph
                            )
                          )
                        }
                        placeholder="Angle, e.g. Door side"
                        className="min-w-0 flex-1 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs focus:border-primary-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => removePhoto(i)}
                        className="rounded-lg p-2 text-error-600 hover:bg-error-50"
                        aria-label="Remove photo"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {photos.length < MAX_PHOTOS && (
                <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-neutral-200 bg-neutral-50/60 px-6 py-8 text-center transition-colors hover:border-primary-400 hover:bg-primary-50/40">
                  <ImagePlus className="h-6 w-6 text-neutral-400" />
                  <span className="text-sm font-medium text-charcoal-700">
                    Add photographs
                  </span>
                  <span className="text-xs text-neutral-400">
                    Click to choose images from your device
                  </span>
                  <input
                    type="file"
                    accept={ALLOWED_TYPES.join(',')}
                    multiple
                    className="sr-only"
                    onChange={(e) => {
                      addPhotos(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
              )}
            </div>
          )}

          <div className="mt-8 flex items-center justify-between border-t border-neutral-100 pt-6">
            {step > 0 ? (
              <Button variant="secondary" onClick={back} type="button">
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
            ) : (
              <span />
            )}
            {step < steps.length - 1 ? (
              <Button onClick={next} type="button">
                Continue
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button type="submit" loading={submitting}>
                {submitting ? 'Creating project...' : 'Create Project'}
              </Button>
            )}
          </div>
        </form>
      </Card>
    </div>
  );
}
