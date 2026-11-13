import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { format, formatDistanceToNowStrict, isToday, parseISO, isSameDay } from "date-fns";
import {
  Activity,
  BrainCircuit,
  CalendarDays,
  ChevronRight,
  Dumbbell,
  HeartPulse,
  Scale,
  Trophy,
} from "lucide-react";
import { dashboardQuery, prSetsQuery, profileQuery } from "@/lib/queries";
import {
  detectPersonalRecords,
  formatPRValue,
  readinessLabel,
  sessionsInWeek,
  trainedOnDay,
  weekDays,
} from "@/lib/training";
import { pageHead } from "@/lib/seo";
import { EmptyState, Panel, Stat } from "@/components/app/Panel";
import { Button } from "@/components/ui/button";
import { ReadinessCheckinDrawer } from "@/components/dashboard/ReadinessCheckin";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => pageHead("Dashboard", "Your weekly training overview, readiness, bodyweight and personal records."),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(dashboardQuery()),
      context.queryClient.ensureQueryData(profileQuery()),
      context.queryClient.ensureQueryData(prSetsQuery()),
    ]),
  component: Dashboard,
});

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

function Dashboard() {
  const { data } = useSuspenseQuery(dashboardQuery());
  const { data: profile } = useSuspenseQuery(profileQuery());
  const { data: prSets } = useSuspenseQuery(prSetsQuery());
  const [checkinOpen, setCheckinOpen] = useState(false);

  const firstName = profile?.display_name?.split(" ")[0];
  const days = weekDays();
  const thisWeek = sessionsInWeek(data.sessions);
  const target = profile?.sessions_per_week ?? null;
  const todayCheckin = data.checkins.find((c) => isToday(parseISO(c.checkin_date))) ?? null;
  const latestCheckin = data.checkins[0] ?? null;
  const [bw, prevBw] = data.bodyweights;
  const bwDelta = bw && prevBw ? Math.round((Number(bw.bodyweight_kg) - Number(prevBw.bodyweight_kg)) * 10) / 10 : null;
  const prs = detectPersonalRecords(prSets).slice(0, 4);
  const lastSession = data.sessions[0];

  return (
    <div className="flex flex-col gap-4">
      <div className="mb-1">
        <p className="text-sm text-muted-foreground">{format(new Date(), "EEEE d MMMM")}</p>
        <h1 className="mt-0.5 text-3xl font-bold md:text-4xl">
          {greeting()}
          {firstName ? `, ${firstName}` : ""}
        </h1>
      </div>

      {/* Readiness */}
      <section className="panel bg-glow relative overflow-hidden p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <HeartPulse className="size-4 text-primary" /> Readiness today
            </p>
            {todayCheckin?.readiness_score != null ? (
              <div className="mt-2 flex items-baseline gap-3">
                <span className="font-display text-5xl font-bold tabular">{todayCheckin.readiness_score}</span>
                <span className="text-lg font-semibold text-gradient-brand">{readinessLabel(todayCheckin.readiness_score)}</span>
              </div>
            ) : (
              <p className="mt-2 max-w-[16rem] text-sm text-muted-foreground">
                {latestCheckin
                  ? `Last check-in ${formatDistanceToNowStrict(parseISO(latestCheckin.checkin_date), { addSuffix: true })}.`
                  : "No check-ins yet."}{" "}
                Log sleep, energy and soreness to track recovery.
              </p>
            )}
          </div>
          <ReadinessRing score={todayCheckin?.readiness_score ?? null} />
        </div>
        <Button
          variant={todayCheckin ? "surface" : "hero"}
          size="xl"
          className="mt-4 w-full"
          onClick={() => setCheckinOpen(true)}
        >
          {todayCheckin ? "Update check-in" : "Check in now"}
        </Button>
        {checkinOpen && (
          <ReadinessCheckinDrawer open={checkinOpen} onOpenChange={setCheckinOpen} existing={todayCheckin} />
        )}
      </section>

      {/* Week */}
      <Panel title="This week" icon={<CalendarDays className="size-4" />}>
        <div className="flex items-end justify-between">
          <Stat
            label="Sessions"
            value={thisWeek.length}
            unit={target ? `/ ${target}` : undefined}
            hint={target ? undefined : <Link to="/profile" className="text-primary">Set a weekly target</Link>}
          />
          <p className="text-right text-xs text-muted-foreground">
            {lastSession ? <>Last session<br /><span className="text-foreground">{formatDistanceToNowStrict(new Date(lastSession.started_at), { addSuffix: true })}</span></> : "No sessions logged yet"}
          </p>
        </div>
        <div className="mt-4 grid grid-cols-7 gap-1.5">
          {days.map((d) => {
            const trained = trainedOnDay(data.sessions, d);
            const today = isSameDay(d, new Date());
            return (
              <div key={d.toISOString()} className="flex flex-col items-center gap-1.5">
                <span className={cn("text-[11px] font-medium", today ? "text-foreground" : "text-muted-foreground")}>
                  {format(d, "EEEEE")}
                </span>
                <span
                  className={cn(
                    "flex h-10 w-full items-center justify-center rounded-lg border text-xs font-semibold tabular",
                    trained ? "border-transparent bg-gradient-brand text-primary-foreground" : "border-border bg-surface-raised text-muted-foreground",
                    today && !trained && "border-primary/60",
                  )}
                >
                  {format(d, "d")}
                </span>
              </div>
            );
          })}
        </div>
      </Panel>

      <div className="grid grid-cols-2 gap-4">
        <Panel title="Bodyweight" icon={<Scale className="size-4" />}>
          {bw ? (
            <Stat
              label={format(new Date(bw.measured_at), "d MMM")}
              value={Number(bw.bodyweight_kg)}
              unit="kg"
              hint={bwDelta != null ? `${bwDelta > 0 ? "+" : ""}${bwDelta} kg vs previous` : "First entry"}
            />
          ) : (
            <div>
              <p className="text-sm text-muted-foreground">Not logged yet</p>
              <Link to="/profile" className="mt-2 inline-flex text-sm font-semibold text-primary">Log bodyweight</Link>
            </div>
          )}
        </Panel>
        <Panel title="8 weeks" icon={<Activity className="size-4" />}>
          <Stat
            label="Sessions"
            value={data.sessions.length}
            hint={data.sessions.length ? `${Math.round((data.sessions.length / 8) * 10) / 10} / week avg` : "Nothing logged yet"}
          />
        </Panel>
      </div>

      <Panel title="Up next" icon={<Dumbbell className="size-4" />}>
        {data.nextTemplate ? (
          <Link to="/workouts" className="flex items-center justify-between rounded-xl border border-border bg-surface-raised p-4">
            <div>
              <p className="font-semibold">{data.nextTemplate.name}</p>
              {data.nextTemplate.description && <p className="text-sm text-muted-foreground">{data.nextTemplate.description}</p>}
            </div>
            <ChevronRight className="size-5 text-muted-foreground" />
          </Link>
        ) : (
          <EmptyState
            compact
            title="No workout planned"
            icon={<Dumbbell />}
            action={
              <Button asChild variant="hero" size="xl">
                <Link to="/workouts">Create your first workout</Link>
              </Button>
            }
          >
            Create your first workout to see it here.
          </EmptyState>
        )}
      </Panel>

      <Panel title="Recent PRs" icon={<Trophy className="size-4" />}>
        {prs.length ? (
          <ul className="divide-y divide-border">
            {prs.map((pr) => (
              <li key={pr.setId} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                <div>
                  <p className="font-semibold">{pr.exerciseName}</p>
                  <p className="text-xs text-muted-foreground">
                    {pr.progressionLevel ? `${pr.progressionLevel} · ` : ""}
                    {format(new Date(pr.achievedAt), "d MMM")}
                  </p>
                </div>
                <span className="font-display font-bold tabular text-primary">{formatPRValue(pr)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState compact title="No records yet" icon={<Trophy />}>
            Beat a previous best on any exercise and it shows up here.
          </EmptyState>
        )}
      </Panel>

      <Panel title="Coach insights" icon={<BrainCircuit className="size-4" />}>
        {data.insights.length ? (
          <ul className="flex flex-col gap-3">
            {data.insights.map((i) => (
              <li key={i.id} className="rounded-xl border border-border bg-surface-raised p-4">
                <p className="font-semibold">{i.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{i.content}</p>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState compact title="No insights yet" icon={<BrainCircuit />}>
            Insights are generated only from your logged sessions and check-ins — log a week of training to unlock them.
          </EmptyState>
        )}
      </Panel>
    </div>
  );
}

function ReadinessRing({ score }: { score: number | null }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const pct = score == null ? 0 : score / 100;
  return (
    <svg width="76" height="76" viewBox="0 0 76 76" className="shrink-0 -rotate-90" aria-hidden="true">
      <defs>
        <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--primary)" />
          <stop offset="100%" stopColor="var(--violet)" />
        </linearGradient>
      </defs>
      <circle cx="38" cy="38" r={r} fill="none" stroke="var(--surface-raised)" strokeWidth="8" />
      <circle
        cx="38"
        cy="38"
        r={r}
        fill="none"
        stroke="url(#ring)"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
      />
    </svg>
  );
}
