/*
# Phase 3: project budget allocations

1. Plain-English summary
- Adds editable planned budget categories for each renovation project. This
  lets the Budget Planner compare what a user planned to spend with actual
  expenses already recorded in the app.

2. New Tables
- `budget_allocations`
  - `id` (uuid, primary key, auto-generated)
  - `project_id` (uuid, NOT NULL, references projects, cascade delete)
  - `user_id` (uuid, NOT NULL, defaults to authenticated user, cascade delete)
  - `category` (text, NOT NULL, for example paint or lighting)
  - `amount` (numeric, NOT NULL, non-negative amount in INR)
  - `created_at` (timestamp, automatic)
  - `updated_at` (timestamp, automatic)

3. Constraints and indexes
- A project can have one planned allocation per category.
- Amounts cannot be negative.
- An index supports project-specific budget views.

4. Security
- RLS is enabled.
- Authenticated users receive CRUD access only to allocations they own, and
  every allocation must belong to one of their projects.
- Anonymous access is explicitly revoked.
*/

CREATE TABLE IF NOT EXISTS budget_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (length(trim(category)) > 0),
  amount numeric NOT NULL CHECK (amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, category)
);

CREATE INDEX IF NOT EXISTS budget_allocations_project_id_idx ON budget_allocations(project_id);

ALTER TABLE budget_allocations ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON budget_allocations TO authenticated;
REVOKE ALL ON budget_allocations FROM anon;

DROP POLICY IF EXISTS "select_own_budget_allocations" ON budget_allocations;
CREATE POLICY "select_own_budget_allocations" ON budget_allocations FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_budget_allocations" ON budget_allocations;
CREATE POLICY "insert_own_budget_allocations" ON budget_allocations FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (SELECT 1 FROM projects p WHERE p.id = project_id AND p.user_id = auth.uid())
);

DROP POLICY IF EXISTS "update_own_budget_allocations" ON budget_allocations;
CREATE POLICY "update_own_budget_allocations" ON budget_allocations FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (SELECT 1 FROM projects p WHERE p.id = project_id AND p.user_id = auth.uid())
);

DROP POLICY IF EXISTS "delete_own_budget_allocations" ON budget_allocations;
CREATE POLICY "delete_own_budget_allocations" ON budget_allocations FOR DELETE
TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.sync_budget_allocation_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS budget_allocations_sync_updated_at ON budget_allocations;
CREATE TRIGGER budget_allocations_sync_updated_at
BEFORE UPDATE ON budget_allocations
FOR EACH ROW EXECUTE FUNCTION public.sync_budget_allocation_updated_at();
