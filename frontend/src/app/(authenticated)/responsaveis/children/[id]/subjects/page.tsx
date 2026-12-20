'use client';

import { useParams } from 'next/navigation';
import LearnerSubjectsPortal from '../../../../aluno/shared/LearnerSubjectsPortal';

export default function ResponsibleChildSubjectsPage() {
  const params = useParams<{ id: string }>();
  return <LearnerSubjectsPortal studentUserId={params.id} />;
}
