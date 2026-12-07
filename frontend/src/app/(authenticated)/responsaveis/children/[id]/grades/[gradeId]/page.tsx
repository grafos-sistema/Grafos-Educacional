'use client';

import { useParams } from 'next/navigation';
import LearnerGradeDetailsPortal from '../../../../../aluno/shared/LearnerGradeDetailsPortal';

export default function ResponsibleChildGradeDetailsPage() {
  const params = useParams<{ id: string; gradeId: string }>();
  return <LearnerGradeDetailsPortal gradeId={params.gradeId} studentUserId={params.id} />;
}
