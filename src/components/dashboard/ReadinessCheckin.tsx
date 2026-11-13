import { useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { requireUserId, type ReadinessCheckin as Checkin } from "@/lib/queries";
import { readinessScore, readinessLabel } from "@/lib/training";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScalePicker } from "@/components/app/Panel";

export function ReadinessCheckinDrawer({
  open,
  onOpenChange,
  existing,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  existing: Checkin | null;
}) {
  const qc = useQueryClient();
  const [sleepHours, setSleepHours] = useState(existing?.sleep_hours?.toString() ?? "");
  const [sleepQuality, setSleepQuality] = useState<number | null>(existing?.sleep_quality ?? null);
  const [energy, setEnergy] = useState<number | null>(existing?.energy ?? null);
  const [soreness, setSoreness] = useState<number | null>(existing?.soreness ?? null);
  const [stress, setStress] = useState<number | null>(existing?.stress ?? null);
  const [motivation, setMotivation] = useState<number | null>(existing?.motivation ?? null);

  const hours = sleepHours === "" ? null : Number(sleepHours);
  const score = readinessScore({ sleepHours: hours, sleepQuality, energy, soreness, stress, motivation });

  const save = useMutation({
    mutationFn: async () => {
      const user_id = await requireUserId();
      const { error } = await supabase.from("readiness_checkins").upsert(
        {
          user_id,
          checkin_date: format(new Date(), "yyyy-MM-dd"),
          sleep_hours: hours,
          sleep_quality: sleepQuality,
          energy,
          soreness,
          stress,
          motivation,
          readiness_score: score,
        },
        { onConflict: "user_id,checkin_date" },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Check-in saved");
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      onOpenChange(false);
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="border-border bg-popover">
        <div className="mx-auto w-full max-w-md overflow-y-auto px-1" style={{ maxHeight: "75dvh" }}>
          <DrawerHeader className="text-left">
            <DrawerTitle className="font-display text-2xl">Daily check-in</DrawerTitle>
            <DrawerDescription>
              {score == null ? "Answer what you can — it takes 20 seconds." : (
                <>Readiness <span className="font-semibold text-foreground tabular">{score}</span> · {readinessLabel(score)}</>
              )}
            </DrawerDescription>
          </DrawerHeader>
          <div className="flex flex-col gap-5 px-4 pb-2">
            <div className="space-y-1.5">
              <Label htmlFor="sleep-hours">Hours slept</Label>
              <Input
                id="sleep-hours"
                type="number"
                inputMode="decimal"
                step="0.5"
                min={0}
                max={24}
                placeholder="e.g. 7.5"
                className="h-12 rounded-xl text-base"
                value={sleepHours}
                onChange={(e) => setSleepHours(e.target.value)}
              />
            </div>
            <ScalePicker label="Sleep quality" lowLabel="Poor" highLabel="Excellent" value={sleepQuality} onChange={setSleepQuality} />
            <ScalePicker label="Energy" lowLabel="Drained" highLabel="Charged" value={energy} onChange={setEnergy} />
            <ScalePicker label="Muscle soreness" lowLabel="None" highLabel="Very sore" value={soreness} onChange={setSoreness} />
            <ScalePicker label="Stress" lowLabel="Calm" highLabel="Very high" value={stress} onChange={setStress} />
            <ScalePicker label="Motivation to train" lowLabel="Low" highLabel="Fired up" value={motivation} onChange={setMotivation} />
          </div>
        </div>
        <DrawerFooter className="mx-auto w-full max-w-md pb-safe">
          <Button variant="hero" size="xl" disabled={save.isPending || score == null} onClick={() => save.mutate()}>
            {save.isPending && <Loader2 className="animate-spin" />}
            Save check-in
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
