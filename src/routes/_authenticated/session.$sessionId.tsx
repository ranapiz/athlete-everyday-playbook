import {
  createFileRoute,
  Link,
  useNavigate,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { differenceInMinutes, format } from "date-fns";
import { History, MoreVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  exercisesQuery,
  previousPerformanceQuery,
  sessionDetailQuery,
  type SessionDetail,
  type SessionExercise,
} from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { EmptyState, Panel } from "@/components/app/Panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ExercisePicker } from "@/components/workout/ExercisePicker";
import { SetForm } from "@/components/workout/SetForm";
import { RestTimerBar, restTimer } from "@/components/workout/RestTimer";
import {
  emptySetForm,
  formatSet,
  nextSetNumber,
  SET_KIND_LABEL,
  setToForm,
  type SetKind,
  type SetPayload,
} from "@/lib/workout";
import {
  addExerciseToSession,
  deleteSet,
  discardSession,
  finishSession,
  insertSet,
  invalidateTraining,
  removeExerciseFromSession,
  updateSessionBodyweight,
  updateSet,
} from "@/lib/workout-api";

export const Route = createFileRoute("/_authenticated/session/$sessionId")({
  head: () => pageHead("Live workout", "Log sets, track rest and finish your training session."),
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(sessionDetailQuery(params.sessionId)),
      context.queryClient.ensureQueryData(exercisesQuery()),
    ]),
  component: SessionPage,
  errorComponent: SessionError,
  notFoundComponent: () => <EmptyState title="Session not found" />,
});

function SessionError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <EmptyState
      title="Couldn't load this session"
      action={
        <Button
          onClick={() => {
            void router.invalidate();
            reset();
          }}
        >
          Retry
        </Button>
      }
    >
      {error instanceof Error ? error.message : "Unknown error"}
    </EmptyState>
  );
}

function SessionPage() {
  const { sessionId } = Route.useParams();
  const { data: session } = useSuspenseQuery(sessionDetailQuery(sessionId));
  const { data: exercises } = useSuspenseQuery(exercisesQuery());

  if (!session) {
    return (
      <EmptyState
        title="Session not found"
        action={
          <Button asChild>
            <Link to="/workouts">Back to workouts</Link>
          </Button>
        }
      >
        It may have been discarded.
      </EmptyState>
    );
  }
  if (session.ended_at) {
    return (
      <EmptyState
        title="This session is finished"
        action={
          <Button asChild>
            <Link to="/history/$sessionId" params={{ sessionId }}>
              View summary
            </Link>
          </Button>
        }
      />
    );
  }
  return <LiveSession session={session} exercises={exercises} />;
}

function LiveSession({
  session,
  exercises,
}: {
  session: SessionDetail;
  exercises: import("@/lib/queries").Exercise[];
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const ids = session.exercises.map((e) => e.exercise_id);
  const { data: previous = {} } = useQuery(previousPerformanceQuery(session.id, ids));
  const [picker, setPicker] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  const elapsed = Math.max(0, differenceInMinutes(now, new Date(session.started_at)));
  const totalSets = session.exercises.reduce((n, e) => n + e.sets.length, 0);
  const refresh = () => qc.invalidateQueries({ queryKey: ["session", session.id] });

  async function addExercise(exerciseId: string) {
    try {
      const pos = session.exercises.reduce((m, e) => Math.max(m, e.position), -1) + 1;
      await addExerciseToSession(session.id, exerciseId, pos);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't add exercise");
    }
  }

  async function discard() {
    try {
      await discardSession(session.id);
      restTimer.clear();
      qc.removeQueries({ queryKey: ["session", session.id] });
      invalidateTraining(qc);
      toast.success("Session discarded");
      void navigate({ to: "/workouts" });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't discard");
    }
  }

  return (
    <div className="flex flex-col gap-4 pb-24">
      <div className="sticky top-14 z-20 -mx-4 border-b border-border bg-background/90 px-4 py-3 backdrop-blur-xl md:top-0 md:-mx-8 md:px-8">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl font-bold">{session.name}</h1>
            <p className="text-xs tabular text-muted-foreground">
              {elapsed} min · {totalSets} sets
            </p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-lg" aria-label="Session options">
                <MoreVertical />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem className="text-destructive" onSelect={() => setDiscardOpen(true)}>
                <Trash2 /> Discard session
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="hero"
            size="lg"
            className="h-12 rounded-xl"
            onClick={() => setFinishOpen(true)}
          >
            Finish
          </Button>
        </div>
        <BodyweightLine session={session} onSaved={refresh} />
      </div>

      {session.exercises.length === 0 && (
        <Panel>
          <EmptyState compact title="Empty session">
            Add your first exercise to start logging.
          </EmptyState>
        </Panel>
      )}

      {session.exercises.map((ex) => (
        <ExerciseCard
          key={ex.id}
          session={session}
          ex={ex}
          previous={previous[ex.exercise_id]?.sets ?? []}
          previousAt={previous[ex.exercise_id]?.started_at}
        />
      ))}

      <Button variant="outline" size="xl" className="w-full" onClick={() => setPicker(true)}>
        <Plus /> Add exercise
      </Button>

      <ExercisePicker
        open={picker}
        onOpenChange={setPicker}
        exercises={exercises}
        excludeIds={ids}
        onSelect={(e) => void addExercise(e.id)}
      />
      <FinishDialog open={finishOpen} onOpenChange={setFinishOpen} session={session} />
      <AlertDialog open={discardOpen} onOpenChange={setDiscardOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard this session?</AlertDialogTitle>
            <AlertDialogDescription>
              All {totalSets} logged sets in this session will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep logging</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => void discard()}
            >
              Discard
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <RestTimerBar sessionId={session.id} />
    </div>
  );
}

function BodyweightLine({ session, onSaved }: { session: SessionDetail; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(
    session.bodyweight_kg == null ? "" : String(session.bodyweight_kg),
  );
  async function save() {
    const t = val.trim().replace(",", ".");
    const n = t ? Number(t) : null;
    if (n != null && (!Number.isFinite(n) || n <= 0 || n > 400)) {
      toast.error("Enter a bodyweight between 1 and 400 kg");
      return;
    }
    try {
      await updateSessionBodyweight(session.id, n);
      setEditing(false);
      onSaved();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save bodyweight");
    }
  }
  if (editing) {
    return (
      <div className="mt-2 flex items-center gap-2">
        <Input
          autoFocus
          inputMode="decimal"
          className="h-10 w-28 rounded-lg"
          value={val}
          onChange={(e) => setVal(e.target.value)}
          placeholder="kg"
        />
        <Button size="sm" className="h-10" onClick={() => void save()}>
          Save
        </Button>
        <Button size="sm" variant="ghost" className="h-10" onClick={() => setEditing(false)}>
          Cancel
        </Button>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      className="mt-1 text-xs text-muted-foreground underline-offset-4 hover:underline"
    >
      {session.bodyweight_kg
        ? `Bodyweight ${session.bodyweight_kg} kg · edit`
        : "No bodyweight set · add"}
    </button>
  );
}

function ExerciseCard({
  session,
  ex,
  previous,
  previousAt,
}: {
  session: SessionDetail;
  ex: SessionExercise;
  previous: import("@/lib/queries").ExerciseSet[];
  previousAt: string | undefined;
}) {
  const qc = useQueryClient();
  const type = ex.exercise.tracking_type;
  const target = session.targets[ex.exercise_id];
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formKey, setFormKey] = useState(0);

  // Prefill: last set this session, else matching set from last time, else blank.
  const prefill = useMemo(() => {
    const last =
      ex.sets[ex.sets.length - 1] ?? previous[ex.sets.length] ?? previous[previous.length - 1];
    return last
      ? { ...setToForm(last as Partial<SetPayload>), kind: (last.kind as SetKind) ?? "working" }
      : emptySetForm();
  }, [ex.sets, previous]);

  const refresh = () => qc.invalidateQueries({ queryKey: ["session", session.id] });

  async function add(p: SetPayload) {
    setBusy(true);
    try {
      await insertSet(ex.id, nextSetNumber(ex.sets), p);
      await refresh();
      setFormKey((k) => k + 1);
      restTimer.start(session.id, target?.rest_seconds);
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Couldn't save set — your entry is kept, try again",
      );
    } finally {
      setBusy(false);
    }
  }

  async function edit(id: string, p: SetPayload) {
    setBusy(true);
    try {
      await updateSet(id, p);
      await refresh();
      setEditingId(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't update set");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    try {
      await deleteSet(id, ex.sets);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't delete set");
    } finally {
      await refresh();
    }
  }

  async function removeExercise() {
    try {
      await removeExerciseFromSession(ex.id);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't remove exercise");
    }
  }

  const editingSet = ex.sets.find((s) => s.id === editingId);

  return (
    <Panel
      title={ex.exercise.name}
      action={
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Remove ${ex.exercise.name}`}
          onClick={() => (ex.sets.length ? setConfirmRemove(true) : void removeExercise())}
        >
          <Trash2 />
        </Button>
      }
    >
      {target && (target.target_sets || target.target_reps || target.target_rir != null) && (
        <p className="-mt-1 mb-2 text-xs text-muted-foreground">
          Target:{" "}
          {[
            target.target_sets && `${target.target_sets} sets`,
            target.target_reps,
            target.target_rir != null && `RIR ${target.target_rir}`,
          ]
            .filter(Boolean)
            .join(" · ")}
          {target.notes ? ` — ${target.notes}` : ""}
        </p>
      )}
      <div className="mb-3 rounded-lg border border-border/60 bg-surface p-2.5 text-xs text-muted-foreground">
        <p className="mb-1 flex items-center gap-1.5 font-semibold uppercase tracking-wider">
          <History className="size-3.5" /> Last time
          {previousAt ? ` · ${format(new Date(previousAt), "d MMM")}` : ""}
        </p>
        {previous.length ? (
          <ol className="flex flex-col gap-0.5">
            {previous.map((s) => (
              <li key={s.id} className="tabular">
                {s.set_number}. {formatSet(type, s as Partial<SetPayload>)}
                {s.kind !== "working" ? ` (${SET_KIND_LABEL[s.kind as SetKind]})` : ""}
              </li>
            ))}
          </ol>
        ) : (
          <p>No previous session for this exercise.</p>
        )}
      </div>

      {ex.sets.length > 0 && (
        <ol className="mb-3 divide-y divide-border rounded-xl border border-border">
          {ex.sets.map((s) => (
            <li key={s.id} className="flex items-center gap-2 px-3 py-2.5">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-bold tabular">
                {s.set_number}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold tabular">
                  {formatSet(type, s as Partial<SetPayload>) || "—"}
                </p>
                {(s.kind !== "working" || s.notes) && (
                  <p className="truncate text-xs text-muted-foreground">
                    {[s.kind !== "working" && SET_KIND_LABEL[s.kind as SetKind], s.notes]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Edit set ${s.set_number}`}
                onClick={() => setEditingId(s.id)}
              >
                <Pencil />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Delete set ${s.set_number}`}
                onClick={() => setConfirmDelete(s.id)}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ol>
      )}

      <SetForm
        key={`${formKey}-${ex.sets.length}`}
        type={type}
        initial={prefill}
        levels={ex.exercise.progression_levels}
        bodyweightKg={session.bodyweight_kg}
        submitLabel={`Log set ${nextSetNumber(ex.sets)}`}
        busy={busy}
        onSubmit={add}
      />

      <Dialog open={!!editingSet} onOpenChange={(o) => !o && setEditingId(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit set {editingSet?.set_number}</DialogTitle>
            <DialogDescription>{ex.exercise.name}</DialogDescription>
          </DialogHeader>
          {editingSet && (
            <SetForm
              type={type}
              initial={{
                ...setToForm(editingSet as Partial<SetPayload>),
                kind: editingSet.kind as SetKind,
                notes: editingSet.notes ?? "",
              }}
              levels={ex.exercise.progression_levels}
              bodyweightKg={editingSet.bodyweight_kg ?? session.bodyweight_kg}
              submitLabel="Save changes"
              busy={busy}
              onSubmit={(p) => edit(editingSet.id, p)}
              onCancel={() => setEditingId(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirmDelete} onOpenChange={(o) => !o && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this set?</AlertDialogTitle>
            <AlertDialogDescription>Remaining sets are renumbered.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => confirmDelete && void remove(confirmDelete)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmRemove} onOpenChange={setConfirmRemove}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {ex.exercise.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Its {ex.sets.length} logged sets in this session will be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => void removeExercise()}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Panel>
  );
}

function FinishDialog({
  open,
  onOpenChange,
  session,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  session: SessionDetail;
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [rpe, setRpe] = useState("");
  const [bw, setBw] = useState(session.bodyweight_kg == null ? "" : String(session.bodyweight_kg));
  const [notes, setNotes] = useState(session.notes ?? "");
  const [busy, setBusy] = useState(false);
  const totalSets = session.exercises.reduce((n, e) => n + e.sets.length, 0);

  async function finish() {
    const r = rpe.trim() ? Number(rpe.replace(",", ".")) : null;
    const b = bw.trim() ? Number(bw.replace(",", ".")) : null;
    if (r != null && (!Number.isFinite(r) || r < 1 || r > 10)) {
      toast.error("Session RPE must be 1–10");
      return;
    }
    if (b != null && (!Number.isFinite(b) || b <= 0 || b > 400)) {
      toast.error("Bodyweight must be between 1 and 400 kg");
      return;
    }
    setBusy(true);
    try {
      await finishSession(
        session.id,
        { session_rpe: r, bodyweight_kg: b, notes: notes.trim() || null },
        session.exercises.filter((e) => e.sets.length === 0).map((e) => e.id),
      );
      restTimer.clear();
      invalidateTraining(qc, session.id);
      toast.success("Workout saved");
      void navigate({ to: "/history/$sessionId", params: { sessionId: session.id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't finish — nothing was lost, try again");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Finish workout</DialogTitle>
          <DialogDescription>
            {totalSets === 0
              ? "No sets logged yet. Finishing will save an empty session — you may want to discard it instead."
              : `${totalSets} sets across ${session.exercises.filter((e) => e.sets.length).length} exercises.`}
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Session RPE
            <Input
              inputMode="decimal"
              className="h-12 rounded-lg text-center text-lg text-foreground"
              placeholder="1–10"
              value={rpe}
              onChange={(e) => setRpe(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Bodyweight kg
            <Input
              inputMode="decimal"
              className="h-12 rounded-lg text-center text-lg text-foreground"
              value={bw}
              onChange={(e) => setBw(e.target.value)}
            />
          </label>
        </div>
        <Textarea
          className="rounded-xl"
          placeholder="Session notes (optional)"
          maxLength={1000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <Button variant="hero" size="xl" disabled={busy} onClick={() => void finish()}>
          {busy ? "Saving…" : "Save & finish"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
