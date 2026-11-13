import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  LayoutDashboard,
  Dumbbell,
  History,
  ChartLine,
  BrainCircuit,
  UserRound,
  type LucideIcon,
} from "lucide-react";

type NavItem = { to: "/dashboard" | "/workouts" | "/history" | "/analytics" | "/coach" | "/profile"; label: string; icon: LucideIcon };

const NAV: NavItem[] = [
  { to: "/dashboard", label: "Home", icon: LayoutDashboard },
  { to: "/workouts", label: "Workouts", icon: Dumbbell },
  { to: "/history", label: "History", icon: History },
  { to: "/analytics", label: "Analytics", icon: ChartLine },
  { to: "/coach", label: "Coach", icon: BrainCircuit },
];

const PROFILE: NavItem = { to: "/profile", label: "Profile", icon: UserRound };

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-background">
      {/* Desktop rail */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-border bg-surface/60 px-4 py-6 backdrop-blur md:flex">
        <Brand />
        <nav className="mt-10 flex flex-col gap-1">
          {[...NAV, PROFILE].map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              activeProps={{ className: "bg-accent text-foreground" }}
            >
              <item.icon className="size-5" />
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>

      {/* Mobile header */}
      <header className="pt-safe sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-xl md:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Brand />
          <Link
            to="/profile"
            aria-label="Profile"
            className="flex size-10 items-center justify-center rounded-full border border-border bg-surface-raised text-muted-foreground"
            activeProps={{ className: "text-primary border-primary/40" }}
          >
            <UserRound className="size-5" />
          </Link>
        </div>
      </header>

      <main className="pb-safe-nav md:pl-60 md:pb-12">
        <div className="mx-auto w-full max-w-3xl px-4 pt-5 md:px-8 md:pt-10">{children}</div>
      </main>

      {/* Mobile bottom nav */}
      <nav
        aria-label="Main"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/90 backdrop-blur-xl md:hidden"
      >
        <ul className="grid grid-cols-5">
          {NAV.map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                className="group relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold text-muted-foreground"
                activeProps={{ className: "text-foreground", "data-active": "true" } as never}
              >
                <span className="absolute top-0 h-0.5 w-8 rounded-full bg-gradient-brand opacity-0 group-data-[active=true]:opacity-100" />
                <item.icon className="size-6 group-data-[active=true]:text-primary" />
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

function Brand() {
  return (
    <Link to="/dashboard" className="flex items-center gap-2.5">
      <img src="/icons/icon-192.png" alt="" width={32} height={32} className="size-8 rounded-lg" />
      <span className="font-display text-lg font-bold">
        Athlete<span className="text-gradient-brand">OS</span>
      </span>
    </Link>
  );
}
