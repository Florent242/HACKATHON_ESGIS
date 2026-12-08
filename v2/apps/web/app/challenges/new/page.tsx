import { NewChallengeView } from './new-challenge';

export default async function NewChallengePage({
  searchParams,
}: {
  searchParams: Promise<{ hackathonId?: string }>;
}) {
  const { hackathonId } = await searchParams;
  const parsed = Number(hackathonId);

  return (
    <NewChallengeView
      initialHackathonId={Number.isInteger(parsed) && parsed > 0 ? parsed : undefined}
    />
  );
}
