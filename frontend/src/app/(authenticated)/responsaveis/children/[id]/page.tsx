'use client';

import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AcademicCapIcon, ArrowRightIcon, BookOpenIcon, CalendarDaysIcon, ClockIcon } from '@heroicons/react/24/outline';
import { usersService } from '@/services/users.service';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { DashboardAvatar } from '@/components/dashboard/DashboardUI';
import { ResponsibleChildContext } from '@/components/parents/ResponsibleChildContext';

export default function ChildDetailsPage() {
  const router = useRouter();
  const params = useParams();
  const childId = params.id as string;
  const { data: child, isLoading } = useQuery({
    queryKey: ['child-details', childId],
    queryFn: () => usersService.findOne(childId),
    enabled: Boolean(childId),
  });

  const classEnrollments = child?.studentProfile?.classEnrollments ?? [];
  const links = [
    { title: 'Notas', description: 'Médias e avaliações publicadas', icon: AcademicCapIcon, href: `/responsaveis/children/${childId}/grades` },
    { title: 'Frequência', description: 'Presenças e ocorrências', icon: CalendarDaysIcon, href: `/responsaveis/children/${childId}/attendance` },
    { title: 'Horários', description: 'Agenda de aulas', icon: ClockIcon, href: `/responsaveis/children/${childId}/schedule` },
    { title: 'Disciplinas', description: 'Matérias, professores e desempenho', icon: BookOpenIcon, href: `/responsaveis/children/${childId}/subjects` },
  ];

  return (
    <div className="p-4 sm:p-6">
      <header className="mb-5">
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">Informações do aluno</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">Acesse as informações escolares do filho selecionado.</p>
      </header>
      <ResponsibleChildContext childId={childId} />

      {isLoading ? (
        <div className="flex min-h-48 items-center justify-center"><LoadingSpinner size="lg" text="Carregando dados do aluno..." /></div>
      ) : !child ? (
        <div className="rounded-[5px] border border-gray-200 bg-white p-8 text-center text-sm text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">Não foi possível localizar as informações deste aluno.</div>
      ) : (
        <>
          <section className="mb-5 flex items-center gap-3 rounded-[5px] border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
            <DashboardAvatar src={child.avatar} firstName={child.firstName} lastName={child.lastName} size="lg" />
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-gray-900 dark:text-white">{child.firstName} {child.lastName}</h2>
              <p className="mt-0.5 text-sm text-gray-600 dark:text-gray-300">{classEnrollments.map((enrollment: any) => enrollment.class?.name).filter(Boolean).join(', ') || 'Nenhuma turma ativa vinculada'}</p>
              {child.studentProfile?.registrationNumber && <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">Matrícula {child.studentProfile.registrationNumber}</p>}
            </div>
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            {links.map(({ title, description, icon: Icon, href }) => (
              <button key={title} type="button" onClick={() => router.push(href)} className="flex items-center gap-3 rounded-[5px] border border-gray-200 bg-white p-4 text-left transition hover:border-primary-300 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700/40">
                <span className="rounded-[5px] bg-gray-100 p-2 text-gray-600 dark:bg-gray-700 dark:text-gray-300"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-gray-900 dark:text-white">{title}</span><span className="mt-0.5 block text-xs text-gray-500 dark:text-gray-400">{description}</span></span>
                <ArrowRightIcon className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
              </button>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
