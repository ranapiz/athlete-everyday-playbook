import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { exercisesQuery, templateDetailQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { EmptyState, PageHeader } from "@/components/app/Panel";
import { Button } from "@/components/ui/button";
import { TemplateEditor } from "@/components/workout/TemplateEditor";

export const Route = createFileRoute("/_authenticated/workouts_/$templateId")({
  head: () => pageHead("Edit workout", "Change exercises, order and targets for this workout."),
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(exercisesQuery()),
      context.queryClient.ensureQueryData(templateDetailQuery(params.templateId)),
    ]),
  component: EditWorkout,
  errorComponent: ({ error }) => (
    <p role="alert">{error instanceof Error ? error.message : "Error"}</p>
  ),
  notFoundComponent: () => <p>Workout not found</p>,
});

function EditWorkout() {
  const { templateId } = Route.useParams();
  const { data: exercises } = useSuspenseQuery(exercisesQuery());
  const { data } = useSuspenseQuery(templateDetailQuery(templateId));
  if (!data) {
    return (
      <EmptyState
        title="Workout not found"
        action={
          <Button asChild>
            <Link to="/workouts">Back</Link>
          </Button>
        }
      />
    );
  }
  return (
    <div>
      <PageHeader title="Edit workout" subtitle="Past sessions from this workout stay unchanged." />
      <TemplateEditor
        key={data.template.updated_at}
        exercises={exercises}
        template={data.template}
        templateExercises={data.exercises}
      />
    </div>
  );
}
