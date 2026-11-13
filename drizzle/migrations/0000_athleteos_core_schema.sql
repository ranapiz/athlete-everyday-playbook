-- Shared updated_at helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Enums
CREATE TYPE public.exercise_tracking_type AS ENUM ('weighted', 'bodyweight', 'isometric', 'skill');
CREATE TYPE public.set_kind AS ENUM ('warmup', 'working', 'drop', 'failure', 'backoff');

-- PROFILES
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  unit_system text NOT NULL DEFAULT 'metric' CHECK (unit_system IN ('metric', 'imperial')),
  height_cm numeric(5,1),
  birth_year smallint,
  training_experience text CHECK (training_experience IN ('beginner', 'intermediate', 'advanced', 'elite')),
  training_age_years numeric(4,1),
  training_goals text[] NOT NULL DEFAULT '{}',
  preferred_split text,
  sessions_per_week smallint CHECK (sessions_per_week BETWEEN 1 AND 14),
  exercise_preferences text,
  training_priorities text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- EXERCISES (user_id NULL = shared library entry)
CREATE TABLE public.exercises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  name text NOT NULL,
  tracking_type public.exercise_tracking_type NOT NULL,
  equipment text NOT NULL DEFAULT 'bodyweight',
  category text,
  primary_muscles text[] NOT NULL DEFAULT '{}',
  secondary_muscles text[] NOT NULL DEFAULT '{}',
  progression_levels text[] NOT NULL DEFAULT '{}',
  instructions text,
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX exercises_user_idx ON public.exercises (user_id);
CREATE UNIQUE INDEX exercises_library_name_uniq ON public.exercises (lower(name)) WHERE user_id IS NULL;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.exercises TO authenticated;
GRANT ALL ON public.exercises TO service_role;
ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read library and own exercises" ON public.exercises FOR SELECT TO authenticated USING (user_id IS NULL OR user_id = auth.uid());
CREATE POLICY "Insert own exercises" ON public.exercises FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Update own exercises" ON public.exercises FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Delete own exercises" ON public.exercises FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE TRIGGER exercises_updated_at BEFORE UPDATE ON public.exercises FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- WORKOUT TEMPLATES (custom workouts)
CREATE TABLE public.workout_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  description text,
  position integer NOT NULL DEFAULT 0,
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX workout_templates_user_idx ON public.workout_templates (user_id, position);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workout_templates TO authenticated;
GRANT ALL ON public.workout_templates TO service_role;
ALTER TABLE public.workout_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own templates select" ON public.workout_templates FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own templates insert" ON public.workout_templates FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own templates update" ON public.workout_templates FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own templates delete" ON public.workout_templates FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE TRIGGER workout_templates_updated_at BEFORE UPDATE ON public.workout_templates FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.workout_template_exercises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  template_id uuid NOT NULL REFERENCES public.workout_templates(id) ON DELETE CASCADE,
  exercise_id uuid NOT NULL REFERENCES public.exercises(id) ON DELETE RESTRICT,
  position integer NOT NULL DEFAULT 0,
  target_sets smallint,
  target_reps text,
  target_rir numeric(3,1),
  rest_seconds integer,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX wte_template_idx ON public.workout_template_exercises (template_id, position);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workout_template_exercises TO authenticated;
GRANT ALL ON public.workout_template_exercises TO service_role;
ALTER TABLE public.workout_template_exercises ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own template exercises select" ON public.workout_template_exercises FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own template exercises insert" ON public.workout_template_exercises FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.workout_templates t WHERE t.id = template_id AND t.user_id = auth.uid()));
CREATE POLICY "Own template exercises update" ON public.workout_template_exercises FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own template exercises delete" ON public.workout_template_exercises FOR DELETE TO authenticated USING (user_id = auth.uid());

-- WORKOUT SESSIONS
CREATE TABLE public.workout_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  template_id uuid REFERENCES public.workout_templates(id) ON DELETE SET NULL,
  name text NOT NULL DEFAULT 'Workout',
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  bodyweight_kg numeric(5,2),
  session_rpe numeric(3,1) CHECK (session_rpe BETWEEN 1 AND 10),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX workout_sessions_user_started_idx ON public.workout_sessions (user_id, started_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workout_sessions TO authenticated;
GRANT ALL ON public.workout_sessions TO service_role;
ALTER TABLE public.workout_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own sessions select" ON public.workout_sessions FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own sessions insert" ON public.workout_sessions FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own sessions update" ON public.workout_sessions FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own sessions delete" ON public.workout_sessions FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE TRIGGER workout_sessions_updated_at BEFORE UPDATE ON public.workout_sessions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- EXERCISE SESSIONS (an exercise performed within a workout session)
CREATE TABLE public.exercise_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  workout_session_id uuid NOT NULL REFERENCES public.workout_sessions(id) ON DELETE CASCADE,
  exercise_id uuid NOT NULL REFERENCES public.exercises(id) ON DELETE RESTRICT,
  position integer NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX exercise_sessions_workout_idx ON public.exercise_sessions (workout_session_id, position);
CREATE INDEX exercise_sessions_user_exercise_idx ON public.exercise_sessions (user_id, exercise_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.exercise_sessions TO authenticated;
GRANT ALL ON public.exercise_sessions TO service_role;
ALTER TABLE public.exercise_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own exercise sessions select" ON public.exercise_sessions FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own exercise sessions insert" ON public.exercise_sessions FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.workout_sessions w WHERE w.id = workout_session_id AND w.user_id = auth.uid()));
CREATE POLICY "Own exercise sessions update" ON public.exercise_sessions FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own exercise sessions delete" ON public.exercise_sessions FOR DELETE TO authenticated USING (user_id = auth.uid());

-- SETS
-- external_load_kg = added load (belt, vest, bar, dumbbell); assistance_kg = band/machine assistance.
-- system_load_kg = total load moved for bodyweight-based work (bodyweight + external - assistance).
CREATE TABLE public.exercise_sets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  exercise_session_id uuid NOT NULL REFERENCES public.exercise_sessions(id) ON DELETE CASCADE,
  set_number smallint NOT NULL DEFAULT 1,
  kind public.set_kind NOT NULL DEFAULT 'working',
  reps smallint CHECK (reps >= 0),
  external_load_kg numeric(6,2),
  assistance_kg numeric(6,2) CHECK (assistance_kg >= 0),
  bodyweight_kg numeric(5,2) CHECK (bodyweight_kg > 0),
  system_load_kg numeric(6,2) GENERATED ALWAYS AS (
    CASE WHEN bodyweight_kg IS NULL THEN NULL
    ELSE bodyweight_kg + COALESCE(external_load_kg, 0) - COALESCE(assistance_kg, 0) END
  ) STORED,
  duration_seconds integer CHECK (duration_seconds >= 0),
  progression_level text,
  difficulty smallint CHECK (difficulty BETWEEN 1 AND 10),
  technique_quality smallint CHECK (technique_quality BETWEEN 1 AND 5),
  rir numeric(3,1) CHECK (rir >= 0 AND rir <= 10),
  rpe numeric(3,1) CHECK (rpe >= 1 AND rpe <= 10),
  is_completed boolean NOT NULL DEFAULT true,
  notes text,
  completed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX exercise_sets_session_idx ON public.exercise_sets (exercise_session_id, set_number);
CREATE INDEX exercise_sets_user_completed_idx ON public.exercise_sets (user_id, completed_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.exercise_sets TO authenticated;
GRANT ALL ON public.exercise_sets TO service_role;
ALTER TABLE public.exercise_sets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own sets select" ON public.exercise_sets FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own sets insert" ON public.exercise_sets FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.exercise_sessions e WHERE e.id = exercise_session_id AND e.user_id = auth.uid()));
CREATE POLICY "Own sets update" ON public.exercise_sets FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own sets delete" ON public.exercise_sets FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE TRIGGER exercise_sets_updated_at BEFORE UPDATE ON public.exercise_sets FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- DAILY READINESS CHECK-INS (1-5 scales)
CREATE TABLE public.readiness_checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  checkin_date date NOT NULL DEFAULT current_date,
  sleep_hours numeric(3,1) CHECK (sleep_hours BETWEEN 0 AND 24),
  sleep_quality smallint CHECK (sleep_quality BETWEEN 1 AND 5),
  energy smallint CHECK (energy BETWEEN 1 AND 5),
  soreness smallint CHECK (soreness BETWEEN 1 AND 5),
  stress smallint CHECK (stress BETWEEN 1 AND 5),
  motivation smallint CHECK (motivation BETWEEN 1 AND 5),
  readiness_score smallint CHECK (readiness_score BETWEEN 0 AND 100),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, checkin_date)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.readiness_checkins TO authenticated;
GRANT ALL ON public.readiness_checkins TO service_role;
ALTER TABLE public.readiness_checkins ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own checkins select" ON public.readiness_checkins FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own checkins insert" ON public.readiness_checkins FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own checkins update" ON public.readiness_checkins FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own checkins delete" ON public.readiness_checkins FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE TRIGGER readiness_checkins_updated_at BEFORE UPDATE ON public.readiness_checkins FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- BODY MEASUREMENTS
CREATE TABLE public.body_measurements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  measured_at timestamptz NOT NULL DEFAULT now(),
  bodyweight_kg numeric(5,2) CHECK (bodyweight_kg > 0),
  body_fat_pct numeric(4,1) CHECK (body_fat_pct BETWEEN 1 AND 70),
  waist_cm numeric(5,1),
  chest_cm numeric(5,1),
  arm_cm numeric(4,1),
  thigh_cm numeric(5,1),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX body_measurements_user_idx ON public.body_measurements (user_id, measured_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.body_measurements TO authenticated;
GRANT ALL ON public.body_measurements TO service_role;
ALTER TABLE public.body_measurements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own measurements select" ON public.body_measurements FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own measurements insert" ON public.body_measurements FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own measurements update" ON public.body_measurements FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own measurements delete" ON public.body_measurements FOR DELETE TO authenticated USING (user_id = auth.uid());

-- AI INSIGHTS (written only by server code from real data)
CREATE TABLE public.ai_insights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('weekly_analysis', 'recovery', 'recommendation', 'progression', 'chat_summary')),
  title text NOT NULL,
  content text NOT NULL,
  period_start date,
  period_end date,
  source_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  model text,
  dismissed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_insights_user_idx ON public.ai_insights (user_id, created_at DESC);
GRANT SELECT, UPDATE, DELETE ON public.ai_insights TO authenticated;
GRANT ALL ON public.ai_insights TO service_role;
ALTER TABLE public.ai_insights ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own insights select" ON public.ai_insights FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own insights update" ON public.ai_insights FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own insights delete" ON public.ai_insights FOR DELETE TO authenticated USING (user_id = auth.uid());

-- Shared exercise library (reference data, not training history)
INSERT INTO public.exercises (user_id, name, tracking_type, equipment, category, primary_muscles, secondary_muscles, progression_levels) VALUES
(NULL, 'Pull-up', 'bodyweight', 'bar', 'pull', '{lats,upper back}', '{biceps,forearms}', '{}'),
(NULL, 'Weighted Pull-up', 'bodyweight', 'bar', 'pull', '{lats,upper back}', '{biceps,forearms}', '{}'),
(NULL, 'Chin-up', 'bodyweight', 'bar', 'pull', '{lats,biceps}', '{upper back}', '{}'),
(NULL, 'Muscle-up', 'skill', 'bar', 'pull', '{lats,chest,triceps}', '{core}', '{}'),
(NULL, 'Ring Muscle-up', 'skill', 'rings', 'pull', '{lats,chest,triceps}', '{core}', '{}'),
(NULL, 'Ring Row', 'bodyweight', 'rings', 'pull', '{upper back}', '{biceps,rear delts}', '{}'),
(NULL, 'Dip', 'bodyweight', 'parallel bars', 'push', '{chest,triceps}', '{front delts}', '{}'),
(NULL, 'Weighted Dip', 'bodyweight', 'parallel bars', 'push', '{chest,triceps}', '{front delts}', '{}'),
(NULL, 'Ring Dip', 'bodyweight', 'rings', 'push', '{chest,triceps}', '{front delts}', '{}'),
(NULL, 'Push-up', 'bodyweight', 'floor', 'push', '{chest,triceps}', '{front delts,core}', '{}'),
(NULL, 'Pike Push-up', 'bodyweight', 'floor', 'push', '{shoulders}', '{triceps}', '{}'),
(NULL, 'Handstand Push-up', 'skill', 'wall', 'push', '{shoulders,triceps}', '{upper back}', '{wall,freestanding,deficit}'),
(NULL, 'Pistol Squat', 'bodyweight', 'floor', 'legs', '{quads,glutes}', '{core}', '{}'),
(NULL, 'Nordic Curl', 'bodyweight', 'floor', 'legs', '{hamstrings}', '{}', '{}'),
(NULL, 'Hanging Leg Raise', 'bodyweight', 'bar', 'core', '{abs,hip flexors}', '{}', '{}'),
(NULL, 'Toes-to-Bar', 'bodyweight', 'bar', 'core', '{abs,hip flexors}', '{lats}', '{}'),
(NULL, 'Front Lever', 'isometric', 'bar', 'skill', '{lats,core}', '{rear delts}', '{tuck,advanced tuck,one leg,straddle,half lay,full}'),
(NULL, 'Back Lever', 'isometric', 'rings', 'skill', '{lats,chest,biceps}', '{core}', '{tuck,advanced tuck,one leg,straddle,full}'),
(NULL, 'Planche', 'isometric', 'floor', 'skill', '{front delts,chest}', '{triceps,core}', '{frog,tuck,advanced tuck,straddle,full}'),
(NULL, 'Handstand Hold', 'isometric', 'floor', 'skill', '{shoulders}', '{core,forearms}', '{wall,chest-to-wall,freestanding}'),
(NULL, 'L-sit', 'isometric', 'parallettes', 'core', '{abs,hip flexors}', '{triceps}', '{tuck,one leg,full,v-sit}'),
(NULL, 'Hollow Body Hold', 'isometric', 'floor', 'core', '{abs}', '{}', '{tuck,straddle,full}'),
(NULL, 'Human Flag', 'isometric', 'pole', 'skill', '{obliques,lats,shoulders}', '{}', '{tuck,straddle,full}'),
(NULL, 'Back Squat', 'weighted', 'barbell', 'legs', '{quads,glutes}', '{adductors,lower back}', '{}'),
(NULL, 'Front Squat', 'weighted', 'barbell', 'legs', '{quads}', '{glutes,upper back}', '{}'),
(NULL, 'Deadlift', 'weighted', 'barbell', 'hinge', '{hamstrings,glutes,lower back}', '{upper back,forearms}', '{}'),
(NULL, 'Romanian Deadlift', 'weighted', 'barbell', 'hinge', '{hamstrings,glutes}', '{lower back}', '{}'),
(NULL, 'Bench Press', 'weighted', 'barbell', 'push', '{chest,triceps}', '{front delts}', '{}'),
(NULL, 'Overhead Press', 'weighted', 'barbell', 'push', '{shoulders,triceps}', '{upper back}', '{}'),
(NULL, 'Barbell Row', 'weighted', 'barbell', 'pull', '{upper back,lats}', '{biceps,rear delts}', '{}'),
(NULL, 'Dumbbell Bench Press', 'weighted', 'dumbbell', 'push', '{chest,triceps}', '{front delts}', '{}'),
(NULL, 'Dumbbell Lateral Raise', 'weighted', 'dumbbell', 'push', '{side delts}', '{}', '{}'),
(NULL, 'Bulgarian Split Squat', 'weighted', 'dumbbell', 'legs', '{quads,glutes}', '{adductors}', '{}'),
(NULL, 'Hip Thrust', 'weighted', 'barbell', 'hinge', '{glutes}', '{hamstrings}', '{}'),
(NULL, 'Lat Pulldown', 'weighted', 'cable', 'pull', '{lats}', '{biceps}', '{}'),
(NULL, 'Seated Cable Row', 'weighted', 'cable', 'pull', '{upper back,lats}', '{biceps}', '{}'),
(NULL, 'Leg Press', 'weighted', 'machine', 'legs', '{quads,glutes}', '{}', '{}'),
(NULL, 'Leg Curl', 'weighted', 'machine', 'legs', '{hamstrings}', '{}', '{}'),
(NULL, 'Leg Extension', 'weighted', 'machine', 'legs', '{quads}', '{}', '{}'),
(NULL, 'Cable Triceps Pushdown', 'weighted', 'cable', 'push', '{triceps}', '{}', '{}'),
(NULL, 'Biceps Curl', 'weighted', 'dumbbell', 'pull', '{biceps}', '{forearms}', '{}'),
(NULL, 'Face Pull', 'weighted', 'cable', 'pull', '{rear delts,upper back}', '{}', '{}'),
(NULL, 'Kettlebell Swing', 'weighted', 'kettlebell', 'hinge', '{glutes,hamstrings}', '{core}', '{}'),
(NULL, 'Farmer Carry', 'isometric', 'dumbbell', 'carry', '{forearms,traps}', '{core}', '{}'),
(NULL, 'Dead Hang', 'isometric', 'bar', 'grip', '{forearms}', '{lats}', '{two arm,one arm}');
