import { describe, expect, it } from "vitest";
import {
  adjustRest,
  buildSetPayload,
  emptySetForm,
  latestByExercise,
  nextSetNumber,
  parseRestState,
  renumberSets,
  restRemainingSeconds,
  startRest,
} from "./workout";

const form = (o: Partial<ReturnType<typeof emptySetForm>>) => ({ ...emptySetForm(), ...o });

describe("set validation", () => {
  it("requires reps for weighted sets", () => {
    const r = buildSetPayload("weighted", form({ externalLoadKg: "100" }), null);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.reps).toBe("Required");
  });
  it("rejects negative load", () => {
    const r = buildSetPayload("weighted", form({ reps: "5", externalLoadKg: "-5" }), null);
    expect(r.ok).toBe(false);
  });
  it("rejects fractional reps", () => {
    expect(buildSetPayload("bodyweight", form({ reps: "5.5" }), 80).ok).toBe(false);
  });
  it("rejects added load together with assistance", () => {
    const r = buildSetPayload(
      "bodyweight",
      form({ reps: "8", externalLoadKg: "10", assistanceKg: "15" }),
      80,
    );
    expect(r.ok).toBe(false);
  });
  it("requires hold time for isometric sets", () => {
    expect(buildSetPayload("isometric", form({ progressionLevel: "tuck" }), 80).ok).toBe(false);
  });
  it("caps technique quality at 5", () => {
    expect(buildSetPayload("skill", form({ reps: "3", techniqueQuality: "6" }), null).ok).toBe(
      false,
    );
  });
  it("caps RPE at 10", () => {
    expect(buildSetPayload("weighted", form({ reps: "3", rpe: "11" }), null).ok).toBe(false);
  });
});

describe("type-specific payloads", () => {
  it("weighted: keeps load, clears hold/skill fields and bodyweight", () => {
    const r = buildSetPayload(
      "weighted",
      form({ reps: "5", externalLoadKg: "100", durationSeconds: "30", difficulty: "4" }),
      80,
    );
    expect(r.ok && r.payload).toMatchObject({
      reps: 5,
      external_load_kg: 100,
      duration_seconds: null,
      difficulty: null,
      bodyweight_kg: null,
    });
  });
  it("bodyweight: copies the session bodyweight", () => {
    const r = buildSetPayload("bodyweight", form({ reps: "10", externalLoadKg: "20" }), 78.5);
    expect(r.ok && r.payload).toMatchObject({
      reps: 10,
      external_load_kg: 20,
      bodyweight_kg: 78.5,
    });
  });
  it("bodyweight: leaves bodyweight empty when unknown", () => {
    const r = buildSetPayload("bodyweight", form({ reps: "10" }), null);
    expect(r.ok && r.payload.bodyweight_kg).toBeNull();
  });
  it("isometric: stores hold and level, no reps", () => {
    const r = buildSetPayload(
      "isometric",
      form({ durationSeconds: "12", progressionLevel: " straddle ", reps: "4" }),
      80,
    );
    expect(r.ok && r.payload).toMatchObject({
      duration_seconds: 12,
      progression_level: "straddle",
      reps: null,
    });
  });
  it("skill: stores difficulty and technique, no load", () => {
    const r = buildSetPayload(
      "skill",
      form({ reps: "3", difficulty: "7", techniqueQuality: "4", externalLoadKg: "10" }),
      80,
    );
    expect(r.ok && r.payload).toMatchObject({
      reps: 3,
      difficulty: 7,
      technique_quality: 4,
      external_load_kg: null,
      bodyweight_kg: null,
    });
  });
  it("never includes system load or ownership columns", () => {
    const r = buildSetPayload("bodyweight", form({ reps: "10" }), 80);
    expect(r.ok && Object.keys(r.payload)).not.toEqual(expect.arrayContaining(["system_load_kg"]));
    expect(r.ok && Object.keys(r.payload)).not.toContain("user_id");
    expect(r.ok && Object.keys(r.payload)).not.toContain("exercise_session_id");
  });
});

describe("set numbering", () => {
  it("next number follows the highest", () => {
    expect(nextSetNumber([{ set_number: 1 }, { set_number: 3 }])).toBe(4);
    expect(nextSetNumber([])).toBe(1);
  });
  it("closes the gap after deleting set 2", () => {
    expect(
      renumberSets([
        { id: "a", set_number: 1 },
        { id: "c", set_number: 3 },
        { id: "d", set_number: 4 },
      ]),
    ).toEqual([
      { id: "c", from: 3, to: 2 },
      { id: "d", from: 4, to: 3 },
    ]);
  });
});

describe("rest timer", () => {
  const now = 1_000_000;
  it("defaults to 90 seconds", () => {
    expect(restRemainingSeconds(startRest("s", null, now), now)).toBe(90);
  });
  it("uses the workout's rest time", () => {
    expect(restRemainingSeconds(startRest("s", 120, now), now + 30_000)).toBe(90);
  });
  it("is 0 once elapsed", () => {
    expect(restRemainingSeconds(startRest("s", 60, now), now + 61_000)).toBe(0);
  });
  it("+15 / -15 adjust and never go below now", () => {
    const t = startRest("s", 20, now);
    expect(restRemainingSeconds(adjustRest(t, 15, now), now)).toBe(35);
    expect(restRemainingSeconds(adjustRest(t, -30, now), now)).toBe(0);
  });
  it("recovers from storage and rejects junk", () => {
    expect(parseRestState(JSON.stringify(startRest("s", 60, now)))).toEqual({
      sessionId: "s",
      total: 60,
      endsAt: now + 60_000,
    });
    expect(parseRestState("nope")).toBeNull();
  });
});

describe("previous performance", () => {
  it("picks the most recent prior session per exercise", () => {
    const m = latestByExercise([
      { exercise_id: "a", started_at: "2026-11-01T10:00:00Z", id: 1 },
      { exercise_id: "a", started_at: "2026-11-08T10:00:00Z", id: 2 },
    ]);
    expect(m.get("a")?.id).toBe(2);
  });
});
