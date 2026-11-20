import { queryOptions } from "@tanstack/react-query";
import { subWeeks } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import type { PRSet, TrackingType } from "./training";

export type Profile = Tables<"profiles">;
export type Exercise = Tables<"exercises">;
export type WorkoutSession = Tables<"workout_sessions">;
export type BodyMeasurement = Tables<"body_measurements">;
export type ReadinessCheckin = Tables<"readiness_checkins">;
export type AIInsight = Tables<"ai_insights">;
export type WorkoutTemplate = Tables<"workout_templates">;

export async function requireUserId() {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error("Not signed in");
  return id;
}

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export const profileQuery = () =>
  queryOptions({
    queryKey: ["profile"],
    queryFn: async () => {
      const id = await requireUserId();
      const res = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
      if (res.error) throw new Error(res.error.message);
      return res.data;
    },
  });

export const measurementsQuery = () =>
  queryOptions({
    queryKey: ["measurements"],
    queryFn: async () =>
      check(
        await supabase
          .from("body_measurements")
          .select("*")
          .order("measured_at", { ascending: false })
          .limit(365),
      ),
  });

export const exercisesQuery = () =>
  queryOptions({
    queryKey: ["exercises"],
    queryFn: async () =>
      check(
        await supabase
          .from("exercises")
          .select("*")
          .eq("is_archived", false)
          .order("name", { ascending: true }),
      ),
    staleTime: 5 * 60_000,
  });

export const sessionsQuery = () =>
  queryOptions({
    queryKey: ["sessions"],
    queryFn: async () =>
      check(
        await supabase
          .from("workout_sessions")
          .select("*")
          .order("started_at", { ascending: false })
          .limit(200),
      ),
  });

export const templatesQuery = () =>
  queryOptions({
    queryKey: ["templates"],
    queryFn: async () =>
      check(
        await supabase
          .from("workout_templates")
          .select("*")
          .eq("is_archived", false)
          .order("position", { ascending: true }),
      ),
  });

type SetRow = Tables<"exercise_sets"> & {
  exercise_sessions: {
    exercise_id: string;
    exercises: { name: string; tracking_type: TrackingType } | null;
  } | null;
};

export const prSetsQuery = () =>
  queryOptions({
    queryKey: ["pr-sets"],
    queryFn: async (): Promise<PRSet[]> => {
      const rows = check(
        await supabase
          .from("exercise_sets")
          .select("*, exercise_sessions(exercise_id, exercises(name, tracking_type))")
          .eq("is_completed", true)
          .order("completed_at", { ascending: true })
          .limit(1000),
      ) as unknown as SetRow[];
      return rows
        .filter((r) => r.exercise_sessions?.exercises)
        .map((r) => ({
          id: r.id,
          exerciseId: r.exercise_sessions!.exercise_id,
          exerciseName: r.exercise_sessions!.exercises!.name,
          trackingType: r.exercise_sessions!.exercises!.tracking_type,
          completedAt: r.completed_at,
          kind: r.kind,
          isCompleted: r.is_completed,
          reps: r.reps,
          externalLoadKg: r.external_load_kg,
          systemLoadKg: r.system_load_kg,
          durationSeconds: r.duration_seconds,
          progressionLevel: r.progression_level,
        }));
    },
  });

export const dashboardQuery = () =>
  queryOptions({
    queryKey: ["dashboard"],
    queryFn: async () => {
      const since = subWeeks(new Date(), 8).toISOString();
      const [sessions, measurements, checkins, templates, insights] = await Promise.all([
        supabase
          .from("workout_sessions")
          .select("id, name, started_at, ended_at")
          .gte("started_at", since)
          .order("started_at", { ascending: false }),
        supabase
          .from("body_measurements")
          .select("id, bodyweight_kg, measured_at")
          .not("bodyweight_kg", "is", null)
          .order("measured_at", { ascending: false })
          .limit(2),
        supabase
          .from("readiness_checkins")
          .select("*")
          .order("checkin_date", { ascending: false })
          .limit(7),
        supabase
          .from("workout_templates")
          .select("id, name, description")
          .eq("is_archived", false)
          .order("position", { ascending: true })
          .limit(1),
        supabase
          .from("ai_insights")
          .select("*")
          .is("dismissed_at", null)
          .order("created_at", { ascending: false })
          .limit(3),
      ]);
      return {
        sessions: check(sessions),
        bodyweights: check(measurements),
        checkins: check(checkins),
        nextTemplate: check(templates)[0] ?? null,
        insights: check(insights),
      };
    },
  });

// ---------- Workout builder + live logging ----------
export type TemplateExercise = Tables<"workout_template_exercises">;
export type ExerciseSet = Tables<"exercise_sets">;
export type SessionExercise = Tables<"exercise_sessions"> & {
  exercise: Exercise;
  sets: ExerciseSet[];
};
export type SessionDetail = WorkoutSession & {
  exercises: SessionExercise[];
  /** Targets from the template, keyed by exercise id (empty if no template). */
  targets: Record<string, TemplateExercise>;
};

export const templateDetailQuery = (id: string) =>
  queryOptions({
    queryKey: ["template", id],
    queryFn: async () => {
      const [t, ex] = await Promise.all([
        supabase.from("workout_templates").select("*").eq("id", id).maybeSingle(),
        supabase
          .from("workout_template_exercises")
          .select("*")
          .eq("template_id", id)
          .order("position"),
      ]);
      const template = check(t);
      if (!template) return null;
      return { template, exercises: check(ex) };
    },
  });

export const activeSessionQuery = () =>
  queryOptions({
    queryKey: ["active-session"],
    queryFn: async () => {
      const rows = check(
        await supabase
          .from("workout_sessions")
          .select("id, name, started_at")
          .is("ended_at", null)
          .order("started_at", { ascending: false })
          .limit(1),
      );
      return rows[0] ?? null;
    },
  });

export const sessionDetailQuery = (id: string) =>
  queryOptions({
    queryKey: ["session", id],
    queryFn: async (): Promise<SessionDetail | null> => {
      const sRes = await supabase.from("workout_sessions").select("*").eq("id", id).maybeSingle();
      if (sRes.error) throw new Error(sRes.error.message);
      const session = sRes.data;
      if (!session) return null;
      const [exRes, tplRes] = await Promise.all([
        supabase
          .from("exercise_sessions")
          .select("*, exercise:exercises(*), sets:exercise_sets(*)")
          .eq("workout_session_id", id)
          .order("position"),
        session.template_id
          ? supabase
              .from("workout_template_exercises")
              .select("*")
              .eq("template_id", session.template_id)
          : Promise.resolve({ data: [] as TemplateExercise[], error: null }),
      ]);
      const exercises = (check(exRes) as unknown as SessionExercise[])
        .filter((e) => e.exercise)
        .map((e) => ({ ...e, sets: [...e.sets].sort((a, b) => a.set_number - b.set_number) }));
      const targets: Record<string, TemplateExercise> = {};
      for (const t of check(tplRes)) targets[t.exercise_id] ??= t;
      return { ...session, exercises, targets };
    },
  });

export type PreviousPerformance = { exercise_id: string; started_at: string; sets: ExerciseSet[] };

/** Most recent finished session (other than `sessionId`) for each exercise. */
export const previousPerformanceQuery = (sessionId: string, exerciseIds: string[]) =>
  queryOptions({
    queryKey: ["previous-performance", sessionId, [...exerciseIds].sort()],
    queryFn: async (): Promise<Record<string, PreviousPerformance>> => {
      if (!exerciseIds.length) return {};
      const rows = check(
        await supabase
          .from("exercise_sessions")
          .select(
            "exercise_id, workout_sessions!inner(started_at, ended_at), sets:exercise_sets(*)",
          )
          .in("exercise_id", exerciseIds)
          .neq("workout_session_id", sessionId)
          .not("workout_sessions.ended_at", "is", null)
          .order("created_at", { ascending: false })
          .limit(300),
      ) as unknown as Array<{
        exercise_id: string;
        workout_sessions: { started_at: string };
        sets: ExerciseSet[];
      }>;
      const out: Record<string, PreviousPerformance> = {};
      for (const r of rows) {
        if (!r.sets.length) continue;
        const cur = out[r.exercise_id];
        if (!cur || r.workout_sessions.started_at > cur.started_at) {
          out[r.exercise_id] = {
            exercise_id: r.exercise_id,
            started_at: r.workout_sessions.started_at,
            sets: [...r.sets].sort((a, b) => a.set_number - b.set_number),
          };
        }
      }
      return out;
    },
  });
