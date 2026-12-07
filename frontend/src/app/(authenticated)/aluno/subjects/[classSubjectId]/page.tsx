'use client';

import { useParams } from 'next/navigation';
import LearnerSubjectDetailsPortal from '../../shared/LearnerSubjectDetailsPortal';

export default function StudentSubjectDetailsPage() {
  const params = useParams<{ classSubjectId: string }>();
  return <LearnerSubjectDetailsPortal classSubjectId={params.classSubjectId} />;
}
