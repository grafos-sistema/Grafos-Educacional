'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarDaysIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, MagnifyingGlassIcon, PlusIcon } from '@heroicons/react/24/outline';
import { announcementsService } from '@/services/announcements.service';
import { eventsService } from '@/services/events.service';
import { Announcement, Event } from '@/types/communication.types';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useAuthStore } from '@/stores/authStore';
import { ResponsibleChildContext } from '@/components/parents/ResponsibleChildContext';
import { AnnouncementComposerModal } from '@/components/communication/AnnouncementComposerModal';
import styles from './student-portal.module.css';

type Tab = 'announcements' | 'events';
const weekdays = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const valueOfDate = (value: Date) => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
const readDate = (value: string) => new Date(`${value.slice(0, 10)}T12:00:00`);

function getMonthDays(year: number, month: number) {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - first.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

function announcementDate(item: Announcement) {
  return (item.publishedAt || item.createdAt).slice(0, 10);
}

function eventDate(event: Event) {
  return event.startDate.slice(0, 10);
}

function EventItem({ event }: { event: Event }) {
  const date = readDate(eventDate(event));
  const time = event.isAllDay ? 'Dia inteiro' : new Date(event.startDate).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return (
    <article className={styles.eventItem}>
      <div className={styles.eventDate}><strong>{date.getDate()}</strong><span>{date.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase()}</span></div>
      <div className={styles.eventCopy}>
        <span>{event.type.replace(/_/g, ' ')} · {date.toLocaleDateString('pt-BR', { weekday: 'long' })}</span>
        <strong>{event.title}</strong>
        {event.description && <p>{event.description}</p>}
        <small>{time}{event.location ? ` · ${event.location}` : ''}</small>
      </div>
    </article>
  );
}

function CalendarMonth({
  year,
  month,
  eventDays,
  selectedDate,
  onSelectDate,
}: {
  year: number;
  month: number;
  eventDays: Set<string>;
  selectedDate: string | null;
  onSelectDate: (date: string) => void;
}) {
  const monthDate = new Date(year, month, 1);
  return (
    <section className={styles.calendarMonth} aria-label={monthDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}>
      <h3>{monthDate.toLocaleDateString('pt-BR', { month: 'long' })}</h3>
      <div className={styles.calendarDaysGrid}>
        {weekdays.map((day, index) => <span className={styles.calendarWeekday} key={`${day}-${index}`}>{day}</span>)}
        {getMonthDays(year, month).map((day) => {
          const dayValue = valueOfDate(day);
          const currentMonth = day.getMonth() === month;
          const today = dayValue === valueOfDate(new Date());
          const selected = dayValue === selectedDate;
          const hasEvent = eventDays.has(dayValue);
          return (
            <button key={dayValue} className={`${styles.calendarDay} ${!currentMonth ? styles.calendarDayOutside : ''} ${today ? styles.calendarDayToday : ''} ${selected ? styles.calendarDaySelected : ''}`} type="button" disabled={!currentMonth} aria-label={`${day.toLocaleDateString('pt-BR')}${hasEvent ? ', há evento' : ''}`} aria-current={today ? 'date' : undefined} onClick={() => onSelectDate(dayValue)}>
              <span>{day.getDate()}</span>{hasEvent && <i aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default function StudentCommunication({ studentUserId, onChildChange, canCreateAnnouncements = false }: { studentUserId?: string; onChildChange?: (childId: string) => void; canCreateAnnouncements?: boolean } = {}) {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<Tab>('announcements');
  const [search, setSearch] = useState('');
  const [expandedAnnouncement, setExpandedAnnouncement] = useState<string | null>(null);
  const [calendarYear, setCalendarYear] = useState(() => new Date().getFullYear());
  const [calendarMonth, setCalendarMonth] = useState(() => new Date().getMonth());
  const [selectedEventDate, setSelectedEventDate] = useState<string | null>(null);
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [composerMode, setComposerMode] = useState<'immediate' | 'scheduled'>('immediate');
  const [showComposerOptions, setShowComposerOptions] = useState(false);

  const { data: announcements = [], isLoading: loadingAnnouncements, isError: announcementsError, refetch: refetchAnnouncements } = useQuery({
    queryKey: ['student-communications-announcements', user?.id],
    queryFn: () => announcementsService.findActiveForUser(),
    enabled: Boolean(user),
    retry: 1,
  });
  const { data: upcomingEvents = [] } = useQuery({
    queryKey: ['student-communications-upcoming-events', user?.id],
    queryFn: () => eventsService.findUpcoming(60),
    enabled: Boolean(user),
    retry: 1,
  });
  const { data: yearEvents = [], isLoading: loadingYearEvents, isError: calendarError } = useQuery({
    queryKey: ['student-communications-year-events', user?.id, calendarYear],
    queryFn: () => eventsService.findForYear(calendarYear),
    enabled: Boolean(user),
    retry: 1,
  });

  const filteredAnnouncements = useMemo(() => [...announcements]
    .filter((item) => `${item.title} ${item.content}`.toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR')))
    .sort((a, b) => announcementDate(b).localeCompare(announcementDate(a))), [announcements, search]);
  const filteredYearEvents = useMemo(() => yearEvents.filter((event) =>
    `${event.title} ${event.description || ''} ${event.type}`.toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR')),
  ), [search, yearEvents]);
  const calendarEventDays = new Set(yearEvents.map(eventDate));
  const upcomingInYear = filteredYearEvents.filter((event) => eventDate(event) >= valueOfDate(new Date()));
  const selectedDateEvents = selectedEventDate ? filteredYearEvents.filter((event) => eventDate(event) === selectedEventDate) : [];
  const eventCount = upcomingEvents.filter((event) => eventDate(event) >= valueOfDate(new Date())).length;

  const changeYear = (offset: number) => {
    setCalendarYear((year) => year + offset);
    setSelectedEventDate(null);
  };

  const changeMonth = (offset: number) => {
    const next = new Date(calendarYear, calendarMonth + offset, 1);
    setCalendarYear(next.getFullYear());
    setCalendarMonth(next.getMonth());
    setSelectedEventDate(null);
  };

  const selectToday = () => {
    const today = new Date();
    setCalendarYear(today.getFullYear());
    setCalendarMonth(today.getMonth());
    setSelectedEventDate(valueOfDate(today));
  };

  return (
    <main className={`${styles.portal} ${styles.main}`}>
      <div className={styles.pageHeading}>
        <div><div className={styles.overline}>INFORMAÇÕES DA ESCOLA</div><h1>Comunicados</h1><p>Avisos da escola e datas importantes para acompanhar.</p></div>
      </div>
      {studentUserId && <ResponsibleChildContext childId={studentUserId} onChildChange={onChildChange} />}

      <section className={styles.panel}>
        <div className={styles.communicationToolbar}>
          <div className={styles.communicationTabs} role="tablist" aria-label="Informações da escola">
            <button className={activeTab === 'announcements' ? styles.communicationTabActive : ''} type="button" role="tab" aria-selected={activeTab === 'announcements'} onClick={() => { setActiveTab('announcements'); setSearch(''); }}>
              Comunicados <span>{announcements.length}</span>
            </button>
            <button className={activeTab === 'events' ? styles.communicationTabActive : ''} type="button" role="tab" aria-selected={activeTab === 'events'} onClick={() => { setActiveTab('events'); setSearch(''); }}>
              Próximos eventos <span>{eventCount}</span>
            </button>
          </div>
          <div className={styles.communicationToolbarActions}>
            <label className={styles.searchField}><MagnifyingGlassIcon aria-hidden="true" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={activeTab === 'events' ? 'Buscar evento' : 'Buscar comunicado'} aria-label={activeTab === 'events' ? 'Buscar evento' : 'Buscar comunicado'} /></label>
            {canCreateAnnouncements && activeTab === 'announcements' ? (
              <div className={styles.createAnnouncementGroup}>
                <button className={styles.createAnnouncementButton} type="button" onClick={() => { setComposerMode('immediate'); setIsComposerOpen(true); }}><PlusIcon aria-hidden="true" /> Novo comunicado</button>
                <button className={styles.createAnnouncementMenuButton} type="button" aria-label="Opções de publicação" aria-expanded={showComposerOptions} onClick={() => setShowComposerOptions((open) => !open)}><ChevronDownIcon aria-hidden="true" /></button>
                {showComposerOptions && <div className={styles.createAnnouncementMenu}>
                  <button type="button" onClick={() => { setComposerMode('immediate'); setShowComposerOptions(false); setIsComposerOpen(true); }}>Enviar agora</button>
                  <button type="button" onClick={() => { setComposerMode('scheduled'); setShowComposerOptions(false); setIsComposerOpen(true); }}>Programar comunicado</button>
                </div>}
              </div>
            ) : null}
          </div>
        </div>

        {activeTab === 'announcements' ? (
          loadingAnnouncements ? <div className={styles.emptySchedule}><LoadingSpinner size="lg" text="Carregando comunicados..." /></div> : announcementsError ? (
            <div className={styles.emptyList} role="alert">Não foi possível carregar os comunicados. Atualize a página para tentar novamente.</div>
          ) : filteredAnnouncements.length ? (
            <div className={styles.communicationList}>
              {filteredAnnouncements.map((item) => {
                const expanded = expandedAnnouncement === item.id;
                const date = readDate(announcementDate(item));
                const priority = item.priority.toLocaleLowerCase('pt-BR');
                return (
                  <article className={`${styles.eventItem} ${styles.announcementItem}`} key={item.id}>
                    <div className={styles.eventDate}><strong>{date.getDate()}</strong><span>{date.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase()}</span></div>
                    <div className={styles.eventCopy}>
                      <span className={styles.announcementMeta}>{priority === 'urgent' || priority === 'high' ? 'Prioridade alta' : 'Comunicado'}{priority === 'urgent' && <span className={styles.pinnedLabel}>Urgente</span>}</span>
                      <strong>{item.title}</strong>
                      <p>{item.content.length > 180 ? `${item.content.slice(0, 180).trimEnd()}…` : item.content}</p>
                      <small>Publicado em {date.toLocaleDateString('pt-BR')}</small>
                      {item.content.length > 180 && <button className={styles.announcementDetailsButton} type="button" aria-expanded={expanded} onClick={() => setExpandedAnnouncement(expanded ? null : item.id)}>{expanded ? 'Ocultar comunicado' : 'Ler comunicado'}<ChevronDownIcon className={expanded ? styles.groupChevronOpen : ''} aria-hidden="true" /></button>}
                      {expanded && <div className={styles.announcementExpanded}>{item.content}</div>}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : <div className={styles.emptyList}>Nenhum comunicado corresponde à busca.</div>
        ) : (
          <div className={styles.annualCalendarLayout}>
            <section className={`${styles.panel} ${styles.annualCalendarPanel}`}>
              <div className={styles.calendarToolbar}>
                <div className={styles.calendarYearControls}>
                  <button className={styles.calendarTodayButton} type="button" onClick={selectToday}>Hoje</button>
                  <button className={styles.calendarArrowButton} type="button" aria-label="Ano anterior" onClick={() => changeYear(-1)}><ChevronLeftIcon aria-hidden="true" /></button>
                  <strong>{calendarYear}</strong>
                  <button className={styles.calendarArrowButton} type="button" aria-label="Próximo ano" onClick={() => changeYear(1)}><ChevronRightIcon aria-hidden="true" /></button>
                </div>
                <div className={styles.singleCalendarControls}>
                  <button className={styles.calendarArrowButton} type="button" aria-label="Mês anterior" onClick={() => changeMonth(-1)}><ChevronLeftIcon aria-hidden="true" /></button>
                  <strong>{new Date(calendarYear, calendarMonth, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</strong>
                  <button className={styles.calendarArrowButton} type="button" aria-label="Próximo mês" onClick={() => changeMonth(1)}><ChevronRightIcon aria-hidden="true" /></button>
                  <button className={styles.calendarTodayButton} type="button" onClick={selectToday}>Hoje</button>
                </div>
                <span className={styles.calendarEventCount}><CalendarDaysIcon aria-hidden="true" />{yearEvents.length} evento(s)</span>
              </div>
              {loadingYearEvents ? <div className={styles.emptySchedule}><LoadingSpinner size="md" text="Carregando calendário..." /></div> : calendarError ? <div className={styles.emptyList}>Não foi possível carregar o calendário.</div> : (
                <>
                <div className={styles.annualCalendarMonths}>
                  {Array.from({ length: 12 }, (_, month) => (
                    <CalendarMonth key={`${calendarYear}-${month}`} year={calendarYear} month={month} eventDays={calendarEventDays} selectedDate={selectedEventDate} onSelectDate={setSelectedEventDate} />
                  ))}
                </div>
                <div className={styles.singleCalendarView}>
                  <CalendarMonth year={calendarYear} month={calendarMonth} eventDays={calendarEventDays} selectedDate={selectedEventDate} onSelectDate={setSelectedEventDate} />
                </div>
                </>
              )}
            </section>

            <aside className={`${styles.panel} ${styles.calendarEventPanel}`}>
              <div className={styles.sectionHeading}>
                <div><h2>{selectedEventDate ? 'Eventos desta data' : 'Próximos eventos'}</h2><p>{selectedEventDate ? readDate(selectedEventDate).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }) : `${upcomingInYear.length} evento(s) neste ano`}</p></div>
                {selectedEventDate && <button className={styles.inlineLink} type="button" onClick={() => setSelectedEventDate(null)}>Ver próximos</button>}
              </div>
              <div className={styles.calendarEventList}>
                {selectedEventDate ? selectedDateEvents.length ? selectedDateEvents.map((event) => <EventItem key={event.id} event={event} />) : (
                  <div className={styles.calendarEmptyState}><CalendarDaysIcon aria-hidden="true" /><strong>Nenhum evento nesta data</strong><span>Escolha outra data no calendário para consultar os eventos programados.</span></div>
                ) : upcomingInYear.length ? upcomingInYear.map((event) => <EventItem key={event.id} event={event} />) : (
                  <div className={styles.calendarEmptyState}><CalendarDaysIcon aria-hidden="true" /><strong>Nenhum próximo evento</strong><span>Os próximos eventos da escola aparecerão aqui.</span></div>
                )}
              </div>
            </aside>
          </div>
        )}
      </section>
      {canCreateAnnouncements ? <AnnouncementComposerModal isOpen={isComposerOpen} mode={composerMode} onClose={() => { setIsComposerOpen(false); void refetchAnnouncements(); }} /> : null}
    </main>
  );
}
