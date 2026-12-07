'use client';

import { useParams } from 'next/navigation';
import LearnerGradesPortal from '../../../../aluno/shared/LearnerGradesPortal';

export default function ResponsibleChildGradesPage() {
  const params = useParams<{ id: string }>();
  return <LearnerGradesPortal studentUserId={params.id} />;
}
