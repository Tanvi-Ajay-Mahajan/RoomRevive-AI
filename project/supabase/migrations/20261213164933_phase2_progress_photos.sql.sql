/*
# Phase 2: progress_photos table

1. Plain-English summary
- Adds a `progress_photos` table so users can keep a visual renovation
  journal for each project: photo, which stage of the renovation it captures
  (before / during / after), an optional caption and the date it was taken.
  Photos are stored in the existing private `room-photos` storage bucket and
  rendered through signed URLs, exactly like room images.

2. New Tables
- `progress_photos`
  - `id` (uuid, primary key, auto-generated)
  - `project_id` (uuid, NOT NULL, references projects, cascade delete)
  - `user_id` (uuid, NOT NULL, defaults to authenticated user, cascade delete)
  - `storage_path` (text, NOT NULL, path in the `room-photos` bucket)
  - `stage` (text, NOT NULL, one of: before | during | after, default 'before')
  - `caption` (text, optional)
  - `taken_on` (date, NOT NULL, default today)
  - `created_at` (timestamp, automatic)

3. Indexes
- `progress_photos(project_id)` — per-project gallery listings.

4. Security
- RLS ENABLED; grants to `authenticated` only (no anon).
- Four owner-scoped policies; child rows additionally verified against the
  parent project's owner, matching the Phase 1/2 pattern.
- Storage access continues to be governed by the existing per-user path
  policies on the `room-photos` bucket.
*/

CREATE TABLE IF NOT EXISTS progress_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  stage text NOT NULL DEFAULT 'before' CHECK (stage IN ('before','during','after')),
  caption text,
  taken_on date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS progress_photos_project_id_idx ON progress_photos(project_id);

ALTER TABLE progress_photos ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON progress_photos TO authenticated;
REVOKE ALL ON progress_photos FROM anon;

DROP POLICY IF EXISTS "select_own_progress_photos" ON progress_photos;
CREATE POLICY "select_own_progress_photos" ON progress_photos FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_progress_photos" ON progress_photos;
CREATE POLICY "insert_own_progress_photos" ON progress_photos FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (SELECT 1 FROM projects p WHERE p.id = project_id AND p.user_id = auth.uid())
);

DROP POLICY IF EXISTS "update_own_progress_photos" ON progress_photos;
CREATE POLICY "update_own_progress_photos" ON progress_photos FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (SELECT 1 FROM projects p WHERE p.id = project_id AND p.user_id = auth.uid())
);

DROP POLICY IF EXISTS "delete_own_progress_photos" ON progress_photos;
CREATE POLICY "delete_own_progress_photos" ON progress_photos FOR DELETE
TO authenticated USING (auth.uid() = user_id);
