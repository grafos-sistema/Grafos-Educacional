'use client';

import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowRightIcon, UserGroupIcon } from '@heroicons/react/24/outline';
import { useAuthStore } from '@/stores/authStore';
import { usersService } from '@/services/users.service';
import { parentsService, type ParentStudent } from '@/services/parents.service';
import { UserRole } from '@/types/user.types';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { DashboardAvatar } from '@/components/dashboard/DashboardUI';
import { RESPONSIBLE_SELECTED_CHILD_KEY } from '@/components/parents/ResponsibleChildContext';

export default function ParentChildrenPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const activeRole = user?.activeProfile ?? user?.role;

  const { data: parentProfile, isLoading: loadingProfile } = useQuery({
    queryKey: ['parent-profile', user?.id],
    queryFn: () => usersService.findOne(user!.id),
    enabled: !!user?.id && activeRole === UserRole.PARENT,
  });

  const { data: children, isLoading: loadingChildren } = useQuery<ParentStudent[]>({
    queryKey: ['parent-children', parentProfile?.parentProfile?.id],
    queryFn: () => parentsService.getChildren(parentProfile!.parentProfile!.id),
    enabled: !!parentProfile?.parentProfile?.id,
  });

  if (!user || loadingProfile || loadingChildren) {
    return <div className="flex min-h-[50vh] items-center justify-center"><LoadingSpinner size="lg" text="Carregando filhos..." /></div>;
  }

  const openChild = (child: ParentStudent) => {
    localStorage.setItem(RESPONSIBLE_SELECTED_CHILD_KEY, child.student.userId);
    router.push(`/responsaveis/children/${child.student.userId}`);
  };

  return (
    <div className="p-4 sm:p-6">
      <header className="mb-5">
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">Meus filhos</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">Consulte os vínculos escolares e escolha o aluno que deseja acompanhar.</p>
      </header>

      {!children?.length ? (
        <section className="rounded-[5px] border border-gray-200 bg-white p-10 text-center dark:border-gray-700 dark:bg-gray-800">
          <UserGroupIcon className="mx-auto mb-3 h-9 w-9 text-gray-400" aria-hidden="true" />
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">Nenhum filho vinculado</h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Entre em contato com a secretaria para conferir o vínculo escolar.</p>
        </section>
      ) : (
        <section className="overflow-hidden rounded-[5px] border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800" aria-label="Alunos vinculados">
          <div className="divide-y divide-gray-200 dark:divide-gray-700">
            {children.map((child) => {
              const classNames = child.enrollments.map((enrollment) => enrollment.class.name).filter(Boolean);
              const details = [classNames.join(', '), child.student.registrationNumber ? `Matrícula ${child.student.registrationNumber}` : null].filter(Boolean).join(' · ');
              return (
                <button
                  key={child.student.userId}
                  type="button"
                  onClick={() => openChild(child)}
                  className="flex w-full items-center gap-3 px-4 py-4 text-left transition hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500 dark:hover:bg-gray-700/40 sm:px-5"
                >
                  <DashboardAvatar src={child.student.avatar} firstName={child.student.firstName} lastName={child.student.lastName} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-gray-900 dark:text-white">{child.student.firstName} {child.student.lastName}</span>
                    <span className="mt-0.5 block truncate text-xs text-gray-500 dark:text-gray-400">{details || 'Nenhuma turma ativa vinculada'}</span>
                  </span>
                  <span className="hidden text-xs font-medium text-primary-700 sm:inline dark:text-primary-300">Acessar informações</span>
                  <ArrowRightIcon className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
