import { notFound, redirect } from 'next/navigation';

export default async function LegacyInstitutionLoginRedirect({
  params,
}: {
  params: Promise<{ institution: string }>;
}) {
  const { institution: slug } = await params;
  const normalizedSlug = slug.toLowerCase();

  if (
    !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(normalizedSlug) ||
    ['www', 'docs', 'api'].includes(normalizedSlug)
  ) {
    notFound();
  }

  const appDomain = (
    process.env.APP_DOMAIN ||
    process.env.NEXT_PUBLIC_APP_DOMAIN ||
    'grafoseducacional.com.br'
  )
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split(':')[0];

  redirect(`https://${normalizedSlug}.${appDomain}/`);
}
