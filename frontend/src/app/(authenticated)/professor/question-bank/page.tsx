'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import {
  FunnelIcon,
  MagnifyingGlassIcon,
  DocumentTextIcon,
  EyeIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline';
import { questionsService } from '@/services/questions.service';
import { questionCategoriesService } from '@/services/question-categories.service';
import { subjectsService } from '@/services/subjects.service';
import {
  Question,
  QuestionType,
  DifficultyLevel,
  QuestionFilters,
} from '@/types/question-bank.types';
import { Badge, BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useToast } from '@/hooks/useToast';

const DIFFICULTY_COLORS: Record<DifficultyLevel, BadgeVariant> = {
  [DifficultyLevel.VERY_EASY]: 'success',
  [DifficultyLevel.EASY]: 'success',
  [DifficultyLevel.MEDIUM]: 'warning',
  [DifficultyLevel.HARD]: 'error',
  [DifficultyLevel.VERY_HARD]: 'error',
  [DifficultyLevel.EXPERT]: 'info',
};

const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  [DifficultyLevel.VERY_EASY]: 'Muito Fácil',
  [DifficultyLevel.EASY]: 'Fácil',
  [DifficultyLevel.MEDIUM]: 'Médio',
  [DifficultyLevel.HARD]: 'Difícil',
  [DifficultyLevel.VERY_HARD]: 'Muito Difícil',
  [DifficultyLevel.EXPERT]: 'Especialista',
};

const TYPE_LABELS: Record<QuestionType, string> = {
  [QuestionType.MULTIPLE_CHOICE]: 'Múltipla Escolha',
  [QuestionType.OPEN_ENDED]: 'Resposta Aberta',
  [QuestionType.TRUE_FALSE]: 'Verdadeiro/Falso',
  [QuestionType.SHORT_ANSWER]: 'Resposta Curta',
  [QuestionType.ESSAY]: 'Dissertativa',
  [QuestionType.FILL_IN_BLANK]: 'Preencher Lacunas',
};

export default function QuestionBankPage() {
  const router = useRouter();
  const toast = useToast();

  const [showFilters, setShowFilters] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [selectedQuestion, setSelectedQuestion] = useState<Question | null>(null);
  const [selectedQuestions, setSelectedQuestions] = useState<Set<string>>(new Set());

  const [filters, setFilters] = useState<QuestionFilters>({
    page: 1,
    limit: 20,
    // isPublic é adicionado automaticamente pelo findPublic
  });

  // Buscar disciplinas
  const { data: subjectsData } = useQuery({
    queryKey: ['subjects-bank'],
    queryFn: async () => {
      const response = await subjectsService.findAll({ limit: 100 });
      return response;
    },
  });

  // Buscar categorias
  const { data: categoriesData } = useQuery({
    queryKey: ['question-categories-bank'],
    queryFn: () => questionCategoriesService.findAll({ limit: 100 }),
  });

  // Buscar questões públicas
  const { data: questionsData, isLoading } = useQuery({
    queryKey: ['public-questions', filters],
    queryFn: () => questionsService.findPublic(filters),
  });
  const { data: questionStats } = useQuery({
    queryKey: ['public-question-count'],
    queryFn: () => questionsService.findPublic({ page: 1, limit: 1 }),
  });
  const { data: multipleChoiceQuestions } = useQuery({
    queryKey: ['public-multiple-choice-question-count'],
    queryFn: () => questionsService.findPublic({ type: QuestionType.MULTIPLE_CHOICE, page: 1, limit: 1 }),
  });

  const handlePreview = (question: Question) => {
    setSelectedQuestion(question);
    setShowPreview(true);
  };

  const toggleSelection = (questionId: string) => {
    const newSelection = new Set(selectedQuestions);
    if (newSelection.has(questionId)) {
      newSelection.delete(questionId);
    } else {
      newSelection.add(questionId);
    }
    setSelectedQuestions(newSelection);
  };

  const handleClearSelection = () => {
    setSelectedQuestions(new Set());
    toast.info('Todas as questões foram desmarcadas');
  };

  const handleCreateWorksheet = () => {
    if (selectedQuestions.size === 0) {
      toast.error('Selecione pelo menos uma questão');
      return;
    }

    // Buscar dados completos das questões selecionadas
    const selectedQuestionsData = questions.filter(q => selectedQuestions.has(q.id)).map(q => ({
      id: q.id,
      title: q.title,
      statement: q.statement,
      type: q.type,
      points: q.points || 1,
    }));

    // Salvar questões completas no sessionStorage
    sessionStorage.setItem('selectedQuestions', JSON.stringify(selectedQuestionsData));

    // Navegar para página de atividades
    router.push('/professor/worksheets?action=create');
  };

  const questions = questionsData?.data || [];
  const totalPages = questionsData?.meta?.totalPages || 1;
  const availableSeries = Array.from(new Set(
    questions.flatMap((question) => question.tags ?? []).filter((tag) => /^\d{1,2}[º°o]?\s*(ano|série)/i.test(tag.trim())),
  )).sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
  const selectedSubjectName = subjectsData?.data?.find((subject) => subject.id === filters.subjectId)?.name;

  return (
    <>

      <header className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary-700">Portal do professor</p>
          <h1 className="mt-1 text-[25px] font-semibold tracking-[-0.025em] text-gray-900 dark:text-white">Banco de Questões</h1>
          <p className="mt-1 text-[13px] text-gray-600 dark:text-gray-400">Localize questões e monte atividades a partir do acervo disponível.</p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => setShowFilters((open) => !open)} leftIcon={<FunnelIcon className="h-4 w-4" />} className="h-9 !text-xs">Filtros avançados</Button>
      </header>

      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { label: 'Questões cadastradas', value: questionStats?.meta?.total ?? '—', helper: 'No acervo disponível', accent: 'border-t-primary-600' },
          { label: 'Múltipla escolha', value: multipleChoiceQuestions?.meta?.total ?? '—', helper: 'Formato disponível', accent: 'border-t-blue-600' },
          { label: 'Disciplinas', value: subjectsData?.meta?.total ?? subjectsData?.data?.length ?? 0, helper: 'Disponíveis no seu perfil', accent: 'border-t-amber-500' },
        ].map((stat) => (
          <section key={stat.label} className={`grid min-h-[82px] content-center gap-1 rounded-[6px] border border-[#e3e5e9] border-t-2 ${stat.accent} bg-white px-4 py-3 dark:border-gray-700 dark:bg-gray-800`}>
            <span className="text-[10px] text-gray-500 dark:text-gray-400">{stat.label}</span>
            <strong className="text-[21px] font-semibold leading-tight text-[#26364a] dark:text-white">{stat.value}</strong>
            <small className="text-[9px] text-gray-500 dark:text-gray-400">{stat.helper}</small>
          </section>
        ))}
      </div>

      <section className="mb-3 grid grid-cols-1 items-end gap-3 rounded-[6px] border border-[#e3e5e9] bg-white p-[13px] dark:border-gray-700 dark:bg-gray-800 sm:grid-cols-2 lg:grid-cols-5">
        <div className="[&>div>span:first-child]:!mb-[5px] [&>div>span:first-child]:!text-[10px] [&>div>span:first-child]:!font-semibold">
          <Select label="Disciplina" value={filters.subjectId || ''} onChange={(event) => setFilters({ ...filters, subjectId: event.target.value || undefined, page: 1 })} className="!h-[35px] !px-[10px] [&>span:first-of-type]:!text-[11px]" options={[{ value: '', label: 'Todas as disciplinas' }, ...(subjectsData?.data.map((subject) => ({ value: subject.id, label: subject.name })) || [])]} />
        </div>
        <div className="[&>div>span:first-child]:!mb-[5px] [&>div>span:first-child]:!text-[10px] [&>div>span:first-child]:!font-semibold">
          <Select label="Ano/Série" value={filters.tags || ''} onChange={(event) => setFilters({ ...filters, tags: event.target.value || undefined, page: 1 })} className="!h-[35px] !px-[10px] [&>span:first-of-type]:!text-[11px]" options={[{ value: '', label: 'Todas as séries' }, ...availableSeries.map((tag) => ({ value: tag, label: tag }))]} />
        </div>
        <div className="[&>div>span:first-child]:!mb-[5px] [&>div>span:first-child]:!text-[10px] [&>div>span:first-child]:!font-semibold">
          <Select label="Dificuldade" value={filters.difficulty || ''} onChange={(event) => setFilters({ ...filters, difficulty: (event.target.value as DifficultyLevel) || undefined, page: 1 })} className="!h-[35px] !px-[10px] [&>span:first-of-type]:!text-[11px]" options={[{ value: '', label: 'Todas' }, ...Object.values(DifficultyLevel).map((difficulty) => ({ value: difficulty, label: DIFFICULTY_LABELS[difficulty] }))]} />
        </div>
        <div className="[&>div>span:first-child]:!mb-[5px] [&>div>span:first-child]:!text-[10px] [&>div>span:first-child]:!font-semibold">
          <Input label="Buscar no enunciado" value={filters.search || ''} onChange={(event) => setFilters({ ...filters, search: event.target.value, page: 1 })} placeholder="Digite um tema ou trecho" leftIcon={<MagnifyingGlassIcon className="h-4 w-4" />} className="!h-[35px] !px-[10px] !text-[11px]" />
        </div>
        <div className="flex gap-2">
          {selectedQuestions.size > 0 ? (
            <>
              <Button variant="secondary" onClick={handleClearSelection} className="h-[35px] flex-1 !px-2 !text-[10px]">Limpar {selectedQuestions.size}</Button>
              <Button onClick={handleCreateWorksheet} leftIcon={<CheckCircleIcon className="h-4 w-4" />} className="h-[35px] flex-1 !px-2 !text-[10px]">Criar atividade</Button>
            </>
          ) : <span className="flex h-[35px] items-center text-[10px] text-gray-500 dark:text-gray-400">Selecione questões para montar uma atividade</span>}
        </div>
      </section>

      {showFilters && (
        <section className="mb-3 grid grid-cols-1 gap-3 rounded-[6px] border border-[#e3e5e9] bg-white p-[13px] dark:border-gray-700 dark:bg-gray-800 sm:grid-cols-2">
          <div className="[&>div>span:first-child]:!mb-[5px] [&>div>span:first-child]:!text-[10px] [&>div>span:first-child]:!font-semibold">
            <Select label="Tipo de questão" value={filters.type || ''} onChange={(event) => setFilters({ ...filters, type: (event.target.value as QuestionType) || undefined, page: 1 })} className="!h-[35px] !px-[10px] [&>span:first-of-type]:!text-[11px]" options={[{ value: '', label: 'Todos os tipos' }, ...Object.values(QuestionType).map((type) => ({ value: type, label: TYPE_LABELS[type] }))]} />
          </div>
          <div className="[&>div>span:first-child]:!mb-[5px] [&>div>span:first-child]:!text-[10px] [&>div>span:first-child]:!font-semibold">
            <Select label="Categoria" value={filters.categoryId || ''} onChange={(event) => setFilters({ ...filters, categoryId: event.target.value || undefined, page: 1 })} className="!h-[35px] !px-[10px] [&>span:first-of-type]:!text-[11px]" options={[{ value: '', label: 'Todas as categorias' }, ...(categoriesData?.data.map((category) => ({ value: category.id, label: category.name })) || [])]} />
          </div>
        </section>
      )}

      {isLoading ? (
        <div className="flex justify-center rounded-[6px] border border-[#e3e5e9] bg-white py-12 dark:border-gray-700 dark:bg-gray-800"><LoadingSpinner size="lg" text="Carregando questões..." /></div>
      ) : questions.length === 0 ? (
        <section className="rounded-[6px] border border-[#e3e5e9] bg-white p-10 text-center dark:border-gray-700 dark:bg-gray-800">
          <DocumentTextIcon className="mx-auto mb-3 h-9 w-9 text-gray-400" />
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Nenhuma questão encontrada</h2>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{filters.search || filters.type || filters.difficulty || filters.categoryId || filters.subjectId || filters.tags ? 'Ajuste os filtros para ampliar a busca.' : 'Não há questões públicas disponíveis no momento.'}</p>
        </section>
      ) : (
        <section className="overflow-hidden rounded-[6px] border border-[#e3e5e9] bg-white dark:border-gray-700 dark:bg-gray-800">
          <header className="border-b border-[#e3e5e9] px-4 py-3 dark:border-gray-700">
            <h2 className="text-sm font-semibold text-[#29384a] dark:text-white">Questões de {selectedSubjectName || 'todas as disciplinas'}</h2>
            <p className="mt-1 text-[10px] text-gray-500 dark:text-gray-400">Enunciado, série, tipo e dificuldade de cada item do acervo.</p>
          </header>
          <div className="space-y-2.5 p-3">
            {questions.map((question) => {
              const isSelected = selectedQuestions.has(question.id);
              const seriesTag = question.tags?.find((tag) => /^\d{1,2}[º°o]?\s*(ano|série)/i.test(tag.trim()));
              return (
                <article key={question.id} className={`rounded-[5px] border px-3.5 py-3 transition-colors ${isSelected ? 'border-primary-400 bg-primary-50/40 dark:border-primary-600 dark:bg-primary-900/10' : 'border-[#e3e5e9] hover:border-[#c7d0da] dark:border-gray-700 dark:hover:border-gray-600'}`}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-[3px] bg-gray-100 px-1.5 py-1 text-[9px] font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">Q{question.id.slice(0, 4).toUpperCase()}</span>
                    {seriesTag ? <span className="rounded-[3px] bg-gray-100 px-1.5 py-1 text-[9px] text-gray-600 dark:bg-gray-700 dark:text-gray-300">{seriesTag}</span> : null}
                    <Badge variant={DIFFICULTY_COLORS[question.difficulty]} size="sm">{DIFFICULTY_LABELS[question.difficulty]}</Badge>
                    <Badge variant="info" size="sm">{TYPE_LABELS[question.type]}</Badge>
                    {question.subject?.name ? <span className="text-[9px] text-gray-500 dark:text-gray-400">{question.subject.name}</span> : null}
                  </div>
                  <h3 className="mt-2 text-[12px] font-semibold text-[#26364a] dark:text-white">{question.title}</h3>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-[1.5] text-gray-600 dark:text-gray-400">{question.statement}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-gray-500 dark:text-gray-400">
                    <span>{question.points} {question.points === 1 ? 'ponto' : 'pontos'}</span>
                    {question.category?.name ? <span>· {question.category.name}</span> : null}
                    {question.tags?.filter((tag) => tag !== seriesTag).slice(0, 2).map((tag) => <span key={tag}>· {tag}</span>)}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#edf0f2] pt-2.5 dark:border-gray-700">
                    <Button variant="secondary" size="sm" onClick={() => handlePreview(question)} leftIcon={<EyeIcon className="h-4 w-4" />} className="!h-8 !text-[10px]">Visualizar</Button>
                    <button type="button" onClick={() => toggleSelection(question.id)} className={`inline-flex h-8 items-center gap-1.5 rounded-[5px] px-2.5 text-[10px] font-semibold transition-colors ${isSelected ? 'text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-900/20' : 'text-primary-700 hover:bg-primary-50 dark:text-primary-300 dark:hover:bg-primary-900/20'}`}>
                      <CheckCircleIcon className="h-4 w-4" />{isSelected ? 'Remover da atividade' : 'Selecionar para atividade'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          {totalPages > 1 && (
            <footer className="flex items-center justify-center gap-2 border-t border-[#e3e5e9] px-4 py-3 dark:border-gray-700">
              <Button variant="secondary" size="sm" onClick={() => setFilters({ ...filters, page: (filters.page || 1) - 1 })} disabled={filters.page === 1}>Anterior</Button>
              <span className="px-3 text-[10px] text-gray-600 dark:text-gray-400">Página {filters.page} de {totalPages}</span>
              <Button variant="secondary" size="sm" onClick={() => setFilters({ ...filters, page: (filters.page || 1) + 1 })} disabled={filters.page === totalPages}>Próxima</Button>
            </footer>
          )}
        </section>
      )}

      {/* Modal de Preview */}
      <Modal
        isOpen={showPreview}
        onClose={() => {
          setShowPreview(false);
          setSelectedQuestion(null);
        }}
        title="Visualizar Questão"
        size="lg"
      >
        {selectedQuestion && (
          <div className="space-y-4">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Badge variant={DIFFICULTY_COLORS[selectedQuestion.difficulty]} size="sm">
                  {DIFFICULTY_LABELS[selectedQuestion.difficulty]}
                </Badge>
                <Badge variant="info" size="sm">
                  {TYPE_LABELS[selectedQuestion.type]}
                </Badge>
                <span className="text-sm text-gray-500">
                  {selectedQuestion.points} {selectedQuestion.points === 1 ? 'ponto' : 'pontos'}
                </span>
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                {selectedQuestion.title}
              </h3>
              <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                {selectedQuestion.statement}
              </p>
            </div>

            {/* Opções para múltipla escolha */}
            {selectedQuestion.type === QuestionType.MULTIPLE_CHOICE && selectedQuestion.options && (
              <div>
                <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Opções:</h4>
                <div className="space-y-2">
                  {selectedQuestion.options.map((option, index) => (
                    <div
                      key={index}
                      className={`p-3 rounded-lg border ${
                        option.isCorrect
                          ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
                          : 'bg-gray-50 dark:bg-gray-700 border-gray-200 dark:border-gray-600'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{String.fromCharCode(65 + index)})</span>
                        <span>{option.text}</span>
                        {option.isCorrect && (
                          <CheckCircleIcon className="h-5 w-5 text-green-600 ml-auto" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Resposta correta para V/F */}
            {selectedQuestion.type === QuestionType.TRUE_FALSE && selectedQuestion.correctAnswer && (
              <div>
                <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Resposta:</h4>
                <div className="p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
                  {selectedQuestion.correctAnswer === 'true' ? 'Verdadeiro' : 'Falso'}
                </div>
              </div>
            )}

            {/* Resposta esperada */}
            {(selectedQuestion.type === QuestionType.SHORT_ANSWER ||
              selectedQuestion.type === QuestionType.FILL_IN_BLANK) &&
              selectedQuestion.correctAnswer && (
              <div>
                <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Resposta Esperada:</h4>
                <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600">
                  {selectedQuestion.correctAnswer}
                </div>
              </div>
            )}

            {/* Explicação */}
            {selectedQuestion.explanation && (
              <div>
                <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Explicação:</h4>
                <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
                  <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                    {selectedQuestion.explanation}
                  </p>
                </div>
              </div>
            )}

            {/* Metadados */}
            <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
              <div className="grid grid-cols-2 gap-4 text-sm">
                {selectedQuestion.category && (
                  <div>
                    <span className="text-gray-500 dark:text-gray-400">Categoria: </span>
                    <span className="font-medium text-gray-900 dark:text-white">
                      {selectedQuestion.category.name}
                    </span>
                  </div>
                )}
                {selectedQuestion.subject && (
                  <div>
                    <span className="text-gray-500 dark:text-gray-400">Disciplina: </span>
                    <span className="font-medium text-gray-900 dark:text-white">
                      {selectedQuestion.subject.name}
                    </span>
                  </div>
                )}
              </div>
              {selectedQuestion.tags && selectedQuestion.tags.length > 0 && (
                <div className="mt-3">
                  <span className="text-gray-500 dark:text-gray-400 text-sm">Tags: </span>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {selectedQuestion.tags.map((tag, index) => (
                      <span
                        key={index}
                        className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-4">
              <Button
                variant="secondary"
                onClick={() => {
                  setShowPreview(false);
                  setSelectedQuestion(null);
                }}
              >
                Fechar
              </Button>
              <Button
                onClick={() => {
                  if (selectedQuestion) {
                    toggleSelection(selectedQuestion.id);
                    setShowPreview(false);
                    setSelectedQuestion(null);
                  }
                }}
                leftIcon={<CheckCircleIcon className="h-5 w-5" />}
              >
                {selectedQuestions.has(selectedQuestion.id) ? 'Remover Seleção' : 'Selecionar Questão'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
