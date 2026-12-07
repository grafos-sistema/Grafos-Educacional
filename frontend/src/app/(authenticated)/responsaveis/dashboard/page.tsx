'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRightIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  ClockIcon,
  ClipboardDocumentCheckIcon,
  MegaphoneIcon,
} from '@heroicons/react/24/outline';
import { useAuthStore } from '@/stores/authStore';
import { usersService } from '@/services/users.service';
import { parentsService, type ParentStudent } from '@/services/parents.service';
import { gradesService } from '@/services/grades.service';
import { attendancesService } from '@/services/attendances.service';
import { announcementsService } from '@/services/announcements.service';
import { eventsService } from '@/services/events.service';
import { GradeStatus } from '@/types/grade.types';
import { AttendanceStatus } from '@/types/attendance.types';
import { RESPONSIBLE_SELECTED_CHILD_KEY } from '@/components/parents/ResponsibleChildContext';
import { Select } from '@/components/ui/Select';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { DashboardAvatar } from '@/components/dashboard/DashboardUI';
import { calculateGradeAverage } from '@/lib/grade-average';

const numberLabel = (value: number | null) => value === null ? '—' : value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export default function PaisDashboard() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [selectedChildUserId, setSelectedChildUserId] = useState<string | null>(null);

  const { data: parentProfile, isLoading: loadingProfile } = useQuery({
    queryKey: ['parent-profile', user?.id],
    queryFn: () => usersService.findOne(user!.id),
    enabled: Boolean(user?.id),
  });
  const { data: children = [], isLoading: loadingChildren, isError: childrenError } = useQuery<ParentStudent[]>({
    queryKey: ['parent-children', parentProfile?.parentProfile?.id],
    queryFn: () => parentsService.getChildren(parentProfile!.parentProfile!.id),
    enabled: Boolean(parentProfile?.parentProfile?.id),
  });

  useEffect(() => {
    if (!children.length) return;
    const stored = localStorage.getItem(RESPONSIBLE_SELECTED_CHILD_KEY);
    const child = children.find((item) => item.student.userId === stored) ?? children[0];
    setSelectedChildUserId(child.student.userId);
    localStorage.setItem(RESPONSIBLE_SELECTED_CHILD_KEY, child.student.userId);
  }, [children]);

  const selectedChild = children.find((child) => child.student.userId === selectedChildUserId) ?? children[0];
  const childUserId = selectedChild?.student.userId;
  const { data: learner, isLoading: loadingLearner } = useQuery({
    queryKey: ['responsible-dashboard-learner', childUserId],
    queryFn: () => usersService.findOne(childUserId!),
    enabled: Boolean(childUserId),
  });
  const studentId = learner?.studentProfile?.id;
  const { data: grades = [], isLoading: loadingGrades } = useQuery({
    queryKey: ['responsible-dashboard-grades', studentId],
    queryFn: async () => studentId ? (await gradesService.findAllFromApi({ studentId, limit: 1000 })).data : [],
    enabled: Boolean(studentId),
  });
  const { data: attendance = [], isLoading: loadingAttendance } = useQuery({
    queryKey: ['responsible-dashboard-attendance', studentId],
    queryFn: () => studentId ? attendancesService.getStudentAttendances(studentId) : Promise.resolve([]),
    enabled: Boolean(studentId),
  });
  const { data: announcements = [], isLoading: loadingAnnouncements, isError: announcementsError } = useQuery({
    queryKey: ['responsible-dashboard-announcements', user?.id],
    queryFn: () => announcementsService.findActiveForUser(),
    enabled: Boolean(user),
    retry: 1,
  });
  const { data: upcomingEvents = [], isLoading: loadingEvents, isError: eventsError } = useQuery({
    queryKey: ['responsible-dashboard-upcoming-events', user?.id],
    queryFn: () => eventsService.findUpcoming(60),
    enabled: Boolean(user),
    retry: 1,
  });

  const publishedGrades = useMemo(() => grades.filter((grade) =>
    (grade.status === GradeStatus.PUBLISHED || grade.status === GradeStatus.FINAL) && grade.isVisibleToStudents !== false,
  ), [grades]);
  const average = calculateGradeAverage(publishedGrades);
  const attendanceRate = attendance.length
    ? attendance.filter((record) => [AttendanceStatus.PRESENT, AttendanceStatus.LATE, AttendanceStatus.EXCUSED].includes(record.status)).length / attendance.length * 100
    : null;
  const recentAnnouncements = useMemo(() => [...announcements]
    .sort((a, b) => (b.publishedAt || b.createdAt).localeCompare(a.publishedAt || a.createdAt))
    .slice(0, 3), [announcements]);
  const nextEvent = useMemo(() => [...upcomingEvents]
    .filter((event) => new Date(event.endDate || event.startDate).getTime() >= Date.now())
    .sort((a, b) => a.startDate.localeCompare(b.startDate))[0], [upcomingEvents]);

  const openChildSection = (section: 'grades' | 'attendance' | 'schedule' | 'subjects') => {
    if (!childUserId) return;
    localStorage.setItem(RESPONSIBLE_SELECTED_CHILD_KEY, childUserId);
    router.push(`/responsaveis/children/${childUserId}/${section}`);
  };
  const shortcuts = [
    { title: 'Notas', description: 'Médias e avaliações', icon: ClipboardDocumentCheckIcon, section: 'grades' as const },
    { title: 'Frequência', description: 'Presenças e ocorrências', icon: CalendarDaysIcon, section: 'attendance' as const },
    { title: 'Horários', description: 'Agenda de aulas', icon: ClockIcon, section: 'schedule' as const },
    { title: 'Disciplinas', description: 'Matérias e professores', icon: BookOpenIcon, section: 'subjects' as const },
  ];
  const isSummaryLoading = loadingLearner || loadingGrades || loadingAttendance;

  if (!user || loadingProfile || loadingChildren) {
    return <div className="flex min-h-[50vh] items-center justify-center"><LoadingSpinner size="lg" text="Carregando o portal da família..." /></div>;
  }

  return (
    <main className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div><div className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-700 dark:text-primary-300">PORTAL DA FAMÍLIA</div><h1 className="mt-1 text-2xl font-semibold text-gray-900 dark:text-white">Olá, {user.firstName}</h1><p className="mt-1 text-sm text-gray-600 dark:text-gray-400">Acompanhe a rotina e o desenvolvimento escolar.</p></div>
        {selectedChild && children.length > 1 && <div className="w-full sm:w-[330px]"><Select aria-label="Selecionar filho" value={childUserId ?? ''} options={children.map((child) => ({ value: child.student.userId, label: `${child.student.firstName} ${child.student.lastName} · ${child.enrollments[0]?.class.name || 'Sem turma'}` }))} onChange={(event) => { setSelectedChildUserId(event.target.value); localStorage.setItem(RESPONSIBLE_SELECTED_CHILD_KEY, event.target.value); }} className="!h-[30px] !rounded-[5px] !px-3 !text-xs [&>span]:!text-xs" /> </div>}
      </header>

      {childrenError ? (
        <section className="rounded-[5px] border border-red-200 bg-white p-6 text-sm text-red-700 dark:border-red-900 dark:bg-gray-800 dark:text-red-300" role="alert">Não foi possível carregar os vínculos dos alunos. Atualize a página para tentar novamente.</section>
      ) : !selectedChild ? (
        <section className="rounded-[5px] border border-gray-200 bg-white p-8 dark:border-gray-700 dark:bg-gray-800"><h2 className="font-semibold text-gray-900 dark:text-white">Nenhum filho vinculado</h2><p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Quando a secretaria registrar o vínculo, as informações escolares aparecerão aqui.</p></section>
      ) : (
        <>
          <section className="grid gap-4 rounded-[5px] border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800 md:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))] md:items-center">
            <div className="flex min-w-0 items-center gap-3">
              <DashboardAvatar src={selectedChild.student.avatar} firstName={selectedChild.student.firstName} lastName={selectedChild.student.lastName} size="lg" />
              <div className="min-w-0"><h2 className="truncate font-semibold text-gray-900 dark:text-white">{selectedChild.student.firstName} {selectedChild.student.lastName}</h2><p className="mt-0.5 truncate text-sm text-gray-500 dark:text-gray-400">{selectedChild.enrollments[0]?.class.name || 'Sem turma vinculada'}</p><p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Matrícula {selectedChild.student.registrationNumber}</p></div>
            </div>
            <div className="border-t border-gray-100 pt-3 md:border-l md:border-t-0 md:pl-4 md:pt-0 dark:border-gray-700"><span className="text-xs text-gray-500 dark:text-gray-400">Média publicada</span><strong className="mt-1 block text-xl font-semibold text-gray-900 dark:text-white">{isSummaryLoading ? '—' : numberLabel(average)}</strong></div>
            <div className="border-t border-gray-100 pt-3 md:border-l md:border-t-0 md:pl-4 md:pt-0 dark:border-gray-700"><span className="text-xs text-gray-500 dark:text-gray-400">Frequência</span><strong className="mt-1 block text-xl font-semibold text-gray-900 dark:text-white">{isSummaryLoading || attendanceRate === null ? '—' : `${Math.round(attendanceRate)}%`}</strong></div>
            <div className="border-t border-gray-100 pt-3 md:border-l md:border-t-0 md:pl-4 md:pt-0 dark:border-gray-700"><span className="text-xs text-gray-500 dark:text-gray-400">Próximo evento</span><strong className="mt-1 block truncate text-sm font-semibold text-gray-900 dark:text-white">{loadingEvents ? '—' : nextEvent?.title || 'Nenhum previsto'}</strong></div>
          </section>

          <section aria-label="Acesso rápido" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {shortcuts.map(({ title, description, icon: Icon, section }) => <button key={title} type="button" onClick={() => openChildSection(section)} className="group flex items-center gap-3 rounded-[5px] border border-gray-200 bg-white p-4 text-left transition hover:border-primary-300 hover:bg-primary-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700/40"><span className="rounded-[5px] bg-gray-100 p-2.5 text-gray-600 group-hover:bg-primary-100 group-hover:text-primary-700 dark:bg-gray-700 dark:text-gray-300"><Icon className="h-5 w-5" aria-hidden="true" /></span><span className="min-w-0 flex-1"><strong className="block text-sm text-gray-900 dark:text-white">{title}</strong><small className="mt-0.5 block text-xs text-gray-500 dark:text-gray-400">{description}</small></span><ArrowRightIcon className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" /></button>)}
          </section>

          <div className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
            <section className="overflow-hidden rounded-[5px] border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
              <div className="flex items-center gap-2 border-b border-gray-200 px-4 py-3 dark:border-gray-700"><MegaphoneIcon className="h-5 w-5 text-gray-500 dark:text-gray-400" aria-hidden="true" /><div><h2 className="font-semibold text-gray-900 dark:text-white">Comunicados</h2><p className="text-xs text-gray-500 dark:text-gray-400">Avisos recentes da escola.</p></div><button type="button" onClick={() => router.push('/communication')} className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-primary-700 hover:underline dark:text-primary-300">Ver todos <ArrowRightIcon className="h-3.5 w-3.5" /></button></div>
              {loadingAnnouncements ? <div className="flex justify-center py-8"><LoadingSpinner size="md" /></div> : announcementsError ? <p className="p-4 text-sm text-gray-500 dark:text-gray-400">Não foi possível carregar os comunicados agora.</p> : recentAnnouncements.length ? <div className="divide-y divide-gray-100 dark:divide-gray-700">{recentAnnouncements.map((item) => <article key={item.id} className="px-4 py-3"><h3 className="text-sm font-medium text-gray-900 dark:text-white">{item.title}</h3><p className="mt-1 line-clamp-2 text-xs text-gray-500 dark:text-gray-400">{item.content}</p></article>)}</div> : <p className="p-4 text-sm text-gray-500 dark:text-gray-400">Nenhum comunicado disponível.</p>}
            </section>
            <section className="overflow-hidden rounded-[5px] border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
              <div className="flex items-center gap-2 border-b border-gray-200 px-4 py-3 dark:border-gray-700"><CalendarDaysIcon className="h-5 w-5 text-gray-500 dark:text-gray-400" aria-hidden="true" /><div><h2 className="font-semibold text-gray-900 dark:text-white">Próximo evento</h2><p className="text-xs text-gray-500 dark:text-gray-400">Na agenda da instituição.</p></div></div>
              {loadingEvents ? <div className="flex justify-center py-8"><LoadingSpinner size="md" /></div> : eventsError ? <p className="p-4 text-sm text-gray-500 dark:text-gray-400">Não foi possível carregar a agenda agora.</p> : nextEvent ? <div className="p-4"><div className="text-xs font-medium uppercase text-primary-700 dark:text-primary-300">{new Date(nextEvent.startDate).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}</div><h3 className="mt-2 font-semibold text-gray-900 dark:text-white">{nextEvent.title}</h3>{nextEvent.description && <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{nextEvent.description}</p>}{nextEvent.location && <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">{nextEvent.location}</p>}<button type="button" onClick={() => router.push('/communication')} className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-primary-700 hover:underline dark:text-primary-300">Abrir calendário <ArrowRightIcon className="h-3.5 w-3.5" /></button></div> : <div className="p-4"><p className="text-sm text-gray-500 dark:text-gray-400">Nenhum evento próximo cadastrado.</p><button type="button" onClick={() => router.push('/communication')} className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary-700 hover:underline dark:text-primary-300">Consultar calendário <ArrowRightIcon className="h-3.5 w-3.5" /></button></div>}
            </section>
          </div>
        </>
      )}
    </main>
  );
}
