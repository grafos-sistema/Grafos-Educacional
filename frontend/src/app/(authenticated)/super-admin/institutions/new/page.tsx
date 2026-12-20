'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { toast } from 'react-hot-toast';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';
import { Button } from '@/components/ui/Button';
import {
  InstitutionFormTabs,
  type InstitutionFormValues,
} from '@/components/institutions/InstitutionFormTabs';
import { institutionsService } from '@/services/institutions.service';
import { presentFriendlyError } from '@/lib/friendly-error';
import { Gender } from '@/types/user.types';

const normalizeIsActive = (value?: InstitutionFormValues['isActive']) =>
  value === true || value === 'true';

export default function NewInstitutionPage() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<InstitutionFormValues>({
    defaultValues: {
      name: '',
      displayName: '',
      slug: '',
      ibgeCode: '',
      email: '',
      phone: '',
      website: '',
      zipCode: '',
      address: '',
      numero: '',
      complemento: '',
      city: '',
      state: '',
      country: 'BR',
      logo: '',
      semedLogo: '',
      academicSettings: {
        passingGrade: 6,
        minimumAttendance: 75,
        periodsPerYear: 4,
      },
      brandPrimaryColor: '#16a34a',
      brandSecondaryColor: '#0f766e',
      isActive: true,
      units: [
        {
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
          phone: '',
          zipCode: '',
          address: '',
          numero: '',
          complemento: '',
          city: '',
          state: '',
          isActive: true,
        },
      ],
    },
  });

  const onSubmit = async (data: InstitutionFormValues) => {
    try {
      setIsSubmitting(true);
      await institutionsService.create({
        ...data,
        isActive: normalizeIsActive(data.isActive),
      });

      toast.success('Município cadastrado com sucesso!');
      router.push('/super-admin/institutions');
    } catch (error: unknown) {
      presentFriendlyError(
        error,
        'Nao foi possivel cadastrar a instituicao agora. Verifique os dados e tente novamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full p-6">
      <div className="mb-6 pt-1">
        <div className="mb-1 flex items-center gap-3">
          <Button
            variant="ghost"
            onClick={() => router.back()}
            className="flex h-9 w-9 items-center justify-center rounded-full p-2"
            aria-label="Voltar"
          >
            <ArrowLeftIcon className="h-5 w-5" />
          </Button>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white sm:text-2xl">
            Novo município
          </h1>
        </div>
        <p className="ml-12 text-sm text-gray-600 dark:text-gray-400">
          Cadastre o município, suas escolas/anexos e as marcas institucionais.
        </p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <InstitutionFormTabs form={form} />

        <div className="flex justify-end gap-3 border-t border-gray-200 pt-4 dark:border-gray-700">
          <Button
            type="button"
            variant="secondary"
            onClick={() => router.back()}
            disabled={isSubmitting}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            isLoading={isSubmitting}
          >
            Cadastrar município
          </Button>
        </div>
      </form>
    </div>
  );
}
