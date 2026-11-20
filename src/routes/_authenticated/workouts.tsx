import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Archive, Dumbbell, Library, Pencil, Play, Plus, Search, Timer } from "lucide-react";
import { toast } from "sonner";
import {
  activeSessionQuery,
  exercisesQuery,
  templatesQuery,
  type WorkoutTemplate,
} from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";
import { archiveTemplate, invalidateTraining, startSession } from "@/lib/workout-api";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { pageHead } from "@/lib/seo";
import { ChipToggle, EmptyState, PageHeader, Panel } from "@/components/app/Panel";
import { Input } from "@/components/ui/input";
import type { TrackingType } from "@/lib/training";

export const Route = createFileRoute("/_authenticated/workouts")({
  head: () =>
    pageHead(
      "Workouts",
      "Your workouts and the exercise library for calisthenics, weights and holds.",
    ),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(exercisesQuery()),
      context.queryClient.ensureQueryData(templatesQuery()),
      context.queryClient.ensureQueryData(activeSessionQuery()),
    ]),
  component: WorkoutsPage,
  errorComponent: ({ error }) => (
    <p role="alert">{error instanceof Error ? error.message : "Error"}</p>
  ),
  notFoundComponent: () => <p>Not found</p>,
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
  const { data: active } = useSuspenseQuery(activeSessionQuery());
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [starting, setStarting] = useState<string | null>(null);
  const [archiving, setArchiving] = useState<WorkoutTemplate | null>(null);

  async function start(t: WorkoutTemplate | null) {
    if (active) {
      toast.error("Finish or discard your session in progress first");
      return;
    }
    setStarting(t?.id ?? "empty");
    try {
      let exercises;
      if (t) {
        const res = await supabase
          .from("workout_template_exercises")
          .select("*")
          .eq("template_id", t.id)
          .order("position");
        if (res.error) throw new Error(res.error.message);
        exercises = res.data;
      }
      const id = await startSession({
        ...(t ? { templateId: t.id, name: t.name } : { name: "Workout" }),
        ...(exercises ? { exercises } : {}),
      });
      invalidateTraining(qc);
      void navigate({ to: "/session/$sessionId", params: { sessionId: id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't start workout");
    } finally {
      setStarting(null);
    }
  }

  async function archive(t: WorkoutTemplate) {
    try {
      await archiveTemplate(t.id);
      await qc.invalidateQueries({ queryKey: ["templates"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(`${t.name} archived`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't archive");
    }
  }
  const [q, setQ] = useState("");
  const [type, setType] = useState<TrackingType | null>(null);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return exercises.filter(
      (e) =>
        (!type || e.tracking_type === type) &&
        (!term ||
          e.name.toLowerCase().includes(term) ||
          e.primary_muscles.some((m) => m.includes(term))),
    );
  }, [exercises, q, type]);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Workouts"
        subtitle="Build sessions and browse movements."
        action={
          <Button asChild variant="hero" size="lg" className="h-12 rounded-xl">
            <Link to="/workouts/new">
              <Plus /> New
            </Link>
          </Button>
        }
      />

      {active && (
        <Link
          to="/session/$sessionId"
          params={{ sessionId: active.id }}
          className="flex items-center gap-3 rounded-2xl border border-primary/50 bg-primary/10 p-4"
        >
          <Timer className="size-6 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Session in progress</p>
            <p className="truncate text-sm text-muted-foreground">{active.name}</p>
          </div>
          <span className="font-semibold text-primary">Resume</span>
        </Link>
      )}

      <Panel title="My workouts" icon={<Dumbbell className="size-4" />}>
        {templates.length ? (
          <ul className="flex flex-col gap-2">
            {templates.map((t) => (
              <li key={t.id} className="rounded-xl border border-border bg-surface-raised p-3">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{t.name}</p>
                    {t.description && (
                      <p className="truncate text-sm text-muted-foreground">{t.description}</p>
                    )}
                  </div>
                  <Button asChild variant="ghost" size="icon-lg" aria-label={`Edit ${t.name}`}>
                    <Link to="/workouts/$templateId" params={{ templateId: t.id }}>
                      <Pencil />
                    </Link>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-lg"
                    aria-label={`Archive ${t.name}`}
                    onClick={() => setArchiving(t)}
                  >
                    <Archive />
                  </Button>
                  <Button
                    variant="hero"
                    size="lg"
                    className="h-12 rounded-xl"
                    disabled={!!starting || !!active}
                    onClick={() => void start(t)}
                  >
                    <Play /> {starting === t.id ? "…" : "Start"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            compact
            icon={<Dumbbell />}
            title="No workouts yet"
            action={
              <Button asChild variant="hero" size="xl">
                <Link to="/workouts/new">Create your first workout</Link>
              </Button>
            }
          >
            Build a reusable workout, or start an empty session below.
          </EmptyState>
        )}
        <Button
          variant="outline"
          size="xl"
          className="mt-3 w-full"
          disabled={!!starting || !!active}
          onClick={() => void start(null)}
        >
          {starting === "empty" ? "Starting…" : "Start empty session"}
        </Button>
      </Panel>

      <AlertDialog open={!!archiving} onOpenChange={(o) => !o && setArchiving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive {archiving?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              It disappears from your list. Sessions you already logged with it stay in History.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => archiving && void archive(archiving)}>
              Archive
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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
          <ChipToggle selected={type === null} onClick={() => setType(null)}>
            All
          </ChipToggle>
          {(Object.keys(TYPE_LABEL) as TrackingType[]).map((t) => (
            <ChipToggle
              key={t}
              selected={type === t}
              onClick={() => setType(type === t ? null : t)}
            >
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
          {filtered.length === 0 && (
            <EmptyState compact title="No matches">
              Try another search.
            </EmptyState>
          )}
        </ul>
      </Panel>
    </div>
  );
}
