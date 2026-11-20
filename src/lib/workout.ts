import type { TrackingType } from "./training";

export type SetKind = "warmup" | "working" | "drop" | "failure" | "backoff";
export const SET_KINDS: SetKind[] = ["warmup", "working", "drop", "failure", "backoff"];
export const SET_KIND_LABEL: Record<SetKind, string> = {
  warmup: "Warm-up",
  working: "Working",
  drop: "Drop",
  failure: "Failure",
  backoff: "Back-off",
};

/** Raw form values (strings straight from inputs). */
export type SetFormValues = {
  kind: SetKind;
  reps: string;
  externalLoadKg: string;
  assistanceKg: string;
  durationSeconds: string;
  progressionLevel: string;
  difficulty: string;
  techniqueQuality: string;
  rir: string;
  rpe: string;
  notes: string;
};

export const emptySetForm = (): SetFormValues => ({
  kind: "working",
  reps: "",
  externalLoadKg: "",
  assistanceKg: "",
  durationSeconds: "",
  progressionLevel: "",
  difficulty: "",
  techniqueQuality: "",
  rir: "",
  rpe: "",
  notes: "",
});

/** Columns written for a set. Never includes user_id, parent ids or system_load_kg. */
export type SetPayload = {
  kind: SetKind;
  reps: number | null;
  external_load_kg: number | null;
  assistance_kg: number | null;
  bodyweight_kg: number | null;
  duration_seconds: number | null;
  progression_level: string | null;
  difficulty: number | null;
  technique_quality: number | null;
  rir: number | null;
  rpe: number | null;
  notes: string | null;
};

/** Which inputs each tracking type uses. */
export const FIELDS: Record<TrackingType, Array<keyof SetFormValues>> = {
  weighted: ["reps", "externalLoadKg", "rir", "rpe"],
  bodyweight: ["reps", "externalLoadKg", "assistanceKg", "rir", "rpe"],
  isometric: ["durationSeconds", "progressionLevel", "externalLoadKg", "assistanceKg"],
  skill: ["reps", "progressionLevel", "difficulty", "techniqueQuality"],
};

function num(v: string): number | null | "invalid" {
  const t = v.trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : "invalid";
}

export type SetValidation =
  | { ok: true; payload: SetPayload }
  | { ok: false; errors: Partial<Record<keyof SetFormValues, string>> };

/**
 * Validates form values for a tracking type and builds the row payload.
 * Fields that don't apply to the type are written as null.
 * `sessionBodyweightKg` is copied only for bodyweight/isometric work, and only when known.
 */
export function buildSetPayload(
  type: TrackingType,
  v: SetFormValues,
  sessionBodyweightKg: number | null,
): SetValidation {
  const errors: Partial<Record<keyof SetFormValues, string>> = {};
  const used = new Set(FIELDS[type]);
  const read = (
    key: keyof SetFormValues,
    opts: { min: number; max?: number; int?: boolean; required?: boolean },
  ) => {
    if (!used.has(key)) return null;
    const n = num(v[key] as string);
    if (n === "invalid") {
      errors[key] = "Enter a number";
      return null;
    }
    if (n === null) {
      if (opts.required) errors[key] = "Required";
      return null;
    }
    if (opts.int && !Number.isInteger(n)) errors[key] = "Whole number";
    else if (n < opts.min) errors[key] = opts.min === 0 ? "Can't be negative" : `Min ${opts.min}`;
    else if (opts.max != null && n > opts.max) errors[key] = `Max ${opts.max}`;
    return n;
  };

  const reps = read("reps", { min: 1, max: 1000, int: true, required: true });
  const external = read("externalLoadKg", { min: 0, max: 1000 });
  const assistance = read("assistanceKg", { min: 0, max: 500 });
  const duration = read("durationSeconds", { min: 1, max: 3600, int: true, required: true });
  const difficulty = read("difficulty", { min: 1, max: 10, int: true });
  const technique = read("techniqueQuality", { min: 1, max: 5, int: true });
  const rir = read("rir", { min: 0, max: 10 });
  const rpe = read("rpe", { min: 1, max: 10 });

  if ((external ?? 0) > 0 && (assistance ?? 0) > 0) {
    errors.assistanceKg = "Use added load or assistance, not both";
  }
  if (Object.keys(errors).length) return { ok: false, errors };

  const level = used.has("progressionLevel") ? v.progressionLevel.trim() || null : null;
  const usesBw = type === "bodyweight" || type === "isometric";
  const bw =
    usesBw && sessionBodyweightKg != null && sessionBodyweightKg > 0 ? sessionBodyweightKg : null;

  return {
    ok: true,
    payload: {
      kind: v.kind,
      reps,
      external_load_kg: external,
      assistance_kg: assistance,
      bodyweight_kg: bw,
      duration_seconds: duration,
      progression_level: level,
      difficulty,
      technique_quality: technique,
      rir,
      rpe,
      notes: v.notes.trim() || null,
    },
  };
}

/** Turn a stored set back into form values (for edit or "repeat last"). */
export function setToForm(s: Partial<SetPayload>): SetFormValues {
  const str = (n: number | null | undefined) => (n == null ? "" : String(n));
  return {
    kind: (s.kind as SetKind) ?? "working",
    reps: str(s.reps),
    externalLoadKg: str(s.external_load_kg),
    assistanceKg: str(s.assistance_kg),
    durationSeconds: str(s.duration_seconds),
    progressionLevel: s.progression_level ?? "",
    difficulty: str(s.difficulty),
    techniqueQuality: str(s.technique_quality),
    rir: str(s.rir),
    rpe: str(s.rpe),
    notes: "",
  };
}

/** Set numbers that must change so sets read 1..n in their current order. */
export function renumberSets<T extends { id: string; set_number: number }>(sets: T[]) {
  return [...sets]
    .sort((a, b) => a.set_number - b.set_number)
    .map((s, i) => ({ id: s.id, from: s.set_number, to: i + 1 }))
    .filter((c) => c.from !== c.to);
}

export function nextSetNumber(sets: Array<{ set_number: number }>) {
  return sets.reduce((m, s) => Math.max(m, s.set_number), 0) + 1;
}

/** Short human summary of a set for lists. */
export function formatSet(type: TrackingType, s: Partial<SetPayload>) {
  const parts: string[] = [];
  if (type === "isometric") {
    if (s.duration_seconds != null) parts.push(`${s.duration_seconds}s`);
  } else if (s.reps != null) parts.push(`${s.reps} reps`);
  if (s.progression_level) parts.push(s.progression_level);
  if ((s.external_load_kg ?? 0) > 0)
    parts.push(type === "weighted" ? `${s.external_load_kg} kg` : `+${s.external_load_kg} kg`);
  if ((s.assistance_kg ?? 0) > 0) parts.push(`−${s.assistance_kg} kg assist`);
  if (s.rir != null) parts.push(`RIR ${s.rir}`);
  if (s.rpe != null) parts.push(`RPE ${s.rpe}`);
  if (s.difficulty != null) parts.push(`diff ${s.difficulty}`);
  if (s.technique_quality != null) parts.push(`tech ${s.technique_quality}/5`);
  return parts.join(" · ");
}

// ---------- Rest timer ----------
export const DEFAULT_REST_SECONDS = 90;

export type RestTimerState = { endsAt: number; total: number; sessionId: string };

export function restRemainingSeconds(state: RestTimerState | null, now: number) {
  if (!state) return 0;
  return Math.max(0, Math.ceil((state.endsAt - now) / 1000));
}

/** Add (or subtract) seconds; never ends before `now`. */
export function adjustRest(
  state: RestTimerState,
  deltaSeconds: number,
  now: number,
): RestTimerState {
  const endsAt = Math.max(now, state.endsAt + deltaSeconds * 1000);
  return { ...state, endsAt, total: Math.max(1, state.total + deltaSeconds) };
}

export function startRest(
  sessionId: string,
  seconds: number | null | undefined,
  now: number,
): RestTimerState {
  const s = seconds && seconds > 0 ? seconds : DEFAULT_REST_SECONDS;
  return { sessionId, total: s, endsAt: now + s * 1000 };
}

/** Parse a stored timer; rejects malformed values. */
export function parseRestState(raw: string | null): RestTimerState | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<RestTimerState>;
    if (
      typeof v.endsAt === "number" &&
      typeof v.total === "number" &&
      typeof v.sessionId === "string"
    ) {
      return { endsAt: v.endsAt, total: v.total, sessionId: v.sessionId };
    }
  } catch {
    /* ignore */
  }
  return null;
}

/** Latest prior finished occurrence per exercise. Rows must be for finished sessions other than the current. */
export function latestByExercise<T extends { exercise_id: string; started_at: string }>(rows: T[]) {
  const out = new Map<string, T>();
  for (const r of rows) {
    const cur = out.get(r.exercise_id);
    if (!cur || r.started_at > cur.started_at) out.set(r.exercise_id, r);
  }
  return out;
}
