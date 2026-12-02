import { usersService } from '@/services/users.service';
import type { CreateInstitutionUnitDto, InstitutionUnit } from '@/types/institution.types';
import { Gender, UserRole } from '@/types/user.types';

export type InstitutionUnitDirectorDraft = Partial<CreateInstitutionUnitDto> & {
  directorMode?: 'none' | 'create' | 'link';
  directorFirstName?: string;
  directorLastName?: string;
  directorSocialName?: string;
  directorBirthDate?: string;
  directorGender?: Gender;
  directorCpf?: string;
  directorEmail?: string;
  directorPhone?: string;
};

function trimToUndefined(value?: string) {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
}

function sanitizeDigits(value?: string) {
  const digits = value?.replace(/\D/g, '');
  return digits ? digits : undefined;
}

function buildDirectorName(firstName?: string, lastName?: string) {
  return [trimToUndefined(firstName), trimToUndefined(lastName)].filter(Boolean).join(' ');
}

export async function resolveInstitutionUnitDirectors(
  institutionId: string,
  persistedUnits: InstitutionUnit[],
  drafts: InstitutionUnitDirectorDraft[]
): Promise<CreateInstitutionUnitDto[]> {
  const persistedById = new Map(persistedUnits.map((unit) => [unit.id, unit]));

  return Promise.all(
    drafts.map(async (draft, index) => {
      const persistedUnit = (draft.id ? persistedById.get(draft.id) : undefined) ?? persistedUnits[index];

      const currentUnit = {
        ...(persistedUnit ? { ...persistedUnit, ...draft } : { ...draft }),
        name: (draft.name ?? persistedUnit?.name ?? '').trim(),
      };
      const unitName = currentUnit.name || 'novo anexo';

      if (draft.directorMode === 'create') {
        const firstName = trimToUndefined(draft.directorFirstName);
        const lastName = trimToUndefined(draft.directorLastName);
        const email = trimToUndefined(draft.directorEmail);

        if (!firstName || !lastName || !email) {
          throw new Error(
            `Preencha nome, sobrenome e email do diretor no anexo "${unitName}".`
          );
        }

        const createdDirector = await usersService.create({
          email,
          role: UserRole.DIRECTOR,
          firstName,
          lastName,
          socialName: trimToUndefined(draft.directorSocialName),
          birthDate: trimToUndefined(draft.directorBirthDate),
          gender: draft.directorGender ?? Gender.NOT_INFORMED,
          cpf: sanitizeDigits(draft.directorCpf),
          phone: sanitizeDigits(draft.directorPhone),
          institutionId,
          institutionIds: [institutionId],
          isActive: true,
        });

        return {
          ...currentUnit,
          managerName: buildDirectorName(firstName, lastName),
          directorUserId: createdDirector.id,
        };
      }

      if (draft.directorMode === 'link') {
        const directorUserId = trimToUndefined(draft.directorUserId);

        if (!directorUserId) {
          throw new Error(`Selecione um diretor válido para o anexo "${unitName}".`);
        }

        return {
          ...currentUnit,
          managerName: trimToUndefined(draft.managerName),
          directorUserId,
        };
      }

      return {
        ...currentUnit,
        managerName: undefined,
        directorUserId: undefined,
      };
    })
  );
}
