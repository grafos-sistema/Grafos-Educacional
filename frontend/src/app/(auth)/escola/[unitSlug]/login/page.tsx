import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { getApiBaseUrl } from '@/lib/api-url';
import InstitutionLoginForm from '@/app/(auth)/login/[institution]/InstitutionLoginForm';

interface PublicUnitLoginData {
  id: string;
  name: string;
  displayName?: string | null;
  slug: string;
  city?: string | null;
  state?: string | null;
  bannerImage?: string | null;
  institution: {
    id: string;
    name: string;
    displayName?: string | null;
    slug: string;
    city?: string | null;
    state?: string | null;
    logo?: string | null;
    semedLogo?: string | null;
  };
}

function getMunicipalitySlug(hostHeader: string | null) {
  const host = hostHeader?.split(',')[0]?.trim().split(':')[0]?.toLowerCase();
  if (!host) return null;

  const appDomain = (
    process.env.APP_DOMAIN ||
    process.env.NEXT_PUBLIC_APP_DOMAIN ||
    'grafoseducacional.com.br'
  )
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split(':')[0]
    .toLowerCase();
  const suffix = `.${appDomain}`;
  if (!host.endsWith(suffix)) return null;

  const slug = host.slice(0, -suffix.length);
  if (
    !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(slug) ||
    ['www', 'docs', 'api'].includes(slug)
  ) {
    return null;
  }

  return slug;
}

async function getUnitLoginData(
  municipalitySlug: string,
  unitSlug: string,
): Promise<PublicUnitLoginData | null> {
  const apiBaseUrl =
    getApiBaseUrl() || process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '');
  if (!apiBaseUrl) return null;

  try {
    const response = await fetch(
      `${apiBaseUrl}/institutions/slug/${encodeURIComponent(municipalitySlug)}/units/${encodeURIComponent(unitSlug)}`,
      { cache: 'no-store' },
    );
    if (!response.ok) return null;
    return (await response.json()) as PublicUnitLoginData;
  } catch {
    return null;
  }
}

export default async function SchoolLoginPage({
  params,
}: {
  params: Promise<{ unitSlug: string }>;
}) {
  const [{ unitSlug }, requestHeaders] = await Promise.all([params, headers()]);
  const municipalitySlug = getMunicipalitySlug(
    requestHeaders.get('x-forwarded-host') || requestHeaders.get('host'),
  );
  if (!municipalitySlug) notFound();

  const unit = await getUnitLoginData(municipalitySlug, unitSlug);
  if (!unit) notFound();

  return (
    <InstitutionLoginForm
      institution={unit.institution}
      selectedUnit={{
        id: unit.id,
        name: unit.displayName || unit.name,
        slug: unit.slug,
        city: unit.city || unit.institution.city,
        state: unit.state || unit.institution.state,
        bannerImage: unit.bannerImage,
      }}
    />
  );
}
