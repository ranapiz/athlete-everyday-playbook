import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { Exercise } from "@/lib/queries";

export function ExercisePicker({
  open,
  onOpenChange,
  exercises,
  excludeIds = [],
  onSelect,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  exercises: Exercise[];
  excludeIds?: string[];
  onSelect: (e: Exercise) => void;
}) {
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return exercises.filter(
      (e) =>
        !excludeIds.includes(e.id) &&
        (!t || e.name.toLowerCase().includes(t) || e.primary_muscles.some((m) => m.includes(t))),
    );
  }, [exercises, excludeIds, q]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85dvh] flex-col gap-3 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add exercise</DialogTitle>
          <DialogDescription>Pick from the library.</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            placeholder="Search exercises or muscles"
            className="h-12 rounded-xl pl-11 text-base"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <ul className="-mx-2 min-h-0 flex-1 overflow-y-auto">
          {list.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => {
                  onSelect(e);
                  onOpenChange(false);
                  setQ("");
                }}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3 text-left hover:bg-accent"
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{e.name}</span>
                  <span className="block truncate text-xs capitalize text-muted-foreground">
                    {e.primary_muscles.join(", ")}
                  </span>
                </span>
                <span className="shrink-0 text-[11px] font-semibold capitalize text-muted-foreground">
                  {e.tracking_type}
                </span>
              </button>
            </li>
          ))}
          {list.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">No matches.</li>
          )}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
