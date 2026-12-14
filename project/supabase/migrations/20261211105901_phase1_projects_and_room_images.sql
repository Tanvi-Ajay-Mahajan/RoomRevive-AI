/*
# Phase 1: RoomRevive AI core tables (projects + room images)

1. Plain-English summary
- Creates the two foundational tables for the RoomRevive AI renovation planner:
  `projects` (one renovation project per row, owned by the signed-in user) and
  `room_images` (photographs the user uploads for a project's room).
- Everything is owner-scoped: a user can only ever see and touch their own
  projects and their own photos. Unauthenticated (anon) visitors can see nothing.

2. New Tables
- `projects`
  - `id` (uuid, primary key, auto-generated)
  - `user_id` (uuid, NOT NULL, defaults to the authenticated user, references auth.users, cascade delete)
  - `name` (text, NOT NULL, project name)
  - `room_type` (text, NOT NULL, one of: bedroom | living_room | kitchen | bathroom | study_room | other)
  - `length` (numeric, NOT NULL, > 0) room length
  - `width` (numeric, NOT NULL, > 0) room width
  - `height` (numeric, NOT NULL, > 0) room height
  - `unit` (text, NOT NULL, one of: m | ft, default 'm')
  - `location` (text, optional, city/home location)
  - `budget` (numeric, NOT NULL, >= 0) available renovation budget in INR
  - `style` (text, NOT NULL, one of: modern | minimalist | traditional | scandinavian | industrial | bohemian | custom)
  - `diy_experience` (text, NOT NULL, one of: beginner | intermediate | advanced)
  - `priority` (text, NOT NULL, one of: appearance | storage | lighting | comfort | complete_makeover)
  - `notes` (text, optional additional requirements)
  - `status` (text, NOT NULL, one of: planning | in_progress | completed, default 'planning')
  - `created_at`, `updated_at` (timestamps, automatic)
- `room_images`
  - `id` (uuid, primary key, auto-generated)
  - `project_id` (uuid, NOT NULL, references projects, cascade delete)
  - `user_id` (uuid, NOT NULL, defaults to authenticated user, references auth.users, cascade delete)
  - `storage_path` (text, NOT NULL, path inside the private `room-photos` storage bucket)
  - `angle_label` (text, optional, e.g. 'North wall', 'Door side')
  - `created_at` (timestamp, automatic)
  - UNIQUE on (project_id, storage_path) to make uploads idempotent.

3. Modified Tables
- None. This is the initial schema.

4. Indexes
- `projects_user_id_idx` on projects(user_id) — dashboard listing.
- `room_images_project_id_idx` on room_images(project_id) — project detail views.

5. Security
- Row Level Security ENABLED on both tables.
- Grants: SELECT/INSERT/UPDATE/DELETE to `authenticated` only. No anon access.
- Policies (4 per table, no FOR ALL):
  - projects: authenticated users may SELECT/INSERT/UPDATE/DELETE only rows where auth.uid() = user_id.
  - room_images: same owner check on user_id, AND the parent project must belong to the user
    (EXISTS check), so images can never be attached to another user's project.
- `updated_at` is kept current by a trigger (`set_updated_at`) applied to projects.

6. Notes
- `user_id` columns default to `auth.uid()` so the frontend can insert without
  threading the owner id through every write.
- Numeric measurements use Postgres `numeric` and are validated by CHECK
  constraints (positive dimensions, non-negative budget).
- Later phases (analyses, designs, materials, tasks, expenses, progress photos)
  will be added as separate migrations referencing these tables.
*/

CREATE TABLE IF NOT EXISTS projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  room_type text NOT NULL CHECK (room_type IN ('bedroom','living_room','kitchen','bathroom','study_room','other')),
  length numeric NOT NULL CHECK (length > 0),
  width numeric NOT NULL CHECK (width > 0),
  height numeric NOT NULL CHECK (height > 0),
  unit text NOT NULL DEFAULT 'm' CHECK (unit IN ('m','ft')),
  location text,
  budget numeric NOT NULL CHECK (budget >= 0),
  style text NOT NULL CHECK (style IN ('modern','minimalist','traditional','scandinavian','industrial','bohemian','custom')),
  diy_experience text NOT NULL CHECK (diy_experience IN ('beginner','intermediate','advanced')),
  priority text NOT NULL CHECK (priority IN ('appearance','storage','lighting','comfort','complete_makeover')),
  notes text,
  status text NOT NULL DEFAULT 'planning' CHECK (status IN ('planning','in_progress','completed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS room_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  angle_label text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, storage_path)
);

CREATE INDEX IF NOT EXISTS projects_user_id_idx ON projects(user_id);
CREATE INDEX IF NOT EXISTS room_images_project_id_idx ON room_images(project_id);

-- keep updated_at current
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS projects_set_updated_at ON projects;
CREATE TRIGGER projects_set_updated_at
BEFORE UPDATE ON projects
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE room_images ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON projects TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON room_images TO authenticated;

DROP POLICY IF EXISTS "select_own_projects" ON projects;
CREATE POLICY "select_own_projects" ON projects FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_projects" ON projects;
CREATE POLICY "insert_own_projects" ON projects FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_projects" ON projects;
CREATE POLICY "update_own_projects" ON projects FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_projects" ON projects;
CREATE POLICY "delete_own_projects" ON projects FOR DELETE
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select_own_room_images" ON room_images;
CREATE POLICY "select_own_room_images" ON room_images FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_room_images" ON room_images;
CREATE POLICY "insert_own_room_images" ON room_images FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (SELECT 1 FROM projects p WHERE p.id = project_id AND p.user_id = auth.uid())
);

DROP POLICY IF EXISTS "update_own_room_images" ON room_images;
CREATE POLICY "update_own_room_images" ON room_images FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (SELECT 1 FROM projects p WHERE p.id = project_id AND p.user_id = auth.uid())
);

DROP POLICY IF EXISTS "delete_own_room_images" ON room_images;
CREATE POLICY "delete_own_room_images" ON room_images FOR DELETE
TO authenticated USING (auth.uid() = user_id);