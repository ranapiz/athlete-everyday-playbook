import { supabase } from "@/integrations/supabase/client";
import type { QueryClient } from "@tanstack/react-query";
import { requireUserId, type TemplateExercise } from "./queries";
import { renumberSets, type SetPayload } from "./workout";

function ok<T>(res: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (res.error) throw new Error(res.error.message);
  if (res.data == null) throw new Error("Not found");
  return res.data as NonNullable<T>;
}

export type TemplateDraftExercise = {
  exercise_id: string;
  target_sets: number | null;
  target_reps: string | null;
  target_rir: number | null;
  rest_seconds: number | null;
  notes: string | null;
};

export type TemplateDraft = {
  name: string;
  description: string | null;
  exercises: TemplateDraftExercise[];
};

/**
 * Create or update a template. Exercise rows are replaced safely:
 * new rows are inserted first, old rows are deleted only after that succeeds,
 * so a failure never leaves the workout without its exercises.
 */
export async function saveTemplate(
  draft: TemplateDraft,
  existingId?: string,
  position = 0,
): Promise<string> {
  const userId = await requireUserId();
  let templateId: string;
  let oldIds: string[] = [];
  if (existingId) {
    templateId = existingId;
    ok(
      await supabase
        .from("workout_templates")
        .update({ name: draft.name, description: draft.description })
        .eq("id", templateId)
        .select("id")
        .single(),
    );
    oldIds = ok(
      await supabase.from("workout_template_exercises").select("id").eq("template_id", templateId),
    ).map((r) => r.id);
  } else {
    const t = ok(
      await supabase
        .from("workout_templates")
        .insert({ user_id: userId, name: draft.name, description: draft.description, position })
        .select("id")
        .single(),
    );
    templateId = t.id;
  }
  if (draft.exercises.length) {
    const res = await supabase.from("workout_template_exercises").insert(
      draft.exercises.map((e, i) => ({
        ...e,
        user_id: userId,
        template_id: templateId,
        position: i,
      })),
    );
    if (res.error) throw new TemplatePartialError(templateId, res.error.message);
  }
  if (oldIds.length) {
    const res = await supabase.from("workout_template_exercises").delete().in("id", oldIds);
    if (res.error) throw new TemplatePartialError(templateId, res.error.message);
  }
  return templateId;
}

/** Template row was saved but its exercise list was not fully updated. */
export class TemplatePartialError extends Error {
  constructor(
    public templateId: string,
    message: string,
  ) {
    super(message);
  }
}

export async function archiveTemplate(id: string) {
  ok(
    await supabase
      .from("workout_templates")
      .update({ is_archived: true })
      .eq("id", id)
      .select("id")
      .single(),
  );
}

async function latestBodyweight(): Promise<number | null> {
  const rows = ok(
    await supabase
      .from("body_measurements")
      .select("bodyweight_kg")
      .not("bodyweight_kg", "is", null)
      .order("measured_at", { ascending: false })
      .limit(1),
  );
  return rows[0]?.bodyweight_kg ?? null;
}

/** Start a session, empty or from a template. Removes the session again if copying exercises fails. */
export async function startSession(opts: {
  templateId?: string;
  name?: string;
  exercises?: TemplateExercise[];
}) {
  const userId = await requireUserId();
  const bodyweight = await latestBodyweight();
  const s = ok(
    await supabase
      .from("workout_sessions")
      .insert({
        user_id: userId,
        template_id: opts.templateId ?? null,
        name: opts.name || "Workout",
        bodyweight_kg: bodyweight,
      })
      .select("id")
      .single(),
  );
  if (opts.exercises?.length) {
    const res = await supabase.from("exercise_sessions").insert(
      opts.exercises.map((e, i) => ({
        user_id: userId,
        workout_session_id: s.id,
        exercise_id: e.exercise_id,
        position: i,
      })),
    );
    if (res.error) {
      await supabase.from("workout_sessions").delete().eq("id", s.id);
      throw new Error(`Couldn't start workout: ${res.error.message}`);
    }
  }
  return s.id;
}

export async function addExerciseToSession(
  sessionId: string,
  exerciseId: string,
  position: number,
) {
  const userId = await requireUserId();
  ok(
    await supabase
      .from("exercise_sessions")
      .insert({ user_id: userId, workout_session_id: sessionId, exercise_id: exerciseId, position })
      .select("id")
      .single(),
  );
}

export async function removeExerciseFromSession(exerciseSessionId: string) {
  ok(await supabase.from("exercise_sessions").delete().eq("id", exerciseSessionId).select("id"));
}

export async function insertSet(exerciseSessionId: string, setNumber: number, payload: SetPayload) {
  const userId = await requireUserId();
  return ok(
    await supabase
      .from("exercise_sets")
      .insert({
        ...payload,
        user_id: userId,
        exercise_session_id: exerciseSessionId,
        set_number: setNumber,
      })
      .select("id")
      .single(),
  );
}

/** Updates only measurement columns; ownership and parent stay unchanged. */
export async function updateSet(setId: string, payload: SetPayload) {
  ok(await supabase.from("exercise_sets").update(payload).eq("id", setId).select("id").single());
}

export async function deleteSet(
  setId: string,
  remaining: Array<{ id: string; set_number: number }>,
) {
  ok(await supabase.from("exercise_sets").delete().eq("id", setId).select("id"));
  for (const c of renumberSets(remaining.filter((s) => s.id !== setId))) {
    ok(
      await supabase
        .from("exercise_sets")
        .update({ set_number: c.to })
        .eq("id", c.id)
        .select("id")
        .single(),
    );
  }
}

export async function finishSession(
  sessionId: string,
  data: { session_rpe: number | null; bodyweight_kg: number | null; notes: string | null },
  emptyExerciseSessionIds: string[],
) {
  ok(
    await supabase
      .from("workout_sessions")
      .update({ ...data, ended_at: new Date().toISOString() })
      .eq("id", sessionId)
      .select("id")
      .single(),
  );
  if (emptyExerciseSessionIds.length) {
    // Tidy-up only; the session is already finished if this fails.
    await supabase.from("exercise_sessions").delete().in("id", emptyExerciseSessionIds);
  }
}

export async function updateSessionBodyweight(sessionId: string, bodyweight: number | null) {
  ok(
    await supabase
      .from("workout_sessions")
      .update({ bodyweight_kg: bodyweight })
      .eq("id", sessionId)
      .select("id")
      .single(),
  );
}

export async function discardSession(sessionId: string) {
  ok(await supabase.from("workout_sessions").delete().eq("id", sessionId).select("id"));
}

/** Refresh everything that shows sessions, sets or records. */
export function invalidateTraining(qc: QueryClient, sessionId?: string) {
  for (const key of [
    "sessions",
    "dashboard",
    "pr-sets",
    "active-session",
    "previous-performance",
  ]) {
    void qc.invalidateQueries({ queryKey: [key] });
  }
  if (sessionId) void qc.invalidateQueries({ queryKey: ["session", sessionId] });
}
