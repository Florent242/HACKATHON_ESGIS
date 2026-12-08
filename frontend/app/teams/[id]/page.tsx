import { TeamDetailView } from './team-detail';

export default async function TeamPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TeamDetailView id={Number(id)} />;
}
