import { VerifyEmailForm } from './verify-email-form';

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; sent?: string; email?: string }>;
}) {
  const { token, sent, email } = await searchParams;

  return (
    <VerifyEmailForm
      token={token ?? ''}
      sent={sent === '1'}
      initialEmail={email ?? ''}
    />
  );
}
