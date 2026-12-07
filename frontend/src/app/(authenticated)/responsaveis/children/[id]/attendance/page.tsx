'use client';

import { useParams } from 'next/navigation';
import LearnerAttendancePortal from '../../../../aluno/shared/LearnerAttendancePortal';

export default function ResponsibleChildAttendancePage() {
  const params = useParams<{ id: string }>();
  return <LearnerAttendancePortal studentUserId={params.id} />;
}
