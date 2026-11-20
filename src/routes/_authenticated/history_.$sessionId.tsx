import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { differenceInMinutes, format } from "date-fns";
import { ArrowLeft, Play } from "lucide-react";
import { sessionDetailQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { EmptyState, PageHeader, Panel, Stat } from "@/components/app/Panel";
import { Button } from "@/components/ui/button";
import { formatSet, SET_KIND_LABEL, type SetKind, type SetPayload } from "@/lib/workout";

export const Route = createFileRoute("/_authenticated/history_/$sessionId")({
  head: () => pageHead("Session summary", "Every set, note and detail from a logged workout."),
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(sessionDetailQuery(params.sessionId)),
  component: SessionSummary,
  errorComponent: ({ error }) => (
    <p role="alert">{error instanceof Error ? error.message : "Error"}</p>
  ),
  notFoundComponent: () => <p>Session not found</p>,
});

function SessionSummary() {
  const { sessionId } = Route.useParams();
  const { data: s } = useSuspenseQuery(sessionDetailQuery(sessionId));
  if (!s)
    return (
      <EmptyState
        title="Session not found"
        action={
          <Button asChild>
            <Link to="/history">Back to history</Link>
          </Button>
        }
      />
    );
  const sets = s.exercises.reduce((n, e) => n + e.sets.length, 0);
  const minutes = s.ended_at
    ? differenceInMinutes(new Date(s.ended_at), new Date(s.started_at))
    : null;

  return (
    <div className="flex flex-col gap-4">
      <Link to="/history" className="inline-flex items-center gap-1 text-sm text-muted-foreground">
        <ArrowLeft className="size-4" /> History
      </Link>
      <PageHeader
        title={s.name}
        subtitle={format(new Date(s.started_at), "EEEE d MMM yyyy · HH:mm")}
        action={
          !s.ended_at ? (
            <Button asChild variant="hero" size="lg" className="h-12 rounded-xl">
              <Link to="/session/$sessionId" params={{ sessionId }}>
                <Play /> Resume
              </Link>
            </Button>
          ) : undefined
        }
      />
      <Panel>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat
            label="Duration"
            value={minutes ?? "—"}
            unit={minutes != null ? "min" : undefined}
            hint={s.ended_at ? undefined : "In progress"}
          />
          <Stat label="Sets" value={sets} />
          <Stat label="Session RPE" value={s.session_rpe ?? "—"} />
          <Stat
            label="Bodyweight"
            value={s.bodyweight_kg ?? "—"}
            unit={s.bodyweight_kg ? "kg" : undefined}
          />
        </div>
        {s.notes && (
          <p className="mt-4 whitespace-pre-wrap text-sm text-muted-foreground">{s.notes}</p>
        )}
      </Panel>
      {s.exercises.length === 0 && (
        <Panel>
          <EmptyState compact title="No sets logged" />
        </Panel>
      )}
      {s.exercises.map((e) => (
        <Panel key={e.id} title={e.exercise.name}>
          <ol className="divide-y divide-border">
            {e.sets.map((set) => (
              <li key={set.id} className="flex gap-3 py-2">
                <span className="w-5 shrink-0 font-bold tabular text-muted-foreground">
                  {set.set_number}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold tabular">
                    {formatSet(e.exercise.tracking_type, set as Partial<SetPayload>) || "—"}
                  </p>
                  {(set.kind !== "working" || set.notes || set.system_load_kg != null) && (
                    <p className="text-xs text-muted-foreground">
                      {[
                        set.kind !== "working" && SET_KIND_LABEL[set.kind as SetKind],
                        set.system_load_kg != null && `system ${set.system_load_kg} kg`,
                        set.notes,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>
              </li>
            ))}
            {e.sets.length === 0 && (
              <li className="py-2 text-sm text-muted-foreground">No sets.</li>
            )}
          </ol>
        </Panel>
      ))}
    </div>
  );
}
