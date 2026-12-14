# Project memory

## Product intent & audience

- AI-powered home renovation planner (final-year engineering project): room photo analysis, AI makeover previews, material quantity calculator, budget optimisation, reuse-before-buying recommendations, DIY guides, progress tracking, PDF reports.
- Audience: homeowners/renovators; Indian market (₹, INR). Must be genuine and demonstrable — not a static mockup.
- Build incrementally per phased spec (10 phases); verify after each phase; never claim a feature works unless verified.

## Brand personality & voice

- Professional, honest, trustworthy — no fabricated data (no fake prices, fake AI results, hardcoded stats, placeholder AI-preview images); show real DB-derived numbers and clear integration errors.
- Advice-oriented: recommend professional inspection for serious cracks/dampness/electrical; never suggest dangerous electrical/plumbing/structural DIY.
- AI previews always labelled as concepts, not construction-accurate.

## Visual design & UX direction

- Vite + React + TS + Tailwind; lucide-react icons; `@/` alias (per `.bolt/prompt`).
- Clean, professional, responsive, non-cookie-cutter.
- UX: loading/empty/error states everywhere; Recharts (planned vs. actual budget, overruns highlighted); status badges + dropdowns; delete confirmations; professional PDF reports.
- Landing (built): hero "Transform Your Room. Not Your Budget.", before/after imagery, feature cards, How It Works, footer.
- App shell: sidebar (desktop) / menu (mobile); shared ui components (Button, Input, Card, Spinner, EmptyState, ErrorState); consistently styled selects.
- Expenses, Tasks, and Progress Tracker share CRUD patterns: project selector, add form, list/badges, guided empty states (no projects → create prompt; else invite first entry).
- Progress Tracker UX: photos tagged Before/During/After with caption + date, colored stage galleries with counters, before/after drag-comparison slider when ≥1 Before + 1 After.

## Decisions, constraints & rationale

- **Option A chosen**: full feature set on Supabase (Postgres + Auth + Storage + Edge Functions), modular so backend can later migrate to Express + MongoDB. DB already provisioned — do not re-setup or reconnect.
- **Phase 1 complete & verified**: schema, RLS, auth, protected routes, landing, dashboard with live stats, 3-step project wizard (details, preferences, 2–4 photos with validation), session persistence, project deletion cascades.
- Schema: `projects`, `room_images`, `tasks`, `expenses`, and new `progress_photos` table (project_id, storage_path, stage Before/During/After, caption, date) — same owner-scoped RLS pattern.
- Security: RLS owner-scoped per table, child rows scoped via parent project, anon privileges revoked, private `room-photos` bucket, signed URLs only. Two existing DB helper functions hardened; security check now passes with zero findings.
- Budget optimisation: 0/1 Knapsack in code — never LLM arithmetic; sample prices labelled "illustrative"; distinguish estimated vs. verified savings.
- Image generation: user photos as reference, preserve layout/doors/windows/kept furniture; graceful degradation on API failure.
- Phases 1–2 complete: Expenses page, DIY Tasks page (difficulty, est. cost/time, status feeding dashboard rings/activity), Progress Tracker (photo journal, stage galleries, comparison slider, safe deletion of DB record + storage file). Recharts tooltip type errors fixed on Overview.
- Remaining placeholders: AI Room Analysis, Design Gallery, Budget Planner, Material Calculator, Reports. Budget Planner / Material Calculator are natural next candidates.
- Note: a transient dev-server resolve error on the Tasks page appeared but was verified transient — file exists, build/type check pass.

## Open questions & assumptions

- Is the image-generation API paid/available? If not, graceful degradation; Gemini key (free tier) to be supplied via Supabase secrets when AI work starts.
- Phased delivery with verification gates remains acceptable.
- Later migration: Supabase patterns (RLS, edge functions, signed URLs) must map to Express + MongoDB equivalents.
- `.bolt/prompt` global instructions apply throughout (not restated here).
- Supabase set up earlier; assume existing DB integration persists across turns.