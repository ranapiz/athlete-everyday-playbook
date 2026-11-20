import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { TrackingType } from "@/lib/training";
import {
  buildSetPayload,
  FIELDS,
  SET_KINDS,
  SET_KIND_LABEL,
  type SetFormValues,
  type SetPayload,
} from "@/lib/workout";

type Err = Partial<Record<keyof SetFormValues, string>>;

const LABELS: Partial<Record<keyof SetFormValues, { label: string; placeholder?: string }>> = {
  reps: { label: "Reps" },
  externalLoadKg: { label: "Load kg" },
  assistanceKg: { label: "Assist kg" },
  durationSeconds: { label: "Hold s" },
  difficulty: { label: "Difficulty", placeholder: "1–10" },
  techniqueQuality: { label: "Technique", placeholder: "1–5" },
  rir: { label: "RIR", placeholder: "0–10" },
  rpe: { label: "RPE", placeholder: "1–10" },
};

export function SetForm({
  type,
  initial,
  levels,
  bodyweightKg,
  submitLabel,
  busy,
  onSubmit,
  onCancel,
}: {
  type: TrackingType;
  initial: SetFormValues;
  levels: string[];
  bodyweightKg: number | null;
  submitLabel: string;
  busy?: boolean;
  onSubmit: (p: SetPayload) => void | Promise<void>;
  onCancel?: () => void;
}) {
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Err>({});
  const fields = FIELDS[type];
  const set = (k: keyof SetFormValues, val: string) => setV((x) => ({ ...x, [k]: val }));
  const numeric = fields.filter((f) => f !== "progressionLevel");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const r = buildSetPayload(type, v, bodyweightKg);
    if (!r.ok) return setErrors(r.errors);
    setErrors({});
    void onSubmit(r.payload);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
      {fields.includes("progressionLevel") && (
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Progression
          </p>
          {levels.length ? (
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {levels.map((l) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={v.progressionLevel === l}
                  onClick={() => set("progressionLevel", v.progressionLevel === l ? "" : l)}
                  className={cn(
                    "h-10 shrink-0 rounded-full border px-4 text-sm font-medium capitalize",
                    v.progressionLevel === l
                      ? "border-primary/60 bg-primary/15"
                      : "border-border bg-surface text-muted-foreground",
                  )}
                >
                  {l}
                </button>
              ))}
            </div>
          ) : (
            <Input
              className="h-11 rounded-lg"
              placeholder="e.g. tuck, straddle"
              value={v.progressionLevel}
              maxLength={60}
              onChange={(e) => set("progressionLevel", e.target.value)}
            />
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {numeric.map((f) => (
          <label
            key={f}
            className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
          >
            {LABELS[f]?.label}
            <Input
              inputMode={
                f === "reps" ||
                f === "durationSeconds" ||
                f === "difficulty" ||
                f === "techniqueQuality"
                  ? "numeric"
                  : "decimal"
              }
              className={cn(
                "h-12 rounded-lg text-center text-lg font-semibold tabular text-foreground",
                errors[f] && "border-destructive",
              )}
              value={v[f] as string}
              placeholder={LABELS[f]?.placeholder}
              aria-invalid={!!errors[f]}
              onChange={(e) => set(f, e.target.value)}
            />
            {errors[f] && (
              <span className="normal-case tracking-normal text-destructive">{errors[f]}</span>
            )}
          </label>
        ))}
      </div>
      {(type === "bodyweight" || type === "isometric") && (
        <p className="text-xs text-muted-foreground">
          {bodyweightKg
            ? `Bodyweight ${bodyweightKg} kg from this session.`
            : "No bodyweight on this session — system load won't be calculated."}
        </p>
      )}

      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1">
        {SET_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={v.kind === k}
            onClick={() => setV((x) => ({ ...x, kind: k }))}
            className={cn(
              "h-9 shrink-0 rounded-full border px-3 text-xs font-semibold",
              v.kind === k
                ? "border-primary/60 bg-primary/15"
                : "border-border text-muted-foreground",
            )}
          >
            {SET_KIND_LABEL[k]}
          </button>
        ))}
      </div>
      <Input
        className="h-11 rounded-lg"
        placeholder="Set notes (optional)"
        value={v.notes}
        maxLength={300}
        onChange={(e) => set("notes", e.target.value)}
      />
      <div className="flex gap-2">
        {onCancel && (
          <Button type="button" variant="outline" size="xl" className="flex-1" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" variant="hero" size="xl" className="flex-1" disabled={busy}>
          {busy ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
