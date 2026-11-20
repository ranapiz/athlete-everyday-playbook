import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { format, differenceInMinutes } from "date-fns";
import { History as HistoryIcon } from "lucide-react";
import { sessionsQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { EmptyState, PageHeader, Panel } from "@/components/app/Panel";

export const Route = createFileRoute("/_authenticated/history")({
  head: () =>
    pageHead("History", "Every workout session you have logged, with notes and performance."),
  loader: ({ context }) => context.queryClient.ensureQueryData(sessionsQuery()),
  component: HistoryPage,
});

function HistoryPage() {
  const { data: sessions } = useSuspenseQuery(sessionsQuery());

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="History" subtitle="Sessions, notes and records." />
      <Panel>
        {sessions.length === 0 ? (
          <EmptyState icon={<HistoryIcon />} title="No sessions logged">
            Finished workouts appear here with every set, note and personal record.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-border">
            {sessions.map((s) => (
              <li key={s.id}>
                <Link
                  to={s.ended_at ? "/history/$sessionId" : "/session/$sessionId"}
                  params={{ sessionId: s.id }}
                  className="flex items-center justify-between py-3"
                >
                  <div>
                    <p className="font-semibold">{s.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(s.started_at), "EEE d MMM yyyy · HH:mm")}
                    </p>
                  </div>
                  <span className="text-sm tabular text-muted-foreground">
                    {s.ended_at ? (
                      `${differenceInMinutes(new Date(s.ended_at), new Date(s.started_at))} min`
                    ) : (
                      <span className="font-semibold text-primary">Resume</span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
