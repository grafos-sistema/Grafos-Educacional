'use client';

import { useState, type ComponentType, type ReactNode, type SVGProps } from 'react';
import {
  AcademicCapIcon,
  ArrowDownTrayIcon,
  ArrowRightIcon,
  BellIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  ChartBarIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClipboardDocumentCheckIcon,
  Cog6ToothIcon,
  DocumentTextIcon,
  HomeIcon,
  ListBulletIcon,
  MagnifyingGlassIcon,
  MegaphoneIcon,
  PencilSquareIcon,
  PlusIcon,
  QuestionMarkCircleIcon,
  UserGroupIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import styles from './preview.module.css';

type DetailKind = 'generic' | 'subject' | 'content' | 'activity' | 'question' | 'announcement';
type DetailData = { className?: string; subject?: string; date?: string; note?: string; due?: string; status?: string; count?: string; audience?: string; prompt?: string; options?: string[]; answer?: string; skill?: string };
type DetailState = { title: string; text: string; kind: DetailKind; data?: DetailData };
export type SectionId = 'dashboard' | 'schedule' | 'classes' | 'subjects' | 'attendance' | 'contents' | 'activities' | 'reports' | 'grades' | 'rankings' | 'plans' | 'questions' | 'communication' | 'settings';
type SectionItem = { id: SectionId; label: string; icon: ComponentType<SVGProps<SVGSVGElement>> };

const NAV_GROUPS: { title: string; items: SectionItem[] }[] = [
  { title: 'VISÃO GERAL', items: [{ id: 'dashboard', label: 'Dashboard', icon: HomeIcon }, { id: 'schedule', label: 'Minha Grade', icon: CalendarDaysIcon }] },
  { title: 'MINHAS TURMAS', items: [{ id: 'classes', label: 'Minhas Turmas', icon: UserGroupIcon }, { id: 'subjects', label: 'Minhas Disciplinas', icon: BookOpenIcon }] },
  { title: 'ROTINA DE AULA', items: [{ id: 'attendance', label: 'Frequência', icon: CheckCircleIcon }, { id: 'contents', label: 'Conteúdo Ministrado', icon: DocumentTextIcon }, { id: 'activities', label: 'Atividades', icon: PencilSquareIcon }, { id: 'reports', label: 'Relatórios', icon: ChartBarIcon }] },
  { title: 'AVALIAÇÃO', items: [{ id: 'grades', label: 'Notas', icon: ClipboardDocumentCheckIcon }, { id: 'rankings', label: 'Rankings das Turmas', icon: AcademicCapIcon }] },
  { title: 'PLANEJAMENTO', items: [{ id: 'plans', label: 'Plano de Ensino', icon: ListBulletIcon }, { id: 'questions', label: 'Banco de Questões', icon: QuestionMarkCircleIcon }] },
  { title: 'OUTROS', items: [{ id: 'communication', label: 'Comunicados', icon: MegaphoneIcon }, { id: 'settings', label: 'Configurações', icon: Cog6ToothIcon }] },
];

const PERIODS = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];
const CLASSES = ['EF2 | 9º Ano B', 'EF1 | 5º Ano A', 'EF2 | 8º Ano A'];
const SUBJECTS = ['Língua Portuguesa', 'Matemática', 'Ciências', 'História', 'Geografia', 'Arte'];
const LESSONS = [
  { day: 'Segunda', date: '07 dez', time: '13:30', end: '14:20', className: CLASSES[0], subject: 'Matemática', room: 'Sala 04' },
  { day: 'Segunda', date: '07 dez', time: '14:20', end: '15:10', className: CLASSES[0], subject: 'Matemática', room: 'Sala 04' },
  { day: 'Segunda', date: '07 dez', time: '15:10', end: '16:00', className: CLASSES[1], subject: 'Geografia', room: 'Sala 12' },
  { day: 'Terça', date: '08 dez', time: '08:00', end: '08:50', className: CLASSES[1], subject: 'Língua Portuguesa', room: 'Sala 12' },
  { day: 'Terça', date: '08 dez', time: '09:40', end: '10:30', className: CLASSES[2], subject: 'Ciências', room: 'Laboratório' },
  { day: 'Quarta', date: '09 dez', time: '13:30', end: '14:20', className: CLASSES[0], subject: 'Língua Portuguesa', room: 'Sala 04' },
  { day: 'Quinta', date: '10 dez', time: '10:30', end: '11:20', className: CLASSES[2], subject: 'História', room: 'Sala 08' },
  { day: 'Sexta', date: '11 dez', time: '08:50', end: '09:40', className: CLASSES[1], subject: 'Arte', room: 'Ateliê' },
];

const ROSTER = ['Lucas Viana Brito', 'Beatriz Viana Brito', 'Arthur Coutinho Xavier', 'Yasmin Sousa Barbosa', 'Heloísa Pinheiro Brito', 'Vinícius Teles Farias'];
const CLASS_DETAILS = [
  {
    className: CLASSES[0], course: 'Ensino Fundamental II', grade: '9º Ano', shift: 'Matutino', students: 28, attendance: '92%',
    subjects: [
      { name: 'Matemática', code: 'MAT', lessons: 4, content: 'Frações equivalentes' },
      { name: 'Língua Portuguesa', code: 'LPO', lessons: 4, content: 'Leitura de crônica' },
      { name: 'Geografia', code: 'GEO', lessons: 3, content: 'Urbanização brasileira' },
      { name: 'Ciências', code: 'CIE', lessons: 3, content: 'Sistema respiratório' },
    ],
  },
  {
    className: CLASSES[1], course: 'Ensino Fundamental I', grade: '5º Ano', shift: 'Vespertino', students: 32, attendance: '95%',
    subjects: [
      { name: 'Arte', code: 'ART', lessons: 2, content: 'Composição e cores' },
      { name: 'Língua Portuguesa', code: 'LPO', lessons: 5, content: 'Produção textual' },
      { name: 'Geografia', code: 'GEO', lessons: 3, content: 'Paisagens do município' },
    ],
  },
  {
    className: CLASSES[2], course: 'Ensino Fundamental II', grade: '8º Ano', shift: 'Matutino', students: 26, attendance: '90%',
    subjects: [
      { name: 'Ciências', code: 'CIE', lessons: 4, content: 'Ciclos da água' },
      { name: 'História', code: 'HIS', lessons: 3, content: 'Brasil Império' },
      { name: 'Matemática', code: 'MAT', lessons: 4, content: 'Potenciação' },
    ],
  },
];
const CONTENTS = [
  { title: 'Frações equivalentes e comparação', className: CLASSES[0], subject: 'Matemática', date: '04 dez 2026', note: 'Representação de frações na reta numérica e resolução de situações-problema.' },
  { title: 'Leitura e interpretação de crônica', className: CLASSES[1], subject: 'Língua Portuguesa', date: '03 dez 2026', note: 'Leitura compartilhada, identificação do narrador e discussão das marcas de humor.' },
  { title: 'Ciclos da água e mudanças de estado', className: CLASSES[2], subject: 'Ciências', date: '02 dez 2026', note: 'Experimento demonstrativo e registro das observações no caderno.' },
];
const ACTIVITIES = [
  { title: 'Lista de exercícios: porcentagem', className: CLASSES[0], due: '09 dez 2026', status: 'Em andamento', count: '28 entregas' },
  { title: 'Leitura orientada — crônica', className: CLASSES[1], due: '11 dez 2026', status: 'Agendada', count: '32 alunos' },
  { title: 'Revisão para avaliação bimestral', className: CLASSES[2], due: '14 dez 2026', status: 'Rascunho', count: 'Ainda não publicada' },
];
const EVENTS = [
  { date: '2026-12-09', title: 'Avaliação de Matemática', className: CLASSES[0], time: '13:30', description: 'Avaliação bimestral sobre os conteúdos trabalhados em sala.' },
  { date: '2026-12-12', title: 'Entrega de trabalhos', className: CLASSES[1], time: '08:00', description: 'Entrega das atividades de leitura e produção textual.' },
  { date: '2026-12-17', title: 'Reunião pedagógica', className: 'Equipe docente', time: '16:00', description: 'Encontro de planejamento e fechamento do bimestre.' },
];
const CLASS_DAYS = new Set(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-21', '2026-12-22', '2026-12-23']);
const ANNOUNCEMENTS = [
  { title: 'Revisão para as avaliações bimestrais', date: '05 dez 2026', audience: 'EF2 | 9º Ano B', text: 'Disponibilizei no mural a lista de conteúdos e os horários de atendimento para dúvidas.' },
  { title: 'Atividade de leitura', date: '03 dez 2026', audience: 'EF1 | 5º Ano A', text: 'Lembrem de trazer o livro escolhido para a roda de leitura da próxima semana.' },
  { title: 'Aula no laboratório', date: '01 dez 2026', audience: 'EF2 | 8º Ano A', text: 'Nossa próxima aula será no laboratório. Não é necessário levar material extra.' },
];

const TITLES: Record<SectionId, string> = {
  dashboard: 'Dashboard', schedule: 'Minha Grade', classes: 'Minhas Turmas', subjects: 'Minhas Disciplinas',
  attendance: 'Frequência', contents: 'Conteúdo Ministrado', activities: 'Atividades', reports: 'Relatórios',
  grades: 'Notas', rankings: 'Rankings das Turmas', plans: 'Plano de Ensino', questions: 'Banco de Questões',
  communication: 'Comunicados', settings: 'Configurações',
};
const DESCRIPTIONS: Record<SectionId, string> = {
  dashboard: 'Acompanhe sua rotina e resolva primeiro o que precisa de atenção.',
  schedule: 'Consulte sua semana letiva em grade ou acompanhe as aulas em sequência.',
  classes: 'Encontre suas turmas, alunos e rotinas pedagógicas em um só lugar.',
  subjects: 'Veja as disciplinas que estão sob sua responsabilidade.',
  attendance: 'Registre a presença da turma e consulte lançamentos anteriores.',
  contents: 'Consulte e organize os conteúdos trabalhados em cada aula.',
  activities: 'Acompanhe atividades, prazos e entregas dos estudantes.',
  reports: 'Gere consultas práticas das turmas e períodos vinculados a você.',
  grades: 'Lance e consulte avaliações por turma, disciplina e período letivo.',
  rankings: 'Acompanhe o desempenho das turmas com critérios claros.',
  plans: 'Organize seus planos por ano letivo, turma, disciplina e período.',
  questions: 'Localize questões e monte atividades a partir do seu acervo.',
  communication: 'Publique avisos para suas turmas e consulte os próximos eventos.',
  settings: 'Gerencie seus dados de acesso e a segurança da sua conta.',
};

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getMonthCells(month: Date) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const leadingDays = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells = Math.ceil((leadingDays + daysInMonth) / 7) * 7;
  return Array.from({ length: cells }, (_, index) => index < leadingDays ? null : new Date(year, monthIndex, index - leadingDays + 1));
}

function monthLabel(date: Date) {
  const label = date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return label.charAt(0).toLocaleUpperCase('pt-BR') + label.slice(1);
}

function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange?: (value: string) => void; options: string[] }) {
  return <label className={styles.filter}><span>{label}</span><span className={styles.selectWrap}><select value={value} onChange={(event) => onChange?.(event.target.value)}>{options.map((option) => <option key={option}>{option}</option>)}</select><ChevronDownIcon aria-hidden="true" /></span></label>;
}

function SectionHeading({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <div className={styles.sectionHeading}><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>;
}

function StatCard({ label, value, helper, tone = 'green' }: { label: string; value: string; helper: string; tone?: 'green' | 'blue' | 'amber' }) {
  return <article className={`${styles.statCard} ${styles[`tone_${tone}`]}`}><span>{label}</span><strong>{value}</strong><small>{helper}</small></article>;
}

export default function TeacherPortalPreview({ initialSection = 'dashboard' }: { initialSection?: SectionId }) {
  const [active, setActive] = useState<SectionId>(initialSection);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [period, setPeriod] = useState('4º Bimestre');
  const [selectedClass, setSelectedClass] = useState(CLASSES[0]);
  const [selectedSubject, setSelectedSubject] = useState('Matemática');
  const [launchType, setLaunchType] = useState('Avaliações regulares');
  const [scheduleView, setScheduleView] = useState<'Semana letiva' | 'Agenda'>('Semana letiva');
  const [attendanceView, setAttendanceView] = useState<'Registrar frequência' | 'Histórico'>('Registrar frequência');
  const [gradesView, setGradesView] = useState<'Lançar notas' | 'Notas lançadas'>('Lançar notas');
  const [planYear, setPlanYear] = useState(String(new Date().getFullYear()));
  const [selectedDate, setSelectedDate] = useState('2026-12-07');
  const [historyStartDate, setHistoryStartDate] = useState('2026-12-01');
  const [historyEndDate, setHistoryEndDate] = useState('2026-12-07');
  const [attendanceMonth, setAttendanceMonth] = useState(new Date(2026, 11, 1));
  const [communicationView, setCommunicationView] = useState<'Comunicados' | 'Próximos eventos'>('Comunicados');
  const [eventMonth, setEventMonth] = useState(new Date(2026, 11, 1));
  const [selectedEventDate, setSelectedEventDate] = useState('2026-12-09');
  const [attendance, setAttendance] = useState<Record<string, string>>({ 'Lucas Viana Brito': 'Presente', 'Beatriz Viana Brito': 'Presente', 'Arthur Coutinho Xavier': 'Atrasado', 'Yasmin Sousa Barbosa': 'Presente', 'Heloísa Pinheiro Brito': 'Justificado', 'Vinícius Teles Farias': 'Ausente' });
  const [openedClass, setOpenedClass] = useState<string | null>(null);
  const [detail, setDetail] = useState<DetailState | null>(null);
  const [announcementOpen, setAnnouncementOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const currentItem = NAV_GROUPS.flatMap((group) => group.items).find((item) => item.id === active)!;
  const openDetail = (title: string, text: string, kind: DetailKind = 'generic', data?: DetailData) => setDetail({ title, text, kind, data });
  const shiftDate = (date: string, days: number) => { const next = new Date(`${date}T12:00:00`); next.setDate(next.getDate() + days); return toDateKey(next); };
  const moveAttendanceMonth = (offset: number) => { const next = new Date(attendanceMonth.getFullYear(), attendanceMonth.getMonth() + offset, 1); setAttendanceMonth(next); setSelectedDate(toDateKey(next)); };
  const moveEventMonth = (offset: number) => { const next = new Date(eventMonth.getFullYear(), eventMonth.getMonth() + offset, 1); setEventMonth(next); setSelectedEventDate(toDateKey(next)); };
  const attendanceCells = getMonthCells(attendanceMonth);
  const eventCells = getMonthCells(eventMonth);
  const dateLong = new Date(`${selectedDate}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const scheduleWeekDays = (() => { const monday = new Date(`${selectedDate}T12:00:00`); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7)); return ['SEG', 'TER', 'QUA', 'QUI', 'SEX'].map((label, index) => { const date = new Date(monday); date.setDate(monday.getDate() + index); return { name: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'][index], label: `${label} ${String(date.getDate()).padStart(2, '0')}` }; }); })();
  const changeAttendance = (student: string, status: string) => setAttendance((previous) => ({ ...previous, [student]: status }));

  const renderDashboard = () => (
    <>
      <div className={styles.welcomeRow}><div><span className={styles.eyebrow}>SEGUNDA-FEIRA · 07 DE DEZEMBRO</span><h2>Bom dia, Prof. Mariana</h2><p>Você tem cinco aulas hoje. Veja o que vem a seguir e acesse as tarefas do dia.</p></div><button className={styles.buttonPrimary} onClick={() => setActive('attendance')}><CheckCircleIcon /> Registrar frequência</button></div>
      <div className={styles.statsGrid}><StatCard label="Aulas de hoje" value="5" helper="Em 2 turmas"/><StatCard label="Notas pendentes" value="12" helper="2 avaliações aguardam lançamento" tone="amber"/><StatCard label="Atividades abertas" value="3" helper="Próximo prazo: 09 dez" tone="blue"/></div>
      <div className={styles.dashboardColumns}>
        <section className={styles.panel}><SectionHeading title="Próximas aulas" description="Sua agenda para hoje." action={<button className={styles.linkButton} onClick={() => setActive('schedule')}>Ver grade <ArrowRightIcon /></button>}/><div className={styles.lessonFeed}>{LESSONS.filter((item) => item.day === 'Segunda').map((item) => <article className={styles.feedRow} key={`${item.time}-${item.subject}`}><div className={styles.timeBadge}><strong>{item.time}</strong><small>{item.end}</small></div><div className={styles.feedCopy}><strong>{item.subject}</strong><span>{item.className} · {item.room}</span></div><ChevronRightIcon className={styles.rowChevron}/></article>)}</div></section>
        <section className={styles.panel}><SectionHeading title="Precisa de atenção" description="Pendências que você pode resolver agora."/><div className={styles.attentionList}><button onClick={() => setActive('grades')}><span className={styles.attentionCount}>12</span><span><strong>Notas para lançar</strong><small>Matemática · 9º Ano B</small></span><ChevronRightIcon/></button><button onClick={() => setActive('activities')}><span className={`${styles.attentionCount} ${styles.attentionBlue}`}>1</span><span><strong>Atividade sem publicação</strong><small>Revisão bimestral · 8º Ano A</small></span><ChevronRightIcon/></button><button onClick={() => setActive('contents')}><span className={`${styles.attentionCount} ${styles.attentionGray}`}>2</span><span><strong>Conteúdos recentes</strong><small>Revise os registros da semana</small></span><ChevronRightIcon/></button></div></section>
      </div>
      <section className={styles.panel}><SectionHeading title="Acesso rápido" description="Atalhos para as tarefas mais usadas."/><div className={styles.quickLinks}><button onClick={() => setActive('grades')}><ClipboardDocumentCheckIcon/><span><strong>Lançar notas</strong><small>Atualize as avaliações</small></span><ArrowRightIcon/></button><button onClick={() => setActive('attendance')}><CheckCircleIcon/><span><strong>Registrar frequência</strong><small>Marque a presença da turma</small></span><ArrowRightIcon/></button><button onClick={() => setActive('contents')}><DocumentTextIcon/><span><strong>Registrar conteúdo</strong><small>Informe o que foi trabalhado</small></span><ArrowRightIcon/></button></div></section>
    </>
  );

  const renderSchedule = () => (
    <section className={styles.panel}>
      <div className={styles.panelToolbar}><div className={styles.segmented}>{(['Semana letiva', 'Agenda'] as const).map((view) => <button key={view} className={scheduleView === view ? styles.segmentActive : ''} onClick={() => setScheduleView(view)}>{view}</button>)}</div><div className={styles.dateControls}><button className={styles.iconButton} aria-label="Semana anterior" onClick={() => setSelectedDate((date) => shiftDate(date, -7))}><ChevronLeftIcon/></button><button className={styles.iconButton} aria-label="Próxima semana" onClick={() => setSelectedDate((date) => shiftDate(date, 7))}><ChevronRightIcon/></button><input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} aria-label="Filtrar por data"/></div></div>
      {scheduleView === 'Semana letiva' ? <div className={styles.weekGrid}><div className={styles.weekCorner}>HORÁRIO</div>{scheduleWeekDays.map((day) => <div className={styles.weekDayHead} key={day.name}>{day.label}</div>)}{['08:00', '09:40', '13:30', '15:10'].map((time) => <div className={styles.weekRow} key={time}><span>{time}</span>{scheduleWeekDays.map(({ name: day }) => { const lesson = LESSONS.find((item) => item.day === day && item.time === time); return <div className={styles.weekCell} key={`${time}-${day}`}>{lesson && <button className={styles.weekLesson} onClick={() => openDetail(`${lesson.subject} · ${lesson.className}`, `${lesson.time}–${lesson.end} · ${lesson.room}. Consulte a grade completa da turma.`)}><strong>{lesson.subject}</strong><small>{lesson.className}</small></button>}</div>; })}</div>)}</div> : <div className={styles.agendaList}>{LESSONS.map((item) => <article className={styles.agendaRow} key={`${item.date}-${item.time}-${item.subject}`}><div className={styles.dateColumn}><strong>{item.date}</strong><small>{item.day}</small></div><time>{item.time}–{item.end}</time><div><strong>{item.subject}</strong><small>{item.className} · {item.room}</small></div><button className={styles.iconButton} aria-label={`Ver ${item.subject}`} onClick={() => openDetail(item.subject, `${item.className} · ${item.day}, ${item.date} · ${item.time}–${item.end} · ${item.room}`)}><ChevronRightIcon/></button></article>)}</div>}
      <div className={styles.panelFoot}>Os horários são organizados conforme as turmas e disciplinas vinculadas ao seu perfil.</div>
    </section>
  );

  const renderClassDetail = () => {
    if (!openedClass) return null;
    const classInfo = CLASS_DETAILS.find((item) => item.className === openedClass) ?? CLASS_DETAILS[0];
    const classLessons = LESSONS.filter((lesson) => lesson.className === openedClass);
    const rosterCount = classInfo.students;

    return <div className={styles.classDetailPage}>
      <div className={styles.classDetailToolbar}>
        <button className={styles.buttonSecondary} onClick={() => setOpenedClass(null)}><ChevronLeftIcon/> Voltar às turmas</button>
        <div>
          <button className={styles.buttonSecondary} onClick={() => { setSelectedClass(openedClass); setSelectedSubject(classInfo.subjects[0].name); setOpenedClass(null); setActive('attendance'); }}>Registrar frequência</button>
          <button className={styles.buttonPrimary} onClick={() => { setSelectedClass(openedClass); setSelectedSubject(classInfo.subjects[0].name); setOpenedClass(null); setActive('grades'); }}>Lançar notas</button>
        </div>
      </div>

      <section className={styles.classDetailHero}>
        <div className={styles.classDetailIdentity}>
          <span className={styles.classDetailIcon}><UserGroupIcon/></span>
          <div><span className={styles.classDetailKicker}><i/> TURMA ATIVA · {classInfo.shift.toUpperCase()}</span><h2>{openedClass}</h2><p>{classInfo.course} · {classInfo.grade} · Turno {classInfo.shift}</p></div>
        </div>
        <p className={styles.classDetailSummary}>Consulte as disciplinas, acompanhe a rotina da turma e acesse rapidamente os registros pedagógicos.</p>
      </section>

      <div className={styles.classDetailStats}>
        <article><span className={styles.classDetailStatIcon}><UserGroupIcon/></span><div><small>Alunos matriculados</small><strong>{classInfo.students}</strong></div></article>
        <article><span className={styles.classDetailStatIcon}><BookOpenIcon/></span><div><small>Disciplinas vinculadas</small><strong>{classInfo.subjects.length}</strong></div></article>
        <article><span className={styles.classDetailStatIcon}><CalendarDaysIcon/></span><div><small>Aulas nesta semana</small><strong>{classLessons.length}</strong></div></article>
        <article><span className={styles.classDetailStatIcon}><CheckCircleIcon/></span><div><small>Frequência média</small><strong>{classInfo.attendance}</strong></div></article>
      </div>

      <div className={styles.classDetailColumns}>
        <section className={styles.classDetailPanel}>
          <SectionHeading title="Disciplinas da turma" description="Acesse o acompanhamento de cada componente curricular."/>
          <div className={styles.classDetailSubjectList}>{classInfo.subjects.map((subject) => <article className={styles.classDetailSubject} key={subject.code}>
            <span className={styles.classDetailSubjectIcon}><BookOpenIcon/></span>
            <div><strong>{subject.name}</strong><small>{subject.code} · {subject.lessons} aulas por semana</small><span>Último conteúdo: {subject.content}</span></div>
            <button className={styles.iconButton} aria-label={`Ver detalhes de ${subject.name}`} onClick={() => openDetail(subject.name, `Acompanhamento de ${subject.name} para ${openedClass}: ${subject.lessons} aulas semanais. Último conteúdo registrado: ${subject.content}.`, 'subject', { className: openedClass, subject: subject.name })}><ChevronRightIcon/></button>
          </article>)}</div>
        </section>

        <section className={styles.classDetailPanel}>
          <SectionHeading title="Próximas aulas" description="Horários previstos na semana letiva." action={<button className={styles.linkButton} onClick={() => { setSelectedClass(openedClass); setActive('schedule'); }}>Ver grade <ArrowRightIcon/></button>}/>
          {classLessons.length ? <div className={styles.classLessonList}>{classLessons.map((lesson) => <article key={`${lesson.day}-${lesson.time}-${lesson.subject}`}><div><strong>{lesson.day}</strong><small>{lesson.time}–{lesson.end}</small></div><span className={styles.classLessonRail}/><div><strong>{lesson.subject}</strong><small>{lesson.room} · {lesson.date}</small></div></article>)}</div> : <div className={styles.classDetailEmpty}>Nenhuma aula prevista nesta semana.</div>}
        </section>
      </div>

      <section className={styles.classDetailPanel}>
        <SectionHeading title="Alunos da turma" description={`A turma tem ${rosterCount} alunos matriculados.`} action={<span className={styles.sampleLabel}>Amostra demonstrativa · {Math.min(ROSTER.length, rosterCount)} de {rosterCount}</span>}/>
        <div className={styles.classRosterGrid}>{ROSTER.slice(0, Math.min(6, rosterCount)).map((student, index) => <article key={student}><span className={styles.personInitial}>{student.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span><div><strong>{student}</strong><small>{index === 3 ? 'Acompanhamento pedagógico' : 'Matrícula ativa'}</small></div><span className={styles.rosterStatus}><i/> Ativo</span></article>)}</div>
        <p className={styles.classDetailDisclaimer}>Esta tela é uma prévia visual; nomes e indicadores são demonstrativos.</p>
      </section>
    </div>;
  };

  const renderClasses = () => openedClass ? renderClassDetail() : <div className={styles.classGrid}>{CLASSES.map((className, index) => {
    const classInfo = CLASS_DETAILS[index];
    return <article className={styles.classCard} key={className}><div className={styles.classCardHead}><span className={styles.classMark}>{index + 1}</span><span className={styles.statusPill}>Ativa</span></div><h2>{className}</h2><p>{classInfo.course} · {classInfo.shift}</p><div className={styles.classMeta}><span><UserGroupIcon/> {classInfo.students} alunos</span><span><BookOpenIcon/> {classInfo.subjects.length} disciplinas</span></div><div className={styles.tagLine}>{classInfo.subjects.slice(0, 3).map(({ name }) => <span key={name}>{name}</span>)}</div><button className={styles.cardAction} onClick={() => { setSelectedClass(className); setOpenedClass(className); }}>Abrir turma <ArrowRightIcon/></button></article>;
  })}</div>;

  const renderSubjects = () => <section className={styles.panel}><div className={styles.panelToolbar}><FilterSelect label="Turma" value={selectedClass} onChange={setSelectedClass} options={CLASSES}/><span className={styles.resultNote}>6 disciplinas atribuídas</span></div><div className={styles.subjectList}>{SUBJECTS.slice(0, 5).map((subject, index) => <article className={styles.subjectRow} key={subject}><span className={styles.subjectSymbol}><BookOpenIcon/></span><div className={styles.subjectMain}><strong>{subject}</strong><small>{selectedClass} · {index === 0 ? '4 aulas nesta semana' : `${3 + (index % 2)} aulas nesta semana`}</small></div><div className={styles.subjectMetric}><small>Alunos</small><strong>{index === 1 ? '28' : '32'}</strong></div><div className={styles.subjectMetric}><small>Último conteúdo</small><strong>{index % 2 ? '04 dez' : '03 dez'}</strong></div><button className={styles.iconButton} aria-label={`Abrir ${subject}`} onClick={() => openDetail(subject, `Visão da disciplina para ${selectedClass}: planejamento, conteúdos ministrados, frequência e avaliações.`, 'subject', { className: selectedClass, subject })}><ChevronRightIcon/></button></article>)}</div></section>;

  const renderAttendance = () => (
    <section className={styles.panel}>
      <div className={styles.panelToolbar}><div className={styles.segmented}>{(['Registrar frequência', 'Histórico'] as const).map((view) => <button key={view} onClick={() => setAttendanceView(view)} className={attendanceView === view ? styles.segmentActive : ''}>{view}</button>)}</div><div className={`${styles.filtersInline} ${attendanceView === 'Histórico' ? styles.filtersInlineFour : ''}`}><FilterSelect label="Turma" value={selectedClass} onChange={setSelectedClass} options={CLASSES}/><FilterSelect label="Disciplina" value={selectedSubject} onChange={setSelectedSubject} options={SUBJECTS}/>{attendanceView === 'Registrar frequência' ? <label className={styles.filter}><span>Data da aula</span><input type="date" value={selectedDate} onChange={(event) => { setSelectedDate(event.target.value); const value = new Date(`${event.target.value}T12:00:00`); setAttendanceMonth(new Date(value.getFullYear(), value.getMonth(), 1)); }}/></label> : <><label className={styles.filter}><span>De</span><input type="date" value={historyStartDate} onChange={(event) => setHistoryStartDate(event.target.value)}/></label><label className={styles.filter}><span>Até</span><input type="date" value={historyEndDate} onChange={(event) => setHistoryEndDate(event.target.value)}/></label></>}</div></div>
      {attendanceView === 'Registrar frequência' ? <>
        <div className={styles.attendanceOverview}>
          <section className={styles.attendanceCalendar} aria-label="Calendário mensal de aulas">
            <div className={styles.calendarHeader}><div><h2>{monthLabel(attendanceMonth)}</h2><span><i/> Dia com aula</span></div><div><button className={styles.iconButton} aria-label="Mês anterior" onClick={() => moveAttendanceMonth(-1)}><ChevronLeftIcon/></button><button className={styles.iconButton} aria-label="Próximo mês" onClick={() => moveAttendanceMonth(1)}><ChevronRightIcon/></button></div></div>
            <div className={styles.monthCalendar}><div className={styles.calendarWeekdays}>{['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((day) => <span key={day}>{day}</span>)}</div><div className={styles.calendarDays}>{attendanceCells.map((day, index) => day ? <button key={toDateKey(day)} className={`${styles.calendarDay} ${toDateKey(day) === selectedDate ? styles.calendarDaySelected : ''}`} aria-pressed={toDateKey(day) === selectedDate} onClick={() => setSelectedDate(toDateKey(day))}><span>{day.getDate()}</span>{CLASS_DAYS.has(toDateKey(day)) && <i/>}</button> : <span className={styles.calendarEmpty} key={`empty-${index}`}/>)}</div></div>
          </section>
          <section className={styles.attendanceSnapshot}><div className={styles.snapshotHeading}><div><span>REGISTRO DA AULA</span><h2>{dateLong}</h2><p>{selectedClass} · {selectedSubject}</p></div><span className={styles.statusPill}>Em edição</span></div><div className={styles.attendanceSummary}><StatCard label="Presentes" value={Object.values(attendance).filter((value) => value === 'Presente').length.toString()} helper="Nesta aula"/><StatCard label="Ausentes" value={Object.values(attendance).filter((value) => value === 'Ausente').length.toString()} helper="Nesta aula" tone="amber"/><StatCard label="Turma" value="28" helper="Alunos vinculados" tone="blue"/></div></section>
        </div>
        <div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>ALUNO</th><th>STATUS</th><th>MARCAR PRESENÇA</th></tr></thead><tbody>{ROSTER.map((student) => <tr key={student}><td><strong>{student}</strong><small>Matrícula ativa · {selectedClass}</small></td><td><span className={`${styles.statusPill} ${attendance[student] === 'Presente' ? styles.statusGreen : attendance[student] === 'Ausente' ? styles.statusRed : styles.statusAmber}`}>{attendance[student]}</span></td><td><div className={styles.attendanceActions}>{['Presente', 'Ausente', 'Atrasado'].map((status) => <button key={status} className={attendance[student] === status ? styles.attendanceSelected : ''} onClick={() => changeAttendance(student, status)}>{status}</button>)}</div></td></tr>)}</tbody></table></div><div className={styles.formFooter}><span>As alterações desta prévia são demonstrativas.</span><button className={styles.buttonPrimary} onClick={() => setNotice('Registro demonstrativo pronto para revisão.')}>Salvar frequência</button></div>
      </> : <div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>DATA</th><th>DISCIPLINA</th><th>TURMA</th><th>RESUMO</th><th></th></tr></thead><tbody>{['04 dez', '27 nov', '20 nov', '13 nov'].map((date, index) => <tr key={date}><td>{date} 2026</td><td>{selectedSubject}</td><td>{selectedClass}</td><td>{26 + index} presentes · {index + 1} ausentes</td><td><button className={styles.linkButton} onClick={() => openDetail(`Frequência de ${date}`, `${selectedClass} · ${selectedSubject}: consulte o registro nominal e as observações da aula.`)}>Detalhes</button></td></tr>)}</tbody></table></div>}
    </section>
  );

  const renderContents = () => <section className={styles.panel}><SectionHeading title="Registros recentes" description="Os registros ficam separados por data, turma e disciplina." action={<button className={styles.buttonSecondary} onClick={() => openDetail('Registrar conteúdo', 'Escolha a turma, disciplina, data da aula e descreva o conteúdo trabalhado.') }><PlusIcon/> Registrar conteúdo</button>}/><div className={styles.contentList}>{CONTENTS.map((item) => <article className={styles.contentCard} key={item.title}><div className={styles.contentDate}><CalendarDaysIcon/><span>{item.date}</span></div><div className={styles.contentBody}><strong>{item.title}</strong><small>{item.className} · {item.subject}</small><p>{item.note}</p></div><button className={styles.buttonSecondary} onClick={() => openDetail(item.title, `${item.note} Registrado em ${item.date} para ${item.className} · ${item.subject}.`, 'content', { className: item.className, subject: item.subject, date: item.date, note: item.note })}>Ver conteúdo</button></article>)}</div></section>;

  const renderActivities = () => <><div className={styles.filtersPanel}><FilterSelect label="Turma" value={selectedClass} onChange={setSelectedClass} options={CLASSES}/><FilterSelect label="Status" value="Todas as atividades" options={['Todas as atividades', 'Agendadas', 'Em andamento', 'Concluídas', 'Rascunhos']}/><label className={styles.searchField}><MagnifyingGlassIcon/><input placeholder="Buscar atividade"/></label></div><div className={styles.activityList}>{ACTIVITIES.map((item) => <article className={styles.activityCard} key={item.title}><div className={styles.activityIcon}><PencilSquareIcon/></div><div className={styles.activityMain}><div className={styles.activityTitle}><h2>{item.title}</h2><span className={`${styles.statusPill} ${item.status === 'Em andamento' ? styles.statusGreen : item.status === 'Agendada' ? styles.statusBlue : styles.statusGray}`}>{item.status}</span></div><p>{item.className} · Prazo: {item.due}</p><small>{item.count}</small></div><button className={styles.buttonSecondary} onClick={() => openDetail(item.title, `${item.className} · prazo ${item.due}. ${item.count}.`, 'activity', { className: item.className, due: item.due, status: item.status, count: item.count })}>Ver atividade</button></article>)}</div></>;

  const renderReports = () => <>
    <div className={styles.filtersPanel}><FilterSelect label="Turma" value={selectedClass} onChange={setSelectedClass} options={CLASSES}/><FilterSelect label="Disciplina" value={selectedSubject} onChange={setSelectedSubject} options={SUBJECTS}/><FilterSelect label="Período letivo" value={period} onChange={setPeriod} options={PERIODS}/></div>
    <div className={styles.reportIntro}><div><span className={styles.eyebrow}>RELATÓRIOS DA MINHA TURMA</span><h2>O que você precisa consultar?</h2><p>Os dados abaixo consideram somente turmas e disciplinas vinculadas ao seu perfil.</p></div><button className={styles.buttonSecondary} onClick={() => openDetail('Prévia do relatório', `Relatório de desempenho · ${selectedClass} · ${selectedSubject} · ${period}. A versão final será organizada para impressão e download.`)}><ArrowDownTrayIcon/> Pré-visualizar</button></div>
    <div className={styles.reportGrid}>{[{ icon: UserGroupIcon, title: 'Alunos e situação', helper: 'Matrículas, turma e situação escolar', value: '28 alunos' }, { icon: ChartBarIcon, title: 'Notas e avaliações', helper: 'Médias, AVs e resultados do período', value: '4 avaliações' }, { icon: CheckCircleIcon, title: 'Frequência', helper: 'Presenças, faltas e percentual da turma', value: '92% de presença' }].map(({ icon: Icon, title, helper, value }) => <button className={styles.reportCard} key={title} onClick={() => openDetail(title, `${helper}. Consulta de ${selectedClass} · ${selectedSubject} · ${period}.`)}><span><Icon/></span><strong>{title}</strong><small>{helper}</small><b>{value}</b><ChevronRightIcon/></button>)}</div>
    <section className={styles.panel}><SectionHeading title="Resumo do período" description={`${selectedClass} · ${selectedSubject} · ${period}`}/><div className={styles.summaryRows}><div><span>Média da turma</span><strong>7,4</strong></div><div><span>Alunos com média igual ou acima de 6</span><strong>24 de 28</strong></div><div><span>Frequência média</span><strong>92%</strong></div></div></section>
  </>;

  const renderGrades = () => (
    <section className={styles.panel}>
      <div className={styles.panelToolbar}>
        <div className={styles.segmented} role="tablist" aria-label="Visualização de notas">
          {(["Lançar notas", "Notas lançadas"] as const).map((view) => (
            <button
              key={view}
              type="button"
              role="tab"
              aria-selected={gradesView === view}
              onClick={() => setGradesView(view)}
              className={gradesView === view ? styles.segmentActive : ""}
            >
              {view}
            </button>
          ))}
        </div>
        <div className={[styles.filtersInline, styles.filtersInlineFour].join(" ")}>
          <FilterSelect label="Período letivo" value={period} onChange={setPeriod} options={PERIODS} />
          <FilterSelect label="Turma" value={selectedClass} onChange={setSelectedClass} options={CLASSES} />
          <FilterSelect label="Disciplina" value={selectedSubject} onChange={setSelectedSubject} options={SUBJECTS} />
          <FilterSelect label="Tipo de lançamento" value={launchType} onChange={setLaunchType} options={["Avaliações regulares", "2ª chamada", "Recuperação", "Final"]} />
        </div>
      </div>

      <div className={styles.compositionBar}>
        <div><span>Composição aprovada</span><strong>4 avaliações · 100% do peso</strong></div>
        <div className={styles.weightChips}>
          {["AV1 · 30%", "AV2 · 30%", "AV3 · 20%", "AV4 · 20%"].map((item) => <span key={item}>{item}</span>)}
        </div>
      </div>

      {gradesView === "Lançar notas" ? (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>ALUNO</th>
                {["AV1 · 30%", "AV2 · 30%", "AV3 · 20%", "AV4 · 20%"].map((name) => <th key={name}>{name}</th>)}
                <th>MÉDIA</th>
              </tr>
            </thead>
            <tbody>
              {ROSTER.map((student, index) => (
                <tr key={student}>
                  <td><strong>{student}</strong><small>{selectedClass}</small></td>
                  {[0, 1, 2, 3].map((assessment) => (
                    <td key={assessment}>
                      <input
                        className={styles.gradeInput}
                        aria-label={student + " " + (assessment + 1) + "ª avaliação"}
                        defaultValue={assessment < 2 ? String((7 + ((index + assessment) % 3) * 0.5).toFixed(1)) : ""}
                        placeholder="—"
                      />
                    </td>
                  ))}
                  <td><strong className={styles.average}>{(7 + (index % 3) * 0.4).toFixed(1)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={styles.launchedGradesList}>
          <div className={styles.launchedGradesHeading}>
            <div><strong>Avaliações lançadas</strong><span>{selectedSubject} · {selectedClass} · {period}</span></div>
            <small>{ROSTER.length} alunos</small>
          </div>
          {ROSTER.map((student, index) => (
            <article className={styles.launchedGradeRow} key={student}>
              <div className={styles.launchedGradeStudent}>
                <strong>{student}</strong>
                <small>{selectedClass} · {period}</small>
              </div>
              <div className={styles.launchedGradeAssessments} aria-label={"Notas de " + student}>
                {[0, 1, 2, 3].map((assessment) => (
                  <span className={styles.launchedGradeChip} key={assessment}>
                    <small>AV{assessment + 1}</small>
                    <strong>{assessment < 3 ? (6.5 + ((index + assessment) % 4) * 0.4).toFixed(1) : "—"}</strong>
                  </span>
                ))}
              </div>
              <div className={styles.launchedGradeAverage}>
                <small>Média</small>
                <strong>{(7 + (index % 3) * 0.4).toFixed(1)}</strong>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className={styles.formFooter}>
        <span>{launchType} · {period} · Dados demonstrativos.</span>
        <button
          type="button"
          className={styles.buttonPrimary}
          onClick={() => setNotice(gradesView === "Lançar notas" ? "Lançamento demonstrativo pronto para revisão." : "Lista de notas demonstrativas pronta para exportação.")}
        >
          {gradesView === "Lançar notas" ? "Salvar notas" : "Exportar notas"}
        </button>
      </div>
    </section>
  );
  const renderRankings = () => <><div className={styles.filtersPanel}><FilterSelect label="Turma" value={selectedClass} onChange={setSelectedClass} options={CLASSES}/><FilterSelect label="Período letivo" value={period} onChange={setPeriod} options={PERIODS}/><FilterSelect label="Ordenar por" value="Média geral" options={['Média geral', 'Frequência', 'Evolução no período']}/></div><section className={styles.panel}><SectionHeading title={`Desempenho · ${selectedClass}`} description={`${period} · critérios de média e frequência publicados para a turma`}/><div className={styles.rankingHighlight}><div><span>Média da turma</span><strong>7,4</strong></div><div><span>Acima da média mínima</span><strong>24 alunos</strong></div><div><span>Frequência média</span><strong>92%</strong></div></div><div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>POSIÇÃO</th><th>ALUNO</th><th>MÉDIA</th><th>FREQUÊNCIA</th><th>EVOLUÇÃO</th></tr></thead><tbody>{ROSTER.map((student, index) => <tr key={student}><td><span className={styles.rankNumber}>{String(index + 1).padStart(2, '0')}</span></td><td><strong>{student}</strong></td><td><strong className={styles.average}>{(9.2 - index * 0.35).toFixed(1)}</strong></td><td>{97 - index * 3}%</td><td><span className={styles.trendUp}>+{(0.4 + index * 0.1).toFixed(1)}</span></td></tr>)}</tbody></table></div><div className={styles.panelFoot}>A classificação é uma ferramenta de acompanhamento pedagógico; evite expor este resultado aos estudantes como competição.</div></section></>;

  const renderPlans = () => <><div className={styles.filtersPanel}><FilterSelect label="Ano letivo" value={planYear} onChange={setPlanYear} options={[String(new Date().getFullYear()), '2025', '2024']}/><FilterSelect label="Turma" value={selectedClass} onChange={setSelectedClass} options={['Todas as turmas', ...CLASSES]}/><FilterSelect label="Disciplina" value="Todas as disciplinas" options={['Todas as disciplinas', ...SUBJECTS]}/><FilterSelect label="Período" value="Todos os períodos" options={['Todos os períodos', ...PERIODS]}/><label className={styles.searchField}><MagnifyingGlassIcon/><input placeholder="Buscar plano"/></label><button className={styles.buttonPrimary} onClick={() => openDetail('Novo plano de ensino', `Criação demonstrativa para o ano letivo ${planYear}.`)}><PlusIcon/> Novo plano</button></div><section className={styles.panel}><SectionHeading title={`Planos de ensino · ${planYear}`} description="Consulte versões, prazos e retornos da coordenação."/><div className={styles.planList}>{[{ title: 'Plano anual de Matemática', status: 'Aprovado', date: 'Atualizado em 02 dez', period: 'Anual' }, { title: 'Plano bimestral de Matemática', status: 'Em revisão', date: 'Enviado em 28 nov', period: '4º Bimestre' }, { title: 'Plano de recuperação', status: 'Rascunho', date: 'Editado em 25 nov', period: '4º Bimestre' }].map((item) => <article className={styles.planRow} key={item.title}><DocumentTextIcon/><div><strong>{item.title}</strong><small>{selectedClass} · {item.period} · {item.date}</small></div><span className={`${styles.statusPill} ${item.status === 'Aprovado' ? styles.statusGreen : item.status === 'Em revisão' ? styles.statusAmber : styles.statusGray}`}>{item.status}</span><button className={styles.iconButton} aria-label={`Abrir ${item.title}`} onClick={() => openDetail(item.title, `${item.status} · ${selectedClass} · ${item.period} · ${item.date}.`)}><ChevronRightIcon/></button></article>)}</div></section></>;

  const renderQuestions = () => <><div className={styles.statsGrid}><StatCard label="Questões cadastradas" value="248" helper="No seu banco"/><StatCard label="Múltipla escolha" value="212" helper="Formato disponível" tone="blue"/><StatCard label="Disciplinas" value="6" helper="Com questões cadastradas" tone="amber"/></div><div className={styles.filtersPanel}><FilterSelect label="Disciplina" value={selectedSubject} onChange={setSelectedSubject} options={SUBJECTS}/><FilterSelect label="Ano/Série" value="Todas as séries" options={['Todas as séries', '5º Ano', '8º Ano', '9º Ano']}/><FilterSelect label="Dificuldade" value="Todas" options={['Todas', 'Fácil', 'Média', 'Desafiadora']}/><label className={styles.searchField}><MagnifyingGlassIcon/><input placeholder="Buscar no enunciado"/></label><button className={styles.buttonPrimary} onClick={() => openDetail('Nova questão', 'Formulário demonstrativo para cadastrar uma questão de múltipla escolha.') }><PlusIcon/> Nova questão</button></div><section className={styles.panel}><SectionHeading title={`Questões de ${selectedSubject}`} description="Cada questão tem tema, série, habilidade e alternativas identificados."/><div className={styles.questionList}>{['Porcentagem no cotidiano', 'Leitura de gráfico de barras', 'Frações equivalentes'].map((question, index) => <article className={styles.questionCard} key={question}><div className={styles.questionMeta}><span>Q{String(24 + index).padStart(3, '0')}</span><span>{index === 1 ? '9º Ano' : '8º Ano'}</span><span>{index === 0 ? 'Média' : 'Fácil'}</span></div><h3>{question}</h3><p>{index === 0 ? 'Uma loja oferece desconto de 15% em um produto que custa R$ 80. Qual será o valor do desconto?' : index === 1 ? 'Observe os dados da tabela e identifique a maior variação entre os meses.' : 'Qual alternativa apresenta uma fração equivalente a 3/4?'}</p><div className={styles.questionActions}><button className={styles.buttonSecondary} onClick={() => openDetail(question, 'Confira o enunciado, as alternativas e a habilidade curricular antes de selecionar a questão para uma avaliação.', 'question', { prompt: index === 0 ? 'Uma loja oferece desconto de 15% em um produto que custa R$ 80. Qual será o valor do desconto?' : index === 1 ? 'Observe os dados da tabela e identifique a maior variação entre os meses.' : 'Qual alternativa apresenta uma fração equivalente a 3/4?', options: index === 0 ? ['A) R$ 8,00', 'B) R$ 12,00', 'C) R$ 15,00', 'D) R$ 18,00'] : index === 1 ? ['A) Janeiro e fevereiro', 'B) Fevereiro e março', 'C) Março e abril', 'D) Abril e maio'] : ['A) 2/3', 'B) 6/8', 'C) 3/5', 'D) 4/7'], answer: index === 0 ? 'B) R$ 12,00' : index === 1 ? 'C) Março e abril' : 'B) 6/8', skill: index === 0 ? 'Resolver problemas com porcentagem.' : index === 1 ? 'Interpretar informações em tabelas e gráficos.' : 'Reconhecer frações equivalentes.' })}>Visualizar</button><button className={styles.linkButton} onClick={() => setNotice(`A questão “${question}” foi selecionada nesta simulação.`)}>Selecionar para prova</button></div></article>)}</div></section></>;

  const renderCommunication = () => <div className={styles.panel}><div className={styles.communicationHeader}><div className={styles.communicationTabs}><button className={communicationView === 'Comunicados' ? styles.tabActive : ''} onClick={() => setCommunicationView('Comunicados')}>Comunicados</button><button className={communicationView === 'Próximos eventos' ? styles.tabActive : ''} onClick={() => setCommunicationView('Próximos eventos')}>Próximos eventos</button></div>{communicationView === 'Comunicados' && <button className={styles.buttonPrimary} onClick={() => setAnnouncementOpen(true)}><PlusIcon/> Novo comunicado</button>}</div>{communicationView === 'Comunicados' ? <div className={styles.announcementList}>{ANNOUNCEMENTS.map((item) => <article className={styles.announcementRow} key={item.title}><div className={styles.announcementDate}><strong>{item.date.split(' ')[0]}</strong><small>{item.date.split(' ')[1]}</small></div><div className={styles.announcementBody}><div className={styles.announcementTitle}><strong>{item.title}</strong><span>{item.audience}</span></div><p>{item.text}</p><small>Publicado em {item.date}</small></div><button className={styles.iconButton} aria-label="Ver comunicado" onClick={() => openDetail(item.title, item.text, 'announcement', { audience: item.audience, date: item.date })}><ChevronRightIcon/></button></article>)}</div> : <div className={styles.eventsLayout}><section className={styles.eventsCalendar}><div className={styles.calendarHeader}><div><h2>{monthLabel(eventMonth)}</h2><span><i/> Há evento nesta data</span></div><div><button className={styles.iconButton} aria-label="Mês anterior" onClick={() => moveEventMonth(-1)}><ChevronLeftIcon/></button><button className={styles.iconButton} aria-label="Próximo mês" onClick={() => moveEventMonth(1)}><ChevronRightIcon/></button></div></div><div className={styles.monthCalendar}><div className={styles.calendarWeekdays}>{['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((day) => <span key={day}>{day}</span>)}</div><div className={styles.calendarDays}>{eventCells.map((day, index) => day ? <button key={toDateKey(day)} className={`${styles.calendarDay} ${toDateKey(day) === selectedEventDate ? styles.calendarDaySelected : ''}`} aria-pressed={toDateKey(day) === selectedEventDate} onClick={() => setSelectedEventDate(toDateKey(day))}><span>{day.getDate()}</span>{EVENTS.some((event) => event.date === toDateKey(day)) && <i/>}</button> : <span className={styles.calendarEmpty} key={`event-empty-${index}`}/>)}</div></div></section><section className={styles.eventListPanel}><SectionHeading title="Eventos da data" description={new Date(`${selectedEventDate}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}/>{EVENTS.filter((event) => event.date === selectedEventDate).length ? EVENTS.filter((event) => event.date === selectedEventDate).map((event) => <article className={styles.eventRow} key={event.title}><div className={styles.eventTime}>{event.time}</div><div><strong>{event.title}</strong><small>{event.className}</small><p>{event.description}</p></div><button className={styles.iconButton} aria-label={`Ver ${event.title}`} onClick={() => openDetail(event.title, event.description, 'announcement', { audience: event.className, date: event.date })}><ChevronRightIcon/></button></article>) : <div className={styles.emptyEvents}><CalendarDaysIcon/><strong>Nenhum evento nesta data</strong><span>Selecione outra data marcada no calendário.</span></div>}</section></div>}</div>;

  const renderSettings = () => <div className={styles.settingsGrid}><section className={styles.panel}><SectionHeading title="Informações da conta" description="Dados pessoais e acesso ao portal."/><dl className={styles.accountDetails}><div><dt>Nome</dt><dd>Mariana Teixeira Coelho</dd></div><div><dt>E-mail</dt><dd>mariana.coelho@escola.edu.br</dd></div><div><dt>Perfil</dt><dd>Professor</dd></div><div><dt>Situação da conta</dt><dd><span className={styles.activeDot}/> Conta ativa</dd></div></dl><div className={styles.settingsActions}><button className={styles.buttonSecondary} onClick={() => setNotice('Edição de perfil disponível nesta demonstração.')}>Editar dados da conta</button></div></section><section className={styles.panel}><SectionHeading title="Segurança" description="Mantenha sua conta protegida."/><form className={styles.passwordForm} onSubmit={(event) => { event.preventDefault(); setNotice('Demonstração: senha pronta para alteração.'); }}><label>Senha atual<input type="password" placeholder="Digite sua senha atual"/></label><label>Nova senha<input type="password" placeholder="Mínimo de 6 caracteres"/></label><label>Confirmar nova senha<input type="password" placeholder="Repita a nova senha"/></label><button className={styles.buttonPrimary} type="submit">Salvar nova senha</button></form></section></div>;

  const renderSection = () => {
    switch (active) {
      case 'dashboard': return renderDashboard();
      case 'schedule': return renderSchedule();
      case 'classes': return renderClasses();
      case 'subjects': return renderSubjects();
      case 'attendance': return renderAttendance();
      case 'contents': return renderContents();
      case 'activities': return renderActivities();
      case 'reports': return renderReports();
      case 'grades': return renderGrades();
      case 'rankings': return renderRankings();
      case 'plans': return renderPlans();
      case 'questions': return renderQuestions();
      case 'communication': return renderCommunication();
      case 'settings': return renderSettings();
    }
  };

  return (
    <div className={styles.previewShell}>
      {mobileNavOpen && <button className={styles.scrim} aria-label="Fechar menu" onClick={() => setMobileNavOpen(false)}/>}
      <aside className={`${styles.sidebar} ${mobileNavOpen ? styles.sidebarOpen : ''}`}>
        <div className={styles.brand}><span className={styles.brandMark}>G</span><span><strong>Grafos</strong><small>Gestão Escolar</small></span><button className={styles.closeMenu} aria-label="Fechar menu" onClick={() => setMobileNavOpen(false)}><XMarkIcon/></button></div>
        <nav id="navigation" className={styles.navigation}>{NAV_GROUPS.map((group) => <div className={styles.navGroup} key={group.title}><h2>{group.title}</h2>{group.items.map(({ id, label, icon: Icon }) => <a href={`/preview-professores?menu=${id}`} aria-current={active === id ? 'page' : undefined} className={`${styles.navItem} ${active === id ? styles.navItemActive : ''}`} key={id}><Icon/><span>{label}</span></a>)}</div>)}</nav>
        <div className={styles.schoolInfo}><span>INSTITUIÇÃO ATUAL</span><strong>Escola João Vieira de Sousa</strong><small>Cururupu · MA</small></div>
      </aside>
      <div className={styles.workspace}>
        <header className={styles.topbar}><div className={styles.topbarLeft}><button className={styles.menuButton} aria-label="Abrir menu" onClick={() => setMobileNavOpen(true)}><ListBulletIcon/></button><span className={styles.brandMarkSmall}>G</span><strong>Grafos</strong></div><div className={styles.topbarRight}><span className={styles.previewLabel}>PREVIEW LOCAL · DADOS DEMONSTRATIVOS</span><button className={styles.bellButton} aria-label="Notificações"><BellIcon/><i/></button><span className={styles.avatar}>MC</span><span className={styles.profileName}>Mariana Teixeira Coelho</span><ChevronDownIcon className={styles.profileChevron}/></div></header>
        <main id="main-content" className={styles.mainContent}>
          <div className={styles.breadcrumb}><HomeIcon/><span>Home</span><ChevronRightIcon/><span>Professor</span><ChevronRightIcon/>{active === 'classes' && openedClass ? <><button className={styles.breadcrumbBack} onClick={() => setOpenedClass(null)}>Minhas Turmas</button><ChevronRightIcon/><strong>Turma</strong></> : <strong>{currentItem.label}</strong>}</div>
          <div className={styles.pageHeading}><div><span className={styles.eyebrow}>{active === 'classes' && openedClass ? 'DETALHES DA TURMA' : 'PORTAL DO PROFESSOR'}</span><h1>{active === 'classes' && openedClass ? openedClass : TITLES[active]}</h1><p>{active === 'classes' && openedClass ? 'Acompanhe os alunos, as disciplinas e a rotina desta turma.' : DESCRIPTIONS[active]}</p></div>{active !== 'dashboard' && active !== 'settings' && !(active === 'classes' && openedClass) && <button className={styles.helpButton} onClick={() => openDetail('Ajuda rápida', `Nesta área você pode consultar e organizar ${TITLES[active].toLocaleLowerCase('pt-BR')}.`)}><QuestionMarkCircleIcon/> Ajuda</button>}</div>
          {renderSection()}
          <footer className={styles.footer}>© 2026 Grafos · Ambiente de demonstração</footer>
        </main>
      </div>
      {announcementOpen && <div className={styles.modalBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setAnnouncementOpen(false); }}><section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="announcement-modal-title"><header><div><h2 id="announcement-modal-title">Novo comunicado</h2><p>Escreva um aviso claro para sua turma.</p></div><button className={styles.iconButton} aria-label="Fechar" onClick={() => setAnnouncementOpen(false)}><XMarkIcon/></button></header><div className={styles.modalBody}><div className={styles.modalGrid}><FilterSelect label="Turma" value={selectedClass} onChange={setSelectedClass} options={CLASSES}/><FilterSelect label="Destinatários" value="Alunos da turma" options={['Alunos da turma', 'Responsáveis', 'Alunos e responsáveis']}/></div><label className={styles.formField}>Título do comunicado<input placeholder="Ex.: Revisão para a avaliação"/></label><label className={styles.formField}>Mensagem<textarea rows={5} placeholder="Informe o que a turma precisa saber..."/></label><div className={styles.modalGrid}><FilterSelect label="Publicação" value="Publicar agora" options={['Publicar agora', 'Agendar publicação']}/><label className={styles.formField}>Data do evento<input type="date" defaultValue="2026-12-09"/></label></div><label className={styles.checkField}><input type="checkbox"/> Marcar como evento no calendário</label></div><footer><button className={styles.buttonSecondary} onClick={() => setAnnouncementOpen(false)}>Cancelar</button><button className={styles.buttonPrimary} onClick={() => { setAnnouncementOpen(false); setNotice('Demonstração: comunicado preenchido e pronto para publicação.'); }}>Salvar rascunho</button><button className={styles.buttonPrimary} onClick={() => { setAnnouncementOpen(false); setNotice('Demonstração: comunicado pronto para publicação.'); }}>Publicar</button></footer></section></div>}
      {detail && <div className={styles.modalBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetail(null); }}><section className={`${styles.modal} ${styles.detailModal}`} role="dialog" aria-modal="true" aria-labelledby="detail-modal-title"><header><div><span className={styles.eyebrow}>{detail.kind === 'question' ? 'BANCO DE QUESTÕES' : detail.kind === 'announcement' ? 'COMUNICADO' : 'DETALHES'}</span><h2 id="detail-modal-title">{detail.title}</h2></div><button className={styles.iconButton} aria-label="Fechar" onClick={() => setDetail(null)}><XMarkIcon/></button></header><div className={styles.modalBody}><p>{detail.text}</p>
        {detail.kind === 'subject' && <><div className={styles.detailMetaGrid}><div className={styles.detailMetaCard}><span>Turma</span><strong>{detail.data?.className}</strong></div><div className={styles.detailMetaCard}><span>Alunos vinculados</span><strong>28</strong></div><div className={styles.detailMetaCard}><span>Aulas nesta semana</span><strong>4</strong></div></div><section className={styles.detailSection}><h3>Acompanhamento</h3><div className={styles.detailInfoRows}><div><span>Média da turma</span><strong>7,4</strong></div><div><span>Frequência média</span><strong>92%</strong></div><div><span>Último conteúdo</span><strong>Frações equivalentes · 04 dez</strong></div><div><span>Próxima avaliação</span><strong>09 dez · AV4</strong></div></div></section></>}
        {detail.kind === 'content' && <><div className={styles.detailMetaGrid}><div className={styles.detailMetaCard}><span>Turma</span><strong>{detail.data?.className}</strong></div><div className={styles.detailMetaCard}><span>Disciplina</span><strong>{detail.data?.subject}</strong></div><div className={styles.detailMetaCard}><span>Data da aula</span><strong>{detail.data?.date}</strong></div></div><section className={styles.detailSection}><h3>Conteúdo registrado</h3><p>{detail.data?.note}</p><div className={styles.detailCallout}>Registro vinculado à aula e disponível para consulta no histórico da turma.</div></section></>}
        {detail.kind === 'activity' && <><div className={styles.detailMetaGrid}><div className={styles.detailMetaCard}><span>Turma</span><strong>{detail.data?.className}</strong></div><div className={styles.detailMetaCard}><span>Prazo</span><strong>{detail.data?.due}</strong></div><div className={styles.detailMetaCard}><span>Situação</span><strong>{detail.data?.status}</strong></div></div><section className={styles.detailSection}><h3>Participação dos alunos</h3><p>{detail.data?.count}</p><div className={styles.detailCallout}>A atividade está vinculada à turma selecionada. Aqui o professor acompanha o prazo e as entregas.</div></section></>}
        {detail.kind === 'question' && <><div className={styles.detailMetaGrid}><div className={styles.detailMetaCard}><span>Disciplina</span><strong>{detail.data?.subject ?? selectedSubject}</strong></div><div className={styles.detailMetaCard}><span>Série</span><strong>8º Ano</strong></div><div className={styles.detailMetaCard}><span>Formato</span><strong>Múltipla escolha</strong></div></div><section className={styles.detailSection}><h3>Enunciado</h3><p>{detail.data?.prompt}</p><div className={styles.questionChoices}>{detail.data?.options?.map((option) => <div className={option === detail.data?.answer ? styles.correctChoice : ''} key={option}>{option}{option === detail.data?.answer && <span>Resposta correta</span>}</div>)}</div><div className={styles.detailCallout}><strong>Habilidade:</strong> {detail.data?.skill}</div></section></>}
        {detail.kind === 'announcement' && <div className={styles.detailMetaGrid}><div className={styles.detailMetaCard}><span>Destinatários</span><strong>{detail.data?.audience}</strong></div><div className={styles.detailMetaCard}><span>Data</span><strong>{detail.data?.date}</strong></div></div>}
      </div><footer><button className={styles.buttonSecondary} onClick={() => setDetail(null)}>Fechar</button></footer></section></div>}
      {notice && <div className={styles.toast} role="status"><CheckCircleIcon/>{notice}<button aria-label="Fechar aviso" onClick={() => setNotice('')}><XMarkIcon/></button></div>}
    </div>
  );
}
