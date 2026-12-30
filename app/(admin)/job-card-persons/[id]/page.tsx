import JobCardPersonDetailsPage from "@/components/job-card-persons/JobCardPersonDetailsPage";

export const metadata = { title: "Person Job Cards | Victoria Apparel ERP" };

export default async function JobCardPersonDetailsRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <JobCardPersonDetailsPage personId={id} />;
}
