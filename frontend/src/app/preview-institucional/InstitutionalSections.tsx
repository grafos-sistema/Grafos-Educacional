"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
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
    screenDescription: "Informações e atalhos para a rotina da gestão escolar.",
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
  children,
}: {
  title: string;
  detail?: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.uiPanel}>
      <div className={styles.uiPanelHeading}>
        <div>
          <strong>{title}</strong>
          {detail && <span>{detail}</span>}
        </div>
        <span aria-hidden="true">•••</span>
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

function ShowcaseContent({ kind }: { kind: ShowcaseKind }) {
  switch (kind) {
    case "overview":
      return (
        <>
          <ShowcaseStats
            items={[
              ["Alunos ativos", "1.284"],
              ["Professores", "86"],
              ["Turmas", "48"],
              ["Cursos", "12"],
            ]}
          />
          <div className={styles.uiColumns}>
            <ShowcasePanel
              title="Atalhos da gestão"
              detail="Ações frequentes da instituição"
            >
              <div className={styles.uiShortcutGrid}>
                {[
                  "Novo usuário",
                  "Nova turma",
                  "Novo curso",
                  "Nova disciplina",
                ].map((item) => (
                  <span className={styles.uiShortcut} key={item}>
                    <i>+</i>
                    {item}
                  </span>
                ))}
              </div>
            </ShowcasePanel>
            <ShowcasePanel
              title="Turmas recentes"
              detail="Acesso à estrutura acadêmica"
            >
              <div className={styles.uiRows}>
                <div className={styles.uiRow}>
                  <i>6A</i>
                  <span>
                    <b>6º Ano A</b>
                    <small>Ensino Fundamental</small>
                  </span>
                  <em>Ativa</em>
                </div>
                <div className={styles.uiRow}>
                  <i>7B</i>
                  <span>
                    <b>7º Ano B</b>
                    <small>Ensino Fundamental</small>
                  </span>
                  <em>Ativa</em>
                </div>
              </div>
            </ShowcasePanel>
          </div>
        </>
      );
    case "people":
      return (
        <ShowcasePanel
          title="Alunos e vínculos"
          detail="Cadastros organizados por turma e unidade"
        >
          <div className={styles.uiToolbar}>
            <span>Buscar por nome, turma ou matrícula</span>
            <b>Filtros</b>
          </div>
          <div className={styles.uiTable}>
            <div className={styles.uiTableHead}>
              <span>Estudante</span>
              <span>Turma</span>
              <span>Situação</span>
            </div>
            <div className={styles.uiTableRow}>
              <span>
                <b>Estudante de demonstração 01</b>
                <small>Matrícula de exemplo</small>
              </span>
              <span>6º Ano A</span>
              <em>Ativo</em>
            </div>
            <div className={styles.uiTableRow}>
              <span>
                <b>Estudante de demonstração 02</b>
                <small>Matrícula de exemplo</small>
              </span>
              <span>7º Ano B</span>
              <em>Ativo</em>
            </div>
            <div className={styles.uiTableRow}>
              <span>
                <b>Responsável vinculado</b>
                <small>Perfil de demonstração</small>
              </span>
              <span>6º Ano A</span>
              <em>Ativo</em>
            </div>
          </div>
        </ShowcasePanel>
      );
    case "structure":
      return (
        <>
          <div className={styles.uiYearBanner}>
            <span>ANO LETIVO DE DEMONSTRAÇÃO</span>
            <strong>2026</strong>
            <em>Em organização</em>
          </div>
          <div className={styles.uiSteps}>
            {["Ano letivo", "Cursos", "Disciplinas", "Turmas"].map(
              (step, index) => (
                <span key={step}>
                  <i>{index + 1}</i>
                  {step}
                </span>
              ),
            )}
          </div>
          <ShowcasePanel
            title="Turmas e horários"
            detail="Exemplo de organização acadêmica"
          >
            <div className={styles.uiTable}>
              <div className={styles.uiTableHead}>
                <span>Turma</span>
                <span>Curso</span>
                <span>Turno</span>
              </div>
              <div className={styles.uiTableRow}>
                <span>
                  <b>6º Ano A</b>
                  <small>Turma de demonstração</small>
                </span>
                <span>Ensino Fundamental</span>
                <span>Manhã</span>
              </div>
              <div className={styles.uiTableRow}>
                <span>
                  <b>7º Ano B</b>
                  <small>Turma de demonstração</small>
                </span>
                <span>Ensino Fundamental</span>
                <span>Tarde</span>
              </div>
            </div>
          </ShowcasePanel>
        </>
      );
    case "teacher":
      return (
        <div className={styles.uiColumns}>
          <ShowcasePanel
            title="Minhas turmas"
            detail="Disciplinas e turmas vinculadas"
          >
            <div className={styles.uiRows}>
              <div className={styles.uiRow}>
                <i>6A</i>
                <span>
                  <b>6º Ano A</b>
                  <small>Língua Portuguesa · 28 estudantes</small>
                </span>
                <em>08:00</em>
              </div>
              <div className={styles.uiRow}>
                <i>7B</i>
                <span>
                  <b>7º Ano B</b>
                  <small>Ciências · 25 estudantes</small>
                </span>
                <em>10:00</em>
              </div>
            </div>
          </ShowcasePanel>
          <ShowcasePanel
            title="Rotina da aula"
            detail="Ações do diário escolar"
          >
            <div className={styles.uiRows}>
              {[
                ["Frequência", "Registrar presença da turma"],
                ["Conteúdo Ministrado", "Anotar o conteúdo da aula"],
                ["Atividades e notas", "Organizar o acompanhamento"],
              ].map(([title, detail]) => (
                <div className={styles.uiAction} key={title}>
                  <i>✓</i>
                  <span>
                    <b>{title}</b>
                    <small>{detail}</small>
                  </span>
                  <em>Abrir</em>
                </div>
              ))}
            </div>
          </ShowcasePanel>
        </div>
      );
    case "assessment":
      return (
        <div className={styles.uiColumns}>
          <ShowcasePanel
            title="Banco de Questões"
            detail="Filtros por disciplina, ano e descritor"
          >
            <div className={styles.uiQuestion}>
              <span>MATEMÁTICA · QUESTÃO DE DEMONSTRAÇÃO</span>
              <b>
                Resolva a situação-problema e selecione a alternativa correta.
              </b>
              <div className={styles.uiAnswers}>
                <i>A · 12</i>
                <i>B · 18</i>
                <i>C · 24</i>
                <i>D · 36</i>
              </div>
              <em>Simulado SAEB · Descritor D1</em>
            </div>
          </ShowcasePanel>
          <ShowcasePanel
            title="Resultados por descritor"
            detail="Desempenho demonstrativo"
          >
            <div className={styles.uiBars}>
              {[
                ["D1", "72%"],
                ["D2", "58%"],
                ["D3", "84%"],
              ].map(([label, value]) => (
                <div className={styles.uiBarRow} key={label}>
                  <span>{label}</span>
                  <i>
                    <b style={{ width: value }} />
                  </i>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
          </ShowcasePanel>
        </div>
      );
    case "monitoring":
      return (
        <>
          <ShowcaseStats
            items={[
              ["Frequência", "94%"],
              ["Avaliações", "18"],
              ["Meta IDEB", "6,5"],
              ["Período", "2026"],
            ]}
          />
          <div className={styles.uiColumns}>
            <ShowcasePanel
              title="Evolução dos indicadores"
              detail="Exemplo visual por período"
            >
              <div className={styles.uiChart}>
                {[42, 58, 48, 68, 60, 82, 73, 92].map((height, index) => (
                  <span key={index}>
                    <i style={{ height: height + "%" }} />
                    <small>{["1º", "2º", "3º", "4º"][index % 4]} b.</small>
                  </span>
                ))}
              </div>
            </ShowcasePanel>
            <ShowcasePanel
              title="Metas e histórico"
              detail="Planejamento pedagógico"
            >
              <div className={styles.uiGoal}>
                <strong>Indicadores para acompanhar</strong>
                <p>
                  Compare resultados com as metas definidas e consulte a
                  evolução da instituição.
                </p>
                <span>
                  <i />
                </span>
                <small>Dados demonstrativos</small>
              </div>
            </ShowcasePanel>
          </div>
        </>
      );
    case "student":
      return (
        <>
          <div className={styles.uiStudentBanner}>
            <span>
              <small>MINHA TURMA</small>
              <b>7º Ano A</b>
              <em>Período letivo de demonstração · 2026</em>
            </span>
            <i>AL</i>
          </div>
          <div className={styles.uiAccessGrid}>
            {[
              "Notas publicadas",
              "Frequência",
              "Horários",
              "Simulados",
              "Rankings",
            ].map((item) => (
              <span key={item}>
                <i>✓</i>
                <b>{item}</b>
                <small>Consultar</small>
              </span>
            ))}
          </div>
          <ShowcasePanel
            title="Próximas atividades"
            detail="Agenda demonstrativa da turma"
          >
            <div className={styles.uiRows}>
              <div className={styles.uiRow}>
                <i>
                  12
                  <br />
                  JUN
                </i>
                <span>
                  <b>Avaliação de Matemática</b>
                  <small>Atividade de demonstração</small>
                </span>
                <em>Em breve</em>
              </div>
              <div className={styles.uiRow}>
                <i>
                  15
                  <br />
                  JUN
                </i>
                <span>
                  <b>Simulado de Língua Portuguesa</b>
                  <small>Avaliação de demonstração</small>
                </span>
                <em>Agendado</em>
              </div>
            </div>
          </ShowcasePanel>
        </>
      );
    case "family":
      return (
        <>
          <div className={styles.uiStudentBanner}>
            <span>
              <small>ALUNO VINCULADO</small>
              <b>Estudante de demonstração</b>
              <em>7º Ano A · Escola de demonstração</em>
            </span>
            <i>Selecionar</i>
          </div>
          <div className={styles.uiAccessGrid}>
            {["Notas publicadas", "Frequência", "Horários", "Disciplinas"].map(
              (item) => (
                <span key={item}>
                  <i>✓</i>
                  <b>{item}</b>
                  <small>Consultar informação</small>
                </span>
              ),
            )}
          </div>
          <ShowcasePanel
            title="Comunicados da escola"
            detail="Informações destinadas à família"
          >
            <div className={styles.uiRows}>
              <div className={styles.uiRow}>
                <i>C</i>
                <span>
                  <b>Reunião de responsáveis</b>
                  <small>Comunicado de demonstração · Escola</small>
                </span>
                <em>Novo</em>
              </div>
              <div className={styles.uiRow}>
                <i>H</i>
                <span>
                  <b>Atualização de horários</b>
                  <small>Comunicado de demonstração · Turma</small>
                </span>
                <em>Ler</em>
              </div>
            </div>
          </ShowcasePanel>
        </>
      );
  }
  return null;
}

function ShowcaseVisual({ slide }: { slide: ShowcaseSlide }) {
  return (
    <div className={styles.interfacePreview} aria-hidden="true">
      <div className={styles.interfaceMain}>
        <div className={styles.interfaceHeading}>
          <span>
            {slide.role.toUpperCase()} / {slide.activeMenu.toUpperCase()}
          </span>
          <h3>{slide.screenTitle}</h3>
          <p>{slide.screenDescription}</p>
        </div>
        <ShowcaseContent kind={slide.kind} />
      </div>
    </div>
  );
}

export function InstitutionalCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeSlide = showcaseSlides[activeIndex];
  const trackRef = useRef<HTMLDivElement>(null);
  const activeSlideRef = useRef<HTMLDivElement>(null);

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
    setActiveIndex(
      (current) =>
        (current + direction + showcaseSlides.length) % showcaseSlides.length,
    );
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
      >
        {showcaseSlides.map((slide, index) =>
          index === activeIndex ? (
            <div
              ref={activeSlideRef}
              className={`${styles.showcaseSlide} ${styles.showcaseSlideActive}`}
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
              onClick={() => move(-1)}
            >
              <span aria-hidden="true">‹</span>
            </button>
            <button
              className={styles.showcaseButton}
              type="button"
              aria-label="Próximo destaque"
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
