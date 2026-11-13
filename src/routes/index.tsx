import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "AthleteOS — Train with intent" },
      {
        name: "description",
        content: "Your personal training OS: log sessions, track progress and get coaching from your own data.",
      },
      { property: "og:title", content: "AthleteOS — Train with intent" },
      {
        property: "og:description",
        content: "Your personal training OS: log sessions, track progress and get coaching from your own data.",
      },
    ],
  }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    throw redirect({ to: data.user ? "/dashboard" : "/auth" });
  },
  component: () => null,
});
