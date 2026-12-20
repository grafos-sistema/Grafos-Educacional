'use client';

import { useQuery } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { DashboardAvatar } from '@/components/dashboard/DashboardUI';
import { Select } from '@/components/ui/Select';
import { useAuthStore } from '@/stores/authStore';
import { parentsService, type ParentStudent } from '@/services/parents.service';
import { usersService } from '@/services/users.service';
import { UserRole } from '@/types/user.types';

export const RESPONSIBLE_SELECTED_CHILD_KEY = 'grafos-responsible-selected-child';

interface ResponsibleChildContextProps {
  childId: string;
  onChildChange?: (childId: string) => void;
}

export function ResponsibleChildContext({ childId, onChildChange }: ResponsibleChildContextProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuthStore();
  const activeRole = user?.activeProfile ?? user?.role;

  const { data: parentProfile } = useQuery({
    queryKey: ['parent-profile', user?.id],
    queryFn: () => usersService.findOne(user!.id),
    enabled: !!user?.id && activeRole === UserRole.PARENT,
  });

  const { data: children = [] } = useQuery<ParentStudent[]>({
    queryKey: ['parent-children', parentProfile?.parentProfile?.id],
    queryFn: () => parentsService.getChildren(parentProfile!.parentProfile!.id),
    enabled: !!parentProfile?.parentProfile?.id,
  });

  const selectedChild = children.find((item) => item.student.userId === childId);
  if (!selectedChild) return null;

  const className = selectedChild.enrollments[0]?.class.name || 'Turma não informada';
  const fullName = `${selectedChild.student.firstName} ${selectedChild.student.lastName}`.trim();

  const changeChild = (nextChildId: string) => {
    if (!nextChildId || nextChildId === childId) return;
    localStorage.setItem(RESPONSIBLE_SELECTED_CHILD_KEY, nextChildId);
    onChildChange?.(nextChildId);
    const currentChildRoute = pathname.match(/^\/responsaveis\/children\/[^/]+/);
    if (currentChildRoute) {
      router.replace(pathname.replace(currentChildRoute[0], `/responsaveis/children/${nextChildId}`));
    }
  };

  return (
    <section className="mb-5 flex min-h-14 flex-col gap-3 rounded-[5px] border border-gray-200 bg-white px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between dark:border-gray-700 dark:bg-gray-800">
      {children.length > 1 ? (
        <div className="min-w-0 flex-1">
          <p className="text-xs text-gray-600 dark:text-gray-300">Escolha qual aluno deseja acompanhar.</p>
        </div>
      ) : (
        <div className="flex min-w-0 items-center gap-2.5">
          <DashboardAvatar
            src={selectedChild.student.avatar}
            firstName={selectedChild.student.firstName}
            lastName={selectedChild.student.lastName}
            size="sm"
          />
          <div className="min-w-0">
            <strong className="block truncate text-sm font-medium text-gray-900 dark:text-white">{fullName}</strong>
            <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{className}</span>
          </div>
        </div>
      )}

      {children.length > 1 && (
        <div className="w-full sm:w-[280px] sm:flex-none">
          <Select
            value={childId}
            options={children.map((item) => ({
              value: item.student.userId,
              label: `${item.student.firstName} ${item.student.lastName} · ${item.enrollments[0]?.class.name || 'Sem turma'}`,
            }))}
            onChange={(event) => changeChild(event.target.value)}
            className="!h-[30px] !rounded-[5px] !px-3 !text-xs [&>span]:!text-xs"
          />
        </div>
      )}
    </section>
  );
}
