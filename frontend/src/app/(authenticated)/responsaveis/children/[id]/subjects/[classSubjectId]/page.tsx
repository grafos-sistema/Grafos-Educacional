'use client';

import { useParams } from 'next/navigation';
import LearnerSubjectDetailsPortal from '../../../../../aluno/shared/LearnerSubjectDetailsPortal';

export default function ResponsibleChildSubjectDetailsPage() {
  const params = useParams<{ id: string; classSubjectId: string }>();
  return <LearnerSubjectDetailsPortal classSubjectId={params.classSubjectId} studentUserId={params.id} />;
}
