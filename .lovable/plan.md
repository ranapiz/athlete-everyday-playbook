# Workout builder + live logging (MVP)

## Goal
Let you build workouts, start a session (from a workout or empty), log every set for all four movement types, see last time's numbers, run a rest timer, and finish the session safely. No schema changes needed.

## User flow
```text
Workouts --> New / Edit workout (pick exercises, target sets/reps/RIR/rest, reorder)
         --> Start (from workout or "Empty session")
Live session --> per exercise: previous performance + set rows
             --> log / edit / delete set --> rest timer starts
             --> add exercise mid-session
             --> Finish (summary, session RPE, bodyweight, notes) or Discard
History --> finished sessions open read-only detail
```

## Screens
1. **Workouts page**: workout list with Start / Edit / Archive; "Empty session" button; banner "Session in progress — Resume" if one is open; library stays below.
2. **Workout editor** (`/workouts/new`, `/workouts/$templateId`): name, description, exercise picker (search + type filter, reuses library), per-exercise targets, up/down reorder, remove. Save writes template then replaces its exercise rows.
3. **Live session** (`/session/$sessionId`): large touch controls; sticky header with elapsed time and Finish; one card per exercise with type-specific inputs:
   - weighted: reps, load kg, RIR or RPE
   - bodyweight: reps, added kg or assistance kg (bodyweight snapshot from session/latest measurement), RIR
   - isometric: hold seconds, progression level (from exercise's levels), added kg
   - skill: reps, progression level, difficulty 1–5, technique 1–5
   - set kind (warm-up/working/drop/failure/back-off), notes; tap a set to edit, delete with confirm.
   - "Last time": sets from the most recent finished session containing that exercise; prefill new set from previous/target.
4. **Rest timer**: bottom bar, auto-start after logging using the template rest or 90 s default; +15/−15, skip; based on stored end timestamp so it survives screen lock/reload (localStorage); vibration where supported.
5. **Finish dialog**: set count, duration, session RPE, bodyweight, notes. Sets `ended_at`; incomplete empty exercises removed. Discard deletes session (with confirm). Dashboard/History/PRs refresh.
6. **History detail** (`/history/$sessionId`): read-only sets per exercise; in-progress sessions link to Resume.

## Edge cases
- Only one open session: starting a new one while one is open prompts Resume or Finish first (checked client-side; no constraint).
- Session started from a template that is later edited/archived keeps its own exercise rows.
- Library exercises (shared) are reusable but not editable; archived exercises still show in history.
- Missing bodyweight: system load shows "—", never guessed.
- Invalid input (negative, reps 0, both added and assistance) blocked in the form; empty set not saved.
- Network failure: toast + keep the typed values; no optimistic delete.
- Finishing with zero sets: warn and offer discard.
- Set numbers renumbered after delete.

## Schema review
Existing tables and owner-only policies cover everything. Not adding migrations. Noted but deferred (only if issues appear): a "one open session per user" unique index, and template exercise insert policy already checks parent ownership. `system_load_kg` is computed by the database, so the app never writes it.

## Technical details
- New files: `src/routes/_authenticated/workouts.new.tsx`, `workouts.$templateId.tsx`, `session.$sessionId.tsx`, `history.$sessionId.tsx`; `src/components/workout/` (ExercisePicker, TemplateExerciseRow, SetRow, SetForm, PreviousPerformance, RestTimer, FinishDialog); `src/lib/workout.ts` (pure helpers) + `src/lib/workout.test.ts`; `src/lib/workout-api.ts` (mutations via generated client, RLS).
- Changed: `workouts.tsx` (list/actions/resume), `history.tsx` (links), `queries.ts` (template detail, session detail, active session, previous performance), dashboard "Up next" start button, `roadmap.md`, `AGENTS.md` (one rule on session lifecycle).
- Data: TanStack Query loaders + `useSuspenseQuery`; mutations invalidate `sessions`, `dashboard`, `pr-sets`, session detail.
- Previous performance query: latest finished `exercise_sessions` for the exercise excluding current session, with its sets.
- Tests (vitest): set validation per tracking type, payload builder (fields cleared that don't apply to type), prefill from previous/target, set renumbering, rest timer remaining-time from end timestamp, "can finish" rules. Existing 14 tests must still pass.
- Verification: Playwright signed-in run — create workout, start, log one set of each type, edit, delete, timer, finish, see it in History and Dashboard.

## Risks
- Partial template save (template saved, exercises fail) — save exercises after template and surface error; re-save is idempotent (replace rows).
- Mobile keyboards on number inputs — use `inputMode="decimal"`.
- Rest timer accuracy in background on iPhone is limited; it corrects on return, no notification sound when locked.
