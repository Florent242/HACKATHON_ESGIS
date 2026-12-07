import { EditHackathonView } from './edit-hackathon';

export default async function EditHackathonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <EditHackathonView id={Number(id)} />;
}
