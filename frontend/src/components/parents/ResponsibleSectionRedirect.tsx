'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { parentsService, type ParentStudent } from '@/services/parents.service';
import { usersService } from '@/services/users.service';
import { useAuthStore } from '@/stores/authStore';
import { UserRole } from '@/types/user.types';
import { RESPONSIBLE_SELECTED_CHILD_KEY } from './ResponsibleChildContext';

export type ResponsibleSection = 'grades' | 'attendance' | 'schedule' | 'subjects';

interface ResponsibleSectionRedirectProps {
  section: ResponsibleSection;
}

export function ResponsibleSectionRedirect({ section }: ResponsibleSectionRedirectProps) {
  const router = useRouter();
  const { user } = useAuthStore();
  const activeRole = user?.activeProfile ?? user?.role;
  const [storedChildId, setStoredChildId] = useState<string | null>(null);
  const [storageReady, setStorageReady] = useState(false);

  useEffect(() => {
    setStoredChildId(localStorage.getItem(RESPONSIBLE_SELECTED_CHILD_KEY));
    setStorageReady(true);
  }, []);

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

  useEffect(() => {
    if (!storageReady || !children) return;
    if (children.length === 0) {
      router.replace('/responsaveis/children');
      return;
    }

    const selectedChild = children.find((item) => item.student.userId === storedChildId) ?? children[0];
    const childId = selectedChild.student.userId;
    localStorage.setItem(RESPONSIBLE_SELECTED_CHILD_KEY, childId);
    router.replace(`/responsaveis/children/${childId}/${section}`);
  }, [children, router, section, storageReady, storedChildId]);

  if (!user || loadingProfile || loadingChildren || !storageReady || !children) {
    return <div className="flex min-h-[40vh] items-center justify-center"><LoadingSpinner size="lg" text="Carregando informações do aluno..." /></div>;
  }

  return <div className="flex min-h-[40vh] items-center justify-center"><LoadingSpinner size="lg" text="Abrindo menu..." /></div>;
}
