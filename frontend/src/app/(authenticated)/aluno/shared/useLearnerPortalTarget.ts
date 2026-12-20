'use client';

import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/authStore';
import { usersService } from '@/services/users.service';

/**
 * Supplies the logged-in student's profile or, in the responsible portal, the
 * profile of the child selected by the responsible route.
 */
export function useLearnerPortalTarget(studentUserId?: string) {
  const { user } = useAuthStore();
  const childQuery = useQuery({
    queryKey: ['responsible-child-portal-profile', studentUserId],
    queryFn: () => usersService.findOne(studentUserId!),
    enabled: Boolean(studentUserId),
  });

  const learner = studentUserId ? childQuery.data : user;

  return {
    learner,
    studentId: learner?.studentProfile?.id,
    institutionId: learner?.institutionId,
    isLoading: Boolean(studentUserId) && childQuery.isLoading,
    isError: Boolean(studentUserId) && childQuery.isError,
  };
}
