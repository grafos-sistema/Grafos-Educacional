'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircleIcon,
  ChevronRightIcon,
  DocumentDuplicateIcon,
  DocumentTextIcon,
  MagnifyingGlassIcon,
  PaperAirplaneIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';
import { useAuthStore } from '@/stores/authStore';
import { lessonPlansService } from '@/services/lesson-plans.service';
import { academicPeriodsService } from '@/services/academic-periods.service';
import { academicYearsService } from '@/services/academic-years.service';
import {
  LessonPlan,
  CreateLessonPlanDto,
  LessonPlanStatus,
  UpdateLessonPlanDto,
} from '@/types/lesson.types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/hooks/useToast';
import { useTeacherClassSubjects } from '@/hooks/useTeacherClassSubjects';

const statusLabels: Record<LessonPlanStatus, string> = {
  DRAFT: 'Rascunho',
  SUBMITTED: 'Aguardando Aprovação',
  APPROVED: 'Aprovado',
  REJECTED: 'Rejeitado',
};

export default function LessonPlansPage() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const toast = useToast();

  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedClassSubjectId, setSelectedClassSubjectId] = useState('');
  const [selectedAcademicYearId, setSelectedAcademicYearId] = useState('');
  const [selectedAcademicPeriodId, setSelectedAcademicPeriodId] = useState('');
  const [statusFilter, setStatusFilter] = useState<LessonPlanStatus | ''>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');
  const [sortBy, setSortBy] = useState<
    'recentes' | 'inicio' | 'titulo' | 'pendentes'
  >('recentes');
  const [showModal, setShowModal] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<LessonPlan | null>(null);
  const [viewMode, setViewMode] = useState(false);

  const [formData, setFormData] = useState<CreateLessonPlanDto>({
    title: '',
    description: '',
    startDate: '',
    endDate: '',
    objectives: '',
    content: '',
    methodology: '',
    resources: '',
    assessment: '',
    observations: '',
    classSubjectId: '',
    academicYearId: '',
    periodPlans: [],
    teacherId: user?.teacherProfile?.id || '',
    createdById: user?.id || '',
  });

  const { data: teacherSubjects = [], isLoading: loadingSubjects } =
    useTeacherClassSubjects();
  const classSubjectIdFromUrl = searchParams.get('classSubjectId') || '';
  const { data: academicYearsData } = useQuery({
    queryKey: ['lesson-plans-academic-years', user?.institutionId],
    queryFn: () =>
      academicYearsService.findAll({
        institutionId: user?.institutionId,
        limit: 100,
        page: 1,
      }),
    enabled: Boolean(user?.institutionId),
  });
  const academicYears = academicYearsData?.data ?? [];

  const academicYearIds = academicYears.map((academicYear) => academicYear.id);
  const { data: academicPeriods = [] } = useQuery({
    queryKey: ['academic-periods-lesson-plans', user?.institutionId, academicYearIds],
    queryFn: async () => {
      const results = await Promise.all(
        academicYearIds.map((academicYearId) =>
          academicPeriodsService.findAllFromApi({
            academicYearId,
            isActive: true,
            limit: 100,
            page: 1,
          }),
        ),
      );

      return results.flatMap((result) => result.data);
    },
    enabled: Boolean(user?.institutionId && academicYearIds.length > 0),
  });

  useEffect(() => {
    if (!selectedAcademicYearId && academicYears.length > 0) {
      const currentYear = new Date().getFullYear();
      const defaultYear =
        academicYears.find((year) => Number(year.year) === currentYear) ||
        academicYears.find((year) => year.isActive) ||
        academicYears[0];
      setSelectedAcademicYearId(defaultYear.id);
      setFormData((prev) => ({
        ...prev,
        academicYearId: defaultYear.id,
        startDate: defaultYear.startDate.split('T')[0],
        endDate: defaultYear.endDate.split('T')[0],
        periodPlans: academicPeriods
          .filter((period) => period.academicYearId === defaultYear.id)
          .map((period) => ({
            academicPeriodId: period.id,
            objectives: '',
            content: '',
          })),
      }));
    }
  }, [academicPeriods, academicYears, selectedAcademicYearId]);

  useEffect(() => {
    if (!selectedAcademicYearId || academicPeriods.length === 0) return;

    setFormData((current) => {
      if (
        current.academicYearId !== selectedAcademicYearId ||
        (current.periodPlans?.length ?? 0) > 0
      ) {
        return current;
      }

      const periodPlans = academicPeriods
        .filter((period) => period.academicYearId === selectedAcademicYearId)
        .map((period) => ({
          academicPeriodId: period.id,
          objectives: '',
          content: '',
        }));

      return periodPlans.length > 0 ? { ...current, periodPlans } : current;
    });
  }, [academicPeriods, selectedAcademicYearId]);

  useEffect(() => {
    if (!classSubjectIdFromUrl || teacherSubjects.length === 0) return;
    const hasMatchingSubject = teacherSubjects.some(
      (subject) => subject.id === classSubjectIdFromUrl,
    );
    if (hasMatchingSubject) {
      const selectedAssignment = teacherSubjects.find(
        (subject) => subject.id === classSubjectIdFromUrl,
      );
      setSelectedClassId(selectedAssignment?.classId || '');
      setSelectedClassSubjectId(classSubjectIdFromUrl);
      setFormData((prev) => ({
        ...prev,
        classSubjectId: classSubjectIdFromUrl,
      }));
    }
  }, [classSubjectIdFromUrl, teacherSubjects]);

  const classOptions = useMemo(
    () => [
      { value: '', label: 'Todas as turmas' },
      ...Array.from(
        new Map(
          teacherSubjects.map((item) => [
            item.classId,
            { value: item.classId, label: item.class?.name || 'Turma' },
          ]),
        ).values(),
      ),
    ],
    [teacherSubjects],
  );

  const subjectOptions = useMemo(() => {
    const filteredSubjects = selectedClassId
      ? teacherSubjects.filter((item) => item.classId === selectedClassId)
      : teacherSubjects;

    return [
      { value: '', label: 'Todas as disciplinas' },
      ...filteredSubjects.map((item) => ({
        value: item.id,
        label: `${item.subject?.name} • ${item.class?.name}`,
      })),
    ];
  }, [selectedClassId, teacherSubjects]);

  const academicYearOptions = useMemo(
    () => [
      { value: '', label: 'Todos os anos' },
      ...academicYears.map((year) => ({
        value: year.id,
        label: String(year.year),
      })),
    ],
    [academicYears],
  );
  const academicPeriodFilterOptions = useMemo(
    () => [
      { value: '', label: 'Todos os períodos' },
      ...academicPeriods
        .filter((period) => !selectedAcademicYearId || period.academicYearId === selectedAcademicYearId)
        .map((period) => ({ value: period.id, label: period.name })),
    ],
    [academicPeriods, selectedAcademicYearId],
  );

  const { data: plansData, isLoading: loadingPlans } = useQuery({
    queryKey: [
      'lesson-plans',
      user?.teacherProfile?.id,
      selectedAcademicYearId,
      statusFilter,
      startDateFilter,
      endDateFilter,
    ],
    queryFn: async () => {
      if (!user?.teacherProfile?.id) return [];

      const response = await lessonPlansService.findAll({
        teacherId: user.teacherProfile.id,
        academicYearId: selectedAcademicYearId || undefined,
        status: statusFilter || undefined,
        startDate: startDateFilter || undefined,
        endDate: endDateFilter || undefined,
        limit: 100,
      });

      return response.data;
    },
    enabled: Boolean(user?.teacherProfile?.id),
  });

  const plans = useMemo(() => {
    const filteredPlans = (plansData ?? []).filter((plan) => {
      if (
        selectedClassSubjectId &&
        plan.classSubjectId !== selectedClassSubjectId
      )
        return false;
      if (selectedClassId && plan.classSubject?.class?.id !== selectedClassId)
        return false;
      if (selectedAcademicPeriodId) {
        const hasSelectedPeriod =
          plan.academicPeriodId === selectedAcademicPeriodId ||
          plan.periodPlans?.some((period) => period.academicPeriodId === selectedAcademicPeriodId);
        if (!hasSelectedPeriod) return false;
      }
      if (searchTerm.trim()) {
        const search = searchTerm.trim().toLowerCase();
        const haystack = [
          plan.title,
          plan.description,
          plan.classSubject?.class?.name,
          plan.classSubject?.subject?.name,
          plan.academicPeriod?.name,
          plan.academicYear?.name,
          plan.academicYear?.year,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });

    return filteredPlans.sort((a, b) => {
      if (sortBy === 'pendentes') {
        if (
          a.status === LessonPlanStatus.SUBMITTED &&
          b.status !== LessonPlanStatus.SUBMITTED
        )
          return -1;
        if (
          a.status !== LessonPlanStatus.SUBMITTED &&
          b.status === LessonPlanStatus.SUBMITTED
        )
          return 1;
        return (
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
      }

      if (sortBy === 'inicio') {
        return (
          new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
        );
      }

      if (sortBy === 'titulo') {
        return a.title.localeCompare(b.title, 'pt-BR');
      }

      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [plansData, searchTerm, selectedAcademicPeriodId, selectedClassId, selectedClassSubjectId, sortBy]);

  // Mutation para criar
  const createMutation = useMutation({
    mutationFn: (data: CreateLessonPlanDto) => lessonPlansService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lesson-plans'] });
      toast.success('Plano criado! O plano de aula foi salvo como rascunho');
      setShowModal(false);
      resetForm();
    },
    onError: (error: any) => {
      const message =
        error?.response?.data?.message || 'Não foi possível salvar o plano';
      toast.error(message);
    },
  });

  // Mutation para atualizar
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateLessonPlanDto }) =>
      lessonPlansService.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lesson-plans'] });
      toast.success('Plano atualizado! As alterações foram salvas');
      setShowModal(false);
      setSelectedPlan(null);
      resetForm();
    },
    onError: (error: any) => {
      const message =
        error?.response?.data?.message || 'Não foi possível atualizar o plano';
      toast.error(message);
    },
  });

  // Mutation para deletar
  const deleteMutation = useMutation({
    mutationFn: (id: string) => lessonPlansService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lesson-plans'] });
      toast.success('Plano removido! O plano de aula foi excluído');
      setShowDeleteDialog(false);
      setSelectedPlan(null);
    },
    onError: (error: any) => {
      const message =
        error?.response?.data?.message || 'Não foi possível remover o plano';
      toast.error(message);
    },
  });

  // Mutation para submeter
  const submitMutation = useMutation({
    mutationFn: (id: string) => lessonPlansService.submit(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lesson-plans'] });
      toast.success('Plano submetido! O plano foi enviado para aprovação');
      setShowSubmitDialog(false);
      setSelectedPlan(null);
    },
    onError: (error: any) => {
      const message =
        error?.response?.data?.message || 'Não foi possível submeter o plano';
      toast.error(message);
    },
  });

  const getYearForClassSubject = (classSubjectId: string) =>
    teacherSubjects.find((item) => item.id === classSubjectId)?.class
      .academicYear?.id;

  const getPeriodSections = (
    academicYearId: string,
    existing: CreateLessonPlanDto['periodPlans'] = [],
  ) => {
    const existingById = new Map(
      (existing ?? []).map((section) => [section.academicPeriodId, section]),
    );

    return academicPeriods
      .filter((period) => period.academicYearId === academicYearId)
      .map(
        (period) =>
          existingById.get(period.id) ?? {
            academicPeriodId: period.id,
            objectives: '',
            content: '',
          },
      );
  };

  const getDefaultAcademicYearId = () =>
    getYearForClassSubject(selectedClassSubjectId) ||
    selectedAcademicYearId ||
    academicYears[0]?.id ||
    '';

  const getDefaultYearRange = (yearId: string) => {
    const year = academicYears.find((item) => item.id === yearId);
    return {
      startDate: year?.startDate?.split('T')[0] || '',
      endDate: year?.endDate?.split('T')[0] || '',
    };
  };

  const resetForm = (preferredYearId?: string) => {
    const nextYearId = preferredYearId || getDefaultAcademicYearId();
    const yearRange = getDefaultYearRange(nextYearId);

    setFormData({
      title: '',
      description: '',
      startDate: yearRange.startDate,
      endDate: yearRange.endDate,
      objectives: '',
      content: '',
      methodology: '',
      resources: '',
      assessment: '',
      observations: '',
      classSubjectId: selectedClassSubjectId,
      academicYearId: nextYearId,
      periodPlans: getPeriodSections(nextYearId),
      teacherId: user?.teacherProfile?.id || '',
      createdById: user?.id || '',
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedPlan) {
      updateMutation.mutate({
        id: selectedPlan.id,
        data: {
          title: formData.title,
          description: formData.description,
          startDate: formData.startDate,
          endDate: formData.endDate,
          objectives: formData.objectives,
          content: formData.content,
          methodology: formData.methodology,
          resources: formData.resources,
          assessment: formData.assessment,
          observations: formData.observations,
          periodPlans: selectedPlan.academicPeriodId
            ? undefined
            : formData.periodPlans,
        },
      });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleEdit = (plan: LessonPlan) => {
    setSelectedPlan(plan);
    setFormData({
      title: plan.title,
      description: plan.description,
      startDate: plan.startDate.split('T')[0],
      endDate: plan.endDate.split('T')[0],
      objectives: plan.objectives,
      content: plan.content,
      methodology: plan.methodology,
      resources: plan.resources,
      assessment: plan.assessment,
      observations: plan.observations || '',
      classSubjectId: plan.classSubjectId,
      academicYearId: plan.academicYearId,
      academicPeriodId: plan.academicPeriodId || undefined,
      periodPlans: plan.academicPeriodId
        ? []
        : getPeriodSections(plan.academicYearId, plan.periodPlans ?? []),
      teacherId: plan.teacherId,
      createdById: plan.createdById || user?.id || '',
    });
    setViewMode(false);
    setShowModal(true);
  };

  const handleView = (plan: LessonPlan) => {
    setSelectedPlan(plan);
    setFormData({
      title: plan.title,
      description: plan.description,
      startDate: plan.startDate.split('T')[0],
      endDate: plan.endDate.split('T')[0],
      objectives: plan.objectives,
      content: plan.content,
      methodology: plan.methodology,
      resources: plan.resources,
      assessment: plan.assessment,
      observations: plan.observations || '',
      classSubjectId: plan.classSubjectId,
      academicYearId: plan.academicYearId,
      academicPeriodId: plan.academicPeriodId || undefined,
      periodPlans: plan.academicPeriodId
        ? []
        : getPeriodSections(plan.academicYearId, plan.periodPlans ?? []),
      teacherId: plan.teacherId,
      createdById: plan.createdById || user?.id || '',
    });
    setViewMode(true);
    setShowModal(true);
  };

  const handleDelete = () => {
    if (selectedPlan) {
      deleteMutation.mutate(selectedPlan.id);
    }
  };

  const handleSubmitPlan = () => {
    if (selectedPlan) {
      submitMutation.mutate(selectedPlan.id);
    }
  };

  const updatePeriodSection = (
    academicPeriodId: string,
    field: 'objectives' | 'content',
    value: string,
  ) => {
    setFormData((current) => ({
      ...current,
      periodPlans: (current.periodPlans ?? []).map((section) =>
        section.academicPeriodId === academicPeriodId
          ? { ...section, [field]: value }
          : section,
      ),
    }));
  };

  const handleNewPlan = () => {
    if (!selectedClassSubjectId) {
      toast.error('Selecione a disciplina antes de criar um plano.');
      return;
    }
    resetForm(getYearForClassSubject(selectedClassSubjectId));
    setSelectedPlan(null);
    setViewMode(false);
    setShowModal(true);
  };

  const handleDuplicate = (plan: LessonPlan) => {
    setSelectedPlan(null);
    setViewMode(false);
    setFormData({
      title: `${plan.title} - Cópia`,
      description: plan.description,
      startDate: plan.startDate.split('T')[0],
      endDate: plan.endDate.split('T')[0],
      objectives: plan.objectives,
      content: plan.content,
      methodology: plan.methodology || '',
      resources: plan.resources || '',
      assessment: plan.assessment || '',
      observations: plan.observations || '',
      classSubjectId: plan.classSubjectId,
      academicYearId: plan.academicYearId,
      periodPlans: plan.academicPeriodId
        ? getPeriodSections(plan.academicYearId)
        : getPeriodSections(plan.academicYearId, plan.periodPlans ?? []),
      teacherId: user?.teacherProfile?.id || '',
      createdById: user?.id || '',
    });
    setSelectedClassId(plan.classSubject?.class?.id || '');
    setSelectedClassSubjectId(plan.classSubjectId);
    setShowModal(true);
  };

  return (
    <div className="p-6">
      <ConfirmDialog
        isOpen={showDeleteDialog}
        onClose={() => setShowDeleteDialog(false)}
        onConfirm={handleDelete}
        title="Confirmar exclusão"
        message="Tem certeza que deseja remover este plano de aula? Esta ação não pode ser desfeita."
        confirmText="Sim, excluir"
        cancelText="Cancelar"
      />

      <ConfirmDialog
        isOpen={showSubmitDialog}
        onClose={() => setShowSubmitDialog(false)}
        onConfirm={handleSubmitPlan}
        title="Submeter para aprovação"
        message="Deseja enviar este plano de aula para aprovação do coordenador? Após o envio, não será possível editar."
        confirmText="Sim, submeter"
        cancelText="Cancelar"
      />

      <header className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary-700">Portal do professor</p>
          <h1 className="mt-1 text-[25px] font-semibold tracking-[-0.025em] text-gray-900 dark:text-white">Plano de Ensino</h1>
          <p className="mt-1 text-[13px] text-gray-600 dark:text-gray-400">Organize seus planos por ano letivo, turma, disciplina e período.</p>
        </div>
        <a href="https://docs.grafoseducacional.com.br/documentacao" target="_blank" rel="noreferrer" className="hidden h-9 items-center rounded-[5px] border border-gray-200 bg-white px-3 text-xs font-medium text-gray-600 hover:bg-gray-50 sm:inline-flex dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">Ajuda</a>
      </header>

      <section className="mb-3 grid grid-cols-1 gap-3 rounded-[6px] border border-[#e3e5e9] bg-white p-[14px] dark:border-gray-700 dark:bg-gray-800 sm:grid-cols-2 lg:grid-cols-6">
        <div className="[&>div>span:first-child]:!mb-[5px] [&>div>span:first-child]:!text-[10px] [&>div>span:first-child]:!font-semibold">
          <Select label="Ano letivo" value={selectedAcademicYearId} onChange={(event) => { setSelectedAcademicYearId(event.target.value); setSelectedAcademicPeriodId(''); }} className="!h-[35px] !px-[10px] [&>span:first-of-type]:!text-[11px]" options={academicYearOptions} />
        </div>
        <div className="[&>div>span:first-child]:!mb-[5px] [&>div>span:first-child]:!text-[10px] [&>div>span:first-child]:!font-semibold">
          <Select label="Turma" value={selectedClassId} onChange={(event) => { setSelectedClassId(event.target.value); setSelectedClassSubjectId(''); }} className="!h-[35px] !px-[10px] [&>span:first-of-type]:!text-[11px]" options={classOptions} />
        </div>
        <div className="[&>div>span:first-child]:!mb-[5px] [&>div>span:first-child]:!text-[10px] [&>div>span:first-child]:!font-semibold">
          <Select label="Disciplina" value={selectedClassSubjectId} onChange={(event) => setSelectedClassSubjectId(event.target.value)} className="!h-[35px] !px-[10px] [&>span:first-of-type]:!text-[11px]" options={subjectOptions} />
        </div>
        <div className="[&>div>span:first-child]:!mb-[5px] [&>div>span:first-child]:!text-[10px] [&>div>span:first-child]:!font-semibold">
          <Select label="Período" value={selectedAcademicPeriodId} onChange={(event) => setSelectedAcademicPeriodId(event.target.value)} className="!h-[35px] !px-[10px] [&>span:first-of-type]:!text-[11px]" options={academicPeriodFilterOptions} />
        </div>
          <div className="[&>div>span:first-child]:!mb-[4px] [&>div>span:first-child]:!text-[10px] [&>div>span:first-child]:!font-semibold">
          <Input label="Buscar plano" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Título, turma ou disciplina" leftIcon={<MagnifyingGlassIcon className="h-4 w-4" />} className="!h-[35px] !pl-11 !pr-[10px] !text-[11px]" />
        </div>
        <div className="flex items-end">
          <Button onClick={handleNewPlan} leftIcon={<PlusIcon className="h-4 w-4" />} className="h-[35px] w-full !px-3 !text-[11px]">Novo plano</Button>
        </div>
      </section>

      {loadingSubjects || loadingPlans ? (
        <div className="flex justify-center rounded-[6px] border border-[#e3e5e9] bg-white py-12 dark:border-gray-700 dark:bg-gray-800">
          <LoadingSpinner size="lg" text={loadingSubjects ? 'Carregando disciplinas...' : 'Carregando planos...'} />
        </div>
      ) : teacherSubjects.length === 0 ? (
        <section className="rounded-[6px] border border-[#e3e5e9] bg-white p-10 text-center dark:border-gray-700 dark:bg-gray-800">
          <DocumentTextIcon className="mx-auto mb-3 h-9 w-9 text-gray-400" />
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Nenhuma disciplina vinculada</h2>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Você precisa ter uma disciplina vinculada para criar e organizar seus planos.</p>
        </section>
      ) : (
        <section className="overflow-hidden rounded-[6px] border border-[#e3e5e9] bg-white dark:border-gray-700 dark:bg-gray-800">
          <div className="border-b border-[#e3e5e9] px-4 py-3 dark:border-gray-700">
            <h2 className="text-sm font-semibold text-[#29384a] dark:text-white">Planos de ensino · {academicYears.find((year) => year.id === selectedAcademicYearId)?.year ?? new Date().getFullYear()}</h2>
            <p className="mt-1 text-[10px] text-gray-500 dark:text-gray-400">Consulte versões, períodos e retornos da coordenação.</p>
          </div>
          {plans.length ? (
            <div className="divide-y divide-[#e8ebef] px-4 dark:divide-gray-700">
              {plans.map((plan) => {
                const periodLabel = plan.academicPeriod?.name || (plan.periodPlans?.length ? `${plan.periodPlans.length} período(s)` : 'Anual');
                const statusLabel = plan.status === LessonPlanStatus.SUBMITTED ? 'Em revisão' : statusLabels[plan.status];
                return (
                  <article key={plan.id} className="group flex min-h-[68px] items-center gap-3 py-3">
                    <DocumentTextIcon className="h-[19px] w-[19px] shrink-0 text-gray-500" aria-hidden="true" />
                    <button type="button" onClick={() => handleView(plan)} className="min-w-0 flex-1 text-left">
                      <strong className="block truncate text-[11px] font-semibold text-[#29384a] hover:text-primary-700 dark:text-white">{plan.title}</strong>
                      <span className="mt-1 block truncate text-[9px] text-gray-500 dark:text-gray-400">{plan.classSubject?.class?.name || 'Turma'} · {plan.classSubject?.subject?.name || 'Disciplina'} · {periodLabel} · Atualizado em {new Date(plan.updatedAt).toLocaleDateString('pt-BR')}</span>
                    </button>
                    <span className={`hidden rounded-[4px] px-2 py-1 text-[9px] font-medium sm:inline-flex ${plan.status === LessonPlanStatus.APPROVED ? 'bg-green-50 text-green-800 dark:bg-green-900/30 dark:text-green-200' : plan.status === LessonPlanStatus.SUBMITTED ? 'bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200' : plan.status === LessonPlanStatus.REJECTED ? 'bg-red-50 text-red-800 dark:bg-red-900/30 dark:text-red-200' : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'}`}>{statusLabel}</span>
                    <div className="flex shrink-0 items-center gap-1">
                      {plan.academicPeriodId ? <button type="button" aria-label={`Duplicar ${plan.title}`} title="Duplicar" onClick={() => handleDuplicate(plan)} className="rounded-[4px] p-1.5 text-gray-500 hover:bg-gray-100 hover:text-primary-700 dark:hover:bg-gray-700"><DocumentDuplicateIcon className="h-4 w-4" /></button> : null}
                      {(plan.status === LessonPlanStatus.DRAFT || plan.status === LessonPlanStatus.REJECTED) ? <button type="button" aria-label={`Editar ${plan.title}`} title="Editar" onClick={() => handleEdit(plan)} className="rounded-[4px] p-1.5 text-gray-500 hover:bg-gray-100 hover:text-primary-700 dark:hover:bg-gray-700"><PencilIcon className="h-4 w-4" /></button> : null}
                      {(plan.status === LessonPlanStatus.DRAFT || plan.status === LessonPlanStatus.REJECTED) ? <button type="button" aria-label={`Enviar ${plan.title} para aprovação`} title="Enviar para aprovação" onClick={() => { setSelectedPlan(plan); setShowSubmitDialog(true); }} className="rounded-[4px] p-1.5 text-gray-500 hover:bg-gray-100 hover:text-primary-700 dark:hover:bg-gray-700"><PaperAirplaneIcon className="h-4 w-4" /></button> : null}
                      {plan.status === LessonPlanStatus.DRAFT ? <button type="button" aria-label={`Excluir ${plan.title}`} title="Excluir" onClick={() => { setSelectedPlan(plan); setShowDeleteDialog(true); }} className="rounded-[4px] p-1.5 text-gray-500 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-900/20"><TrashIcon className="h-4 w-4" /></button> : null}
                      <button type="button" aria-label={`Abrir ${plan.title}`} title="Abrir plano" onClick={() => handleView(plan)} className="rounded-[4px] border border-[#e3e5e9] p-1.5 text-gray-500 hover:border-primary-300 hover:text-primary-700 dark:border-gray-700 dark:hover:border-primary-700"><ChevronRightIcon className="h-4 w-4" /></button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="px-5 py-10 text-center">
              <DocumentTextIcon className="mx-auto mb-3 h-9 w-9 text-gray-400" />
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Nenhum plano encontrado</h3>
              <p className="mx-auto mt-1 max-w-lg text-xs text-gray-500 dark:text-gray-400">Ajuste os filtros ou crie um plano para a disciplina selecionada.</p>
              <Button onClick={handleNewPlan} leftIcon={<PlusIcon className="h-4 w-4" />} className="mt-4 !text-xs">Criar plano de ensino</Button>
            </div>
          )}
        </section>
      )}

      {/* Modal de Formulário */}
      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setSelectedPlan(null);
          setViewMode(false);
          resetForm();
        }}
        title={
          viewMode
            ? 'Visualizar Plano de Ensino'
            : selectedPlan
              ? 'Editar Plano de Ensino'
              : 'Novo Plano de Ensino'
        }
        size="xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label="Turma e Disciplina"
              value={formData.classSubjectId}
              onChange={(e) => {
                const classSubjectId = e.target.value;
                const nextYearId =
                  getYearForClassSubject(classSubjectId) ||
                  formData.academicYearId;
                const yearRange = getDefaultYearRange(nextYearId);
                setFormData({
                  ...formData,
                  classSubjectId,
                  academicYearId: nextYearId,
                  startDate: yearRange.startDate,
                  endDate: yearRange.endDate,
                  periodPlans: getPeriodSections(nextYearId),
                });
              }}
              options={[
                { value: '', label: 'Selecione...' },
                ...teacherSubjects.map((subject) => ({
                  value: subject.id,
                  label: `${subject.class?.name} • ${subject.subject?.name}`,
                })),
              ]}
              disabled={viewMode || Boolean(selectedPlan)}
            />
            <Select
              label="Ano letivo"
              value={formData.academicYearId}
              onChange={(e) => {
                const nextYearId = e.target.value;
                const yearRange = getDefaultYearRange(nextYearId);
                setSelectedAcademicYearId(nextYearId);
                setFormData({
                  ...formData,
                  academicYearId: nextYearId,
                  startDate: yearRange.startDate,
                  endDate: yearRange.endDate,
                  periodPlans: getPeriodSections(nextYearId),
                });
              }}
              options={academicYears.map((year) => ({
                value: year.id,
                label: year.name || String(year.year),
              }))}
              disabled={
                viewMode ||
                Boolean(selectedPlan) ||
                Boolean(getYearForClassSubject(formData.classSubjectId))
              }
            />
          </div>

          <Input
            label="Título"
            value={formData.title}
            onChange={(e) =>
              setFormData({ ...formData, title: e.target.value })
            }
            required
            disabled={viewMode}
            placeholder="Ex.: Plano Anual de Matemática"
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Descrição *
            </label>
            <textarea
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              required
              disabled={viewMode}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
              placeholder="Breve descrição do plano..."
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Data de Início"
              type="date"
              value={formData.startDate}
              onChange={(e) =>
                setFormData({ ...formData, startDate: e.target.value })
              }
              required
              disabled={viewMode}
            />
            <Input
              label="Data de Término"
              type="date"
              value={formData.endDate}
              onChange={(e) =>
                setFormData({ ...formData, endDate: e.target.value })
              }
              required
              disabled={viewMode}
            />
          </div>

          {!formData.academicPeriodId && (
            <section className="rounded-lg border border-[#e0e0e0] p-4 dark:border-gray-700">
              <div className="mb-3">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                  Planejamento por período
                </h3>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Organize os objetivos e conteúdos dentro de cada bimestre ou
                  período cadastrado no ano letivo.
                </p>
              </div>
              <div className="space-y-3">
                {(formData.periodPlans ?? []).map((section, index) => {
                  const academicPeriod = academicPeriods.find(
                    (period) => period.id === section.academicPeriodId,
                  );

                  return (
                    <details
                      key={section.academicPeriodId}
                      open={index === 0}
                      className="rounded-md border border-[#e3e5e9] bg-gray-50/70 p-3 dark:border-gray-700 dark:bg-gray-900/30"
                    >
                      <summary className="cursor-pointer text-sm font-medium text-gray-800 dark:text-gray-100">
                        {academicPeriod?.name || `Período ${index + 1}`}
                      </summary>
                      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                            Objetivos de aprendizagem *
                          </label>
                          <textarea
                            value={section.objectives}
                            onChange={(event) =>
                              updatePeriodSection(
                                section.academicPeriodId,
                                'objectives',
                                event.target.value,
                              )
                            }
                            required
                            disabled={viewMode}
                            rows={3}
                            className="w-full rounded-[5px] border border-[#e3e5e9] bg-white px-3 py-2 text-sm text-gray-900 focus:border-primary-500 focus:outline-none disabled:opacity-60 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                            placeholder="O que os estudantes deverão aprender neste período?"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                            Conteúdos previstos *
                          </label>
                          <textarea
                            value={section.content}
                            onChange={(event) =>
                              updatePeriodSection(
                                section.academicPeriodId,
                                'content',
                                event.target.value,
                              )
                            }
                            required
                            disabled={viewMode}
                            rows={3}
                            className="w-full rounded-[5px] border border-[#e3e5e9] bg-white px-3 py-2 text-sm text-gray-900 focus:border-primary-500 focus:outline-none disabled:opacity-60 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                            placeholder="Quais conteúdos serão trabalhados?"
                          />
                        </div>
                      </div>
                    </details>
                  );
                })}
              </div>
            </section>
          )}

          <div className="rounded-lg border border-gray-200 p-4 dark:border-gray-700">
            <div className="mb-3 text-sm font-semibold text-gray-900 dark:text-white">
              Objetivos e Conteúdo
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Objetivos de Aprendizagem *
              </label>
              <textarea
                value={formData.objectives}
                onChange={(e) =>
                  setFormData({ ...formData, objectives: e.target.value })
                }
                required
                disabled={viewMode}
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
                placeholder="Objetivos que os alunos devem alcançar..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Conteúdo Programático *
              </label>
              <textarea
                value={formData.content}
                onChange={(e) =>
                  setFormData({ ...formData, content: e.target.value })
                }
                required
                disabled={viewMode}
                rows={5}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
                placeholder="Conteúdos que serão abordados..."
              />
            </div>
          </div>

          <div className="rounded-lg border border-gray-200 p-4 dark:border-gray-700">
            <div className="mb-3 text-sm font-semibold text-gray-900 dark:text-white">
              Estratégia Pedagógica
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Metodologia *
              </label>
              <textarea
                value={formData.methodology}
                onChange={(e) =>
                  setFormData({ ...formData, methodology: e.target.value })
                }
                required
                disabled={viewMode}
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
                placeholder="Métodos e estratégias de ensino..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Recursos Necessários *
              </label>
              <textarea
                value={formData.resources}
                onChange={(e) =>
                  setFormData({ ...formData, resources: e.target.value })
                }
                required
                disabled={viewMode}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
                placeholder="Materiais e recursos necessários..."
              />
            </div>
          </div>

          <div className="rounded-lg border border-gray-200 p-4 dark:border-gray-700">
            <div className="mb-3 text-sm font-semibold text-gray-900 dark:text-white">
              Avaliação e Observações
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Avaliação *
              </label>
              <textarea
                value={formData.assessment}
                onChange={(e) =>
                  setFormData({ ...formData, assessment: e.target.value })
                }
                required
                disabled={viewMode}
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
                placeholder="Como os alunos serão avaliados..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Observações
              </label>
              <textarea
                value={formData.observations}
                onChange={(e) =>
                  setFormData({ ...formData, observations: e.target.value })
                }
                disabled={viewMode}
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
                placeholder="Observações adicionais..."
              />
            </div>
          </div>

          {!viewMode && (
            <div className="flex justify-end gap-3 pt-4">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setShowModal(false);
                  setSelectedPlan(null);
                  resetForm();
                }}
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                isLoading={createMutation.isPending || updateMutation.isPending}
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                {selectedPlan ? 'Atualizar' : 'Salvar Rascunho'}
              </Button>
            </div>
          )}

          {viewMode && (
            <div className="flex justify-end pt-4">
              <Button
                type="button"
                onClick={() => {
                  setShowModal(false);
                  setSelectedPlan(null);
                  setViewMode(false);
                }}
              >
                Fechar
              </Button>
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}
