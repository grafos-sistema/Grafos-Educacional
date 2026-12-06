'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarIcon,
  ClockIcon,
  BookOpenIcon,
  AcademicCapIcon,
} from '@heroicons/react/24/outline';
import { classSchedulesService } from '@/services/class-schedules.service';
import { usersService } from '@/services/users.service';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ResponsibleChildContext } from '@/components/parents/ResponsibleChildContext';

const DAYS_ORDER = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

export default function ParentChildSchedulePage() {
  const params = useParams();
  const childId = params?.id as string;

  // Buscar dados do filho
  const { data: child, isLoading: loadingChild } = useQuery({
    queryKey: ['child-details', childId],
    queryFn: () => usersService.findOne(childId),
    enabled: !!childId,
  });

  // Pegar a turma do filho
  const classId = child?.studentProfile?.classEnrollments?.[0]?.classId;

  // Buscar grade de horários da turma
  const { data: schedules = [], isLoading: loadingSchedules } = useQuery({
    queryKey: ['child-class-schedules', classId],
    queryFn: async () => {
      if (!classId) return [];
      try {
        return await classSchedulesService.getClassSchedulesFromApi(classId);
      } catch {
        return [];
      }
    },
    enabled: !!classId,
  });

  // Agrupar e ordenar horários
  const groupedSchedules = classSchedulesService.getFormattedSchedules(schedules);
  const isLoading = loadingChild || loadingSchedules;

  return (
    <div className="p-4 sm:p-6">
      <header className="mb-5">
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">Horários</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">Veja a grade de aulas do aluno selecionado.</p>
      </header>
      <ResponsibleChildContext childId={childId} />

      {isLoading ? (
        <div className="flex justify-center py-12">
          <LoadingSpinner size="lg" text="Carregando grade..." />
        </div>
      ) : !classId ? (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-12 text-center">
          <AcademicCapIcon className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
            Sem matrícula ativa
          </h3>
          <p className="text-gray-500 dark:text-gray-400">
            {child?.firstName} não está matriculado(a) em nenhuma turma no momento
          </p>
        </div>
      ) : schedules.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-12 text-center">
          <CalendarIcon className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
            Grade ainda não disponível
          </h3>
          <p className="text-gray-500 dark:text-gray-400">
            A grade de horários da turma ainda não foi cadastrada
          </p>
        </div>
      ) : (
        <>
          {/* Grade de Horários */}
          <div className="space-y-4">
            {DAYS_ORDER.map((day) => {
              const daySchedules = groupedSchedules[day] || [];
              if (daySchedules.length === 0) return null;

              return (
                <div key={day} className="bg-white dark:bg-gray-800 rounded-lg shadow-sm overflow-hidden">
                  <div className="border-b border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-700 dark:bg-gray-700/30 sm:px-5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-[5px] bg-primary-50 dark:bg-primary-950/40">
                        <span className="text-xs font-semibold text-primary-700 dark:text-primary-300">
                          {classSchedulesService.getDayAbbreviation(day)}
                        </span>
                      </div>
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                        {classSchedulesService.translateDayOfWeek(day)}
                      </h3>
                      <span className="ml-auto text-sm text-gray-500 dark:text-gray-400">
                        {daySchedules.length} {daySchedules.length === 1 ? 'aula' : 'aulas'}
                      </span>
                    </div>
                  </div>
                  <div className="p-4 space-y-3">
                    {daySchedules.map((schedule) => (
                      <div key={schedule.id} className="flex items-center gap-4 p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                        <div className="flex-shrink-0">
                          <div className="w-16 h-16 rounded-lg flex flex-col items-center justify-center"
                            style={{
                              backgroundColor: schedule.classSubject?.subject?.color
                                ? `${schedule.classSubject.subject.color}20`
                                : '#E5E7EB',
                            }}
                          >
                            <BookOpenIcon
                              className="h-6 w-6"
                              style={{ color: schedule.classSubject?.subject?.color || '#6B7280' }}
                            />
                          </div>
                        </div>
                        <div className="flex-1">
                          <h4 className="font-semibold text-gray-900 dark:text-white">
                            {schedule.classSubject?.subject?.name || 'Disciplina'}
                          </h4>
                          {schedule.classSubject?.teacher && (
                            <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                              Prof. {schedule.classSubject.teacher.user.firstName}{' '}
                              {schedule.classSubject.teacher.user.lastName}
                            </p>
                          )}
                        </div>
                        <div className="text-right">
                          <div className="flex items-center gap-2 text-gray-900 dark:text-white font-medium">
                            <ClockIcon className="h-5 w-5 text-blue-600" />
                            <span>{schedule.startTime} - {schedule.endTime}</span>
                          </div>
                          {schedule.room && (
                            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                              {schedule.room}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

        </>
      )}
    </div>
  );
}
