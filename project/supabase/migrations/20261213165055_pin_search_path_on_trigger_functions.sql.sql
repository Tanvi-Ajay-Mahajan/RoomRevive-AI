/*
# Pin search_path on trigger functions

1. Plain-English summary
- Hardens two existing database helper functions used by automatic triggers
  (`set_updated_at` on projects, `sync_task_completed_at` on tasks) by fixing
  the schema search path, closing a known security warning about functions
  whose lookup path can be influenced at call time.

2. Modified objects
- `public.set_updated_at` — recreated with `SET search_path = ''`.
- `public.sync_task_completed_at` — recreated with `SET search_path = ''`.
- No tables, columns, policies or grants are changed; trigger behavior is
  identical.

3. Security
- Functions keep their default invocation (no change in who can execute);
  they are only reachable through their triggers and hold no secrets.
*/

CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_task_completed_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.status = 'completed' AND OLD.status <> 'completed' THEN
    NEW.completed_at = now();
  ELSIF NEW.status <> 'completed' THEN
    NEW.completed_at = NULL;
  END IF;
  RETURN NEW;
END;
$$;
