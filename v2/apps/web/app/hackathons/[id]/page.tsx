import { HackathonDetailView } from './hackathon-detail';

export default async function HackathonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <HackathonDetailView id={Number(id)} />;
}
