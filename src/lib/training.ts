import { startOfWeek, addDays, isSameDay, isWithinInterval, endOfWeek } from "date-fns";

export type TrackingType = "weighted" | "bodyweight" | "isometric" | "skill";

/** Total load moved on bodyweight-based work: bodyweight + added load - assistance. */
export function systemLoadKg(input: {
  bodyweightKg: number | null | undefined;
  externalLoadKg?: number | null;
  assistanceKg?: number | null;
}): number | null {
  if (input.bodyweightKg == null || input.bodyweightKg <= 0) return null;
  return round1(input.bodyweightKg + (input.externalLoadKg ?? 0) - (input.assistanceKg ?? 0));
}

/** Epley estimated one-rep max. Returns null for invalid input. */
export function estimatedOneRepMax(loadKg: number | null | undefined, reps: number | null | undefined) {
  if (loadKg == null || reps == null || loadKg <= 0 || reps < 1) return null;
  if (reps === 1) return round1(loadKg);
  return round1(loadKg * (1 + reps / 30));
}

export type ReadinessInputs = {
  sleepHours?: number | null;
  sleepQuality?: number | null;
  energy?: number | null;
  soreness?: number | null;
  stress?: number | null;
  motivation?: number | null;
};

/**
 * Readiness 0-100 from 1-5 scales. Sleep quality, energy and motivation count up;
 * soreness and stress count down. Sleep hours count as hours / 8 (capped at 1).
 * Returns null when nothing was provided.
 */
export function readinessScore(i: ReadinessInputs): number | null {
  const parts: number[] = [];
  const pos = (v?: number | null) => v != null && parts.push((clamp(v, 1, 5) - 1) / 4);
  const neg = (v?: number | null) => v != null && parts.push((5 - clamp(v, 1, 5)) / 4);
  pos(i.sleepQuality);
  pos(i.energy);
  pos(i.motivation);
  neg(i.soreness);
  neg(i.stress);
  if (i.sleepHours != null) parts.push(Math.min(Math.max(i.sleepHours, 0) / 8, 1));
  if (parts.length === 0) return null;
  return Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100);
}

export function readinessLabel(score: number | null) {
  if (score == null) return "No check-in";
  if (score >= 75) return "Primed";
  if (score >= 55) return "Ready";
  if (score >= 40) return "Moderate";
  return "Recover";
}

/** Monday-start week containing `date`, as 7 Date objects. */
export function weekDays(date: Date = new Date()) {
  const start = startOfWeek(date, { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function sessionsInWeek<T extends { started_at: string }>(sessions: T[], date: Date = new Date()) {
  const interval = {
    start: startOfWeek(date, { weekStartsOn: 1 }),
    end: endOfWeek(date, { weekStartsOn: 1 }),
  };
  return sessions.filter((s) => isWithinInterval(new Date(s.started_at), interval));
}

export function trainedOnDay<T extends { started_at: string }>(sessions: T[], day: Date) {
  return sessions.some((s) => isSameDay(new Date(s.started_at), day));
}

export type PRSet = {
  id: string;
  exerciseId: string;
  exerciseName: string;
  trackingType: TrackingType;
  completedAt: string;
  kind: string;
  isCompleted: boolean;
  reps: number | null;
  externalLoadKg: number | null;
  systemLoadKg: number | null;
  durationSeconds: number | null;
  progressionLevel: string | null;
};

export type PersonalRecord = {
  setId: string;
  exerciseId: string;
  exerciseName: string;
  metric: "e1rm" | "e1rm_system" | "added_load" | "reps" | "hold" | "skill_reps";
  value: number;
  previous: number;
  progressionLevel: string | null;
  achievedAt: string;
};

function prMetric(s: PRSet): { metric: PersonalRecord["metric"]; key: string; value: number } | null {
  const level = s.progressionLevel?.trim().toLowerCase() || "";
  switch (s.trackingType) {
    case "weighted": {
      const v = estimatedOneRepMax(s.externalLoadKg, s.reps);
      return v == null ? null : { metric: "e1rm", key: "e1rm", value: v };
    }
    case "bodyweight": {
      if (s.systemLoadKg != null) {
        const v = estimatedOneRepMax(s.systemLoadKg, s.reps);
        return v == null ? null : { metric: "e1rm_system", key: "e1rm_system", value: v };
      }
      if ((s.externalLoadKg ?? 0) > 0) {
        return { metric: "added_load", key: "added_load", value: s.externalLoadKg! };
      }
      return s.reps && s.reps > 0 ? { metric: "reps", key: "reps", value: s.reps } : null;
    }
    case "isometric":
      return s.durationSeconds && s.durationSeconds > 0
        ? { metric: "hold", key: `hold:${level}`, value: s.durationSeconds }
        : null;
    case "skill":
      return s.reps && s.reps > 0
        ? { metric: "skill_reps", key: `skill:${level}`, value: s.reps }
        : null;
  }
}

/**
 * Personal records: a completed, non-warm-up set that strictly beats every earlier
 * logged value for the same exercise and metric. The first time an exercise/metric is
 * logged is a baseline, not a record. Newest first.
 */
export function detectPersonalRecords(sets: PRSet[]): PersonalRecord[] {
  const sorted = [...sets]
    .filter((s) => s.isCompleted && s.kind !== "warmup")
    .sort((a, b) => a.completedAt.localeCompare(b.completedAt));
  const best = new Map<string, number>();
  const prs: PersonalRecord[] = [];
  for (const s of sorted) {
    const m = prMetric(s);
    if (!m) continue;
    const key = `${s.exerciseId}|${m.key}`;
    const prev = best.get(key);
    if (prev === undefined) {
      best.set(key, m.value);
    } else if (m.value > prev) {
      prs.push({
        setId: s.id,
        exerciseId: s.exerciseId,
        exerciseName: s.exerciseName,
        metric: m.metric,
        value: m.value,
        previous: prev,
        progressionLevel: s.progressionLevel,
        achievedAt: s.completedAt,
      });
      best.set(key, m.value);
    }
  }
  return prs.reverse();
}

export function formatPRValue(pr: Pick<PersonalRecord, "metric" | "value">) {
  switch (pr.metric) {
    case "e1rm":
      return `${pr.value} kg e1RM`;
    case "e1rm_system":
      return `${pr.value} kg system e1RM`;
    case "added_load":
      return `+${pr.value} kg`;
    case "reps":
    case "skill_reps":
      return `${pr.value} reps`;
    case "hold":
      return `${pr.value}s hold`;
  }
}

function clamp(v: number, min: number, max: number) {
  return Math.min(Math.max(v, min), max);
}
function round1(v: number) {
  return Math.round(v * 10) / 10;
}
