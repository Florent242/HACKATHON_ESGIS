import { EditChallengeView } from './edit-challenge';

export default async function EditChallengePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <EditChallengeView id={Number(id)} />;
}
