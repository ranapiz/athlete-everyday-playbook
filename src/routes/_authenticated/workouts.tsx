import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Dumbbell, Library, Search } from "lucide-react";
import { exercisesQuery, templatesQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { ChipToggle, EmptyState, PageHeader, Panel } from "@/components/app/Panel";
import { Input } from "@/components/ui/input";
import type { TrackingType } from "@/lib/training";

export const Route = createFileRoute("/_authenticated/workouts")({
  head: () => pageHead("Workouts", "Your workouts and the exercise library for calisthenics, weights and holds."),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(exercisesQuery()),
      context.queryClient.ensureQueryData(templatesQuery()),
    ]),
  component: WorkoutsPage,
});

const TYPE_LABEL: Record<TrackingType, string> = {
  weighted: "Weighted",
  bodyweight: "Bodyweight",
  isometric: "Isometric",
  skill: "Skill",
};

const TYPE_HINT: Record<TrackingType, string> = {
  weighted: "reps · load · RIR/RPE",
  bodyweight: "reps · bodyweight · added load / assistance",
  isometric: "hold time · progression",
  skill: "reps · difficulty · technique",
};

function WorkoutsPage() {
  const { data: exercises } = useSuspenseQuery(exercisesQuery());
  const { data: templates } = useSuspenseQuery(templatesQuery());
  const [q, setQ] = useState("");
  const [type, setType] = useState<TrackingType | null>(null);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return exercises.filter(
      (e) =>
        (!type || e.tracking_type === type) &&
        (!term || e.name.toLowerCase().includes(term) || e.primary_muscles.some((m) => m.includes(term))),
    );
  }, [exercises, q, type]);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Workouts" subtitle="Build sessions and browse movements." />

      <Panel title="My workouts" icon={<Dumbbell className="size-4" />}>
        {templates.length ? (
          <ul className="flex flex-col gap-2">
            {templates.map((t) => (
              <li key={t.id} className="rounded-xl border border-border bg-surface-raised p-4 font-semibold">{t.name}</li>
            ))}
          </ul>
        ) : (
          <EmptyState compact icon={<Dumbbell />} title="No workouts yet">
            The workout builder and live set logging with rest timer are the next build step.
          </EmptyState>
        )}
      </Panel>

      <Panel title={`Exercise library · ${exercises.length}`} icon={<Library className="size-4" />}>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search exercises or muscles"
            className="h-12 rounded-xl pl-11 text-base"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1">
          <ChipToggle selected={type === null} onClick={() => setType(null)}>All</ChipToggle>
          {(Object.keys(TYPE_LABEL) as TrackingType[]).map((t) => (
            <ChipToggle key={t} selected={type === t} onClick={() => setType(type === t ? null : t)}>
              {TYPE_LABEL[t]}
            </ChipToggle>
          ))}
        </div>
        {type && <p className="mt-2 text-xs text-muted-foreground">Tracks {TYPE_HINT[type]}</p>}

        <ul className="mt-3 divide-y divide-border">
          {filtered.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">{e.name}</p>
                <p className="truncate text-xs capitalize text-muted-foreground">
                  {e.primary_muscles.join(", ")} · {e.equipment}
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-border bg-surface-raised px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                {TYPE_LABEL[e.tracking_type]}
              </span>
            </li>
          ))}
          {filtered.length === 0 && <EmptyState compact title="No matches">Try another search.</EmptyState>}
        </ul>
      </Panel>
    </div>
  );
}
