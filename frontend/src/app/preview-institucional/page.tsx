import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  AcademicCapIcon,
  ArrowRightIcon,
  BellIcon,
  BookOpenIcon,
  BuildingLibraryIcon,
  CalendarIcon,
  ChartBarIcon,
  ChevronDoubleLeftIcon,
  ChevronDownIcon,
  ClipboardDocumentListIcon,
  HomeIcon,
  TableCellsIcon,
  TrophyIcon,
  UserGroupIcon,
  UsersIcon,
} from "@heroicons/react/24/outline";
import {
  DashboardPageHeader,
  DashboardSection,
  DashboardStat,
} from "@/components/dashboard/DashboardUI";
import { getMunicipalityConfig } from "@/config/municipality.config";
import {
  FrequentlyAskedQuestions,
  InstitutionalCarousel,
} from "./InstitutionalSections";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Grafos | Gestão escolar integrada",
  description:
    "Gestão escolar integrada para instituições, professores, alunos e famílias.",
};

const dashboardStats = [
  {
    label: "Alunos ativos",
    value: "1.284",
    helper: "Acessar alunos",
    icon: UserGroupIcon,
    tone: "blue" as const,
  },
  {
    label: "Professores",
    value: "86",
    helper: "Acessar professores",
    icon: AcademicCapIcon,
    tone: "green" as const,
  },
  {
    label: "Turmas",
    value: "48",
    helper: "Gerenciar turmas",
    icon: UsersIcon,
    tone: "purple" as const,
  },
  {
    label: "Cursos",
    value: "12",
    helper: "Gerenciar cursos",
    icon: BuildingLibraryIcon,
    tone: "amber" as const,
  },
];

const navigationSections = [
  {
    title: "VISÃO GERAL",
    items: [{ label: "Dashboard", icon: HomeIcon, active: true }],
  },
  {
    title: "PESSOAS",
    items: [
      { label: "Todos os Usuários", icon: UsersIcon },
      { label: "Coordenadores", icon: UserGroupIcon },
      { label: "Professores", icon: AcademicCapIcon },
      { label: "Alunos", icon: UserGroupIcon },
    ],
  },
  {
    title: "ESTRUTURA ACADÊMICA",
    items: [
      { label: "Anos Letivos", icon: CalendarIcon },
      { label: "Cursos", icon: BuildingLibraryIcon },
      { label: "Disciplinas", icon: BookOpenIcon },
      { label: "Turmas", icon: UsersIcon },
    ],
  },
  {
    title: "GESTÃO ESCOLAR",
    items: [
      { label: "Acompanhamento", icon: ChartBarIcon },
      { label: "Relatórios", icon: ChartBarIcon },
      { label: "Grade de Horários", icon: TableCellsIcon },
      { label: "Comunicados", icon: BellIcon },
      { label: "Rankings", icon: TrophyIcon },
      { label: "Banco de Questões", icon: ClipboardDocumentListIcon },
    ],
  },
  {
    title: "OUTROS",
    items: [{ label: "Avaliações", icon: ClipboardDocumentListIcon }],
  },
];

const dashboardShortcuts = [
  {
    label: "Novo usuário",
    detail: "Aluno, professor ou responsável",
    icon: UserGroupIcon,
  },
  { label: "Nova turma", detail: "Organize uma nova turma", icon: UsersIcon },
  {
    label: "Novo curso",
    detail: "Cadastre um curso",
    icon: BuildingLibraryIcon,
  },
  {
    label: "Nova disciplina",
    detail: "Adicione uma disciplina",
    icon: BookOpenIcon,
  },
];

const managementItems = [
  {
    label: "Usuários",
    detail: "Alunos, professores e responsáveis",
    count: "1.370",
    icon: UserGroupIcon,
  },
  {
    label: "Turmas",
    detail: "Turmas e matrículas",
    count: "48",
    icon: UsersIcon,
  },
  {
    label: "Cursos",
    detail: "Cursos oferecidos pela instituição",
    count: "12",
    icon: BuildingLibraryIcon,
  },
  {
    label: "Disciplinas",
    detail: "Componentes curriculares",
    icon: BookOpenIcon,
  },
  { label: "Anos letivos", detail: "Períodos acadêmicos", icon: CalendarIcon },
];

type FeatureVisualType =
  | "overview"
  | "attendance"
  | "structure"
  | "assessments"
  | "communications"
  | "reports";

const featureCards: {
  title: string;
  description: string;
  visual: FeatureVisualType;
}[] = [
  {
    title: "Gestão em uma só visão",
    description:
      "Alunos, professores, turmas e cursos reunidos para acompanhar a instituição.",
    visual: "overview",
  },
  {
    title: "Frequência por turma",
    description:
      "Acompanhe a presença e identifique turmas que precisam de atenção.",
    visual: "attendance",
  },
  {
    title: "Estrutura acadêmica",
    description:
      "Organize cursos, disciplinas e turmas na estrutura da sua instituição.",
    visual: "structure",
  },
  {
    title: "Avaliações acompanhadas",
    description:
      "Reúna avaliações e atividades para observar a evolução das turmas.",
    visual: "assessments",
  },
  {
    title: "Comunicação escolar",
    description:
      "Organize comunicados para manter a comunidade escolar conectada.",
    visual: "communications",
  },
  {
    title: "Relatórios para decidir",
    description:
      "Consulte indicadores e acompanhe pontos importantes da rotina escolar.",
    visual: "reports",
  },
];

function FeatureVisual({ type }: { type: FeatureVisualType }) {
  const headings: Record<FeatureVisualType, string> = {
    overview: "Visão geral",
    attendance: "Frequência por turma",
    structure: "Estrutura acadêmica",
    assessments: "Avaliações recentes",
    communications: "Comunicados",
    reports: "Indicadores da escola",
  };

  return (
    <div className={styles.featureVisual} data-visual={type} aria-hidden="true">
      <div className={styles.featureWindow}>
        <div className={styles.featureMiniHeader}>
          <span>{headings[type]}</span>
          <span className={styles.featureMiniPill}>
            {type === "overview" ? "2026" : "Este período"}
          </span>
        </div>

        {type === "overview" && (
          <>
            <div className={styles.featureStatGrid}>
              <div className={styles.featureStat}>
                <span>Alunos ativos</span>
                <strong>1.284</strong>
              </div>
              <div className={styles.featureStat}>
                <span>Professores</span>
                <strong>86</strong>
              </div>
              <div className={styles.featureStat}>
                <span>Turmas</span>
                <strong>48</strong>
              </div>
              <div className={styles.featureStat}>
                <span>Cursos</span>
                <strong>12</strong>
              </div>
            </div>
            <div className={styles.featureMiniFooter}>
              <span>Resumo da instituição</span>
              <span className={styles.featureTrend}>Dados organizados</span>
            </div>
          </>
        )}

        {type === "attendance" && (
          <div className={styles.featureProgressList}>
            {[
              ["6º ano A", "92%", "92%"],
              ["7º ano B", "86%", "86%"],
              ["8º ano A", "78%", "78%"],
            ].map(([label, value, width]) => (
              <div className={styles.featureProgressRow} key={label}>
                <div>
                  <span>{label}</span>
                  <strong>{value}</strong>
                </div>
                <span className={styles.featureProgressTrack}>
                  <span style={{ width }} />
                </span>
              </div>
            ))}
          </div>
        )}

        {type === "structure" && (
          <div className={styles.featureRoster}>
            <div className={styles.featureRosterHeader}>
              <span>Turma</span>
              <span>Curso</span>
              <span>Alunos</span>
            </div>
            {[
              ["6º Ano A", "Fundamental II", "32"],
              ["7º Ano B", "Fundamental II", "29"],
              ["1ª Série A", "Ensino Médio", "27"],
            ].map(([className, course, students]) => (
              <div className={styles.featureRosterRow} key={className}>
                <strong>{className}</strong>
                <span>{course}</span>
                <b>{students}</b>
              </div>
            ))}
          </div>
        )}

        {type === "assessments" && (
          <div className={styles.featureTaskList}>
            {[
              ["Avaliação diagnóstica", "6º ano A", "Concluída"],
              ["Atividade de leitura", "7º ano B", "Em andamento"],
              ["Revisão bimestral", "9º ano A", "Planejada"],
            ].map(([title, group, status]) => (
              <div className={styles.featureTaskRow} key={title}>
                <span>
                  <strong>{title}</strong>
                  <small>{group}</small>
                </span>
                <b>{status}</b>
              </div>
            ))}
          </div>
        )}

        {type === "communications" && (
          <div className={styles.featureNoticeList}>
            <div className={styles.featureNotice}>
              <span className={styles.featureNoticeMark} />
              <span>
                <strong>Calendário escolar</strong>
                <small>Compartilhado com a comunidade</small>
              </span>
              <b>Publicado</b>
            </div>
            <div className={styles.featureNotice}>
              <span className={styles.featureNoticeMark} />
              <span>
                <strong>Reunião de famílias</strong>
                <small>Comunicado da instituição</small>
              </span>
              <b>Publicado</b>
            </div>
          </div>
        )}

        {type === "reports" && (
          <>
            <div className={styles.featureChart}>
              {[36, 52, 45, 67, 58, 76, 64, 88, 73, 96, 81, 100].map(
                (height, index) => (
                  <span key={index} style={{ height: `${height}%` }} />
                ),
              )}
            </div>
            <div className={styles.featureChartFooter}>
              <span>Frequência</span>
              <span>Indicadores por período</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function PublicHeader() {
  const municipalityConfig = getMunicipalityConfig();

  return (
    <header className="sticky top-0 z-50 bg-white/90 shadow-sm backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="group flex items-center space-x-3"
            aria-label={
              municipalityConfig.shortName + " - Voltar para página inicial"
            }
          >
            <Image
              src={municipalityConfig.logo}
              alt={municipalityConfig.shortName + " - Logo oficial"}
              width={50}
              height={50}
              className="transition-transform duration-300 group-hover:scale-105"
              priority
            />
            <div>
              <h1
                className="text-2xl font-bold"
                style={{ color: "var(--color-primary)" }}
              >
                {municipalityConfig.shortName}
              </h1>
              <p className="text-xs text-gray-600">
                {municipalityConfig.slogan}
              </p>
            </div>
          </Link>

          <div className="hidden items-center space-x-2 md:flex">
            <Link
              href="/login"
              className="px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:text-grafos-green"
            >
              Gestão
            </Link>
            <Link
              href="/login"
              className="px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:text-grafos-green"
            >
              Professor
            </Link>
            <Link
              href="/login"
              className="px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:text-grafos-green"
            >
              Aluno
            </Link>
            <Link
              href="/login"
              className="px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:text-grafos-green"
            >
              Família
            </Link>
            <Link
              href="/register"
              className="ml-4 rounded-lg border-2 border-grafos-green px-5 py-2 text-sm font-semibold text-gray-700 transition-all hover:bg-grafos-green hover:text-white"
            >
              Criar Conta
            </Link>
            <Link
              href="/login"
              className="ml-4 rounded-lg border-2 border-grafos-green-dark bg-gradient-to-r from-grafos-green to-grafos-teal px-5 py-2 text-sm font-semibold text-white shadow-md transition-all hover:from-grafos-green-dark hover:to-grafos-teal-dark"
            >
              Entrar
            </Link>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <Link
              href="/register"
              className="rounded-lg border border-grafos-green px-3 py-2 text-xs font-semibold text-gray-700 transition-all hover:bg-grafos-green hover:text-white"
            >
              Criar Conta
            </Link>
            <Link
              href="/login"
              className="rounded-lg bg-gradient-to-r from-grafos-green to-grafos-teal px-4 py-2 text-sm font-semibold text-white shadow-md transition-all hover:from-grafos-green-dark hover:to-grafos-teal-dark"
            >
              Entrar
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}

function DashboardMockup() {
  return (
    <div
      className={styles.stage}
      aria-label="Dashboard do Grafos para o perfil de diretor"
    >
      <div className={styles.dashboardFrame}>
        <div className={styles.frameChrome}>
          <div className={styles.windowDots} aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <div className={styles.addressBar}>
            <span /> grafoseducacional.com.br / admin / dashboard
          </div>
        </div>

        <div className={styles.dashboardShell}>
          <aside className={styles.dashboardSidebar}>
            <div className={styles.dashboardBrand}>
              <Image src="/logo-grafos.png" alt="" width={30} height={30} />
              <span>
                <b>Grafos</b>
                <small>Gestão Escolar</small>
              </span>
              <span className={styles.sidebarToggle} aria-hidden="true">
                <ChevronDoubleLeftIcon />
              </span>
            </div>

            <nav
              className={styles.dashboardNav}
              aria-label="Navegação ilustrativa do painel"
            >
              {navigationSections.map((section) => (
                <div className={styles.navSection} key={section.title}>
                  <span className={styles.sidebarCaption}>{section.title}</span>
                  {section.items.map((item) => {
                    const { label, icon: Icon } = item;
                    const active = "active" in item && item.active;

                    return (
                      <span
                        className={
                          styles.navItem +
                          (active ? " " + styles.navActive : "")
                        }
                        key={label}
                      >
                        <Icon aria-hidden="true" />
                        {label}
                      </span>
                    );
                  })}
                </div>
              ))}
            </nav>

            <div className={styles.sidebarInstitution}>
              <span>INSTITUIÇÃO ATUAL</span>
              Rede de demonstração
            </div>
          </aside>

          <div className={styles.dashboardMain}>
            <div className={styles.dashboardTopbar}>
              <span className={styles.topbarBrand}>
                <Image src="/logo-grafos.png" alt="" width={31} height={31} />
                <b>Grafos</b>
              </span>
              <span className={styles.topbarSpacer} />
              <span className={styles.topbarBell} aria-hidden="true">
                <BellIcon />
              </span>
              <Image
                className={styles.topbarAvatar}
                src="/previews/perfil-diretor.png"
                alt=""
                width={48}
                height={48}
              />
              <span className={styles.topbarName}>Diretor</span>
              <ChevronDownIcon
                className={styles.topbarChevron}
                aria-hidden="true"
              />
            </div>

            <main className={styles.dashboardContent}>
              <div className={styles.dashboardBreadcrumb}>
                <HomeIcon aria-hidden="true" />
                <span>Home</span>
                <i /> <span>Administração</span>
              </div>

              <DashboardPageHeader
                eyebrow="Gestão escolar"
                title="Olá, Diretor"
                description="Acompanhe a estrutura da instituição e acesse as tarefas mais frequentes."
              />

              <div className={styles.dashboardStats}>
                {dashboardStats.map((stat) => (
                  <DashboardStat key={stat.label} {...stat} />
                ))}
              </div>

              <DashboardSection
                title="Atalhos"
                description="Comece por uma tarefa comum da rotina escolar."
                className={styles.dashboardPanel}
              >
                <div className={styles.shortcutGrid}>
                  {dashboardShortcuts.map(({ label, detail, icon: Icon }) => (
                    <div className={styles.shortcut} key={label}>
                      <span>
                        <Icon aria-hidden="true" />
                      </span>
                      <b>{label}</b>
                      <small>{detail}</small>
                      <ArrowRightIcon
                        className={styles.shortcutArrow}
                        aria-hidden="true"
                      />
                    </div>
                  ))}
                </div>
              </DashboardSection>

              <div className={styles.dashboardPanels}>
                <DashboardSection
                  title="Turmas recentes"
                  description="Acesse rapidamente as últimas turmas cadastradas."
                  action={
                    <span className={styles.sectionAction}>
                      Ver todas <ArrowRightIcon aria-hidden="true" />
                    </span>
                  }
                  className={styles.dashboardPanel}
                >
                  <div className={styles.classRow}>
                    <span className={styles.classAvatar}>
                      <UsersIcon aria-hidden="true" />
                    </span>
                    <span className={styles.classDetails}>
                      <b>6º Ano A</b>
                      <small>Ensino Fundamental II · 6º ano</small>
                    </span>
                    <span className={styles.classCount}>
                      32 alunos <ArrowRightIcon aria-hidden="true" />
                    </span>
                  </div>
                  <div className={styles.classRow}>
                    <span className={styles.classAvatar}>
                      <UsersIcon aria-hidden="true" />
                    </span>
                    <span className={styles.classDetails}>
                      <b>7º Ano B</b>
                      <small>Ensino Fundamental II · 7º ano</small>
                    </span>
                    <span className={styles.classCount}>
                      29 alunos <ArrowRightIcon aria-hidden="true" />
                    </span>
                  </div>
                </DashboardSection>

                <DashboardSection
                  title="Gerenciamento"
                  description="Acesse os cadastros estruturais da instituição."
                  className={styles.dashboardPanel}
                >
                  <div className={styles.managementList}>
                    {managementItems.map(
                      ({ label, detail, count, icon: Icon }) => (
                        <div className={styles.managementRow} key={label}>
                          <Icon aria-hidden="true" />
                          <span>
                            <b>{label}</b>
                            <small>{detail}</small>
                          </span>
                          {count && <strong>{count}</strong>}
                          <ArrowRightIcon
                            className={styles.managementArrow}
                            aria-hidden="true"
                          />
                        </div>
                      ),
                    )}
                  </div>
                </DashboardSection>
              </div>
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function InstitutionalPreviewPage() {
  return (
    <main className={styles.page}>
      <PublicHeader />

      <section className={styles.hero}>
        <div className={styles.heroGlow} aria-hidden="true" />
        <div className={styles.heroInner}>
          <div className={styles.heroIntro}>
            <h1>
              <span>Toda a gestão escolar em um só lugar.</span>
            </h1>
            <p>
              Conecte escolas, professores, alunos e famílias em uma plataforma
              que simplifica a gestão, facilita o acompanhamento pedagógico e
              apoia melhores decisões.
            </p>
          </div>

          <DashboardMockup />
        </div>
      </section>

      <InstitutionalCarousel />

      <section className={styles.featuresSection} id="funcionalidades">
        <div className={styles.showcaseHeader}>
          <div className={styles.showcaseHeading}>
            <h2>A rotina escolar, organizada de ponta a ponta.</h2>
            <p>Do planejamento acadêmico à comunicação com as famílias, organize cada etapa em um só lugar.</p>
          </div>
        </div>

        <div className={styles.featureGrid}>
          {featureCards.map(({ title, description, visual }) => (
            <article className={styles.featureCard} key={title}>
              <FeatureVisual type={visual} />
              <div className={styles.featureCardCopy}>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <FrequentlyAskedQuestions />

      <section className={styles.contactSection} id="municipios">
        <div className={styles.contactPanel}>
          <div>
            <span className={styles.contactEyebrow}>
              GRAFOS · GESTÃO ESCOLAR
            </span>
            <h2>
              Mais clareza para cuidar do que realmente importa: a aprendizagem.
            </h2>
            <p>
              Conheça a plataforma e veja como ela pode apoiar a rotina da sua
              instituição.
            </p>
          </div>
          <Link href="/login" className={styles.contactButton}>
            Acessar o Grafos
          </Link>
        </div>
      </section>

      <footer className={styles.footer}>
        <Link href="/" className={styles.footerBrand}>
          <Image src="/logo-grafos.png" alt="" width={30} height={30} />
          <span>Grafos</span>
        </Link>
        <span>Gestão escolar integrada para instituições de ensino</span>
        <a href="mailto:contato@grafoseducacional.com.br">
          contato@grafoseducacional.com.br
        </a>
      </footer>
    </main>
  );
}
