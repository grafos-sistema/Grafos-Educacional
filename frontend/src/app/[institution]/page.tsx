import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { getApiBaseUrl } from '@/lib/api-url';
import type { PublicMunicipalityUnit } from '@/services/institutions.service';
import MunicipalInstitutionalPreview, {
  type MunicipalityBrand,
} from '../preview-municipio/MunicipalInstitutionalPreview';

type Institution = {
  id: string;
  name: string;
  displayName?: string | null;
  slug: string;
  city?: string | null;
  state?: string | null;
  logo?: string | null;
  semedLogo?: string | null;
  description?: string | null;
  address?: string | null;
  zipCode?: string | null;
  phone?: string | null;
  email?: string | null;
};

// Buscar dados da instituição (será otimizado com cache)
async function getInstitution(slug: string): Promise<Institution | null> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabasePublishableKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabasePublishableKey) return null;

    const serverClient = createClient(supabaseUrl, supabasePublishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error } = await serverClient
      .from('institutions')
      .select('id, name, displayName, slug, city, state, logo, semedLogo, address, zipCode, phone, email')
      .eq('slug', slug)
      .eq('isActive', true)
      .single();

    if (error || !data) return null;
    return data as Institution;
  } catch {
    return null;
  }
}

async function getInstitutionUnits(
  slug: string,
): Promise<{ units: PublicMunicipalityUnit[]; error: boolean }> {
  const apiBaseUrl = getApiBaseUrl() || process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '');
  if (!apiBaseUrl) return { units: [], error: true };

  try {
    const response = await fetch(
      `${apiBaseUrl}/institutions/slug/${encodeURIComponent(slug)}/units`,
      { cache: 'no-store' },
    );
    if (!response.ok) return { units: [], error: true };

    const units = (await response.json()) as PublicMunicipalityUnit[];
    return Array.isArray(units)
      ? { units, error: false }
      : { units: [], error: true };
  } catch {
    return { units: [], error: true };
  }
}

function getMunicipalityShortName(institution: Institution) {
  const nameWithoutPrefecture = (institution.displayName || institution.name)
    .replace(/^Prefeitura(?: Municipal)? de\s+/i, '')
    .trim();

  return institution.city?.trim() || nameWithoutPrefecture || institution.name;
}

// Metadata dinâmica por instituição para SEO
export async function generateMetadata({ params }: { params: Promise<{ institution: string }> }): Promise<Metadata> {
  const { institution: institutionSlug } = await params;
  const institution = await getInstitution(institutionSlug);

  if (!institution) {
    return {
      title: 'Instituição não encontrada',
    };
  }

  const institutionTitle = institution.displayName || institution.name;
  const title = `${institutionTitle} - Sistema de Gestão Escolar`;
  const description = institution.description ||
    `Acesse o portal educacional da ${institutionTitle}. Acompanhe notas, frequência, calendário escolar e muito mais.`;

  return {
    title,
    description,
    keywords: [
      institutionTitle,
      `escola ${institution.city}`,
      `educação ${institution.city}`,
      'gestão escolar',
      'portal educacional',
      'diário online',
      institution.city ?? '',
      institution.state ?? '',
    ],
    openGraph: {
      title,
      description,
      url: `https://${institutionSlug}.grafoseducacional.com.br`,
      siteName: institutionTitle,
      locale: 'pt_BR',
      type: 'website',
      images: institution.logo ? [
        {
          url: institution.logo,
          width: 1200,
          height: 630,
          alt: institution.name,
        }
      ] : [],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: institution.logo ? [institution.logo] : [],
    },
    alternates: {
      canonical: `https://${institutionSlug}.grafoseducacional.com.br`,
    },
  };
}

// Página pública da instituição
export default async function InstitutionPage({ params }: { params: Promise<{ institution: string }> }) {
  const { institution: institutionSlug } = await params;
  const institution = await getInstitution(institutionSlug);

  if (!institution) {
    notFound();
  }

  const institutionTitle = institution.displayName || institution.name;
  const { units, error: schoolsError } = await getInstitutionUnits(institutionSlug);
  const shortName = getMunicipalityShortName(institution);
  const municipality: MunicipalityBrand = {
    slug: institution.slug,
    name: `Prefeitura de ${shortName}`,
    shortName,
    state: institution.state?.trim() || '',
    departmentName: 'Secretaria Municipal de Educação',
    logo: institution.logo || undefined,
    semedLogo: institution.semedLogo || undefined,
    contact: {},
    colors: {
      primary: '#155f83',
      secondary: '#267d9b',
      accent: '#e7b923',
    },
  };

  // Schema.org JSON-LD para SEO
  const organizationSchema = {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: institutionTitle,
    description: institution.description,
    url: `https://${institutionSlug}.grafoseducacional.com.br`,
    logo: institution.logo,
    address: {
      '@type': 'PostalAddress',
      streetAddress: institution.address,
      addressLocality: institution.city,
      addressRegion: institution.state,
      postalCode: institution.zipCode,
      addressCountry: 'BR',
    },
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: institution.phone,
      email: institution.email,
      contactType: 'Secretaria',
    },
  };

  return (
    <>
      {/* Schema.org JSON-LD */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
      />

      <MunicipalInstitutionalPreview
        municipality={municipality}
        schoolUnits={units}
        schoolsError={schoolsError}
      />
    </>
  );
}
