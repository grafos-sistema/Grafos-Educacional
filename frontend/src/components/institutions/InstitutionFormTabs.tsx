'use client';

import {
  ArrowUpTrayIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  BuildingOffice2Icon,
  MagnifyingGlassIcon,
  GlobeAltIcon,
  IdentificationIcon,
  MapPinIcon,
  PlusIcon,
  PhotoIcon,
  TrashIcon,
  UserCircleIcon,
} from '@heroicons/react/24/outline';
import { useEffect, useState, type ChangeEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Controller, useFieldArray, type UseFormReturn } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { BRAZILIAN_UF_OPTIONS } from '@/lib/constants/document-options';
import { formatCep, lookupCep } from '@/lib/address-utils';
import { supabase } from '@/lib/supabase';
import { institutionsService } from '@/services/institutions.service';
import type { CreateInstitutionDto, CreateInstitutionUnitDto } from '@/types/institution.types';
import { Gender, UserRole } from '@/types/user.types';

const tabs = [
  {
    id: 'identificacao',
    label: 'Município',
    subtitle: 'Dados principais do município',
    icon: BuildingOffice2Icon,
  },
  {
    id: 'contato',
    label: 'Contato',
    subtitle: 'Canais oficiais do município',
    icon: GlobeAltIcon,
  },
  {
    id: 'anexos',
    label: 'Escolas e anexos',
    subtitle: 'Unidades, endereço e responsáveis',
    icon: MapPinIcon,
  },
  {
    id: 'sistema',
    label: 'Acesso e marcas',
    subtitle: 'Slug, logos e status do cadastro',
    icon: IdentificationIcon,
  },
] as const;

type TabId = (typeof tabs)[number]['id'];

const EDUCATION_LEVEL_OPTIONS = [
  'Educação Infantil',
  'Ensino Fundamental I',
  'Ensino Fundamental II',
  'Ensino Médio',
];

const SHIFT_OPTIONS = ['Matutino', 'Vespertino', 'Noturno', 'Integral'];
const DIRECTOR_GENDER_OPTIONS = [
  { value: Gender.MALE, label: 'Masculino' },
  { value: Gender.FEMALE, label: 'Feminino' },
  { value: Gender.OTHER, label: 'Outro' },
  { value: Gender.NOT_INFORMED, label: 'Não informado' },
];
type BrandLogoField = 'logo' | 'semedLogo';
type UploadingLogoField = BrandLogoField | `unit-${number}` | `unit-banner-${number}`;

interface BrandLogoUploadCardProps {
  label: string;
  value: string;
  preview?: string;
  uploading: boolean;
  helperText: string;
  onUpload: (file?: File) => void;
  onRemove: () => void;
}

function BrandLogoUploadCard({
  label,
  value,
  preview,
  uploading,
  helperText,
  onUpload,
  onRemove,
}: BrandLogoUploadCardProps) {
  return (
    <div className="relative min-w-0">
      <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3 text-center transition hover:border-primary-400 hover:bg-primary-50/40 dark:border-gray-600 dark:bg-gray-900/40 dark:hover:border-primary-600">
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          className="sr-only"
          disabled={uploading}
          onChange={(event) => {
            onUpload(event.target.files?.[0]);
            event.currentTarget.value = '';
          }}
        />
        {preview ? (
          <img src={preview} alt={label} className="h-14 w-full object-contain" />
        ) : (
          <span className="text-sm font-medium text-gray-600 dark:text-gray-300">
            {value ? 'Imagem inválida · clique para substituir' : 'Clique para adicionar a logo'}
          </span>
        )}
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {uploading ? 'Enviando…' : helperText}
        </span>
      </label>
      {value ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remover ${label.toLocaleLowerCase('pt-BR')}`}
          title="Remover logo"
          className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-md border border-gray-200 bg-white text-gray-500 shadow-sm transition hover:border-red-200 hover:text-red-600 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-300"
        >
          <TrashIcon className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}

export interface InstitutionUnitFormValues extends CreateInstitutionUnitDto {
  id?: string;
  directorMode?: 'none' | 'create' | 'link';
  directorFirstName?: string;
  directorLastName?: string;
  directorSocialName?: string;
  directorBirthDate?: string;
  directorGender?: Gender;
  directorCpf?: string;
  directorEmail?: string;
  directorPhone?: string;
}

interface InstitutionFormTabsProps {
  form: UseFormReturn<InstitutionFormValues>;
  institutionId?: string;
}

export type InstitutionFormValues = Omit<CreateInstitutionDto, 'isActive' | 'units'> & {
  isActive?: boolean | 'true' | 'false';
  units: InstitutionUnitFormValues[];
};

const nameRegex = /[^A-Za-zÀ-ÿ0-9 ]/g;

type DirectorOption = {
  id: string;
  fullName: string;
  cpf?: string;
  email?: string;
  phone?: string;
};

type InstitutionDirectorRow = {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  cpf?: string | null;
  email: string;
  phone?: string | null;
};

function TabHeader({ tab }: { tab: (typeof tabs)[number] }) {
  return (
    <div className="border-b border-gray-200 pb-4 dark:border-gray-700">
      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{tab.label}</h3>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{tab.subtitle}</p>
    </div>
  );
}

function sanitizeInstitutionName(value: string) {
  return value
    .replace(nameRegex, '')
    .replace(/\s+/g, ' ')
    .trimStart()
    .slice(0, 50);
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
}

function formatCnpj(value?: string) {
  const digits = (value ?? '').replace(/\D/g, '').slice(0, 14);

  return digits
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2');
}

function formatPhone(value?: string) {
  const digits = (value ?? '').replace(/\D/g, '').slice(0, 11);

  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }

  return `(${digits.slice(0, 2)}) ${digits.slice(2, 3)} ${digits.slice(3, 7)}-${digits.slice(7)}`;
}

function formatCpf(value?: string) {
  const digits = (value ?? '').replace(/\D/g, '').slice(0, 11);

  return digits
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1-$2');
}

function getSafeImageUrl(value?: string) {
  if (!value) return undefined;

  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function emptyUnit(): InstitutionUnitFormValues {
  return {
    name: '',
    displayName: '',
    code: '',
    inepCode: '',
    slug: '',
    type: 'SEDE',
    managerName: '',
    directorUserId: '',
    directorMode: 'none',
    directorFirstName: '',
    directorLastName: '',
    directorSocialName: '',
    directorBirthDate: '',
    directorGender: Gender.NOT_INFORMED,
    directorCpf: '',
    directorEmail: '',
    directorPhone: '',
    email: '',
    educationLevels: [],
    shifts: [],
    logo: '',
    bannerImage: '',
    phone: '',
    zipCode: '',
    address: '',
    numero: '',
    complemento: '',
    city: '',
    state: '',
    isActive: true,
  };
}

function normalizeTabError<T extends string>(message?: T) {
  return typeof message === 'string' ? message : undefined;
}

export function InstitutionFormTabs({ form, institutionId }: InstitutionFormTabsProps) {
  const [activeTab, setActiveTab] = useState<TabId>('identificacao');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [uploadingBrandLogo, setUploadingBrandLogo] = useState<UploadingLogoField | null>(null);
  const [brandLogoError, setBrandLogoError] = useState<string | null>(null);
  const {
    control,
    watch,
    setValue,
    getValues,
    formState: { errors },
  } = form;

  const { fields, append, remove, replace } = useFieldArray({
    control,
    name: 'units',
  });

  const activeIndex = tabs.findIndex((tab) => tab.id === activeTab);
  // Keep an empty value empty so the user can remove the suggested name and
  // type a different one without the fallback being written back into the input.
  const institutionName = watch('name') ?? '';
  const institutionDisplayName = watch('displayName') ?? '';
  const ibgeCodeValue = watch('ibgeCode') ?? '';
  const slugValue = watch('slug') || '';
  const cnpjValue = watch('cnpj') || '';
  const websiteValue = watch('website') || '';
  const emailValue = watch('email') || '';
  const phoneValue = watch('phone') || '';
  const units = watch('units') || [];
  const academicSettings = watch('academicSettings') ?? {};
  const municipalityLogoValue = watch('logo') || '';
  const municipalityLogoPreview = getSafeImageUrl(municipalityLogoValue);
  const semedLogoValue = watch('semedLogo') || '';
  const semedLogoPreview = getSafeImageUrl(semedLogoValue);

  const nameError = normalizeTabError(errors.name?.message as string | undefined);
  const slugError = normalizeTabError(errors.slug?.message as string | undefined);
  const cnpjError = normalizeTabError(errors.cnpj?.message as string | undefined);
  const emailError = normalizeTabError(errors.email?.message as string | undefined);
  const phoneError = normalizeTabError(errors.phone?.message as string | undefined);
  const websiteError = normalizeTabError(errors.website?.message as string | undefined);

  useEffect(() => {
    const currentUnits = getValues('units');
    if (!currentUnits || currentUnits.length === 0) {
      replace([emptyUnit()]);
    }
  }, [getValues, replace]);

  useEffect(() => {
    if (slugManuallyEdited) return;
    const generatedSlug = slugify(institutionName);
    setValue('slug', generatedSlug, { shouldDirty: true, shouldValidate: true });
  }, [institutionName, setValue, slugManuallyEdited]);

  const goToTab = (index: number) => {
    if (index >= 0 && index < tabs.length) {
      setActiveTab(tabs[index].id);
    }
  };

  const annexSummary = units.filter((unit) => unit?.name?.trim()).length;
  const shouldLoadInstitutionDirectors =
    Boolean(institutionId) &&
    units.some((unit) => (unit?.directorMode ?? 'none') === 'link');

  const { data: directorsResponse } = useQuery({
    queryKey: ['institution-directors', institutionId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('users')
        .select('id, firstName, lastName, cpf, email, phone')
        .eq('role', UserRole.DIRECTOR)
        .eq('institutionId', institutionId as string)
        .order('firstName', { ascending: true })
        .limit(200);

      if (error) {
        return { data: [] as InstitutionDirectorRow[] };
      }

      return { data: (data ?? []) as InstitutionDirectorRow[] };
    },
    enabled: shouldLoadInstitutionDirectors,
  });

  const institutionDirectors: DirectorOption[] = (directorsResponse?.data ?? []).map((director) => ({
    id: director.id,
    fullName: `${director.firstName} ${director.lastName}`.trim(),
    cpf: director.cpf ?? undefined,
    email: director.email,
    phone: director.phone ?? undefined,
  }));

  const handleUnitCepBlur = async (index: number) => {
    const unit = getValues(`units.${index}`);
    const normalizedCep = (unit?.zipCode ?? '').replace(/\D/g, '');

    if (normalizedCep.length !== 8) {
      return;
    }

    try {
      const result = await lookupCep(normalizedCep);
      if (!result) return;

      setValue(`units.${index}.zipCode`, result.zipCode, {
        shouldDirty: true,
        shouldTouch: true,
      });

      if (!getValues(`units.${index}.address`) && result.address) {
        setValue(`units.${index}.address`, result.address, {
          shouldDirty: true,
          shouldTouch: true,
        });
      }

      if (!getValues(`units.${index}.city`) && result.city) {
        setValue(`units.${index}.city`, result.city, {
          shouldDirty: true,
          shouldTouch: true,
        });
      }

      if (!getValues(`units.${index}.state`) && result.state) {
        setValue(`units.${index}.state`, result.state, {
          shouldDirty: true,
          shouldTouch: true,
        });
      }
    } catch {
      // Mantém edição manual liberada
    }
  };

  const handleBrandLogoUpload = async (field: BrandLogoField, file?: File) => {
    if (!file) return;

    setBrandLogoError(null);
    setUploadingBrandLogo(field);

    try {
      const logoUrl = await institutionsService.uploadBrandLogo(
        file,
        institutionId,
        field === 'logo' ? 'prefeitura' : 'semed',
      );
      setValue(field, logoUrl, { shouldDirty: true, shouldValidate: true });
    } catch (error) {
      setBrandLogoError(error instanceof Error ? error.message : 'Não foi possível enviar a logo.');
    } finally {
      setUploadingBrandLogo(null);
    }
  };

  const handleUnitLogoUpload = async (index: number, file?: File) => {
    if (!file) return;

    setBrandLogoError(null);
    setUploadingBrandLogo(`unit-${index}`);

    try {
      const logoUrl = await institutionsService.uploadBrandLogo(file, institutionId, 'unidade');
      setValue(`units.${index}.logo`, logoUrl, { shouldDirty: true, shouldValidate: true });
    } catch (error) {
      setBrandLogoError(error instanceof Error ? error.message : 'Não foi possível enviar a logo da unidade.');
    } finally {
      setUploadingBrandLogo(null);
    }
  };

  const handleUnitBannerUpload = async (index: number, file?: File) => {
    if (!file) return;

    setBrandLogoError(null);
    setUploadingBrandLogo(`unit-banner-${index}`);

    try {
      const bannerUrl = await institutionsService.uploadBrandLogo(file, institutionId, 'banner');
      setValue(`units.${index}.bannerImage`, bannerUrl, { shouldDirty: true, shouldValidate: true });
    } catch (error) {
      setBrandLogoError(error instanceof Error ? error.message : 'Não foi possível enviar o banner da escola.');
    } finally {
      setUploadingBrandLogo(null);
    }
  };

  return (
    <div className="flex flex-col gap-8 pb-4 pt-4 md:flex-row md:items-start">
      <div className="flex w-full shrink-0 flex-col gap-5 md:w-[248px]">
        <nav className="hide-scrollbar flex flex-row gap-2 overflow-x-auto pb-2 md:flex-col md:pb-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`whitespace-nowrap rounded-r-lg border-l-4 px-4 py-3 text-left text-sm font-medium transition-colors ${
                  isActive
                    ? 'border-primary-600 bg-primary-50/80 text-primary-700 shadow-sm dark:bg-primary-900/20 dark:text-primary-400'
                    : 'border-transparent text-gray-600 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-gray-800'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    className={`h-5 w-5 shrink-0 ${
                      isActive ? 'text-primary-600 dark:text-primary-400' : 'text-gray-400'
                    }`}
                  />
                  <div>
                    <p>{tab.label}</p>
                    <p className="mt-0.5 text-xs font-normal text-gray-500 dark:text-gray-400">
                      {tab.id === 'anexos' ? `${annexSummary} anexo(s)` : tab.subtitle}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="min-w-0 flex-1 self-start rounded-2xl border border-gray-100 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
        <div className="relative p-6 md:p-8 xl:p-10">
          <div className="w-full space-y-6">
            {activeTab === 'identificacao' && (
              <div className="animate-in fade-in slide-in-from-bottom-2 space-y-6 duration-300">
                <TabHeader tab={tabs[0]} />

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <Input
                      label="Nome oficial do município *"
                      placeholder="Novo município"
                      value={institutionName}
                      onChange={(event) => {
                        const sanitized = sanitizeInstitutionName(event.target.value);
                        setValue('name', sanitized, { shouldDirty: true, shouldValidate: true });
                      }}
                      error={nameError}
                      maxLength={50}
                      helperText="Máximo de 50 caracteres. Apenas letras, números e espaços."
                    />
                  </div>

                  <div>
                    <Input
                      label="Nome de exibição"
                      placeholder="Ex: Prefeitura de Cururupu"
                      value={institutionDisplayName}
                      onChange={(event) =>
                        setValue('displayName', event.target.value.slice(0, 80), {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                      helperText="Nome usado em cabeçalhos, portais e relatórios."
                    />
                  </div>

                  <div>
                    <Input
                      label="CNPJ do município *"
                      placeholder="Ex: 12.345.678/0001-90"
                      value={formatCnpj(cnpjValue)}
                      onChange={(event) => {
                        setValue('cnpj', formatCnpj(event.target.value), {
                          shouldDirty: true,
                          shouldValidate: true,
                        });
                      }}
                      error={cnpjError}
                      inputMode="numeric"
                    />
                  </div>

                  <div>
                    <Input
                      label="Código IBGE"
                      placeholder="Ex: 2103700"
                      value={ibgeCodeValue}
                      onChange={(event) =>
                        setValue('ibgeCode', event.target.value.replace(/\D/g, '').slice(0, 7), {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                      inputMode="numeric"
                      helperText="Informe os 7 dígitos do município, se disponível."
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'contato' && (
              <div className="animate-in fade-in slide-in-from-bottom-2 space-y-6 duration-300">
                <TabHeader tab={tabs[1]} />

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <Input
                      label="Email Institucional"
                      placeholder="Ex: contato@escola.com.br"
                      type="email"
                      value={emailValue}
                      onChange={(event) => {
                        setValue('email', event.target.value.trim(), {
                          shouldDirty: true,
                          shouldValidate: true,
                        });
                      }}
                      error={emailError}
                    />
                  </div>

                  <div>
                    <Input
                      label="Telefone"
                      placeholder="Ex: (99) 9 9999-9999"
                      value={formatPhone(phoneValue)}
                      onChange={(event) => {
                        setValue('phone', formatPhone(event.target.value), {
                          shouldDirty: true,
                          shouldValidate: true,
                        });
                      }}
                      error={phoneError}
                      inputMode="numeric"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <Input
                      label="Site Institucional"
                      placeholder="Ex: https://www.suaescola.com.br"
                      type="url"
                      value={websiteValue}
                      onChange={(event) => {
                        setValue('website', event.target.value.trim(), {
                          shouldDirty: true,
                          shouldValidate: true,
                        });
                      }}
                      error={websiteError}
                    />
                  </div>

                  <div className="md:col-span-2 mt-2 border-t border-gray-100 pt-5 dark:border-gray-700">
                    <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
                      Endereço da prefeitura
                    </h4>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      Esses dados identificam o município e serão usados como referência nos relatórios.
                    </p>
                  </div>

                  <div>
                    <Input
                      label="CEP"
                      placeholder="Ex: 65268-000"
                      value={watch('zipCode') || ''}
                      onChange={(event) =>
                        setValue('zipCode', formatCep(event.target.value), {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                      inputMode="numeric"
                    />
                  </div>

                  <div>
                    <Select
                      label="Estado (UF)"
                      value={watch('state') || ''}
                      onChange={(event: ChangeEvent<HTMLSelectElement>) =>
                        setValue('state', event.target.value, {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                      options={[{ value: '', label: 'Selecione a UF' }, ...BRAZILIAN_UF_OPTIONS]}
                    />
                  </div>

                  <div>
                    <Input
                      label="Cidade"
                      placeholder="Ex: Cururupu"
                      value={watch('city') || ''}
                      onChange={(event) =>
                        setValue('city', event.target.value.slice(0, 80), {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                    />
                  </div>

                  <div>
                    <Input
                      label="Número"
                      placeholder="Ex: 100"
                      value={watch('numero') || ''}
                      onChange={(event) =>
                        setValue('numero', event.target.value.slice(0, 20), {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                    />
                  </div>

                  <div className="md:col-span-2">
                    <Input
                      label="Endereço"
                      placeholder="Ex: Praça da República"
                      value={watch('address') || ''}
                      onChange={(event) =>
                        setValue('address', event.target.value.slice(0, 120), {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                    />
                  </div>

                  <div className="md:col-span-2">
                    <Input
                      label="Complemento"
                      placeholder="Ex: Centro Administrativo"
                      value={watch('complemento') || ''}
                      onChange={(event) =>
                        setValue('complemento', event.target.value.slice(0, 80), {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                    />
                  </div>

                </div>
              </div>
            )}

            {activeTab === 'anexos' && (
              <div className="animate-in fade-in slide-in-from-bottom-2 space-y-6 duration-300">
                <TabHeader tab={tabs[2]} />

                <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-3 dark:border-gray-700 dark:bg-gray-900/40">
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-white">
                      Cadastre as escolas e anexos do município
                    </p>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      Cada escola/anexo pode ter localização, contatos e responsável próprios.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => append(emptyUnit())}
                    leftIcon={<PlusIcon className="h-4 w-4" />}
                  >
                    Adicionar escola/anexo
                  </Button>
                </div>

                <div className="space-y-5">
                  {fields.map((field, index) => {
                    const unitNameError = normalizeTabError(
                      (errors.units?.[index]?.name?.message as string | undefined) ?? undefined
                    );
                    const unitPhoneError = normalizeTabError(
                      (errors.units?.[index]?.phone?.message as string | undefined) ?? undefined
                    );
                    const unitEmailError = normalizeTabError(
                      (errors.units?.[index]?.email?.message as string | undefined) ?? undefined
                    );
                    const unitZipCode = watch(`units.${index}.zipCode`) || '';
                    const unitPhone = watch(`units.${index}.phone`) || '';
                    const directorMode = (watch(`units.${index}.directorMode`) || 'none') as InstitutionUnitFormValues['directorMode'];
                    const unitDirectorCpf = watch(`units.${index}.directorCpf`) || '';
                    const unitDirectorPhone = watch(`units.${index}.directorPhone`) || '';
                    const unitDirectorSocialName = watch(`units.${index}.directorSocialName`) || '';
                    const unitDirectorBirthDate = watch(`units.${index}.directorBirthDate`) || '';
                    const unitDirectorGender = watch(`units.${index}.directorGender`) || Gender.NOT_INFORMED;
                    const linkedDirectorId = watch(`units.${index}.directorUserId`) || '';
                    const directorSearch = watch(`units.${index}.managerName`) || '';
                    const unitLogoValue = watch(`units.${index}.logo`) || '';
                    const unitLogoPreview = getSafeImageUrl(unitLogoValue);
                    const unitBannerValue = watch(`units.${index}.bannerImage`) || '';
                    const unitBannerPreview = getSafeImageUrl(unitBannerValue);
                    const filteredDirectors = institutionDirectors.filter((director) => {
                      if (!directorSearch.trim()) return true;
                      const normalizedSearch = directorSearch.toLowerCase();
                      return (
                        director.fullName.toLowerCase().includes(normalizedSearch) ||
                        (director.cpf ?? '').replace(/\D/g, '').includes(directorSearch.replace(/\D/g, ''))
                      );
                    });
                    const selectedDirector = institutionDirectors.find((director) => director.id === linkedDirectorId);

                    return (
                      <div
                        key={field.id}
                        className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-900/40"
                      >
                        <div className="mb-5 flex items-start justify-between gap-4">
                          <div>
                            <p className="text-base font-semibold text-gray-900 dark:text-white">
                              Escola/anexo {index + 1}
                            </p>
                            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                              Endereço, contato e responsável desta unidade.
                            </p>
                          </div>
                          {fields.length > 1 ? (
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={() => remove(index)}
                              className="rounded-lg text-red-600 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/20"
                              leftIcon={<TrashIcon className="h-4 w-4" />}
                            >
                              Remover
                            </Button>
                          ) : null}
                        </div>

                        <div className="flex flex-col gap-4 md:flex-row">
                          <div className="w-full md:w-4/5">
                            <Input
                              label="Nome oficial da escola/anexo *"
                              placeholder="Ex: Escola Municipal Anna Adelaide Bello"
                              value={watch(`units.${index}.name`) || ''}
                              onChange={(event) =>
                                setValue(`units.${index}.name`, sanitizeInstitutionName(event.target.value), {
                                  shouldDirty: true,
                                  shouldValidate: true,
                                })
                              }
                              error={unitNameError}
                              maxLength={50}
                            />
                          </div>

                          <div className="w-full md:w-1/5">
                            <Select
                              label="Status"
                              value={String(watch(`units.${index}.isActive`) ?? true)}
                              onChange={(event: ChangeEvent<HTMLSelectElement>) =>
                                setValue(`units.${index}.isActive`, event.target.value === 'true', {
                                  shouldDirty: true,
                                  shouldValidate: true,
                                })
                              }
                              options={[
                                { value: 'true', label: 'Ativa' },
                                { value: 'false', label: 'Inativa' },
                              ]}
                            />
                          </div>
                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-4">
                          <div className="md:col-span-2">
                            <Input
                              label="Nome de exibição"
                              placeholder="Ex: Escola Anna Adelaide"
                              value={watch(`units.${index}.displayName`) || ''}
                              onChange={(event) =>
                                setValue(`units.${index}.displayName`, event.target.value.slice(0, 80), {
                                  shouldDirty: true,
                                  shouldValidate: true,
                                })
                              }
                            />
                          </div>

                          <div>
                            <Input
                              label="Código da escola"
                              placeholder="Ex: EM-001"
                              value={watch(`units.${index}.code`) || ''}
                              onChange={(event) =>
                                setValue(`units.${index}.code`, event.target.value.slice(0, 40), {
                                  shouldDirty: true,
                                  shouldValidate: true,
                                })
                              }
                            />
                          </div>

                          <div>
                            <Input
                              label="Código INEP"
                              placeholder="Ex: 21012345"
                              value={watch(`units.${index}.inepCode`) || ''}
                              onChange={(event) =>
                                setValue(`units.${index}.inepCode`, event.target.value.replace(/\D/g, '').slice(0, 8), {
                                  shouldDirty: true,
                                  shouldValidate: true,
                                })
                              }
                              inputMode="numeric"
                            />
                          </div>

                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-4 md:col-span-2 md:grid-cols-2">
                          <div>
                            <Select
                              label="Tipo da unidade"
                              value={watch(`units.${index}.type`) || 'SEDE'}
                              onChange={(event: ChangeEvent<HTMLSelectElement>) =>
                                setValue(`units.${index}.type`, event.target.value, {
                                  shouldDirty: true,
                                  shouldValidate: true,
                                })
                              }
                              options={[
                                { value: 'SEDE', label: 'Sede' },
                                { value: 'ANEXO', label: 'Anexo' },
                              ]}
                            />
                          </div>

                          <div>
                            <Input
                              label="Slug da escola/anexo"
                              placeholder="Ex: escola-anna-adelaide"
                              value={watch(`units.${index}.slug`) || ''}
                              onChange={(event) =>
                                setValue(`units.${index}.slug`, slugify(event.target.value), {
                                  shouldDirty: true,
                                  shouldValidate: true,
                                })
                              }
                              helperText="Identificador opcional para a unidade."
                            />
                          </div>

                          <div className="md:col-span-2 rounded-xl border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-700 dark:bg-gray-950/20">
                            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                              Município vinculado
                            </p>
                            <p className="mt-1 text-sm font-medium text-gray-900 dark:text-white">
                              {institutionDisplayName || institutionName || 'Será preenchido ao salvar o município'}
                            </p>
                          </div>

                          <div className="md:col-span-2 grid grid-cols-1 gap-4 md:grid-cols-2">
                            <Controller
                              control={control}
                              name={`units.${index}.educationLevels`}
                              defaultValue={[]}
                              render={({ field }) => {
                                const selectedLevels = field.value ?? [];

                                return (
                                  <div>
                              <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                                Níveis de ensino
                              </p>
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                {EDUCATION_LEVEL_OPTIONS.map((level) => {
                                  const selected = selectedLevels.includes(level);
                                  return (
                                    <label
                                      key={level}
                                      className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 text-sm transition-colors ${
                                        selected
                                          ? 'border-primary-300 bg-primary-50 text-primary-800 dark:border-primary-700 dark:bg-primary-900/20 dark:text-primary-200'
                                          : 'border-gray-200 bg-white text-gray-700 hover:border-primary-200 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900/40 dark:text-gray-300 dark:hover:border-primary-800 dark:hover:bg-gray-800'
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={selected}
                                        onChange={(event) => {
                                          field.onChange(
                                            event.target.checked
                                              ? Array.from(new Set([...selectedLevels, level]))
                                              : selectedLevels.filter((item) => item !== level)
                                          );
                                        }}
                                        className="h-5 w-5 shrink-0 rounded border-gray-300 text-primary-600 focus:ring-2 focus:ring-primary-500 dark:border-gray-600"
                                      />
                                      <span className="font-medium">{level}</span>
                                    </label>
                                  );
                                })}
                              </div>
                                  </div>
                                );
                              }}
                            />

                            <Controller
                              control={control}
                              name={`units.${index}.shifts`}
                              defaultValue={[]}
                              render={({ field }) => {
                                const selectedShifts = field.value ?? [];

                                return (
                                  <div>
                              <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                                Turnos
                              </p>
                              <div className="grid grid-cols-2 gap-2">
                                {SHIFT_OPTIONS.map((shift) => {
                                  const selected = selectedShifts.includes(shift);
                                  return (
                                    <label
                                      key={shift}
                                      className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 text-sm transition-colors ${
                                        selected
                                          ? 'border-primary-300 bg-primary-50 text-primary-800 dark:border-primary-700 dark:bg-primary-900/20 dark:text-primary-200'
                                          : 'border-gray-200 bg-white text-gray-700 hover:border-primary-200 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900/40 dark:text-gray-300 dark:hover:border-primary-800 dark:hover:bg-gray-800'
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={selected}
                                        onChange={(event) => {
                                          field.onChange(
                                            event.target.checked
                                              ? Array.from(new Set([...selectedShifts, shift]))
                                              : selectedShifts.filter((item) => item !== shift)
                                          );
                                        }}
                                        className="h-5 w-5 shrink-0 rounded border-gray-300 text-primary-600 focus:ring-2 focus:ring-primary-500 dark:border-gray-600"
                                      />
                                      <span className="font-medium">{shift}</span>
                                    </label>
                                  );
                                })}
                              </div>
                                  </div>
                                );
                              }}
                            />
                          </div>

                          <div className="md:col-span-2">
                            <div className="grid grid-cols-1 gap-3 md:h-[20vh] md:min-h-[150px] md:grid-cols-2">
                              <section className="relative flex h-full min-h-[150px] flex-col justify-between overflow-hidden rounded-2xl border border-primary-100 bg-gradient-to-br from-primary-50/80 via-white to-white p-3 shadow-sm md:min-h-0 dark:border-primary-900/60 dark:from-primary-950/30 dark:via-gray-900 dark:to-gray-900">
                                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary-400 to-primary-600" />
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
                                      Logo própria da unidade
                                    </h4>
                                    <p className="mt-1 text-xs leading-4 text-gray-500 dark:text-gray-400">
                                      Identidade visual da escola.
                                    </p>
                                  </div>
                                  <span className="rounded-full bg-primary-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-primary-800 dark:bg-primary-900/60 dark:text-primary-200">
                                    Logo
                                  </span>
                                </div>

                                <div className="flex min-w-0 items-center gap-3 pt-2">
                                  <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl border border-primary-100 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
                                    {unitLogoPreview ? (
                                      <img
                                        src={unitLogoPreview}
                                        alt={`Prévia da logo de ${watch(`units.${index}.name`) || 'unidade'}`}
                                        className="h-full w-full object-contain p-1.5"
                                      />
                                    ) : (
                                      <PhotoIcon aria-hidden="true" className="h-7 w-7 text-primary-300" />
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-primary-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-primary-800 focus-within:ring-2 focus-within:ring-primary-500 focus-within:ring-offset-2 dark:focus-within:ring-offset-gray-900">
                                        <ArrowUpTrayIcon aria-hidden="true" className="h-4 w-4" />
                                        {uploadingBrandLogo === `unit-${index}` ? 'Enviando...' : 'Enviar logo'}
                                        <input
                                          type="file"
                                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                                          className="sr-only"
                                          disabled={uploadingBrandLogo !== null}
                                          onChange={(event) => {
                                            void handleUnitLogoUpload(index, event.target.files?.[0]);
                                            event.currentTarget.value = '';
                                          }}
                                        />
                                      </label>
                                      {unitLogoValue ? (
                                        <button
                                          type="button"
                                          onClick={() => setValue(`units.${index}.logo`, '', { shouldDirty: true })}
                                          className="rounded-md px-2 py-1 text-xs font-medium text-gray-500 transition hover:bg-red-50 hover:text-red-700 dark:text-gray-400 dark:hover:bg-red-950/30 dark:hover:text-red-300"
                                        >
                                          Remover
                                        </button>
                                      ) : null}
                                    </div>
                                    <p className="mt-2 text-[11px] leading-4 text-gray-500 dark:text-gray-400">
                                      PNG, JPG, WEBP ou SVG · até 5 MB
                                    </p>
                                  </div>
                                </div>
                              </section>

                              <section className="relative flex h-full min-h-[150px] flex-col justify-between overflow-hidden rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50/80 via-white to-white p-3 shadow-sm md:min-h-0 dark:border-emerald-900/50 dark:from-emerald-950/25 dark:via-gray-900 dark:to-gray-900">
                                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 to-emerald-600" />
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
                                      Banner da escola
                                    </h4>
                                    <p className="mt-1 text-xs leading-4 text-gray-500 dark:text-gray-400">
                                      Imagem exibida na lateral do login.
                                    </p>
                                  </div>
                                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
                                    Login
                                  </span>
                                </div>

                                <div className="flex min-w-0 items-center gap-3 pt-2">
                                  <div className="grid h-16 w-[52px] shrink-0 place-items-center overflow-hidden rounded-xl border border-emerald-100 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
                                    {unitBannerPreview ? (
                                      <img
                                        src={unitBannerPreview}
                                        alt={`Prévia do banner de ${watch(`units.${index}.name`) || 'unidade'}`}
                                        className="h-full w-full object-cover"
                                      />
                                    ) : (
                                      <PhotoIcon aria-hidden="true" className="h-6 w-6 text-emerald-300" />
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 focus-within:ring-2 focus-within:ring-emerald-500 focus-within:ring-offset-2 dark:focus-within:ring-offset-gray-900">
                                        <ArrowUpTrayIcon aria-hidden="true" className="h-4 w-4" />
                                        {uploadingBrandLogo === `unit-banner-${index}` ? 'Enviando...' : 'Enviar banner'}
                                        <input
                                          type="file"
                                          accept="image/png,image/jpeg,image/webp"
                                          className="sr-only"
                                          disabled={uploadingBrandLogo !== null}
                                          onChange={(event) => {
                                            void handleUnitBannerUpload(index, event.target.files?.[0]);
                                            event.currentTarget.value = '';
                                          }}
                                        />
                                      </label>
                                      {unitBannerValue ? (
                                        <button
                                          type="button"
                                          onClick={() => setValue(`units.${index}.bannerImage`, '', { shouldDirty: true })}
                                          className="rounded-md px-2 py-1 text-xs font-medium text-gray-500 transition hover:bg-red-50 hover:text-red-700 dark:text-gray-400 dark:hover:bg-red-950/30 dark:hover:text-red-300"
                                        >
                                          Remover
                                        </button>
                                      ) : null}
                                    </div>
                                    <p className="mt-2 text-[11px] leading-4 text-gray-500 dark:text-gray-400">
                                      Proporção 4:5 · recomendado 1600 × 2000 px · até 5 MB
                                    </p>
                                  </div>
                                </div>
                              </section>
                            </div>
                          </div>

                          <div className="md:col-span-2">
                            <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-700 dark:bg-gray-950/20">
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <p className="text-sm font-semibold text-gray-900 dark:text-white">
                                    Diretor do anexo
                                  </p>
                                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                    Cadastre um novo diretor ou vincule um já existente nesta instituição.
                                  </p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  <Button
                                    type="button"
                                    variant={directorMode === 'create' ? 'primary' : 'outline'}
                                    onClick={() => {
                                      setValue(`units.${index}.directorMode`, 'create', {
                                        shouldDirty: true,
                                      });
                                      setValue(`units.${index}.directorUserId`, '', {
                                        shouldDirty: true,
                                      });
                                    }}
                                    disabled={!institutionId}
                                    leftIcon={<PlusIcon className="h-4 w-4" />}
                                  >
                                    Cadastrar Diretor
                                  </Button>
                                  <Button
                                    type="button"
                                    variant={directorMode === 'link' ? 'primary' : 'outline'}
                                    onClick={() => {
                                      setValue(`units.${index}.directorMode`, 'link', {
                                        shouldDirty: true,
                                      });
                                      setValue(`units.${index}.directorFirstName`, '', {
                                        shouldDirty: true,
                                      });
                                      setValue(`units.${index}.directorLastName`, '', {
                                        shouldDirty: true,
                                      });
                                      setValue(`units.${index}.directorSocialName`, '', {
                                        shouldDirty: true,
                                      });
                                      setValue(`units.${index}.directorBirthDate`, '', {
                                        shouldDirty: true,
                                      });
                                      setValue(`units.${index}.directorGender`, Gender.NOT_INFORMED, {
                                        shouldDirty: true,
                                      });
                                      setValue(`units.${index}.directorCpf`, '', {
                                        shouldDirty: true,
                                      });
                                      setValue(`units.${index}.directorEmail`, '', {
                                        shouldDirty: true,
                                      });
                                      setValue(`units.${index}.directorPhone`, '', {
                                        shouldDirty: true,
                                      });
                                    }}
                                    disabled={!institutionId}
                                    leftIcon={<MagnifyingGlassIcon className="h-4 w-4" />}
                                  >
                                    Vincular Diretor
                                  </Button>
                                </div>
                              </div>

                              {!institutionId ? (
                                <p className="mt-3 text-xs text-amber-600 dark:text-amber-400">
                                  Salve a instituição primeiro para cadastrar ou vincular um diretor neste anexo.
                                </p>
                              ) : null}

                              {directorMode === 'create' ? (
                                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                                  <Input
                                    label="Nome do diretor *"
                                    placeholder="Ex: Maria"
                                    value={watch(`units.${index}.directorFirstName`) || ''}
                                    onChange={(event) =>
                                      setValue(
                                        `units.${index}.directorFirstName`,
                                        sanitizeInstitutionName(event.target.value),
                                        { shouldDirty: true, shouldValidate: true }
                                      )
                                    }
                                    leftIcon={<UserCircleIcon className="h-5 w-5" />}
                                    maxLength={50}
                                  />

                                  <Input
                                    label="Sobrenome do diretor *"
                                    placeholder="Ex: Oliveira"
                                    value={watch(`units.${index}.directorLastName`) || ''}
                                    onChange={(event) =>
                                      setValue(
                                        `units.${index}.directorLastName`,
                                        sanitizeInstitutionName(event.target.value),
                                        { shouldDirty: true, shouldValidate: true }
                                      )
                                    }
                                    maxLength={50}
                                  />

                                  <Input
                                    label="Nome social do diretor"
                                    placeholder="Nome pelo qual prefere ser chamado"
                                    value={unitDirectorSocialName}
                                    onChange={(event) =>
                                      setValue(
                                        `units.${index}.directorSocialName`,
                                        event.target.value,
                                        { shouldDirty: true, shouldValidate: true },
                                      )
                                    }
                                    maxLength={100}
                                  />

                                  <Input
                                    label="Data de nascimento"
                                    type="date"
                                    value={unitDirectorBirthDate}
                                    onChange={(event) =>
                                      setValue(
                                        `units.${index}.directorBirthDate`,
                                        event.target.value,
                                        { shouldDirty: true, shouldValidate: true },
                                      )
                                    }
                                  />

                                  <Input
                                    label="CPF do diretor"
                                    placeholder="Ex: 123.456.789-00"
                                    value={formatCpf(unitDirectorCpf)}
                                    onChange={(event) =>
                                      setValue(`units.${index}.directorCpf`, formatCpf(event.target.value), {
                                        shouldDirty: true,
                                        shouldValidate: true,
                                      })
                                    }
                                    inputMode="numeric"
                                  />

                                  <Select
                                    label="Sexo"
                                    options={DIRECTOR_GENDER_OPTIONS}
                                    value={unitDirectorGender}
                                    onChange={(event) =>
                                      setValue(
                                        `units.${index}.directorGender`,
                                        event.target.value as Gender,
                                        { shouldDirty: true, shouldValidate: true },
                                      )
                                    }
                                  />

                                  <Input
                                    label="Telefone do diretor"
                                    placeholder="Ex: (99) 9 9999-9999"
                                    value={formatPhone(unitDirectorPhone)}
                                    onChange={(event) =>
                                      setValue(`units.${index}.directorPhone`, formatPhone(event.target.value), {
                                        shouldDirty: true,
                                        shouldValidate: true,
                                      })
                                    }
                                    inputMode="numeric"
                                  />

                                  <div className="md:col-span-2">
                                    <Input
                                      label="Email do diretor *"
                                      type="email"
                                      placeholder="Ex: diretor@instituicao.com.br"
                                      value={watch(`units.${index}.directorEmail`) || ''}
                                      onChange={(event) =>
                                        setValue(`units.${index}.directorEmail`, event.target.value.trim(), {
                                          shouldDirty: true,
                                          shouldValidate: true,
                                        })
                                      }
                                    />
                                  </div>
                                </div>
                              ) : null}

                              {directorMode === 'link' ? (
                                <div className="mt-4 space-y-3">
                                  <Input
                                    label="Buscar diretor por nome ou CPF"
                                    placeholder="Digite nome ou CPF"
                                    value={directorSearch}
                                    onChange={(event) => {
                                      setValue(`units.${index}.directorUserId`, '', {
                                        shouldDirty: true,
                                      });
                                      setValue(`units.${index}.managerName`, event.target.value, {
                                        shouldDirty: true,
                                      });
                                    }}
                                    leftIcon={<MagnifyingGlassIcon className="h-5 w-5" />}
                                  />

                                  <div className="max-h-52 space-y-2 overflow-y-auto rounded-xl border border-gray-200 bg-white p-2 dark:border-gray-700 dark:bg-gray-900">
                                    {filteredDirectors.length === 0 ? (
                                      <p className="px-2 py-3 text-sm text-gray-500 dark:text-gray-400">
                                        Nenhum diretor encontrado para esta instituição.
                                      </p>
                                    ) : (
                                      filteredDirectors.map((director) => {
                                        const isSelected = linkedDirectorId === director.id;

                                        return (
                                          <button
                                            key={director.id}
                                            type="button"
                                            onClick={() => {
                                              setValue(`units.${index}.directorUserId`, director.id, {
                                                shouldDirty: true,
                                                shouldValidate: true,
                                              });
                                              setValue(`units.${index}.managerName`, director.fullName, {
                                                shouldDirty: true,
                                              });
                                            }}
                                            className={`flex w-full items-start justify-between rounded-xl border px-3 py-3 text-left transition-colors ${
                                              isSelected
                                                ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-900/20 dark:text-primary-300'
                                                : 'border-gray-200 hover:border-primary-300 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800'
                                            }`}
                                          >
                                            <div>
                                              <p className="text-sm font-semibold">{director.fullName}</p>
                                              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                                {director.cpf || 'CPF não informado'}{director.email ? ` • ${director.email}` : ''}
                                              </p>
                                            </div>
                                            {isSelected ? (
                                              <span className="rounded-full bg-primary-100 px-2 py-1 text-xs font-semibold text-primary-700 dark:bg-primary-900/30 dark:text-primary-300">
                                                Vinculado
                                              </span>
                                            ) : null}
                                          </button>
                                        );
                                      })
                                    )}
                                  </div>

                                  {selectedDirector ? (
                                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/20 dark:text-emerald-300">
                                      Diretor vinculado: <span className="font-semibold">{selectedDirector.fullName}</span>
                                    </div>
                                  ) : null}
                                </div>
                              ) : null}
                            </div>
                          </div>

                          <div>
                            <Input
                               label="Email da escola/anexo"
                              type="email"
                              placeholder="Ex: anna.adelaide@sesi.com.br"
                              value={watch(`units.${index}.email`) || ''}
                              onChange={(event) =>
                                setValue(`units.${index}.email`, event.target.value.trim(), {
                                  shouldDirty: true,
                                  shouldValidate: true,
                                })
                              }
                              error={unitEmailError}
                            />
                          </div>

                          <div>
                            <Input
                               label="Telefone da escola/anexo"
                              placeholder="Ex: (99) 9 9999-9999"
                              value={formatPhone(unitPhone)}
                              onChange={(event) =>
                                setValue(`units.${index}.phone`, formatPhone(event.target.value), {
                                  shouldDirty: true,
                                  shouldValidate: true,
                                })
                              }
                              error={unitPhoneError}
                              inputMode="numeric"
                            />
                          </div>

                          <div>
                            <Input
                              label="CEP"
                              value={unitZipCode ? formatCep(unitZipCode) : ''}
                              placeholder="Ex: 65000-000"
                              inputMode="numeric"
                              onChange={(event) =>
                                setValue(`units.${index}.zipCode`, formatCep(event.target.value), {
                                  shouldDirty: true,
                                  shouldValidate: true,
                                })
                              }
                              onBlur={() => void handleUnitCepBlur(index)}
                            />
                          </div>

                          <div>
                            <Select
                              label="Estado (UF)"
                              value={watch(`units.${index}.state`) || ''}
                              onChange={(event: ChangeEvent<HTMLSelectElement>) =>
                                setValue(`units.${index}.state`, event.target.value, {
                                  shouldDirty: true,
                                  shouldValidate: true,
                                })
                              }
                              options={[{ value: '', label: 'Selecione a UF' }, ...BRAZILIAN_UF_OPTIONS]}
                            />
                          </div>

                          <div className="md:col-span-2">
                            <Input
                              label="Logradouro"
                              placeholder="Ex: Av. Principal"
                              value={watch(`units.${index}.address`) || ''}
                              onChange={(event) =>
                                setValue(`units.${index}.address`, event.target.value, {
                                  shouldDirty: true,
                                  shouldValidate: true,
                                })
                              }
                            />
                          </div>

                          <div>
                            <Input
                              label="Número"
                              placeholder="Ex: 1000"
                              value={watch(`units.${index}.numero`) || ''}
                              onChange={(event) =>
                                setValue(`units.${index}.numero`, event.target.value.slice(0, 20), {
                                  shouldDirty: true,
                                  shouldValidate: true,
                                })
                              }
                            />
                          </div>

                          <div>
                            <Input
                              label="Complemento"
                              placeholder="Ex: Bloco B"
                              value={watch(`units.${index}.complemento`) || ''}
                              onChange={(event) =>
                                setValue(`units.${index}.complemento`, event.target.value.slice(0, 80), {
                                  shouldDirty: true,
                                  shouldValidate: true,
                                })
                              }
                            />
                          </div>

                          <div className="md:col-span-2">
                            <Input
                              label="Cidade"
                              placeholder="Ex: São Luís"
                              value={watch(`units.${index}.city`) || ''}
                              onChange={(event) =>
                                setValue(`units.${index}.city`, event.target.value.slice(0, 80), {
                                  shouldDirty: true,
                                  shouldValidate: true,
                                })
                              }
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === 'sistema' && (
              <div className="animate-in fade-in slide-in-from-bottom-2 space-y-6 duration-300">
                <TabHeader tab={tabs[3]} />

                <div className="space-y-4">
                  <div className="flex flex-col gap-4 md:flex-row">
                    <div className="w-full md:w-4/5">
                    <Input
                      label="Slug do município *"
                      placeholder="Ex: cururupu"
                      value={slugValue}
                      onChange={(event) => {
                        setSlugManuallyEdited(true);
                        setValue('slug', slugify(event.target.value), {
                          shouldDirty: true,
                          shouldValidate: true,
                        });
                      }}
                      error={slugError}
                      helperText="Será usado no acesso: https://seu-slug.grafoseducacional.com.br"
                    />
                    </div>

                    <div className="w-full md:w-1/5">
                    <Select
                      label="Status"
                      value={String(watch('isActive') ?? 'true')}
                      onChange={(event: ChangeEvent<HTMLSelectElement>) =>
                        setValue('isActive', event.target.value as 'true' | 'false', {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                      options={[
                        { value: 'true', label: 'Ativo' },
                        { value: 'false', label: 'Inativo' },
                      ]}
                    />
                    </div>
                  </div>

                  <div className="flex flex-col gap-4 md:flex-row">
                    <div className="w-full md:w-1/2">
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Logo da Prefeitura
                      </label>
                      <BrandLogoUploadCard
                        label="Logo da Prefeitura"
                        value={municipalityLogoValue}
                        preview={municipalityLogoPreview}
                        uploading={uploadingBrandLogo === 'logo'}
                        helperText="PNG, JPG, WEBP ou SVG · até 5 MB"
                        onUpload={(file) => void handleBrandLogoUpload('logo', file)}
                        onRemove={() => setValue('logo', '', { shouldDirty: true, shouldValidate: true })}
                      />
                    </div>
                    </div>

                    <div className="w-full md:w-1/2">
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Logo da SEMED
                      </label>
                      <BrandLogoUploadCard
                        label="Logo da SEMED"
                        value={semedLogoValue}
                        preview={semedLogoPreview}
                        uploading={uploadingBrandLogo === 'semedLogo'}
                        helperText="Opcional · PNG, JPG, WEBP ou SVG · até 5 MB"
                        onUpload={(file) => void handleBrandLogoUpload('semedLogo', file)}
                        onRemove={() => setValue('semedLogo', '', { shouldDirty: true, shouldValidate: true })}
                      />
                    </div>
                    </div>
                  </div>

                  {brandLogoError ? (
                    <p className="text-sm text-red-600 dark:text-red-400">{brandLogoError}</p>
                  ) : null}

                  <div className="flex flex-col gap-4 md:flex-row">
                    <div className="w-full md:w-1/2">
                    <Input
                      label="Cor principal"
                      type="color"
                      value={watch('brandPrimaryColor') || '#16a34a'}
                      onChange={(event) =>
                        setValue('brandPrimaryColor', event.target.value, {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                      helperText="Usada em destaques e identidade do município."
                    />
                    </div>

                    <div className="w-full md:w-1/2">
                    <Input
                      label="Cor complementar"
                      type="color"
                      value={watch('brandSecondaryColor') || '#0f766e'}
                      onChange={(event) =>
                        setValue('brandSecondaryColor', event.target.value, {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                      helperText="Usada como apoio visual nos relatórios."
                    />
                    </div>
                  </div>

                  <div className="w-full rounded-xl border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-700 dark:bg-gray-950/20">
                    <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
                      Configurações acadêmicas
                    </h4>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      Defina os padrões usados pela instituição. Eles poderão ser ajustados depois.
                    </p>
                    <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                      <Input
                        label="Média mínima"
                        type="number"
                        min={0}
                        max={10}
                        step={0.1}
                        value={academicSettings.passingGrade ?? 6}
                        onChange={(event) =>
                          setValue('academicSettings', {
                            ...academicSettings,
                            passingGrade: Number(event.target.value),
                          }, { shouldDirty: true, shouldValidate: true })
                        }
                      />
                      <Input
                        label="Frequência mínima (%)"
                        type="number"
                        min={0}
                        max={100}
                        value={academicSettings.minimumAttendance ?? 75}
                        onChange={(event) =>
                          setValue('academicSettings', {
                            ...academicSettings,
                            minimumAttendance: Number(event.target.value),
                          }, { shouldDirty: true, shouldValidate: true })
                        }
                      />
                      <Input
                        label="Períodos por ano"
                        type="number"
                        min={1}
                        max={12}
                        value={academicSettings.periodsPerYear ?? 4}
                        onChange={(event) =>
                          setValue('academicSettings', {
                            ...academicSettings,
                            periodsPerYear: Number(event.target.value),
                          }, { shouldDirty: true, shouldValidate: true })
                        }
                      />
                    </div>
                  </div>

                </div>
              </div>
            )}

            <div className="mt-8 flex items-center justify-between border-t border-gray-200 pt-6 dark:border-gray-700">
              <Button
                type="button"
                variant="outline"
                onClick={() => goToTab(activeIndex - 1)}
                disabled={activeIndex === 0}
                leftIcon={<ArrowLeftIcon className="h-4 w-4" />}
              >
                Anterior
              </Button>
              <Button
                type={activeIndex === tabs.length - 1 ? 'submit' : 'button'}
                onClick={() => {
                  if (activeIndex < tabs.length - 1) {
                    goToTab(activeIndex + 1);
                  }
                }}
                rightIcon={
                  activeIndex < tabs.length - 1 ? <ArrowRightIcon className="h-4 w-4" /> : undefined
                }
              >
                {activeIndex === tabs.length - 1 ? 'Salvar' : 'Próximo'}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
