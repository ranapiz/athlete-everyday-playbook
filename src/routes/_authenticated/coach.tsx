import { createFileRoute, Link } from "@tanstack/react-router";
import { BrainCircuit, ClipboardCheck, Dumbbell, HeartPulse } from "lucide-react";
import { pageHead } from "@/lib/seo";
import { PageHeader, Panel } from "@/components/app/Panel";

export const Route = createFileRoute("/_authenticated/coach")({
  head: () => pageHead("AI Coach", "A training assistant that analyses your real sessions, recovery and progression."),
  component: CoachPage,
});

const STEPS = [
  { icon: ClipboardCheck, title: "Complete your profile", body: "Goals, experience and priorities shape every recommendation.", to: "/profile" as const },
  { icon: HeartPulse, title: "Check in daily", body: "Sleep, energy and soreness drive fatigue and recovery insights.", to: "/dashboard" as const },
  { icon: Dumbbell, title: "Log your sessions", body: "Sets, load, RIR and holds power progression analysis.", to: "/workouts" as const },
];

function CoachPage() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="AI Coach" subtitle="Grounded in your data — never invented." />
      <section className="panel bg-glow p-6 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-gradient-brand text-primary-foreground shadow-glow">
          <BrainCircuit className="size-7" />
        </div>
        <h2 className="mt-4 text-xl font-bold">Your coach is getting ready</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
          Weekly analysis, fatigue insights and progression suggestions will be generated only from what you log. Chat
          arrives once there's training data to reason about.
        </p>
      </section>
      <Panel title="What the coach needs">
        <ul className="flex flex-col gap-2">
          {STEPS.map((s) => (
            <li key={s.title}>
              <Link to={s.to} className="flex items-start gap-3 rounded-xl border border-border bg-surface-raised p-4">
                <s.icon className="mt-0.5 size-5 shrink-0 text-primary" />
                <div>
                  <p className="font-semibold">{s.title}</p>
                  <p className="text-sm text-muted-foreground">{s.body}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
