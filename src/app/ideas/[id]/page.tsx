import IdeaDetail from "@/components/IdeaDetail";

export default async function IdeaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <IdeaDetail eventId={Number(id)} />;
}
