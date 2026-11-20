import { useEffect, useState, useSyncExternalStore } from "react";
import { Timer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  adjustRest,
  parseRestState,
  restRemainingSeconds,
  startRest,
  type RestTimerState,
} from "@/lib/workout";

const KEY = "athleteos.rest-timer";
const listeners = new Set<() => void>();
let cache: { raw: string | null; value: RestTimerState | null } = { raw: null, value: null };

function read(): RestTimerState | null {
  const raw = typeof window === "undefined" ? null : window.localStorage.getItem(KEY);
  if (raw !== cache.raw) cache = { raw, value: parseRestState(raw) };
  return cache.value;
}
function write(v: RestTimerState | null) {
  if (v) window.localStorage.setItem(KEY, JSON.stringify(v));
  else window.localStorage.removeItem(KEY);
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export const restTimer = {
  start: (sessionId: string, seconds: number | null | undefined) =>
    write(startRest(sessionId, seconds, Date.now())),
  clear: () => write(null),
};

/** Bottom rest-timer bar. The end time is stored on the device, so it survives navigation and reloads. */
export function RestTimerBar({ sessionId }: { sessionId: string }) {
  const state = useSyncExternalStore(subscribe, read, () => null);
  const [now, setNow] = useState(() => Date.now());
  const active = state && state.sessionId === sessionId ? state : null;
  const remaining = restRemainingSeconds(active, now);

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [active]);

  useEffect(() => {
    if (active && remaining === 0 && now >= active.endsAt) {
      if ("vibrate" in navigator) navigator.vibrate?.([200, 100, 200]);
    }
  }, [active, remaining, now]);

  if (!active) return null;
  const done = remaining === 0;
  const pct = Math.min(100, (remaining / active.total) * 100);
  const mm = Math.floor(remaining / 60);
  const ss = String(remaining % 60).padStart(2, "0");

  return (
    <div
      role="timer"
      aria-live="polite"
      className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 px-3 md:bottom-4 md:left-60"
    >
      <div className="mx-auto max-w-3xl overflow-hidden rounded-2xl border border-border bg-surface-raised shadow-glow">
        <div className="h-1 bg-gradient-brand transition-[width]" style={{ width: `${pct}%` }} />
        <div className="flex items-center gap-2 p-2.5">
          <Timer className="ml-1 size-5 text-primary" />
          <p className="flex-1 font-display text-2xl font-bold tabular">
            {done ? "Rest done" : `${mm}:${ss}`}
          </p>
          <Button
            variant="outline"
            size="icon-lg"
            aria-label="Subtract 15 seconds"
            onClick={() => write(adjustRest(active, -15, Date.now()))}
          >
            −15
          </Button>
          <Button
            variant="outline"
            size="icon-lg"
            aria-label="Add 15 seconds"
            onClick={() => write(adjustRest(active, 15, Date.now()))}
          >
            +15
          </Button>
          <Button
            variant="ghost"
            size="icon-lg"
            aria-label={done ? "Close timer" : "Skip rest"}
            onClick={() => write(null)}
          >
            <X />
          </Button>
        </div>
      </div>
    </div>
  );
}
