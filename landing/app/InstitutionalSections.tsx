"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from "react";
import styles from "./page.module.css";

type ShowcaseKind =
  | "overview"
  | "people"
  | "structure"
  | "teacher"
  | "assessment"
  | "monitoring"
  | "student"
  | "family";

type ShowcaseSlide = {
  title: string;
  description: string;
  role: string;
  activeMenu: string;
  screenTitle: string;
  screenDescription: string;
  kind: ShowcaseKind;
};

const showcaseSlides: ShowcaseSlide[] = [
  {
    title: "Uma visão clara da instituição",
    description:
      "Consulte alunos, professores, turmas e cursos a partir do painel da instituição.",
    role: "Direção",
    activeMenu: "Dashboard",
    screenTitle: "Visão geral da instituição",
    screenDescription: "Matrículas, frequência e turmas que pedem atenção em um só painel.",
    kind: "overview",
  },
  {
    title: "Pessoas e vínculos organizados",
    description:
      "Organize cadastros de equipe, alunos e responsáveis dentro do contexto de cada unidade e turma.",
    role: "Gestão escolar",
    activeMenu: "Alunos",
    screenTitle: "Pessoas da instituição",
    screenDescription: "Cadastros e vínculos acadêmicos em um só lugar.",
    kind: "people",
  },
  {
    title: "A estrutura acadêmica do ano letivo",
    description:
      "Configure anos letivos, cursos, disciplinas, turmas e horários em um fluxo organizado.",
    role: "Direção",
    activeMenu: "Turmas",
    screenTitle: "Estrutura acadêmica",
    screenDescription:
      "A base para organizar as turmas e a operação pedagógica.",
    kind: "structure",
  },
  {
    title: "A rotina do professor por turma",
    description:
      "Acesse suas turmas e registre frequência, conteúdo ministrado, atividades e notas no mesmo ambiente.",
    role: "Professor",
    activeMenu: "Minhas Turmas",
    screenTitle: "Rotina pedagógica",
    screenDescription:
      "Acesse as tarefas da aula a partir das turmas vinculadas ao professor.",
    kind: "teacher",
  },
  {
    title: "Avaliações com mais contexto",
    description:
      "Use o banco de questões e os simulados para acompanhar resultados por questão e descritor SAEB.",
    role: "Professor",
    activeMenu: "Banco de Questões",
    screenTitle: "Questões e simulados",
    screenDescription:
      "Organize avaliações e observe o desempenho por questão e descritor.",
    kind: "assessment",
  },
  {
    title: "Acompanhamento para orientar decisões",
    description:
      "Consulte dados pedagógicos, relatórios e metas do IDEB para planejar as próximas ações.",
    role: "Coordenação",
    activeMenu: "Acompanhamento",
    screenTitle: "Acompanhamento pedagógico",
    screenDescription:
      "Uma leitura organizada de indicadores, metas e evolução da instituição.",
    kind: "monitoring",
  },
  {
    title: "O aluno acompanha sua jornada",
    description:
      "Notas publicadas, frequência, horários, simulados e rankings ficam acessíveis no portal do aluno.",
    role: "Aluno",
    activeMenu: "Dashboard",
    screenTitle: "Meu espaço de aprendizagem",
    screenDescription:
      "A rotina acadêmica do aluno com acesso rápido ao que precisa acompanhar.",
    kind: "student",
  },
  {
    title: "A família acompanha a vida escolar",
    description:
      "Responsáveis consultam as informações liberadas dos alunos vinculados e os comunicados da escola.",
    role: "Responsável",
    activeMenu: "Meus Filhos",
    screenTitle: "Acompanhamento da família",
    screenDescription:
      "Informações escolares dos alunos vinculados ao perfil do responsável.",
    kind: "family",
  },
];

const showcaseSlideTones = [
  "green-soft",
  "teal",
  "blue-soft",
  "lime",
  "green",
  "teal-soft",
  "blue",
  "lime-soft",
] as const;

const faqItems = [
  {
    question: "O que é o Grafos?",
    answer:
      "O Grafos é uma plataforma educacional que reúne ferramentas de gestão acadêmica e acompanhamento pedagógico em um espaço integrado.",
  },
  {
    question: "Quais perfis podem acessar a plataforma?",
    answer:
      "Gestores, professores, alunos e famílias contam com áreas organizadas de acordo com seu perfil de acesso.",
  },
  {
    question: "Como o Grafos apoia o acompanhamento pedagógico?",
    answer:
      "A plataforma reúne informações como frequência, notas, avaliações e atividades para facilitar o acompanhamento da aprendizagem.",
  },
  {
    question: "Posso organizar cursos, disciplinas e turmas?",
    answer:
      "Sim. A equipe escolar pode organizar anos letivos, cursos, disciplinas, turmas e usuários na rotina da instituição.",
  },
  {
    question: "Como posso conhecer o Grafos?",
    answer:
      "Acesse a plataforma ou converse com nossa equipe para conhecer os recursos disponíveis para sua instituição.",
  },
];

function ShowcasePanel({
  title,
  detail,
  badge,
  className,
  children,
}: {
  title: string;
  detail?: string;
  badge?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={[styles.uiPanel, className].filter(Boolean).join(" ")}>
      <div className={styles.uiPanelHeading}>
        <div>
          <strong>{title}</strong>
          {detail && <span>{detail}</span>}
        </div>
        <span aria-hidden="true">{badge ?? "•••"}</span>
      </div>
      {children}
    </section>
  );
}

function ShowcaseStats({ items }: { items: [string, string][] }) {
  return (
    <div className={styles.uiStats}>
      {items.map(([label, value]) => (
        <div className={styles.uiStat} key={label}>
          <span>{label}</span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}

const overviewMetrics = [
  { label: "Alunos ativos", value: "1.284", detail: "+6,2% no ano", points: "2,19 15,15 28,17 41,8 54,12 67,6 80,8 98,2" },
  { label: "Professores", value: "86", detail: "equipe completa", points: "2,18 15,17 28,11 41,14 54,8 67,10 80,5 98,4" },
  { label: "Turmas", value: "48", detail: "em 3 etapas", points: "2,20 15,14 28,16 41,11 54,13 67,5 80,8 98,3" },
  { label: "Cursos", value: "12", detail: "no ano letivo", points: "2,18 15,18 28,12 41,14 54,7 67,9 80,5 98,3" },
];

const overviewStages = [
  { name: "Fundamental I", classes: "8 turmas", attendance: 94 },
  { name: "Fundamental II", classes: "6 turmas", attendance: 87 },
  { name: "Ensino Médio", classes: "4 turmas", attendance: 82 },
];

const overviewAttentionClasses = [
  { name: "7º ano B", students: "29 alunos", attendance: 78 },
  { name: "8º ano A", students: "27 alunos", attendance: 82 },
  { name: "9º ano B", students: "26 alunos", attendance: 84 },
];

const overviewRecentMovements = [
  { date: "28 Nov", movement: "Matrícula confirmada", className: "6º Ano A", students: "+8", direction: "in" },
  { date: "25 Nov", movement: "Transferência recebida", className: "8º Ano A", students: "+3", direction: "in" },
  { date: "22 Nov", movement: "Matrícula confirmada", className: "1ª Série A", students: "+5", direction: "in" },
  { date: "18 Nov", movement: "Documentação concluída", className: "7º Ano B", students: "+4", direction: "in" },
  { date: "14 Nov", movement: "Transferência realizada", className: "9º Ano B", students: "−1", direction: "out" },
];

const peopleDirectoryRows = [
  { name: "Ana Clara Mendes", enrollment: "2026.0148", className: "6º Ano A", unit: "Unidade Centro", guardians: "2 responsáveis", photo: "aluno-perfil-01.png" },
  { name: "João Pedro Nunes", enrollment: "2026.0216", className: "7º Ano B", unit: "Unidade Centro", guardians: "1 responsável", photo: "aluno-perfil-02.png" },
  { name: "Lara Vitória Santos", enrollment: "2026.0304", className: "8º Ano A", unit: "Unidade Norte", guardians: "2 responsáveis", photo: "aluno-perfil-03.png" },
  { name: "Miguel Costa Ribeiro", enrollment: "2026.0359", className: "9º Ano B", unit: "Unidade Norte", guardians: "1 responsável", photo: "aluno-perfil-04.png" },
  { name: "Beatriz Alves Lima", enrollment: "2026.0412", className: "1ª Série A", unit: "Unidade Centro", guardians: "2 responsáveis", photo: "aluno-perfil-05.png" },
  { name: "Pedro Henrique Dias", enrollment: "2026.0473", className: "6º Ano B", unit: "Unidade Norte", guardians: "1 responsável", photo: "aluno-perfil-06.png" },
  { name: "Luiza Carvalho Freitas", enrollment: "2026.0527", className: "7º Ano A", unit: "Unidade Centro", guardians: "2 responsáveis", photo: "aluno-perfil-07.png" },
  { name: "Rafael Martins Oliveira", enrollment: "2026.0608", className: "8º Ano B", unit: "Unidade Norte", guardians: "1 responsável", photo: "aluno-perfil-08.png" },
];

function OverviewDashboard() {
  return (
    <div className={styles.overviewDashboard}>
      <div className={styles.overviewMetrics}>
        {overviewMetrics.map((metric) => (
          <article className={styles.overviewMetric} key={metric.label}>
            <div className={styles.overviewMetricTop}>
              <span>{metric.label}</span>
              <span className={styles.overviewMetricDelta}>{metric.detail}</span>
            </div>
            <strong>{metric.value}</strong>
            <svg className={styles.overviewSparkline} viewBox="0 0 100 24" aria-hidden="true">
              <polyline points={metric.points} />
            </svg>
          </article>
        ))}
      </div>

      <div className={styles.overviewPanels}>
        <ShowcasePanel title="Evolução de matrículas" detail="Alunos ativos ao longo do ano letivo">
          <div className={styles.overviewChartSummary}>
            <span>Variação no período</span>
            <strong>+8,6% <small>este ano</small></strong>
          </div>
          <svg className={styles.overviewTrendChart} viewBox="0 0 620 160" role="img" aria-label="Gráfico de matrículas em crescimento ao longo do ano">
            <defs>
              <linearGradient id="overview-area-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path className={styles.overviewChartGrid} d="M12 34H608 M12 72H608 M12 110H608 M12 148H608" />
            <path className={styles.overviewChartArea} d="M12 128 C48 123 58 110 96 114 S148 123 182 99 S230 91 268 87 S314 97 354 72 S408 79 446 57 S498 64 532 39 S578 46 608 20 L608 148 L12 148 Z" />
            <path className={styles.overviewChartLine} d="M12 128 C48 123 58 110 96 114 S148 123 182 99 S230 91 268 87 S314 97 354 72 S408 79 446 57 S498 64 532 39 S578 46 608 20" />
            <circle className={styles.overviewChartPulse} cx="608" cy="20" r="5" />
          </svg>
          <div className={styles.overviewMonths} aria-hidden="true">
            {["Jan", "Mar", "Mai", "Jul", "Set", "Dez"].map((month) => <span key={month}>{month}</span>)}
          </div>
          <div className={styles.overviewMovementSummary}>
            <div className={styles.overviewMovementHeading}>
              <strong>Movimentações recentes</strong>
              <span>Últimos 30 dias</span>
            </div>
            <div className={styles.overviewMovementTable} role="table" aria-label="Movimentações recentes de matrículas">
              <div className={styles.overviewMovementTableHead} role="row">
                <span role="columnheader">Data</span>
                <span role="columnheader">Movimentação</span>
                <span role="columnheader">Turma</span>
                <span role="columnheader">Alunos</span>
              </div>
              <div className={styles.overviewMovementRows} role="rowgroup">
                {overviewRecentMovements.map((item, index) => (
                  <div className={styles.overviewMovementRow} role="row" key={`${item.date}-${item.movement}`} style={{ animationDelay: `${index * 65}ms` }}>
                    <span className={styles.overviewMovementDate} role="cell">{item.date}</span>
                    <span className={styles.overviewMovementName} role="cell">
                      <i data-direction={item.direction} aria-hidden="true" />
                      {item.movement}
                    </span>
                    <span className={styles.overviewMovementClass} role="cell">{item.className}</span>
                    <strong className={styles.overviewMovementChange} data-direction={item.direction} role="cell">{item.students}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </ShowcasePanel>

        <div className={styles.overviewSidePanels}>
          <ShowcasePanel title="Frequência por etapa" detail="Meta da instituição: 85%">
            <div className={styles.overviewStageList}>
              {overviewStages.map((stage, index) => (
                <div className={styles.overviewStage} key={stage.name} data-low={stage.attendance < 85}>
                  <div className={styles.overviewStageLabel}>
                    <span>{stage.name}<small>{stage.classes}</small></span>
                    <strong>{stage.attendance}%</strong>
                  </div>
                  <div className={styles.overviewProgressTrack}>
                    <span style={{ width: `${stage.attendance}%`, animationDelay: `${index * 100}ms` }} />
                  </div>
                </div>
              ))}
            </div>
          </ShowcasePanel>

          <ShowcasePanel title="Turmas em atenção" detail="Abaixo da meta de frequência">
            <div className={styles.overviewAttentionList}>
              {overviewAttentionClasses.map((item, index) => (
                <div className={styles.overviewAttentionRow} key={item.name}>
                  <span className={styles.overviewClassTag}>{String(index + 7).padStart(2, "0")}</span>
                  <span className={styles.overviewAttentionDetails}>
                    <b>{item.name}</b>
                    <small>{item.students}</small>
                  </span>
                  <strong>{item.attendance}%</strong>
                  <span className={styles.overviewAttentionTrack}>
                    <i style={{ width: `${item.attendance}%`, animationDelay: `${index * 100}ms` }} />
                  </span>
                </div>
              ))}
            </div>
          </ShowcasePanel>
        </div>
      </div>
    </div>
  );
}

function ShowcaseContent({ kind }: { kind: ShowcaseKind }) {
  switch (kind) {
    case "overview":
      return <OverviewDashboard />;
    case "people":
      return (
        <div className={styles.peopleDirectory}>
          <ShowcaseStats
            items={[
              ["Alunos ativos", "1.284"],
              ["Professores", "86"],
              ["Turmas", "48"],
              ["Cursos", "12"],
            ]}
          />
          <ShowcasePanel
            title="Diretório de alunos"
            detail="Pessoas organizadas por turma, unidade e vínculo familiar"
          >
            <div className={styles.peopleToolbar}>
              <span className={styles.peopleSearch}>
                <i aria-hidden="true" />
                Buscar aluno ou matrícula
              </span>
              <span className={styles.peopleFilter}>Todas as turmas</span>
              <small>1.284 registros</small>
            </div>
            <div className={styles.peopleTable}>
              <div className={styles.peopleTableHead}>
                <span>Aluno</span>
                <span>Turma e unidade</span>
                <span>Vínculos familiares</span>
                <span>Situação</span>
              </div>
              <div className={styles.peopleTableRows}>
                {peopleDirectoryRows.map((person, index) => (
                  <div
                    className={styles.peopleTableRow}
                    key={person.enrollment}
                    style={{ animationDelay: `${index * 120}ms` }}
                  >
                    <span className={styles.peopleStudentCell}>
                      <Image
                        className={styles.peopleAvatar}
                        src={`/previews/alunos/${person.photo}`}
                        alt=""
                        width={64}
                        height={64}
                      />
                      <span>
                        <b>{person.name}</b>
                        <small>Matrícula {person.enrollment} · {person.className}</small>
                      </span>
                    </span>
                    <span className={styles.peopleClassCell}>
                      <b>{person.className}</b>
                      <small>{person.unit}</small>
                    </span>
                    <span className={styles.peopleLinksCell}>
                      <b>{person.guardians}</b>
                      <small>Vínculo ativo</small>
                    </span>
                    <em className={styles.peopleStatus}><i aria-hidden="true" />Ativo</em>
                  </div>
                ))}
              </div>
            </div>
            <div className={styles.peopleTableFooter}>
              <span>Exibindo 8 de 1.284 alunos</span>
              <b>Lista da instituição</b>
            </div>
          </ShowcasePanel>
        </div>
      );
    case "structure":
      return (
        <div className={styles.structureDashboard}>
          <div className={styles.structureSummary}>
            <div className={styles.structureYearCard}>
              <div className={styles.structureYearTop}><span>ANO LETIVO</span><i>EM ANDAMENTO</i></div>
              <div className={styles.structureYearDetails}><strong>2026</strong><small>1º período · Mar–Jun</small></div>
            </div>
            <div className={styles.structureProgressCard}>
              <div>
                <span>Organização curricular</span>
                <strong>82%</strong>
              </div>
              <span className={styles.structureProgressTrack}>
                <i style={{ width: "82%" }} />
              </span>
              <small>9 de 11 etapas concluídas <b>Atualizado às 09:42</b></small>
            </div>
          </div>
          <div className={styles.structureFlow} aria-label="Etapas da estrutura acadêmica">
            {[
              ["Calendário", "Concluído"],
              ["Cursos", "Concluído"],
              ["Disciplinas", "Concluído"],
              ["Turmas", "Em revisão"],
            ].map(([label, status]) => (
              <div
                className={styles.structureFlowStep}
                data-current={status === "Em revisão"}
                key={label}
              >
                <i aria-hidden="true" />
                <div><b>{label}</b><small>{status}</small></div>
              </div>
            ))}
          </div>
          <ShowcasePanel
            title="Turmas da instituição"
            detail="Cursos, turnos e matrículas do ano letivo"
            badge="48 TURMAS"
            className={styles.fillPanel + " " + styles.structurePanel}
          >
            <div className={styles.structureTable}>
              <div className={styles.structureTableHead}>
                <span>Turma</span><span>Curso</span><span>Turno</span><span>Alunos</span>
              </div>
              <div className={styles.structureTableRows}>
                {[
                  ["6º Ano A", "Ensino Fundamental II", "Manhã", "32"],
                  ["6º Ano B", "Ensino Fundamental II", "Tarde", "30"],
                  ["7º Ano A", "Ensino Fundamental II", "Manhã", "31"],
                  ["7º Ano B", "Ensino Fundamental II", "Tarde", "29"],
                  ["8º Ano A", "Ensino Fundamental II", "Manhã", "27"],
                  ["8º Ano B", "Ensino Fundamental II", "Tarde", "28"],
                  ["9º Ano A", "Ensino Fundamental II", "Manhã", "30"],
                  ["9º Ano B", "Ensino Fundamental II", "Tarde", "26"],
                  ["1ª Série A", "Ensino Médio", "Manhã", "31"],
                ].map(([className, course, shift, students], index) => (
                  <div
                    className={styles.structureTableRow}
                    key={className}
                    style={{ animationDelay: `${index * 75}ms` }}
                  >
                    <span><b>{className}</b></span>
                    <span>{course}</span>
                    <span><i className={styles.structureShift}>{shift}</i></span>
                    <strong>{students}</strong>
                  </div>
                ))}
              </div>
              <div className={styles.structureTableFooter}>
                <span>9 turmas visíveis de 48</span><b>1.284 alunos matriculados</b>
              </div>
            </div>
          </ShowcasePanel>
        </div>
      );
    case "teacher":
      return (
        <div className={styles.teacherDashboard}>
          <div className={styles.teacherSummary}>
            <div className={styles.teacherDayCard}>
              <span>SEXTA-FEIRA · 12 JUN</span>
              <strong>Agenda de hoje</strong>
              <small>4 aulas programadas</small>
            </div>
            <div className={styles.teacherSummaryMetric}><span>Turmas</span><b>04</b><small>vinculadas</small></div>
            <div className={styles.teacherSummaryMetric}><span>Estudantes</span><b>109</b><small>em aula hoje</small></div>
            <div className={styles.teacherSummaryMetric}><span>Presença média</span><b>94%</b><small>neste mês</small></div>
          </div>
          <div className={styles.teacherPanels}>
            <ShowcasePanel
              title="Agenda de hoje"
              detail="Aulas e compromissos"
              badge="12 JUN"
              className={styles.fillPanel + " " + styles.teacherAgendaPanel}
            >
              <div className={styles.teacherTimeline}>
                {[
                  ["08:00", "6º Ano A", "Língua Portuguesa · 28 estudantes", "Concluída", "done"],
                  ["09:40", "7º Ano B", "Ciências · 25 estudantes", "Próxima", "current"],
                  ["11:20", "8º Ano A", "Projeto de leitura · 31 estudantes", "Planejada", "upcoming"],
                  ["13:30", "Planejamento", "Revisão de atividades e notas", "Pessoal", "upcoming"],
                  ["14:20", "9º Ano B", "Devolutiva do simulado · 26 estudantes", "Planejada", "upcoming"],
                ].map(([time, className, detail, status, state], index) => (
                  <div
                    className={styles.teacherTimelineRow}
                    data-state={state}
                    key={`${time}-${className}`}
                    style={{ animationDelay: `${index * 90}ms` }}
                  >
                    <time>{time}</time>
                    <i aria-hidden="true" />
                    <span><b>{className}</b><small>{detail}</small></span>
                    <em>{status}</em>
                  </div>
                ))}
              </div>
            </ShowcasePanel>
            <ShowcasePanel
              title="Diário de classe"
              detail="7º Ano B · Ciências"
              badge="EM DIA"
              className={styles.fillPanel + " " + styles.teacherDiaryPanel}
            >
              <div className={styles.teacherAttendance}>
                <div><span>PRESENÇA DA TURMA</span><strong>23<small>/25</small></strong><em>estudantes presentes</em></div>
                <div className={styles.teacherAttendanceRing}><span>92%</span></div>
              </div>
              <div className={styles.teacherAttendanceTrack}><i style={{ width: "92%" }} /></div>
              <div className={styles.teacherDiaryRows}>
                {[
                  ["Frequência", "Registrada às 09:12", "Concluído"],
                  ["Conteúdo da aula", "Sistema respiratório", "Publicado"],
                  ["Atividade", "Exercícios da unidade 4", "Em aberto"],
                  ["Avaliação formativa", "2 respostas para revisar", "Pendente"],
                  ["Plano de aula", "Objetivos desta semana", "Atualizado"],
                ].map(([label, detail, status], index) => (
                  <div className={styles.teacherDiaryRow} key={label} style={{ animationDelay: `${index * 100}ms` }}>
                    <span><b>{label}</b><small>{detail}</small></span><em>{status}</em>
                  </div>
                ))}
              </div>
              <div className={styles.teacherDiaryFooter}><span>Último registro</span><b>Hoje, às 09:12</b></div>
            </ShowcasePanel>
          </div>
        </div>
      );
    case "assessment":
      return (
        <div className={styles.assessmentDashboard}>
          <div className={styles.assessmentSummary}>
            <div className={styles.assessmentSummaryCard}><span>Questões respondidas</span><b>18<small>/24</small></b><i><em style={{ width: "75%" }} /></i></div>
            <div className={styles.assessmentSummaryCard}><span>Média da turma</span><b>7,8</b><small>+0,6 neste bimestre</small></div>
            <div className={styles.assessmentSummaryCard}><span>Maior domínio</span><b>D3</b><small>84% de acertos</small></div>
          </div>
          <div className={styles.assessmentPanels}>
            <ShowcasePanel
              title="Questão em destaque"
              detail="Matemática · 8º Ano A"
              badge="QUESTÃO 06"
              className={styles.fillPanel + " " + styles.assessmentQuestionPanel}
            >
              <div className={styles.assessmentQuestionBody}>
                <div className={styles.assessmentQuestionMeta}><span>RACIOCÍNIO ALGÉBRICO</span><b>1,0 ponto</b></div>
                <p>Uma escola organizou 24 estudantes em grupos iguais. Se cada grupo tem 6 integrantes, quantos grupos foram formados?</p>
                <div className={styles.assessmentAnswerGrid}>
                  {[
                    { letter: "A", answer: "3 grupos", share: 12, correct: false },
                    { letter: "B", answer: "4 grupos", share: 64, correct: true },
                    { letter: "C", answer: "6 grupos", share: 18, correct: false },
                    { letter: "D", answer: "18 grupos", share: 6, correct: false },
                  ].map(({ letter, answer, share, correct }, index) => (
                    <div className={`${styles.assessmentAnswer} ${correct ? styles.assessmentAnswerCorrect : ""}`} key={letter} style={{ animationDelay: `${index * 80}ms` }}>
                      <span>{letter}</span>
                      <div><b>{answer}</b><small>{correct ? "Resposta correta" : "Respostas da turma"}</small></div>
                      <strong>{share}%</strong>
                      <i><em style={{ width: `${share}%`, animationDelay: `${220 + index * 90}ms` }} /></i>
                    </div>
                  ))}
                </div>
                <div className={styles.assessmentQuestionFooter}><span>Descritor D1 · Resolução de problemas</span><b>Gabarito definido</b></div>
              </div>
            </ShowcasePanel>
            <ShowcasePanel
              title="Desempenho por descritor"
              detail="Simulado diagnóstico · 8º Ano A"
              badge="18 RESPOSTAS"
              className={styles.fillPanel + " " + styles.assessmentResultPanel}
            >
              <div className={styles.descriptorList}>
                {[
                  ["D1", "Problemas com números", 72],
                  ["D2", "Proporcionalidade", 58],
                  ["D3", "Leitura de gráficos", 84],
                  ["D4", "Expressões algébricas", 66],
                  ["D5", "Probabilidade", 71],
                ].map(([code, label, score], index) => (
                  <div className={styles.descriptorRow} key={code} style={{ animationDelay: `${index * 90}ms` }}>
                    <div><b>{code}</b><span>{label}</span><strong>{score}%</strong></div>
                    <i><em style={{ width: `${score}%`, animationDelay: `${180 + index * 100}ms` }} /></i>
                  </div>
                ))}
              </div>
              <div className={styles.descriptorFooter}><span>Melhor resultado</span><b>D3 · 84%</b></div>
            </ShowcasePanel>
          </div>
        </div>
      );
    case "monitoring":
      return (
        <div className={styles.monitoringDashboard}>
          <ShowcaseStats
            items={[
              ["Frequência média", "94%"],
              ["Turmas em atenção", "03"],
              ["Média geral", "7,8"],
              ["Registros pendentes", "12"],
            ]}
          />
          <div className={styles.monitoringPanels}>
            <ShowcasePanel
              title="Evolução da aprendizagem"
              detail="Média institucional por bimestre"
              badge="META 8,0"
              className={styles.fillPanel + " " + styles.monitorTrendPanel}
            >
              <div className={styles.monitorTrendSummary}><strong>7,8</strong><span>+0,6 <small>no período</small></span><b>97% da meta</b></div>
              <div className={styles.monitorChartWrap}>
                <svg viewBox="0 0 640 240" preserveAspectRatio="none" aria-hidden="true">
                  <defs><linearGradient id="monitor-area-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#28b47d" stopOpacity=".22" /><stop offset="100%" stopColor="#28b47d" stopOpacity="0" /></linearGradient></defs>
                  <path className={styles.monitorGrid} d="M24 32H616 M24 82H616 M24 132H616 M24 182H616" />
                  <path className={styles.monitorArea} d="M32 184 C102 179 132 163 178 166 S246 147 276 140 S352 134 388 116 S466 104 506 82 S572 71 608 54 L608 200 L32 200 Z" />
                  <path className={styles.monitorLine} d="M32 184 C102 179 132 163 178 166 S246 147 276 140 S352 134 388 116 S466 104 506 82 S572 71 608 54" />
                  {[32, 178, 276, 388, 506, 608].map((cx, index) => (
                    <circle className={styles.monitorPoint} key={cx} cx={cx} cy={[184, 166, 140, 116, 82, 54][index]} r="5" style={{ animationDelay: `${900 + index * 100}ms` }} />
                  ))}
                </svg>
              </div>
              <div className={styles.monitorChartLabels}><span>1º bim.</span><span>2º bim.</span><span>3º bim.</span><span>4º bim.</span></div>
              <div className={styles.monitorStageList}>
                {[
                  ["Fundamental I", "1º–3º ano · 11 turmas", "7,6", "+0,3", "286"],
                  ["Fundamental I", "4º–5º ano · 8 turmas", "7,9", "+0,4", "198"],
                  ["Fundamental II", "6º–7º ano · 12 turmas", "7,1", "+0,4", "310"],
                  ["Fundamental II", "8º–9º ano · 10 turmas", "7,5", "+0,5", "285"],
                  ["Ensino Médio", "1ª–3ª série · 7 turmas", "8,2", "+0,6", "205"],
                ].map(([stage, range, average, change, students], index) => (
                  <div className={styles.monitorStageRow} key={range} style={{ animationDelay: `${index * 80}ms` }}>
                    <span><b>{stage}</b><small>{range}</small></span>
                    <strong>{average}</strong><em>{change}</em><small>{students} alunos</small>
                  </div>
                ))}
              </div>
            </ShowcasePanel>
            <ShowcasePanel
              title="Prioridades de acompanhamento"
              detail="Sinais que pedem uma próxima ação"
              badge="4 AÇÕES"
              className={styles.fillPanel + " " + styles.monitorTargetsPanel}
            >
              <div className={styles.monitorTargetList}>
                {[
                  ["7º Ano B · Matemática", "Média 5,8 · meta 6,0", "Revisar frações", "18 jun", "Alta"],
                  ["Frequência · 6º Ano A", "82% · 4 p.p. abaixo da meta", "Acionar responsáveis", "19 jun", "Atenção"],
                  ["Devolutivas pendentes", "12 avaliações sem retorno", "Organizar correções", "20 jun", "Atenção"],
                  ["6º Ano B · Frequência", "79% · 6 p.p. abaixo da meta", "Reunir com a coordenação", "23 jun", "Alta"],
                ].map(([label, detail, action, deadline, priority], index) => (
                  <div className={styles.monitorTargetRow} data-priority={priority === "Alta" ? "high" : "normal"} key={label} style={{ animationDelay: `${index * 100}ms` }}>
                    <div className={styles.monitorPriorityHeading}><i aria-hidden="true" /><span><b>{label}</b><small>{detail}</small></span><strong>{priority}</strong></div>
                    <div className={styles.monitorPriorityAction}><span>Próxima ação</span><b>{action}</b><time>Até {deadline}</time></div>
                  </div>
                ))}
              </div>
              <div className={styles.monitorTargetNote}><span>Revisão de prioridades</span><b>Conselho pedagógico · 21 jun</b></div>
            </ShowcasePanel>
          </div>
        </div>
      );
    case "student":
      return (
        <div className={styles.studentDashboard}>
          <div className={styles.studentWelcome}>
            <div><span>PORTAL DO ALUNO · SEXTA-FEIRA, 12 JUN</span><strong>Bom dia, Ana Clara</strong><small>7º Ano A · Unidade Centro</small></div>
            <b>2026</b>
          </div>
          <div className={styles.studentMetrics}>
            <div><span>Frequência</span><b>96%</b><i><em style={{ width: "96%" }} /></i><small>Acima da meta da escola</small></div>
            <div><span>Média do bimestre</span><b>8,4</b><small>+0,7 em relação ao anterior</small></div>
            <div><span>Atividades pendentes</span><b>02</b><small>Próximo prazo: 16 jun</small></div>
          </div>
          <div className={styles.studentPanels}>
            <ShowcasePanel
              title="Agenda e atividades"
              detail="Próximos compromissos da turma"
              badge="ESTA SEMANA"
              className={styles.fillPanel + " " + styles.studentAgendaPanel}
            >
              <div className={styles.studentAgendaList}>
                {[
                  ["12", "JUN", "Avaliação de Matemática", "Potenciação e raízes", "Hoje", "today"],
                  ["15", "JUN", "Trabalho de Ciências", "Entrega pelo portal", "Em andamento", "active"],
                  ["16", "JUN", "Leitura orientada", "Registro no diário de leitura", "Pendente", "pending"],
                  ["17", "JUN", "Seminário de História", "Apresentação em grupo", "Planejada", "upcoming"],
                  ["18", "JUN", "Lista de Matemática", "Exercícios 4 a 10", "Pendente", "pending"],
                  ["19", "JUN", "Laboratório de Ciências", "Experimento sobre energia", "Planejada", "upcoming"],
                  ["20", "JUN", "Projeto de leitura", "Roda de conversa da turma", "Planejada", "upcoming"],
                ].map(([day, month, title, detail, status, state], index) => (
                  <div className={styles.studentAgendaRow} data-state={state} key={title} style={{ animationDelay: `${index * 55}ms` }}>
                    <time><b>{day}</b><small>{month}</small></time><span><b>{title}</b><small>{detail}</small></span><em>{status}</em>
                  </div>
                ))}
              </div>
            </ShowcasePanel>
            <ShowcasePanel
              title="Meu desempenho"
              detail="Média por componente curricular"
              badge="2º BIMESTRE"
              className={styles.fillPanel + " " + styles.studentPerformancePanel}
            >
              <div className={styles.studentSubjectList}>
                {[
                  ["Língua Portuguesa", 8.8],
                  ["Ciências", 8.6],
                  ["História", 8.4],
                  ["Matemática", 7.9],
                  ["Geografia", 7.6],
                ].map(([subject, score], index) => (
                  <div className={styles.studentSubjectRow} key={subject} style={{ animationDelay: `${index * 55}ms` }}>
                    <span>{subject}</span><i><em style={{ width: `${Number(score) * 10}%`, animationDelay: `${250 + index * 80}ms` }} /></i><b>{score}</b>
                  </div>
                ))}
              </div>
              <div className={styles.studentPerformanceFooter}><span>Progresso geral</span><b>8,4 / 10</b></div>
            </ShowcasePanel>
          </div>
        </div>
      );
    case "family":
      return (
        <div className={styles.familyDashboard}>
          <div className={styles.familyWelcome}>
            <div><span>ÁREA DA FAMÍLIA · ACOMPANHAMENTO ESCOLAR</span><strong>Estudante de demonstração</strong><small>7º Ano A · Escola Grafos · 2026</small></div>
            <span className={styles.familyStudentSwitch}>Aluno vinculado <b>01</b></span>
          </div>
          <div className={styles.familyMetrics}>
            <div><span>Frequência no mês</span><b>96%</b><small>Dentro da meta</small></div>
            <div><span>Atividades entregues</span><b>08/10</b><small>2 em andamento</small></div>
            <div><span>Próximo encontro</span><b>18 jun</b><small>Reunião de responsáveis</small></div>
          </div>
          <div className={styles.familyPanels}>
            <ShowcasePanel
              title="Frequência da semana"
              detail="Presença registrada por dia"
              badge="96%"
              className={styles.fillPanel + " " + styles.familyAttendancePanel}
            >
              <div className={styles.familyAttendanceSummary}><strong>5 <small>de 5 dias</small></strong><span>Presente em todas as aulas desta semana</span></div>
              <div className={styles.familyWeekChart}>
                {[
                  ["SEG", 100], ["TER", 100], ["QUA", 82], ["QUI", 100], ["SEX", 100],
                ].map(([day, value], index) => (
                  <div className={styles.familyDayColumn} key={day} style={{ animationDelay: `${index * 75}ms` }}>
                    <i><em style={{ height: `${value}%`, animationDelay: `${200 + index * 90}ms` }} /></i><b>{day}</b>
                  </div>
                ))}
              </div>
              <div className={styles.familyAttendanceFooter}><span>Ausências no mês</span><b>02 aulas justificadas</b></div>
            </ShowcasePanel>
            <ShowcasePanel
              title="Comunicados da escola"
              detail="Informações recentes para a família"
              badge="2 NÃO LIDOS"
              className={styles.fillPanel + " " + styles.familyMessagesPanel}
            >
              <div className={styles.familyMessageList}>
                {[
                  ["18 JUN", "Reunião de responsáveis", "Encontro sobre o fechamento do bimestre", "Confirmar presença", "new"],
                  ["16 JUN", "Feira de Ciências", "Horários e orientações das apresentações", "Ver comunicado", "new"],
                  ["15 JUN", "Boletim do 2º bimestre", "Notas e devolutivas disponíveis no portal", "Publicado", "read"],
                  ["13 JUN", "Passeio pedagógico", "Autorização e horários de saída", "Lido", "read"],
                  ["12 JUN", "Avaliação de Matemática", "Conteúdos e orientações da turma", "Publicado", "read"],
                  ["11 JUN", "Calendário de junho", "Datas importantes para a comunidade escolar", "Publicado", "read"],
                  ["10 JUN", "Projeto de leitura", "Orientações para acompanhar a atividade", "Publicado", "read"],
                ].map(([date, title, detail, status, state], index) => (
                  <div className={styles.familyMessageRow} data-state={state} key={title} style={{ animationDelay: `${index * 45}ms` }}>
                    <time>{date}</time><span><b>{title}</b><small>{detail}</small></span><em>{status}</em>
                  </div>
                ))}
              </div>
              <div className={styles.familyMessageFooter}><span>Última atualização</span><b>Hoje, às 08:16</b></div>
            </ShowcasePanel>
          </div>
        </div>
      );
  }
  return null;
}

function ShowcaseVisual({ slide }: { slide: ShowcaseSlide }) {
  return (
    <div className={styles.interfacePreview} aria-hidden="true">
      <div className={styles.interfaceMain}>
        <div className={styles.showcaseContent} data-kind={slide.kind}>
          <ShowcaseContent kind={slide.kind} />
        </div>
      </div>
    </div>
  );
}

export function InstitutionalCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeSlide = showcaseSlides[activeIndex];
  const trackRef = useRef<HTMLDivElement>(null);
  const activeSlideRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const track = trackRef.current;
    const activeElement = activeSlideRef.current;
    if (!track || !activeElement) return;

    const trackBounds = track.getBoundingClientRect();
    const activeBounds = activeElement.getBoundingClientRect();
    const leftOverflow = activeBounds.left - trackBounds.left;
    const rightOverflow = activeBounds.right - trackBounds.right;

    if (leftOverflow < 0) {
      track.scrollBy({ left: leftOverflow, behavior: "smooth" });
    } else if (rightOverflow > 0) {
      track.scrollBy({ left: rightOverflow, behavior: "smooth" });
    }
  }, [activeIndex]);

  const move = (direction: -1 | 1) => {
    setActiveIndex((current) =>
      Math.max(0, Math.min(showcaseSlides.length - 1, current + direction)),
    );
  };

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (event.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }

    const touch = event.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    const touch = event.changedTouches[0];
    touchStartRef.current = null;
    if (!start || !touch) return;

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 44 || Math.abs(deltaX) < Math.abs(deltaY) * 1.15) return;

    move(deltaX < 0 ? 1 : -1);
  };

  return (
    <section
      className={styles.showcaseSection}
      aria-labelledby="showcase-title"
    >
      <div className={styles.showcaseHeader}>
        <div className={styles.showcaseHeading}>
          <h2 id="showcase-title">
            Da gestão da escola ao acompanhamento de cada aluno.
          </h2>
          <p>
            A Grafos conecta estrutura acadêmica, rotina pedagógica e
            comunicação escolar, com informações organizadas para cada perfil.
          </p>
        </div>
      </div>

      <div
        ref={trackRef}
        className={styles.showcaseTrack}
        aria-label="Destaques da plataforma Grafos"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => { touchStartRef.current = null; }}
      >
        {showcaseSlides.map((slide, index) =>
          index === activeIndex ? (
            <div
              ref={activeSlideRef}
              className={`${styles.showcaseSlide} ${styles.showcaseSlideActive}`}
              data-kind={slide.kind}
              key={slide.title}
              aria-live="polite"
              role="img"
              aria-label={
                "Prévia ilustrativa: " +
                slide.screenTitle +
                " no perfil " +
                slide.role
              }
            >
              <ShowcaseVisual slide={slide} />
            </div>
          ) : (
            <button
              className={`${styles.showcaseSlide} ${styles.showcaseSlideClosed}`}
              type="button"
              key={slide.title}
              data-distance={Math.abs(index - activeIndex)}
              data-tone={showcaseSlideTones[index]}
              aria-label={`Mostrar ${slide.title}`}
              onClick={() => setActiveIndex(index)}
            />
          ),
        )}
      </div>

      <div className={styles.showcaseCaption}>
        <div className={styles.showcaseCopy} aria-live="polite">
          <h3>{activeSlide.title}</h3>
          <p>{activeSlide.description}</p>
        </div>
        <div className={styles.showcaseControls}>
          <div className={styles.showcaseButtons}>
            <button
              className={styles.showcaseButton}
              type="button"
              aria-label="Destaque anterior"
              disabled={activeIndex === 0}
              onClick={() => move(-1)}
            >
              <span aria-hidden="true">‹</span>
            </button>
            <button
              className={styles.showcaseButton}
              type="button"
              aria-label="Próximo destaque"
              disabled={activeIndex === showcaseSlides.length - 1}
              onClick={() => move(1)}
            >
              <span aria-hidden="true">›</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function FrequentlyAskedQuestions() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      className={styles.faqSection}
      id="perguntas-frequentes"
      aria-labelledby="faq-title"
    >
      <div className={styles.faqLayout}>
        <div className={styles.faqIntro}>
          <h2 id="faq-title">Ficou com alguma dúvida?</h2>
          <Link
            className={styles.faqContact}
            href="mailto:contato@grafoseducacional.com.br"
          >
            Converse com a nossa equipe
          </Link>
          <div className={styles.faqVisual}>
            <Image
              src="/previews/suporte-grafos.png"
              alt="Mulher sorrindo enquanto atende uma ligação em um telefone fixo com fio, usando blusa verde"
              width={1536}
              height={1024}
            />
          </div>
        </div>

        <div className={styles.faqList}>
          {faqItems.map(({ question, answer }, index) => {
            const isOpen = openIndex === index;
            const answerId = `grafos-faq-answer-${index + 1}`;

            return (
              <div className={styles.faqItem} key={question}>
                <span className={styles.faqNumber}>
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className={styles.faqQuestionContent}>
                  <button
                    className={styles.faqTrigger}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={answerId}
                    onClick={() => setOpenIndex(isOpen ? null : index)}
                  >
                    <span>{question}</span>
                    <span className={styles.faqToggle} aria-hidden="true">
                      {isOpen ? "−" : "+"}
                    </span>
                  </button>
                  <div
                    className={styles.faqAnswer}
                    id={answerId}
                    hidden={!isOpen}
                  >
                    <p>{answer}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
