import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Loader2, LogOut, Ruler, Target, Trash2, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { measurementsQuery, profileQuery, requireUserId, type Profile } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { ChipToggle, EmptyState, PageHeader, Panel } from "@/components/app/Panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => pageHead("Profile", "Bodyweight, measurements, experience, goals and training preferences."),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(profileQuery()),
      context.queryClient.ensureQueryData(measurementsQuery()),
    ]),
  component: ProfilePage,
});

const EXPERIENCE = ["beginner", "intermediate", "advanced", "elite"] as const;
const GOALS = ["Strength", "Hypertrophy", "Calisthenics skills", "Endurance", "Power", "Body composition", "Mobility"];
const PRIORITIES = ["Weighted pull", "Weighted push", "Front lever", "Planche", "Handstand", "Muscle-up", "Legs", "Conditioning"];
const SPLITS = ["Full body", "Upper / Lower", "Push / Pull / Legs", "Skill + strength hybrid", "Custom"];

function numOrNull(v: string) {
  if (v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function ProfilePage() {
  const { data: profile } = useSuspenseQuery(profileQuery());
  const navigate = useNavigate();
  const qc = useQueryClient();

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Profile" subtitle="The coach uses this to personalise recommendations." />
      <MeasurementsPanel />
      <ProfileForm profile={profile} />
      <Button
        variant="surface"
        size="xl"
        onClick={async () => {
          await qc.cancelQueries();
          qc.clear();
          await supabase.auth.signOut();
          navigate({ to: "/auth", replace: true });
        }}
      >
        <LogOut /> Sign out
      </Button>
    </div>
  );
}

function ProfileForm({ profile }: { profile: Profile | null }) {
  const qc = useQueryClient();
  const [displayName, setDisplayName] = useState(profile?.display_name ?? "");
  const [height, setHeight] = useState(profile?.height_cm?.toString() ?? "");
  const [birthYear, setBirthYear] = useState(profile?.birth_year?.toString() ?? "");
  const [experience, setExperience] = useState<string | null>(profile?.training_experience ?? null);
  const [trainingAge, setTrainingAge] = useState(profile?.training_age_years?.toString() ?? "");
  const [goals, setGoals] = useState<string[]>(profile?.training_goals ?? []);
  const [priorities, setPriorities] = useState<string[]>(profile?.training_priorities ?? []);
  const [split, setSplit] = useState<string | null>(profile?.preferred_split ?? null);
  const [perWeek, setPerWeek] = useState(profile?.sessions_per_week?.toString() ?? "");
  const [prefs, setPrefs] = useState(profile?.exercise_preferences ?? "");

  const toggle = (list: string[], set: (v: string[]) => void, v: string) =>
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const save = useMutation({
    mutationFn: async () => {
      const id = await requireUserId();
      const { error } = await supabase.from("profiles").upsert({
        id,
        display_name: displayName.trim() || null,
        height_cm: numOrNull(height),
        birth_year: numOrNull(birthYear),
        training_experience: experience,
        training_age_years: numOrNull(trainingAge),
        training_goals: goals,
        training_priorities: priorities,
        preferred_split: split,
        sessions_per_week: numOrNull(perWeek),
        exercise_preferences: prefs.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Profile saved");
      qc.invalidateQueries({ queryKey: ["profile"] });
    },
    onError: (e) => toast.error(e.message),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    save.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Panel title="About you" icon={<UserRound className="size-4" />}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Name" className="col-span-2">
            <Input className="h-12 rounded-xl text-base" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </Field>
          <Field label="Height (cm)">
            <Input className="h-12 rounded-xl text-base" inputMode="decimal" type="number" step="0.5" value={height} onChange={(e) => setHeight(e.target.value)} />
          </Field>
          <Field label="Birth year">
            <Input className="h-12 rounded-xl text-base" inputMode="numeric" type="number" value={birthYear} onChange={(e) => setBirthYear(e.target.value)} />
          </Field>
        </div>
      </Panel>

      <Panel title="Training" icon={<Target className="size-4" />}>
        <div className="flex flex-col gap-5">
          <div>
            <p className="mb-2 text-sm font-semibold">Experience</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {EXPERIENCE.map((x) => (
                <button
                  key={x}
                  type="button"
                  onClick={() => setExperience(x)}
                  aria-pressed={experience === x}
                  className={cn(
                    "h-12 rounded-xl border text-sm font-semibold capitalize",
                    experience === x ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface-raised",
                  )}
                >
                  {x}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Years training">
              <Input className="h-12 rounded-xl text-base" inputMode="decimal" type="number" step="0.5" value={trainingAge} onChange={(e) => setTrainingAge(e.target.value)} />
            </Field>
            <Field label="Sessions / week target">
              <Input className="h-12 rounded-xl text-base" inputMode="numeric" type="number" min={1} max={14} value={perWeek} onChange={(e) => setPerWeek(e.target.value)} />
            </Field>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold">Goals</p>
            <div className="flex flex-wrap gap-2">
              {GOALS.map((g) => (
                <ChipToggle key={g} selected={goals.includes(g)} onClick={() => toggle(goals, setGoals, g)}>{g}</ChipToggle>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold">Priorities</p>
            <div className="flex flex-wrap gap-2">
              {PRIORITIES.map((g) => (
                <ChipToggle key={g} selected={priorities.includes(g)} onClick={() => toggle(priorities, setPriorities, g)}>{g}</ChipToggle>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold">Preferred split</p>
            <div className="flex flex-wrap gap-2">
              {SPLITS.map((s) => (
                <ChipToggle key={s} selected={split === s} onClick={() => setSplit(split === s ? null : s)}>{s}</ChipToggle>
              ))}
            </div>
          </div>
          <Field label="Exercise preferences & limitations">
            <Textarea
              rows={3}
              className="rounded-xl text-base"
              placeholder="Favourite movements, equipment you have, injuries to work around…"
              value={prefs}
              onChange={(e) => setPrefs(e.target.value)}
            />
          </Field>
        </div>
      </Panel>

      <Button type="submit" variant="hero" size="xl" disabled={save.isPending}>
        {save.isPending && <Loader2 className="animate-spin" />}
        Save profile
      </Button>
    </form>
  );
}

function MeasurementsPanel() {
  const { data: rows } = useSuspenseQuery(measurementsQuery());
  const qc = useQueryClient();
  const [bw, setBw] = useState("");
  const [bf, setBf] = useState("");
  const [waist, setWaist] = useState("");
  const [chest, setChest] = useState("");
  const [arm, setArm] = useState("");
  const [thigh, setThigh] = useState("");
  const [more, setMore] = useState(false);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["measurements"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const add = useMutation({
    mutationFn: async () => {
      const user_id = await requireUserId();
      const payload = {
        user_id,
        bodyweight_kg: numOrNull(bw),
        body_fat_pct: numOrNull(bf),
        waist_cm: numOrNull(waist),
        chest_cm: numOrNull(chest),
        arm_cm: numOrNull(arm),
        thigh_cm: numOrNull(thigh),
      };
      const { error } = await supabase.from("body_measurements").insert(payload);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Measurement saved");
      setBw(""); setBf(""); setWaist(""); setChest(""); setArm(""); setThigh("");
      invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("body_measurements").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
    onError: (e) => toast.error(e.message),
  });

  const hasAny = [bw, bf, waist, chest, arm, thigh].some((v) => v.trim() !== "");

  return (
    <Panel title="Body" icon={<Ruler className="size-4" />}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (hasAny) add.mutate();
        }}
        className="flex flex-col gap-3"
      >
        <div className="flex gap-2">
          <Input
            aria-label="Bodyweight (kg)"
            placeholder="Bodyweight (kg)"
            className="h-14 flex-1 rounded-xl text-lg tabular"
            inputMode="decimal"
            type="number"
            step="0.1"
            value={bw}
            onChange={(e) => setBw(e.target.value)}
          />
          <Button type="submit" variant="hero" size="xl" disabled={!hasAny || add.isPending}>
            {add.isPending ? <Loader2 className="animate-spin" /> : "Log"}
          </Button>
        </div>
        {more ? (
          <div className="grid grid-cols-2 gap-2">
            <Input placeholder="Body fat %" aria-label="Body fat %" className="h-12 rounded-xl" inputMode="decimal" type="number" step="0.1" value={bf} onChange={(e) => setBf(e.target.value)} />
            <Input placeholder="Waist (cm)" aria-label="Waist (cm)" className="h-12 rounded-xl" inputMode="decimal" type="number" step="0.1" value={waist} onChange={(e) => setWaist(e.target.value)} />
            <Input placeholder="Chest (cm)" aria-label="Chest (cm)" className="h-12 rounded-xl" inputMode="decimal" type="number" step="0.1" value={chest} onChange={(e) => setChest(e.target.value)} />
            <Input placeholder="Arm (cm)" aria-label="Arm (cm)" className="h-12 rounded-xl" inputMode="decimal" type="number" step="0.1" value={arm} onChange={(e) => setArm(e.target.value)} />
            <Input placeholder="Thigh (cm)" aria-label="Thigh (cm)" className="h-12 rounded-xl" inputMode="decimal" type="number" step="0.1" value={thigh} onChange={(e) => setThigh(e.target.value)} />
          </div>
        ) : (
          <button type="button" className="self-start text-sm font-semibold text-primary" onClick={() => setMore(true)}>
            + Add body fat and measurements
          </button>
        )}
      </form>

      <div className="mt-4">
        {rows.length === 0 ? (
          <EmptyState compact title="No measurements yet">Log your bodyweight to start tracking trends.</EmptyState>
        ) : (
          <ul className="divide-y divide-border">
            {rows.slice(0, 8).map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="font-semibold tabular">
                    {m.bodyweight_kg != null ? `${Number(m.bodyweight_kg)} kg` : "—"}
                    {m.body_fat_pct != null && <span className="ml-2 text-sm font-normal text-muted-foreground">{Number(m.body_fat_pct)}% bf</span>}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {format(new Date(m.measured_at), "EEE d MMM yyyy")}
                    {[m.waist_cm && `waist ${m.waist_cm}`, m.chest_cm && `chest ${m.chest_cm}`, m.arm_cm && `arm ${m.arm_cm}`, m.thigh_cm && `thigh ${m.thigh_cm}`]
                      .filter(Boolean)
                      .map((t) => ` · ${t}`)
                      .join("")}
                  </p>
                </div>
                <Button variant="ghost" size="icon-lg" aria-label="Delete measurement" onClick={() => remove.mutate(m.id)}>
                  <Trash2 className="text-muted-foreground" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label className="text-sm font-semibold">{label}</Label>
      {children}
    </div>
  );
}
