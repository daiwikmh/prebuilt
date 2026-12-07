import { SharedView } from "@/components/SharedView";

export default async function SharePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SharedView projectId={id} />;
}
