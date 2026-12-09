export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ai_insights: {
        Row: {
          content: string
          created_at: string
          dismissed_at: string | null
          id: string
          kind: string
          model: string | null
          period_end: string | null
          period_start: string | null
          source_summary: NonNullable<Json>
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          dismissed_at?: string | null
          id?: string
          kind: string
          model?: string | null
          period_end?: string | null
          period_start?: string | null
          source_summary?: NonNullable<Json>
          title: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          dismissed_at?: string | null
          id?: string
          kind?: string
          model?: string | null
          period_end?: string | null
          period_start?: string | null
          source_summary?: NonNullable<Json>
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      body_measurements: {
        Row: {
          arm_cm: number | null
          body_fat_pct: number | null
          bodyweight_kg: number | null
          chest_cm: number | null
          created_at: string
          id: string
          measured_at: string
          notes: string | null
          thigh_cm: number | null
          user_id: string
          waist_cm: number | null
        }
        ComputedFields: never
        Insert: {
          arm_cm?: number | null
          body_fat_pct?: number | null
          bodyweight_kg?: number | null
          chest_cm?: number | null
          created_at?: string
          id?: string
          measured_at?: string
          notes?: string | null
          thigh_cm?: number | null
          user_id: string
          waist_cm?: number | null
        }
        Update: {
          arm_cm?: number | null
          body_fat_pct?: number | null
          bodyweight_kg?: number | null
          chest_cm?: number | null
          created_at?: string
          id?: string
          measured_at?: string
          notes?: string | null
          thigh_cm?: number | null
          user_id?: string
          waist_cm?: number | null
        }
        Relationships: []
      }
      exercise_sessions: {
        Row: {
          created_at: string
          exercise_id: string
          id: string
          notes: string | null
          position: number
          user_id: string
          workout_session_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exercise_id: string
          id?: string
          notes?: string | null
          position?: number
          user_id: string
          workout_session_id: string
        }
        Update: {
          created_at?: string
          exercise_id?: string
          id?: string
          notes?: string | null
          position?: number
          user_id?: string
          workout_session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercise_sessions_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_sessions_workout_session_id_fkey"
            columns: ["workout_session_id"]
            isOneToOne: false
            referencedRelation: "workout_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      exercise_sets: {
        Row: {
          assistance_kg: number | null
          bodyweight_kg: number | null
          completed_at: string
          created_at: string
          difficulty: number | null
          duration_seconds: number | null
          exercise_session_id: string
          external_load_kg: number | null
          id: string
          is_completed: boolean
          kind: Database["public"]["Enums"]["set_kind"]
          notes: string | null
          progression_level: string | null
          reps: number | null
          rir: number | null
          rpe: number | null
          set_number: number
          system_load_kg: number | null
          technique_quality: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assistance_kg?: number | null
          bodyweight_kg?: number | null
          completed_at?: string
          created_at?: string
          difficulty?: number | null
          duration_seconds?: number | null
          exercise_session_id: string
          external_load_kg?: number | null
          id?: string
          is_completed?: boolean
          kind?: Database["public"]["Enums"]["set_kind"]
          notes?: string | null
          progression_level?: string | null
          reps?: number | null
          rir?: number | null
          rpe?: number | null
          set_number?: number
          system_load_kg?: never
          technique_quality?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          assistance_kg?: number | null
          bodyweight_kg?: number | null
          completed_at?: string
          created_at?: string
          difficulty?: number | null
          duration_seconds?: number | null
          exercise_session_id?: string
          external_load_kg?: number | null
          id?: string
          is_completed?: boolean
          kind?: Database["public"]["Enums"]["set_kind"]
          notes?: string | null
          progression_level?: string | null
          reps?: number | null
          rir?: number | null
          rpe?: number | null
          set_number?: number
          system_load_kg?: never
          technique_quality?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercise_sets_exercise_session_id_fkey"
            columns: ["exercise_session_id"]
            isOneToOne: false
            referencedRelation: "exercise_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      exercises: {
        Row: {
          category: string | null
          created_at: string
          equipment: string
          id: string
          instructions: string | null
          is_archived: boolean
          name: string
          primary_muscles: string[]
          progression_levels: string[]
          secondary_muscles: string[]
          tracking_type: Database["public"]["Enums"]["exercise_tracking_type"]
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          equipment?: string
          id?: string
          instructions?: string | null
          is_archived?: boolean
          name: string
          primary_muscles?: string[]
          progression_levels?: string[]
          secondary_muscles?: string[]
          tracking_type: Database["public"]["Enums"]["exercise_tracking_type"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string
          equipment?: string
          id?: string
          instructions?: string | null
          is_archived?: boolean
          name?: string
          primary_muscles?: string[]
          progression_levels?: string[]
          secondary_muscles?: string[]
          tracking_type?: Database["public"]["Enums"]["exercise_tracking_type"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          birth_year: number | null
          created_at: string
          display_name: string | null
          exercise_preferences: string | null
          height_cm: number | null
          id: string
          preferred_split: string | null
          sessions_per_week: number | null
          training_age_years: number | null
          training_experience: string | null
          training_goals: string[]
          training_priorities: string[]
          unit_system: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          birth_year?: number | null
          created_at?: string
          display_name?: string | null
          exercise_preferences?: string | null
          height_cm?: number | null
          id: string
          preferred_split?: string | null
          sessions_per_week?: number | null
          training_age_years?: number | null
          training_experience?: string | null
          training_goals?: string[]
          training_priorities?: string[]
          unit_system?: string
          updated_at?: string
        }
        Update: {
          birth_year?: number | null
          created_at?: string
          display_name?: string | null
          exercise_preferences?: string | null
          height_cm?: number | null
          id?: string
          preferred_split?: string | null
          sessions_per_week?: number | null
          training_age_years?: number | null
          training_experience?: string | null
          training_goals?: string[]
          training_priorities?: string[]
          unit_system?: string
          updated_at?: string
        }
        Relationships: []
      }
      readiness_checkins: {
        Row: {
          checkin_date: string
          created_at: string
          energy: number | null
          id: string
          motivation: number | null
          notes: string | null
          readiness_score: number | null
          sleep_hours: number | null
          sleep_quality: number | null
          soreness: number | null
          stress: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          checkin_date?: string
          created_at?: string
          energy?: number | null
          id?: string
          motivation?: number | null
          notes?: string | null
          readiness_score?: number | null
          sleep_hours?: number | null
          sleep_quality?: number | null
          soreness?: number | null
          stress?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          checkin_date?: string
          created_at?: string
          energy?: number | null
          id?: string
          motivation?: number | null
          notes?: string | null
          readiness_score?: number | null
          sleep_hours?: number | null
          sleep_quality?: number | null
          soreness?: number | null
          stress?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      workout_sessions: {
        Row: {
          bodyweight_kg: number | null
          created_at: string
          ended_at: string | null
          id: string
          name: string
          notes: string | null
          session_rpe: number | null
          started_at: string
          template_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bodyweight_kg?: number | null
          created_at?: string
          ended_at?: string | null
          id?: string
          name?: string
          notes?: string | null
          session_rpe?: number | null
          started_at?: string
          template_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          bodyweight_kg?: number | null
          created_at?: string
          ended_at?: string | null
          id?: string
          name?: string
          notes?: string | null
          session_rpe?: number | null
          started_at?: string
          template_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_sessions_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "workout_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_template_exercises: {
        Row: {
          created_at: string
          exercise_id: string
          id: string
          notes: string | null
          position: number
          rest_seconds: number | null
          target_reps: string | null
          target_rir: number | null
          target_sets: number | null
          template_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exercise_id: string
          id?: string
          notes?: string | null
          position?: number
          rest_seconds?: number | null
          target_reps?: string | null
          target_rir?: number | null
          target_sets?: number | null
          template_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          exercise_id?: string
          id?: string
          notes?: string | null
          position?: number
          rest_seconds?: number | null
          target_reps?: string | null
          target_rir?: number | null
          target_sets?: number | null
          template_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_template_exercises_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_template_exercises_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "workout_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_templates: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_archived: boolean
          name: string
          position: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_archived?: boolean
          name: string
          position?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_archived?: boolean
          name?: string
          position?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      exercise_tracking_type: "weighted" | "bodyweight" | "isometric" | "skill"
      set_kind: "warmup" | "working" | "drop" | "failure" | "backoff"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      exercise_tracking_type: ["weighted", "bodyweight", "isometric", "skill"],
      set_kind: ["warmup", "working", "drop", "failure", "backoff"],
    },
  },
} as const
