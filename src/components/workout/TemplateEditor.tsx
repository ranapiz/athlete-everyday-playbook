import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Panel, EmptyState } from "@/components/app/Panel";
import { ExercisePicker } from "./ExercisePicker";
import type { Exercise, TemplateExercise, WorkoutTemplate } from "@/lib/queries";
import { saveTemplate, TemplatePartialError } from "@/lib/workout-api";

type Row = {
  key: string;
  exercise_id: string;
  target_sets: string;
  target_reps: string;
  target_rir: string;
  rest_seconds: string;
  notes: string;
};

const s = (n: number | null | undefined) => (n == null ? "" : String(n));

function parseOpt(v: string, min: number, max: number, int: boolean): number | null | "bad" {
  const t = v.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < min || n > max || (int && !Number.isInteger(n))) return "bad";
  return n;
}

export function TemplateEditor({
  exercises,
  template,
  templateExercises = [],
  newPosition = 0,
}: {
  exercises: Exercise[];
  template?: WorkoutTemplate;
  templateExercises?: TemplateExercise[];
  newPosition?: number;
}) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const [name, setName] = useState(template?.name ?? "");
  const [description, setDescription] = useState(template?.description ?? "");
  const [rows, setRows] = useState<Row[]>(() =>
    templateExercises.map((t) => ({
      key: t.id,
      exercise_id: t.exercise_id,
      target_sets: s(t.target_sets),
      target_reps: t.target_reps ?? "",
      target_rir: s(t.target_rir),
      rest_seconds: s(t.rest_seconds),
      notes: t.notes ?? "",
    })),
  );
  const [picker, setPicker] = useState(false);
  const [saving, setSaving] = useState(false);

  const update = (key: string, patch: Partial<Row>) =>
    setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const move = (i: number, d: -1 | 1) =>
    setRows((r) => {
      const j = i + d;
      if (j < 0 || j >= r.length) return r;
      const n = [...r];
      [n[i], n[j]] = [n[j]!, n[i]!];
      return n;
    });

  async function onSave() {
    if (!name.trim()) {
      toast.error("Give the workout a name");
      return;
    }
    const parsed = [];
    for (const r of rows) {
      const sets = parseOpt(r.target_sets, 1, 50, true);
      const rir = parseOpt(r.target_rir, 0, 10, false);
      const rest = parseOpt(r.rest_seconds, 0, 1800, true);
      if (sets === "bad" || rir === "bad" || rest === "bad") {
        {
          toast.error(
            `Check the targets for ${byId.get(r.exercise_id)?.name ?? "an exercise"} (no negatives; sets 1–50, RIR 0–10, rest up to 1800 s)`,
          );
          return;
        }
      }
      parsed.push({
        exercise_id: r.exercise_id,
        target_sets: sets,
        target_reps: r.target_reps.trim() || null,
        target_rir: rir,
        rest_seconds: rest,
        notes: r.notes.trim() || null,
      });
    }
    setSaving(true);
    try {
      const id = await saveTemplate(
        { name: name.trim(), description: description.trim() || null, exercises: parsed },
        template?.id,
        newPosition,
      );
      await qc.invalidateQueries({ queryKey: ["templates"] });
      await qc.invalidateQueries({ queryKey: ["template", id] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Workout saved");
      void navigate({ to: "/workouts" });
    } catch (e) {
      if (e instanceof TemplatePartialError) {
        void qc.invalidateQueries({ queryKey: ["templates"] });
        void qc.invalidateQueries({ queryKey: ["template", e.templateId] });
        toast.error(
          "Workout saved, but the exercise list didn't fully update. Check it and save again.",
        );
        if (!template)
          void navigate({ to: "/workouts/$templateId", params: { templateId: e.templateId } });
      } else {
        toast.error(e instanceof Error ? e.message : "Couldn't save");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Panel>
        <div className="flex flex-col gap-3">
          <div>
            <Label htmlFor="tpl-name">Name</Label>
            <Input
              id="tpl-name"
              className="mt-1.5 h-12 rounded-xl text-base"
              value={name}
              maxLength={80}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Pull + Front lever"
            />
          </div>
          <div>
            <Label htmlFor="tpl-desc">Description</Label>
            <Textarea
              id="tpl-desc"
              className="mt-1.5 rounded-xl text-base"
              value={description}
              maxLength={500}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional"
            />
          </div>
        </div>
      </Panel>

      <Panel title={`Exercises · ${rows.length}`}>
        {rows.length === 0 ? (
          <EmptyState compact title="No exercises yet">
            Add movements from the library.
          </EmptyState>
        ) : (
          <ol className="flex flex-col gap-3">
            {rows.map((r, i) => {
              const ex = byId.get(r.exercise_id);
              return (
                <li key={r.key} className="rounded-xl border border-border bg-surface-raised p-3">
                  <div className="flex items-center gap-2">
                    <p className="min-w-0 flex-1 truncate font-semibold">
                      {i + 1}. {ex?.name ?? "Unknown exercise"}
                    </p>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Move up"
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Move down"
                      disabled={i === rows.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      <ArrowDown />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Remove"
                      onClick={() => setRows((x) => x.filter((y) => y.key !== r.key))}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    <Field
                      label="Sets"
                      value={r.target_sets}
                      onChange={(v) => update(r.key, { target_sets: v })}
                      numeric
                    />
                    <Field
                      label={ex?.tracking_type === "isometric" ? "Hold" : "Reps"}
                      value={r.target_reps}
                      onChange={(v) => update(r.key, { target_reps: v })}
                      placeholder={ex?.tracking_type === "isometric" ? "10s" : "5-8"}
                    />
                    <Field
                      label="RIR"
                      value={r.target_rir}
                      onChange={(v) => update(r.key, { target_rir: v })}
                      numeric
                    />
                    <Field
                      label="Rest s"
                      value={r.rest_seconds}
                      onChange={(v) => update(r.key, { rest_seconds: v })}
                      numeric
                      placeholder="90"
                    />
                  </div>
                  <Input
                    className="mt-2 h-10 rounded-lg"
                    placeholder="Notes"
                    value={r.notes}
                    maxLength={300}
                    onChange={(e) => update(r.key, { notes: e.target.value })}
                  />
                </li>
              );
            })}
          </ol>
        )}
        <Button variant="outline" size="xl" className="mt-3 w-full" onClick={() => setPicker(true)}>
          <Plus /> Add exercise
        </Button>
      </Panel>

      <div className="flex gap-2">
        <Button
          variant="outline"
          size="xl"
          className="flex-1"
          onClick={() => navigate({ to: "/workouts" })}
        >
          Cancel
        </Button>
        <Button variant="hero" size="xl" className="flex-1" disabled={saving} onClick={onSave}>
          {saving ? "Saving…" : "Save workout"}
        </Button>
      </div>

      <ExercisePicker
        open={picker}
        onOpenChange={setPicker}
        exercises={exercises}
        excludeIds={rows.map((r) => r.exercise_id)}
        onSelect={(e) =>
          setRows((r) => [
            ...r,
            {
              key: crypto.randomUUID(),
              exercise_id: e.id,
              target_sets: "3",
              target_reps: "",
              target_rir: "",
              rest_seconds: "",
              notes: "",
            },
          ])
        }
      />
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  numeric,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  numeric?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
      {label}
      <Input
        className="h-11 rounded-lg text-center text-base tabular text-foreground"
        inputMode={numeric ? "decimal" : "text"}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
