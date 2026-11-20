import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { exercisesQuery, templatesQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { PageHeader } from "@/components/app/Panel";
import { TemplateEditor } from "@/components/workout/TemplateEditor";

export const Route = createFileRoute("/_authenticated/workouts_/new")({
  head: () =>
    pageHead("New workout", "Build a workout: pick exercises and set targets, reps, RIR and rest."),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(exercisesQuery()),
      context.queryClient.ensureQueryData(templatesQuery()),
    ]),
  component: NewWorkout,
  errorComponent: ({ error }) => (
    <p role="alert">{error instanceof Error ? error.message : "Error"}</p>
  ),
  notFoundComponent: () => <p>Not found</p>,
});

function NewWorkout() {
  const { data: exercises } = useSuspenseQuery(exercisesQuery());
  const { data: templates } = useSuspenseQuery(templatesQuery());
  return (
    <div>
      <PageHeader title="New workout" />
      <TemplateEditor exercises={exercises} newPosition={templates.length} />
    </div>
  );
}
