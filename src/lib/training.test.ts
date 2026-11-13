import { describe, expect, it } from "vitest";
import {
  detectPersonalRecords,
  estimatedOneRepMax,
  readinessScore,
  systemLoadKg,
  sessionsInWeek,
  type PRSet,
} from "./training";

const base: Omit<PRSet, "id" | "completedAt"> = {
  exerciseId: "pullup",
  exerciseName: "Weighted Pull-up",
  trackingType: "bodyweight",
  kind: "working",
  isCompleted: true,
  reps: 5,
  externalLoadKg: 20,
  systemLoadKg: null,
  durationSeconds: null,
  progressionLevel: null,
};

describe("system load", () => {
  it("adds external load to bodyweight", () => {
    expect(systemLoadKg({ bodyweightKg: 80, externalLoadKg: 20 })).toBe(100);
  });
  it("subtracts band assistance", () => {
    expect(systemLoadKg({ bodyweightKg: 80, assistanceKg: 15 })).toBe(65);
  });
  it("is unknown without bodyweight", () => {
    expect(systemLoadKg({ bodyweightKg: null, externalLoadKg: 20 })).toBeNull();
  });
});

describe("estimated 1RM", () => {
  it("uses Epley for multiple reps", () => {
    expect(estimatedOneRepMax(100, 5)).toBe(116.7);
  });
  it("equals the load for a single", () => {
    expect(estimatedOneRepMax(140, 1)).toBe(140);
  });
});

describe("readiness score", () => {
  it("is 100 with best answers", () => {
    expect(
      readinessScore({ sleepQuality: 5, energy: 5, motivation: 5, soreness: 1, stress: 1, sleepHours: 8 }),
    ).toBe(100);
  });
  it("is 0 with worst answers", () => {
    expect(readinessScore({ sleepQuality: 1, energy: 1, motivation: 1, soreness: 5, stress: 5 })).toBe(0);
  });
  it("is null with no answers", () => {
    expect(readinessScore({})).toBeNull();
  });
});

describe("personal records", () => {
  it("treats the first logged set as a baseline, not a PR", () => {
    expect(detectPersonalRecords([{ ...base, id: "a", completedAt: "2026-01-01T10:00:00Z" }])).toEqual([]);
  });
  it("flags a set that beats the previous best", () => {
    const prs = detectPersonalRecords([
      { ...base, id: "a", completedAt: "2026-01-01T10:00:00Z", externalLoadKg: 20 },
      { ...base, id: "b", completedAt: "2026-01-08T10:00:00Z", externalLoadKg: 25 },
    ]);
    expect(prs).toHaveLength(1);
    expect(prs[0]).toMatchObject({ setId: "b", value: 25, previous: 20, metric: "added_load" });
  });
  it("ignores warm-up sets", () => {
    const prs = detectPersonalRecords([
      { ...base, id: "a", completedAt: "2026-01-01T10:00:00Z", externalLoadKg: 20 },
      { ...base, id: "b", completedAt: "2026-01-08T10:00:00Z", externalLoadKg: 40, kind: "warmup" },
    ]);
    expect(prs).toEqual([]);
  });
  it("tracks isometric holds per progression level", () => {
    const hold = { ...base, trackingType: "isometric" as const, exerciseId: "fl", reps: null, externalLoadKg: null };
    const prs = detectPersonalRecords([
      { ...hold, id: "a", completedAt: "2026-01-01T10:00:00Z", durationSeconds: 15, progressionLevel: "tuck" },
      { ...hold, id: "b", completedAt: "2026-01-02T10:00:00Z", durationSeconds: 8, progressionLevel: "straddle" },
    ]);
    expect(prs).toEqual([]);
  });
});

describe("weekly sessions", () => {
  it("counts only sessions in the Monday-start week", () => {
    const wed = new Date("2026-11-11T12:00:00");
    const sessions = [
      { started_at: "2026-11-09T08:00:00" }, // Mon same week
      { started_at: "2026-11-08T08:00:00" }, // Sun previous week
      { started_at: "2026-11-15T20:00:00" }, // Sun same week
    ];
    expect(sessionsInWeek(sessions, wed)).toHaveLength(2);
  });
});
