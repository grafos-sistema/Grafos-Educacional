'use client';

import { useParams } from 'next/navigation';
import StudentAgenda from '../../../../aluno/StudentAgenda';

export default function ResponsibleChildSchedulePage() {
  const params = useParams<{ id: string }>();
  return <StudentAgenda view="schedule" studentUserId={params.id} />;
}
