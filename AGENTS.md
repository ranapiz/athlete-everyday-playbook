<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Signed-in pages live under `src/routes/_authenticated/` (client-only gate + `AppShell` with mobile bottom nav); `/` only redirects. Why: session lives in browser storage, so SSR can't gate.
- Browser reads/writes go through the generated client with RLS; every user table carries `user_id` and owner-only policies, and child rows (exercise_sessions, exercise_sets, template exercises) also verify parent ownership on insert. Why: single source of access control.
- `exercises` with `user_id IS NULL` are the shared library (readable by all signed-in users); user exercises set `user_id`. Why: future multi-user commercialisation.
- Set loads: `external_load_kg` (added), `assistance_kg` (band/machine), `bodyweight_kg`; `system_load_kg` is a generated column. Never conflate external and system load.
- Training math (readiness, e1RM, PR detection, week helpers) lives in `src/lib/training.ts` with tests in `training.test.ts`; query definitions live in `src/lib/queries.ts`.
- `ai_insights` is written only by server code from real stored data; the browser can read/dismiss but not insert.
- Installable via manifest only (`public/manifest.webmanifest`); no service worker until offline is explicitly requested.
- Workout writes go through `src/lib/workout-api.ts`; set validation, payload building, numbering and rest-timer math live in `src/lib/workout.ts` (tested). Updates never touch `user_id`/parent ids; template exercise lists are replaced insert-first-then-delete. Why: no silent data loss on partial failure.
