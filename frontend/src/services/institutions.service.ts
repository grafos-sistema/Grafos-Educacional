import { supabase } from '@/lib/supabase';
import {
  Institution,
  InstitutionUnit,
  CreateInstitutionDto,
  UpdateInstitutionDto,
  InstitutionFilterParams,
} from '@/types/institution.types';
import { PaginatedResponse } from '@/types/common.types';
import { BASE_SUBJECT_CATALOG } from '@/lib/constants/base-subjects';

export interface PublicInstitution {
  id: string;
  name: string;
  slug?: string;
  city?: string;
  state?: string;
}

export type PublicMunicipalityUnit = Pick<
  InstitutionUnit,
  | 'id'
  | 'name'
  | 'displayName'
  | 'slug'
  | 'code'
  | 'inepCode'
  | 'type'
  | 'city'
  | 'state'
  | 'address'
  | 'numero'
  | 'complemento'
  | 'educationLevels'
  | 'shifts'
  | 'logo'
  | 'bannerImage'
>;

const INSTITUTION_COLUMNS =
  'id, name, displayName, slug, cnpj, ibgeCode, email, phone, website, address, numero, complemento, city, state, country, zipCode, logo, semedLogo, academicSettings, brandPrimaryColor, brandSecondaryColor, isActive, createdAt, updatedAt';
const INSTITUTION_UNIT_COLUMNS =
  'id, institutionId, name, displayName, code, inepCode, slug, type, managerName, directorUserId, address, numero, complemento, city, state, zipCode, phone, email, educationLevels, shifts, logo, bannerImage, isActive, createdAt, updatedAt';
const INSTITUTION_BRANDING_BUCKET = 'institution-branding';

function normalizeOptionalDigits(value?: string) {
  if (value === undefined) return undefined;
  return value.replace(/\D/g, '') || null;
}

function normalizeText(value?: string) {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
}

function normalizeOptionalText(value?: string) {
  if (value === undefined) return undefined;
  return normalizeText(value) ?? null;
}

function normalizeStringSet(values?: string[]) {
  return Array.from(new Set((values ?? []).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b, 'pt-BR')
  );
}

type NormalizedUnitPayload = {
  [key: string]: unknown;
  id: string;
  name?: string | null;
  educationLevels: string[];
  shifts: string[];
  isActive: boolean;
};

function normalizeInstitutionPayload(data: CreateInstitutionDto | UpdateInstitutionDto) {
  const { units = [], ...institution } = data;
  const primaryUnit = units[0];
  const address = institution.address !== undefined ? institution.address : primaryUnit?.address;
  const numero = institution.numero !== undefined ? institution.numero : primaryUnit?.numero;
  const complemento =
    institution.complemento !== undefined ? institution.complemento : primaryUnit?.complemento;
  const city = institution.city !== undefined ? institution.city : primaryUnit?.city;
  const state = institution.state !== undefined ? institution.state : primaryUnit?.state;
  const zipCode = institution.zipCode !== undefined ? institution.zipCode : primaryUnit?.zipCode;

  return {
    institution: {
      name: normalizeOptionalText(institution.name),
      displayName: normalizeOptionalText(institution.displayName),
      slug: normalizeOptionalText(institution.slug),
      cnpj: normalizeOptionalDigits(institution.cnpj),
      ibgeCode: normalizeOptionalDigits(institution.ibgeCode),
      email: normalizeOptionalText(institution.email),
      phone: normalizeOptionalDigits(institution.phone),
      website: normalizeOptionalText(institution.website),
      address: normalizeOptionalText(address),
      numero: normalizeOptionalText(numero),
      complemento: normalizeOptionalText(complemento),
      city: normalizeOptionalText(city),
      state: normalizeOptionalText(state),
      country: normalizeOptionalText(institution.country),
      zipCode: normalizeOptionalDigits(zipCode),
      logo: normalizeOptionalText(institution.logo),
      semedLogo: normalizeOptionalText(institution.semedLogo),
      academicSettings: institution.academicSettings,
      brandPrimaryColor: normalizeOptionalText(institution.brandPrimaryColor),
      brandSecondaryColor: normalizeOptionalText(institution.brandSecondaryColor),
      isActive: institution.isActive,
    },
    units: units
      .map(
        (
          unit
        ): NormalizedUnitPayload => ({
          id: unit.id || crypto.randomUUID(),
          name: normalizeOptionalText(unit.name),
          displayName: normalizeOptionalText(unit.displayName),
          code: normalizeOptionalText(unit.code),
          inepCode: normalizeOptionalText(unit.inepCode),
          slug: normalizeOptionalText(unit.slug),
          type: normalizeOptionalText(unit.type),
          managerName: normalizeOptionalText(unit.managerName),
          directorUserId: normalizeOptionalText(unit.directorUserId),
          address: normalizeOptionalText(unit.address),
          numero: normalizeOptionalText(unit.numero),
          complemento: normalizeOptionalText(unit.complemento),
          city: normalizeOptionalText(unit.city),
          state: normalizeOptionalText(unit.state),
          zipCode: normalizeOptionalDigits(unit.zipCode),
          phone: normalizeOptionalDigits(unit.phone),
          email: normalizeOptionalText(unit.email),
          educationLevels: normalizeStringSet(unit.educationLevels),
          shifts: normalizeStringSet(unit.shifts),
          logo: normalizeOptionalText(unit.logo),
          bannerImage: normalizeOptionalText(unit.bannerImage),
          isActive: unit.isActive ?? true,
        })
      )
      .filter(
        (
          unit
        ): unit is NormalizedUnitPayload & { name: string } =>
          typeof unit.name === 'string' && unit.name.length > 0
      ),
  };
}

async function fetchInstitutionUnits(institutionId: string) {
  const { data, error } = await supabase
    .from('institution_units')
    .select(INSTITUTION_UNIT_COLUMNS)
    .eq('institutionId', institutionId)
    .order('createdAt', { ascending: true });

  if (error) throw error;
  return data ?? [];
}

async function fetchUnitsByInstitutionIds(institutionIds: string[]) {
  if (institutionIds.length === 0) {
    return new Map<string, Institution['units']>();
  }

  const { data, error } = await supabase
    .from('institution_units')
    .select(INSTITUTION_UNIT_COLUMNS)
    .in('institutionId', institutionIds)
    .order('createdAt', { ascending: true });

  if (error) throw error;

  const grouped = new Map<string, Institution['units']>();

  for (const unit of (data ?? []) as NonNullable<Institution['units']>) {
    const currentUnits = grouped.get(unit.institutionId) ?? [];
    currentUnits.push(unit);
    grouped.set(unit.institutionId, currentUnits);
  }

  return grouped;
}

async function fetchInstitutionWithUnits(id: string): Promise<Institution> {
  const { data, error } = await supabase
    .from('institutions')
    .select(INSTITUTION_COLUMNS)
    .eq('id', id)
    .single();

  if (error) throw error;

  const units = await fetchInstitutionUnits(id);

  return {
    ...(data as Institution),
    units,
  };
}

async function ensureBaseSubjects(institutionId: string) {
  const { data: existingSubjects, error: existingSubjectsError } = await supabase
    .from('subjects')
    .select('name')
    .eq('institutionId', institutionId);

  if (existingSubjectsError) throw existingSubjectsError;

  const existingNames = new Set(
    (existingSubjects ?? [])
      .map((subject) => subject.name?.trim().toLocaleLowerCase('pt-BR'))
      .filter(Boolean)
  );
  const now = new Date().toISOString();
  const missingSubjects = BASE_SUBJECT_CATALOG.filter(
    (subject) => !existingNames.has(subject.name.toLocaleLowerCase('pt-BR'))
  ).map((subject) => ({
    id: crypto.randomUUID(),
    name: subject.name,
    code: subject.code,
    description: subject.description,
    isActive: true,
    institutionId,
    createdAt: now,
    updatedAt: now,
  }));

  if (missingSubjects.length === 0) return;

  const { error } = await supabase.from('subjects').insert(missingSubjects);
  if (error) throw error;
}

export const institutionsService = {
  async uploadBrandLogo(
    file: File,
    institutionId: string | undefined,
    kind: 'prefeitura' | 'semed' | 'unidade' | 'banner',
  ): Promise<string> {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];
    const maxSize = 5 * 1024 * 1024;

    if (!allowedTypes.includes(file.type)) {
      throw new Error('Envie uma imagem PNG, JPG, WEBP ou SVG.');
    }

    if (file.size > maxSize) {
      throw new Error('A imagem deve ter no máximo 5 MB.');
    }

    const extension = file.name.split('.').pop()?.toLowerCase() || 'png';
    const scope = institutionId || `pending/${crypto.randomUUID()}`;
    const storagePath = `institutions/${scope}/${kind}-${Date.now()}.${extension}`;
    const { error } = await supabase.storage
      .from(INSTITUTION_BRANDING_BUCKET)
      .upload(storagePath, file, {
        cacheControl: '3600',
        contentType: file.type,
        upsert: false,
      });

    if (error) throw error;

    const {
      data: { publicUrl },
    } = supabase.storage.from(INSTITUTION_BRANDING_BUCKET).getPublicUrl(storagePath);

    return publicUrl;
  },

  /**
   * Get all active institutions (public endpoint)
   */
  async getPublicInstitutions(): Promise<PublicInstitution[]> {
    const { data, error } = await supabase
      .from('institutions')
      .select('id, name, slug, city, state')
      .eq('isActive', true)
      .order('name', { ascending: true });

    if (error) {
      console.error('Error fetching public institutions:', error);
      throw error;
    }

    return data as PublicInstitution[];
  },

  /**
   * Find all institutions (Admin/Super Admin) with pagination and filters
   */
  async findAll(params: InstitutionFilterParams = {}): Promise<PaginatedResponse<Institution>> {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let query = supabase
      .from('institutions')
      .select(INSTITUTION_COLUMNS, { count: 'exact' })
      .order('createdAt', { ascending: false })
      .range(from, to);

    if (params.search) {
      const sanitized = params.search.replace(/,/g, ' ').trim();
      query = query.or(`name.ilike.%${sanitized}%,slug.ilike.%${sanitized}%,city.ilike.%${sanitized}%`);
    }

    if (typeof params.isActive === 'boolean') {
      query = query.eq('isActive', params.isActive);
    }

    const { data, error, count } = await query;

    if (error) throw error;

    const institutions = (data ?? []) as Institution[];
    const unitsByInstitutionId = await fetchUnitsByInstitutionIds(
      institutions.map((institution) => institution.id)
    );
    const total = count ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return {
      data: institutions.map((institution) => ({
        ...institution,
        units: unitsByInstitutionId.get(institution.id) ?? [],
      })),
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  },

  /**
   * Find a single institution by ID
   */
  async findOne(id: string): Promise<Institution> {
    return fetchInstitutionWithUnits(id);
  },

  /**
   * Create a new institution
   */
  async create(data: CreateInstitutionDto): Promise<Institution> {
    const { institution, units } = normalizeInstitutionPayload(data);

    const { data: created, error } = await supabase
      .from('institutions')
      .insert({
        ...institution,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .select('id')
      .single();

    if (error) throw error;

    if (units.length > 0) {
      const { error: unitsError } = await supabase.from('institution_units').insert(
        units.map((unit) => ({
          ...unit,
          institutionId: created.id,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }))
      );

      if (unitsError) throw unitsError;
    }

    // New institutions start with the standard curriculum catalog. The
    // operation is idempotent so a retry after a partial save does not create
    // duplicate disciplines.
    await ensureBaseSubjects(created.id);

    return fetchInstitutionWithUnits(created.id);
  },

  /**
   * Update an existing institution
   */
  async update(id: string, data: UpdateInstitutionDto): Promise<Institution> {
    const { institution, units } = normalizeInstitutionPayload(data);

    const { data: updatedInstitution, error } = await supabase
      .from('institutions')
      .update({
        ...institution,
        updatedAt: new Date().toISOString(),
      })
      .eq('id', id)
      .select('id')
      .single();

    if (error) throw error;
    if (!updatedInstitution) {
      throw new Error('O município não foi encontrado ou não pôde ser atualizado.');
    }

    const municipalityAddressFields = [
      'address',
      'numero',
      'complemento',
      'city',
      'state',
      'country',
      'zipCode',
    ] as const;
    const { data: savedAddress, error: savedAddressError } = await supabase
      .from('institutions')
      .select('address, numero, complemento, city, state, country, zipCode')
      .eq('id', id)
      .single();

    if (savedAddressError) throw savedAddressError;

    const addressWasNotSaved = municipalityAddressFields.some((field) => {
      const expected = institution[field];
      return expected !== undefined && savedAddress[field] !== expected;
    });

    if (addressWasNotSaved) {
      throw new Error('O endereço da prefeitura não foi confirmado após o salvamento.');
    }

    if (Array.isArray(data.units)) {
      const expectedAcademicDataByUnitId = new Map<
        string,
        { educationLevels: string[]; shifts: string[] }
      >();
      const { data: existingUnits, error: existingUnitsError } = await supabase
        .from('institution_units')
        .select('id, createdAt')
        .eq('institutionId', id);

      if (existingUnitsError) throw existingUnitsError;

      const existingById = new Map(
        (existingUnits ?? []).map((unit) => [unit.id as string, unit.createdAt as string])
      );
      const now = new Date().toISOString();
      const normalizedUnits = units.map((unit) => ({
        ...unit,
        institutionId: id,
        createdAt: existingById.get(unit.id) ?? now,
        updatedAt: now,
      }));
      normalizedUnits.forEach((unit) => {
        expectedAcademicDataByUnitId.set(unit.id, {
          educationLevels: normalizeStringSet(unit.educationLevels),
          shifts: normalizeStringSet(unit.shifts),
        });
      });

      if (normalizedUnits.length > 0) {
        const { data: savedUnits, error: upsertUnitsError } = await supabase
          .from('institution_units')
          .upsert(normalizedUnits, { onConflict: 'id' })
          .select('id, educationLevels, shifts');

        if (upsertUnitsError) throw upsertUnitsError;
        if ((savedUnits ?? []).length !== normalizedUnits.length) {
          throw new Error('Nem todos os dados das escolas/anexos foram salvos.');
        }

        const savedUnitById = new Map(
          (savedUnits ?? []).map((unit) => [unit.id, unit])
        );
        const unitWithUnconfirmedAcademicData = normalizedUnits.find((unit) => {
          const savedUnit = savedUnitById.get(unit.id);
          return (
            !savedUnit ||
            JSON.stringify(normalizeStringSet(savedUnit.educationLevels)) !==
              JSON.stringify(normalizeStringSet(unit.educationLevels)) ||
            JSON.stringify(normalizeStringSet(savedUnit.shifts)) !==
              JSON.stringify(normalizeStringSet(unit.shifts))
          );
        });

        if (unitWithUnconfirmedAcademicData) {
          throw new Error(
            `Os níveis de ensino e turnos da unidade "${unitWithUnconfirmedAcademicData.name}" não foram confirmados após o salvamento.`
          );
        }
      }

      const submittedIds = new Set(normalizedUnits.map((unit) => unit.id));
      const removedIds = (existingUnits ?? [])
        .map((unit) => unit.id as string)
        .filter((unitId) => !submittedIds.has(unitId));

      if (removedIds.length > 0) {
        const { error: deleteUnitsError } = await supabase
          .from('institution_units')
          .delete()
          .eq('institutionId', id)
          .in('id', removedIds);

        if (deleteUnitsError) throw deleteUnitsError;
      }

      const refreshedInstitution = await fetchInstitutionWithUnits(id);
      const refreshedUnitsById = new Map(
        (refreshedInstitution.units ?? []).map((unit) => [unit.id, unit])
      );
      const unitWithUnconfirmedAcademicData = Array.from(expectedAcademicDataByUnitId).find(
        ([unitId, expected]) => {
          const savedUnit = refreshedUnitsById.get(unitId);
          return (
            !savedUnit ||
            JSON.stringify(normalizeStringSet(savedUnit.educationLevels)) !==
              JSON.stringify(expected.educationLevels) ||
            JSON.stringify(normalizeStringSet(savedUnit.shifts)) !==
              JSON.stringify(expected.shifts)
          );
        }
      );

      if (unitWithUnconfirmedAcademicData) {
        const unit = refreshedUnitsById.get(unitWithUnconfirmedAcademicData[0]);
        throw new Error(
          `Os níveis de ensino e turnos da unidade "${unit?.name ?? 'escola/anexo'}" não foram confirmados ao recarregar os dados.`
        );
      }

      return refreshedInstitution;
    }

    return fetchInstitutionWithUnits(id);
  },

  /**
   * Soft delete (deactivate) an institution
   */
  async remove(id: string): Promise<Institution> {
    const { data: removed, error } = await supabase
      .from('institutions')
      .update({
        isActive: false,
        updatedAt: new Date().toISOString(),
      })
      .eq('id', id)
      .select(INSTITUTION_COLUMNS)
      .single();

    if (error) throw error;
    return removed as Institution;
  },
};
