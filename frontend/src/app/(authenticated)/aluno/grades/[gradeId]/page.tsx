'use client';

import { useParams } from 'next/navigation';
import LearnerGradeDetailsPortal from '../../shared/LearnerGradeDetailsPortal';

export default function StudentGradeDetailsPage() {
  const params = useParams<{ gradeId: string }>();
  return <LearnerGradeDetailsPortal gradeId={params.gradeId} />;
}
