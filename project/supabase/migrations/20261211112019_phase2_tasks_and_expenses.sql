/*
# Phase 2 prep: renovation_tasks and expenses tables

1. Plain-English summary
- Adds the two tables the dashboard needs for real task and expense statistics:
  `renovation_tasks` (DIY to-do items for a project) and `expenses`
  (money actually spent on a project). Both belong to a project and can only
  ever be accessed by the project's owner.

2. New Tables
- `renovation_tasks`
  - `id` (uuid, primary key, auto-generated)
  - `project_id` (uuid, NOT NULL, references projects, cascade delete)
  - `user_id` (uuid, NOT NULL, defaults to authenticated user, cascade delete)
  - `title` (text, NOT NULL)
  - `description` (text, optional)
  - `status` (text, NOT NULL, one of: pending | in_progress | completed, default 'pending')
  - `difficulty` (text, optional, one of: beginner | intermediate | advanced)
  - `estimated_cost` (numeric, >= 0, optional)
  - `estimated_minutes` (integer, > 0, optional)
  - `instructions` (text, optional, step-by-step notes)
  - `safety_notes` (text, optional)
  - `tools_needed` (text[], default empty)
  - `materials_needed` (text[], default empty)
  - `completed_at` (timestamptz, set when marked completed)
  - `created_at` (timestamp, automatic)
- `expenses`
  - `id` (uuid, primary key, auto-generated)
  - `project_id` (uuid, NOT NULL, references projects, cascade delete)
  - `user_id` (uuid, NOT NULL, defaults to authenticated user, cascade delete)
  - `name` (text, NOT NULL)
  - `category` (text, NOT NULL, e.g. paint, tiles, lighting, furniture, tools, labour, other)
  - `amount` (numeric, NOT NULL, > 0) in INR
  - `spent_on` (date, NOT NULL, default today)
  - `notes` (text, optional)
  - `created_at` (timestamp, automatic)

3. Indexes
- renovation_tasks(project_id), expenses(project_id) — per-project listings.

4. Security
- RLS ENABLED on both tables, grants to `authenticated` only (no anon).
- Four owner-scoped policies per table; child rows additionally verified
  against the parent project's owner, matching the Phase 1 pattern.
- A trigger keeps `completed_at` in sync with the `status` column.
*/

CREATE TABLE IF NOT EXISTS renovation_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','in_progress','completed')),
  difficulty text CHECK (difficulty IN ('beginner','intermediate','advanced')),
  estimated_cost numeric CHECK (estimated_cost IS NULL OR estimated_cost >= 0),
  estimated_minutes integer CHECK (estimated_minutes IS NULL OR estimated_minutes > 0),
  instructions text,
  safety_notes text,
  tools_needed text[] NOT NULL DEFAULT '{}',
  materials_needed text[] NOT NULL DEFAULT '{}',
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  category text NOT NULL,
  amount numeric NOT NULL CHECK (amount > 0),
  spent_on date NOT NULL DEFAULT CURRENT_DATE,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS renovation_tasks_project_id_idx ON renovation_tasks(project_id);
CREATE INDEX IF NOT EXISTS expenses_project_id_idx ON expenses(project_id);

-- keep completed_at in sync with status
CREATE OR REPLACE FUNCTION sync_task_completed_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'completed' AND OLD.status <> 'completed' THEN
    NEW.completed_at = now();
  ELSIF NEW.status <> 'completed' THEN
    NEW.completed_at = NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS renovation_tasks_sync_completed_at ON renovation_tasks;
CREATE TRIGGER renovation_tasks_sync_completed_at
BEFORE UPDATE ON renovation_tasks
FOR EACH ROW EXECUTE FUNCTION sync_task_completed_at();

ALTER TABLE renovation_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON renovation_tasks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON expenses TO authenticated;
REVOKE ALL ON renovation_tasks FROM anon;
REVOKE ALL ON expenses FROM anon;

DROP POLICY IF EXISTS "select_own_tasks" ON renovation_tasks;
CREATE POLICY "select_own_tasks" ON renovation_tasks FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_tasks" ON renovation_tasks;
CREATE POLICY "insert_own_tasks" ON renovation_tasks FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (SELECT 1 FROM projects p WHERE p.id = project_id AND p.user_id = auth.uid())
);

DROP POLICY IF EXISTS "update_own_tasks" ON renovation_tasks;
CREATE POLICY "update_own_tasks" ON renovation_tasks FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (SELECT 1 FROM projects p WHERE p.id = project_id AND p.user_id = auth.uid())
);

DROP POLICY IF EXISTS "delete_own_tasks" ON renovation_tasks;
CREATE POLICY "delete_own_tasks" ON renovation_tasks FOR DELETE
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select_own_expenses" ON expenses;
CREATE POLICY "select_own_expenses" ON expenses FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_expenses" ON expenses;
CREATE POLICY "insert_own_expenses" ON expenses FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (SELECT 1 FROM projects p WHERE p.id = project_id AND p.user_id = auth.uid())
);

DROP POLICY IF EXISTS "update_own_expenses" ON expenses;
CREATE POLICY "update_own_expenses" ON expenses FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (SELECT 1 FROM projects p WHERE p.id = project_id AND p.user_id = auth.uid())
);

DROP POLICY IF EXISTS "delete_own_expenses" ON expenses;
CREATE POLICY "delete_own_expenses" ON expenses FOR DELETE
TO authenticated USING (auth.uid() = user_id);