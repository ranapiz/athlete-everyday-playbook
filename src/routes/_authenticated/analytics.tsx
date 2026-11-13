import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { format, startOfWeek, subWeeks, addWeeks } from "date-fns";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { BarChart3, Scale, TrendingUp } from "lucide-react";
import { measurementsQuery, sessionsQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { EmptyState, PageHeader, Panel } from "@/components/app/Panel";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => pageHead("Analytics", "Strength progression, training volume, frequency and bodyweight trends."),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(sessionsQuery()),
      context.queryClient.ensureQueryData(measurementsQuery()),
    ]),
  component: AnalyticsPage,
});

const bwConfig = { kg: { label: "Bodyweight", color: "var(--chart-1)" } } satisfies ChartConfig;
const freqConfig = { sessions: { label: "Sessions", color: "var(--chart-2)" } } satisfies ChartConfig;

function AnalyticsPage() {
  const { data: sessions } = useSuspenseQuery(sessionsQuery());
  const { data: measurements } = useSuspenseQuery(measurementsQuery());

  const bw = measurements
    .filter((m) => m.bodyweight_kg != null)
    .map((m) => ({ date: m.measured_at, kg: Number(m.bodyweight_kg) }))
    .reverse();

  const start = startOfWeek(subWeeks(new Date(), 11), { weekStartsOn: 1 });
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const ws = addWeeks(start, i);
    const we = addWeeks(ws, 1);
    return {
      week: format(ws, "d MMM"),
      sessions: sessions.filter((s) => {
        const d = new Date(s.started_at);
        return d >= ws && d < we;
      }).length,
    };
  });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Analytics" subtitle="Trends from your logged data only." />

      <Panel title="Bodyweight trend" icon={<Scale className="size-4" />}>
        {bw.length >= 2 ? (
          <ChartContainer config={bwConfig} className="aspect-auto h-52 w-full">
            <AreaChart data={bw} margin={{ left: -16, right: 8, top: 8 }}>
              <defs>
                <linearGradient id="bwFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-kg)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="var(--color-kg)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="date" tickLine={false} axisLine={false} tickFormatter={(d) => format(new Date(d), "d MMM")} minTickGap={24} />
              <YAxis domain={["dataMin - 1", "dataMax + 1"]} tickLine={false} axisLine={false} width={44} />
              <ChartTooltip content={<ChartTooltipContent labelFormatter={(_, p) => format(new Date(p[0]?.payload.date), "d MMM yyyy")} />} />
              <Area dataKey="kg" type="monotone" stroke="var(--color-kg)" strokeWidth={2} fill="url(#bwFill)" />
            </AreaChart>
          </ChartContainer>
        ) : (
          <EmptyState compact icon={<Scale />} title="Not enough data">
            Log bodyweight on at least two days to see a trend.
          </EmptyState>
        )}
      </Panel>

      <Panel title="Training frequency · 12 weeks" icon={<BarChart3 className="size-4" />}>
        {sessions.length ? (
          <ChartContainer config={freqConfig} className="aspect-auto h-48 w-full">
            <BarChart data={weeks} margin={{ left: -24, right: 4, top: 8 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="week" tickLine={false} axisLine={false} minTickGap={12} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={36} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="sessions" fill="var(--color-sessions)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ChartContainer>
        ) : (
          <EmptyState compact icon={<BarChart3 />} title="No sessions yet">
            Weekly frequency appears once you log workouts.
          </EmptyState>
        )}
      </Panel>

      <Panel title="Strength & volume" icon={<TrendingUp className="size-4" />}>
        <EmptyState compact icon={<TrendingUp />} title="Waiting for logged sets">
          Exercise progression, weekly volume and muscle-group volume will chart here from your sets.
        </EmptyState>
      </Panel>
    </div>
  );
}
