/*
# Phase 1: Private room-photos storage bucket with per-user policies

1. Plain-English summary
- Creates a private storage bucket `room-photos` for users' uploaded room
  photographs. Files are only reachable by their owner via signed URLs; the
  rest of the app reads/writes them through the Supabase Storage API.

2. Changes
- New bucket: `room-photos` (private, 10 MB file limit, common image MIME types only).
- Storage policies on `storage.objects` for that bucket:
  - SELECT (read / signed URL creation): user owns the object (path starts with their uid).
  - INSERT (upload): user uploads only into their own folder (`{uid}/...`).
  - DELETE: user can remove only their own objects.

3. Security
- Bucket is PRIVATE (no public URL). Policies restrict every operation to the
  owning authenticated user via `(storage.foldername(name))[1] = auth.uid()`.
- No anon access.

4. Notes
- Object naming convention: `<user_id>/<project_id>/<filename>` keeps each
  project's photos grouped and makes cleanup straightforward.
- MIME-type checking is done in the frontend (validation) rather than in the
  storage policy: this Supabase storage schema has no `mimetype` column.
*/

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('room-photos', 'room-photos', false, 10485760, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "room_photos_select_own" ON storage.objects;
CREATE POLICY "room_photos_select_own" ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'room-photos'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "room_photos_insert_own" ON storage.objects;
CREATE POLICY "room_photos_insert_own" ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'room-photos'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "room_photos_delete_own" ON storage.objects;
CREATE POLICY "room_photos_delete_own" ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'room-photos'
  AND (storage.foldername(name))[1] = auth.uid()::text
);