"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AcademicCapIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  BookOpenIcon,
  BuildingLibraryIcon,
  CalendarDaysIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ClockIcon,
  EnvelopeIcon,
  MapPinIcon,
  MagnifyingGlassIcon,
  PhoneIcon,
  UsersIcon,
} from "@heroicons/react/24/outline";
import styles from "./page.module.css";

type MunicipalityBrand = {
  name: string;
  shortName: string;
  state: string;
  departmentName: string;
  slogan: string;
  logo?: string;
  semedLogo?: string;
  contact: {
    email?: string;
    phone?: string;
    address?: string;
  };
  colors: {
    primary: string;
    secondary: string;
    accent: string;
  };
};

type Props = {
  municipality: MunicipalityBrand;
};

type MunicipalSchool = {
  name: string;
  slug: string;
  type: string;
  years: string;
  district: string;
  students: string;
  image: string;
  imageAlt?: string;
};

const schools: MunicipalSchool[] = [
  {
    name: "Escola Municipal Caminhos do Saber",
    slug: "escola-01",
    type: "Ensino Fundamental",
    years: "1º ao 5º ano",
    district: "Centro",
    students: "486 estudantes",
    image: "/previews/cururupu-escola-fachada.webp",
    imageAlt: "Fachada de uma escola municipal de Cururupu",
  },
  {
    name: "CMEI Sementes do Amanhã",
    slug: "escola-02",
    type: "Educação Infantil",
    years: "Berçário ao Pré II",
    district: "Jardim das Flores",
    students: "208 estudantes",
    image: "/previews/destaque-escola-03.webp",
  },
  {
    name: "EM Professora Lídia Nogueira",
    slug: "escola-03",
    type: "Ensino Fundamental",
    years: "6º ao 9º ano",
    district: "Vila Nova",
    students: "612 estudantes",
    image: "/previews/destaque-escola-04.webp",
  },
  {
    name: "Escola Municipal João do Vale",
    slug: "escola-04",
    type: "Educação Integral",
    years: "1º ao 9º ano",
    district: "São Miguel",
    students: "354 estudantes",
    image: "/previews/destaque-escola-05.webp",
  },
];

const news = [
  {
    date: "18 jun 2026",
    category: "Calendário escolar",
    title: "Confira as datas importantes do segundo semestre",
    description:
      "Acompanhe o calendário da rede e programe a rotina da sua família.",
    image: "/previews/destaque-escola-06.webp",
  },
  {
    date: "12 jun 2026",
    category: "Aprendizagem",
    title: "Projetos de leitura movimentam as escolas da rede",
    description:
      "Estudantes compartilham histórias, ideias e descobertas em toda a cidade.",
    image: "/previews/destaque-escola-07.webp",
  },
  {
    date: "04 jun 2026",
    category: "Comunicado",
    title: "Orientações para matrícula e transferência",
    description:
      "Veja quais documentos separar e como procurar a unidade mais próxima.",
    image: "/previews/destaque-escola-08.webp",
  },
];

const questions = [
  {
    question: "Como encontro o portal da escola do meu filho?",
    answer:
      "Use a busca por nome ou bairro na seção de escolas. Cada unidade tem seu próprio acesso para estudantes, famílias e profissionais.",
  },
  {
    question: "Onde consulto calendário e comunicados da rede?",
    answer:
      "As informações gerais ficam nesta página. Comunicados específicos também podem ser publicados no portal da unidade escolar.",
  },
  {
    question: "Como faço uma matrícula ou transferência?",
    answer:
      "Procure a escola mais próxima para receber as orientações atualizadas sobre vagas, prazos e documentos necessários.",
  },
  {
    question: "Com quem falo se precisar de ajuda?",
    answer:
      "A Secretaria Municipal de Educação pode orientar você pelo telefone e pelo e-mail informados no rodapé desta página.",
  },
];

const networkHighlights = [
  {
    title: "Uma escola perto de cada família",
    description:
      "Encontre unidades, etapas de ensino e formas de contato em um único lugar.",
    icon: BuildingLibraryIcon,
    tone: "sage",
  },
  {
    title: "Acompanhamento que aproxima",
    description:
      "Acompanhe frequência, atividades e comunicados da comunidade escolar.",
    icon: AcademicCapIcon,
    tone: "sand",
  },
  {
    title: "Informação para boas decisões",
    description:
      "A rede compartilha orientações claras para apoiar cada etapa da aprendizagem.",
    icon: BookOpenIcon,
    tone: "blue",
  },
];

const studentProfiles = [
  {
    name: "Yasmin Sousa Barbosa",
    image: "/assets/avatares-alunos/yasmin-sousa-barbosa.png",
  },
  {
    name: "Lucas Viana Brito",
    image: "/assets/avatares-alunos/lucas-viana-brito.png",
  },
  {
    name: "Heloísa Uchoa Esteves",
    image: "/assets/avatares-alunos/heloisa-uchoa-esteves.png",
  },
];

const stageStats = [
  {
    stage: "Educação Infantil",
    enrollment: "1.840",
    share: 19,
  },
  {
    stage: "Fundamental I",
    enrollment: "4.560",
    share: 46,
  },
  {
    stage: "Fundamental II",
    enrollment: "3.440",
    share: 35,
  },
];

const enrollmentHistory = [
  { year: "2022", value: "7,4 mil", height: 48 },
  { year: "2023", value: "7,9 mil", height: 58 },
  { year: "2024", value: "8,3 mil", height: 66 },
  { year: "2025", value: "8,8 mil", height: 78 },
  { year: "2026", value: "9,8 mil", height: 100 },
];

const networkStats = [
  { label: "Escolas", value: 49, detail: "em toda a rede municipal" },
  { label: "Estudantes", value: 9840, detail: "em cada etapa da jornada" },
  { label: "Profissionais", value: 350, detail: "dedicados à educação" },
  {
    label: "Perfis atendidos",
    value: 4,
    detail: "alunos, famílias, professores e gestão",
  },
];

function AnimatedNumber({ value }: { value: number }) {
  const numberRef = useRef<HTMLElement>(null);
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const element = numberRef.current;
    if (!element) return;

    let frame = 0;
    let started = false;
    let observer: IntersectionObserver | undefined;

    const animate = () => {
      if (started) return;
      started = true;

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setDisplayValue(value);
        return;
      }

      const startTime = performance.now();
      const duration = 1500;
      const tick = (now: number) => {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 4);
        setDisplayValue(Math.round(value * eased));
        if (progress < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };

    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            animate();
            observer?.disconnect();
          }
        },
        { threshold: 0.35 },
      );
      observer.observe(element);
    } else {
      animate();
    }

    return () => {
      observer?.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value]);

  return (
    <strong ref={numberRef}>
      {new Intl.NumberFormat("pt-BR").format(displayValue)}
    </strong>
  );
}

function MunicipalityMark({ shortName }: { shortName: string }) {
  const initials = shortName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <span className={styles.municipalityMark} aria-hidden="true">
      <span>{initials || "SM"}</span>
      <i />
    </span>
  );
}

function MunicipalityBrandMarks({ municipality }: { municipality: MunicipalityBrand }) {
  const logos = [
    municipality.logo
      ? { src: municipality.logo, alt: "Logo da Prefeitura" }
      : null,
    municipality.semedLogo
      ? {
          src: municipality.semedLogo,
          alt: "Logo da Secretaria Municipal de Educação",
        }
      : null,
  ].filter((logo): logo is { src: string; alt: string } => Boolean(logo));

  if (!logos.length) {
    return <MunicipalityMark shortName={municipality.shortName} />;
  }

  return (
    <span className={styles.brandLogos} aria-label="Marcas do município">
      {logos.map((logo) => (
        <span className={styles.brandLogoFrame} key={logo.alt}>
          <Image
            src={logo.src}
            alt={logo.alt}
            fill
            unoptimized
            sizes="(max-width: 560px) 28px, 54px"
            className={styles.brandLogoImage}
          />
        </span>
      ))}
    </span>
  );
}

export default function MunicipalInstitutionalPreview({
  municipality,
}: Props) {
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("Todas");
  const [openQuestion, setOpenQuestion] = useState(0);

  const filteredSchools = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("pt-BR");
    return schools.filter((school) => {
      const matchesFilter =
        activeFilter === "Todas" || school.type === activeFilter;
      const matchesSearch =
        !normalizedSearch ||
        [school.name, school.district, school.type, school.years]
          .join(" ")
          .toLocaleLowerCase("pt-BR")
          .includes(normalizedSearch);
      return matchesFilter && matchesSearch;
    });
  }, [activeFilter, search]);
  const hasContactDetails = Boolean(
    municipality.contact.phone ||
      municipality.contact.email ||
      municipality.contact.address,
  );

  const brandStyle = {
    "--municipal-primary": municipality.colors.primary,
    "--municipal-secondary": municipality.colors.secondary,
    "--municipal-accent": municipality.colors.accent,
  } as React.CSSProperties;

  return (
    <main className={styles.page} style={brandStyle}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link className={styles.brand} href="#inicio" aria-label={municipality.name}>
            <MunicipalityBrandMarks municipality={municipality} />
            <span className={styles.brandCopy}>
              <strong>{municipality.name}</strong>
              <small>{municipality.departmentName}</small>
            </span>
          </Link>

          <nav className={styles.navigation} aria-label="Navegação principal">
            <a href="#rede">A rede</a>
            <a href="#escolas">Escolas</a>
            <a href="#noticias">Notícias</a>
            <a href="#duvidas">Atendimento</a>
          </nav>

          <a className={styles.headerAction} href="#escolas">
            Portal das escolas
            <ArrowUpRightIcon aria-hidden="true" />
          </a>
        </div>
      </header>

      <section className={styles.hero} id="inicio">
        <div className={styles.heroGlow} aria-hidden="true" />
        <div className={styles.heroInner}>
          <div className={styles.heroCopy}>
            <h1>
              A educação de <em>{municipality.shortName}</em> abre caminhos
              para o futuro.
            </h1>
            <p>
              {municipality.slogan} Encontre sua escola, acompanhe a rede e
              acesse os serviços da educação municipal em um só lugar.
            </p>
            <div className={styles.heroActions}>
              <a className={styles.primaryButton} href="#escolas">
                Encontrar minha escola
                <ArrowRightIcon aria-hidden="true" />
              </a>
              <a className={styles.secondaryButton} href="#rede">
                Conheça a rede
              </a>
            </div>
            <div className={styles.heroTrust}>
              <span className={styles.trustAvatars} role="img" aria-label="Perfis de alunos">
                {studentProfiles.map((student) => (
                  <span className={styles.trustAvatar} key={student.name}>
                    <Image
                      src={student.image}
                      alt=""
                      fill
                      sizes="36px"
                      className={styles.trustAvatarImage}
                    />
                  </span>
                ))}
              </span>
              <p>
                <strong>Uma rede conectada</strong>
                <span>escolas, estudantes e famílias</span>
              </p>
            </div>
          </div>

          <div className={styles.heroVisual}>
            <div
              className={styles.heroDashboard}
              role="region"
              aria-label="Painel de gestão da rede municipal de educação"
            >
              <div className={styles.dashboardTopbar}>
                <div className={styles.dashboardBreadcrumb}>
                  <strong>Secretaria de Educação</strong>
                  <span>/</span>
                  <span>Painel da rede</span>
                </div>
                <span className={styles.dashboardYear}>Ano letivo 2026</span>
              </div>

              <div className={styles.dashboardHeading}>
                <div>
                  <span className={styles.dashboardLabel}>RESUMO DA REDE MUNICIPAL</span>
                  <strong>Indicadores da educação</strong>
                </div>
                <span className={styles.dashboardUpdated}>Dados consolidados</span>
              </div>

              <div className={styles.dashboardMetrics}>
                <div>
                  <span>Matrículas ativas</span>
                  <strong>9.840</strong>
                </div>
                <div>
                  <span>Escolas</span>
                  <strong>49</strong>
                </div>
                <div>
                  <span>Frequência média</span>
                  <strong>91%</strong>
                </div>
              </div>

              <div className={styles.dashboardDataGrid}>
                <article className={styles.enrollmentCard}>
                  <div className={styles.dashboardCardHeading}>
                    <div>
                      <strong>Matrículas por ano</strong>
                      <span>Alunos ativos na rede municipal</span>
                    </div>
                    <span className={styles.chartPeriod}>2022–2026</span>
                  </div>
                  <div className={styles.enrollmentChart} role="img" aria-label="Matrículas aumentam de 7,4 mil em 2022 para 9,8 mil em 2026">
                    {enrollmentHistory.map((item, index) => (
                      <div
                        className={styles.chartBarGroup}
                        key={item.year}
                        style={{ "--bar-delay": `${index * 90}ms`, "--bar-height": `${item.height}%` } as React.CSSProperties}
                      >
                        <span>{item.value}</span>
                        <i />
                        <small>{item.year}</small>
                      </div>
                    ))}
                  </div>
                </article>

                <article className={styles.developmentCard}>
                  <div className={styles.developmentHeading}>
                    <div>
                      <strong>Matrículas por etapa</strong>
                      <span>Distribuição dos estudantes</span>
                    </div>
                    <span>9.840 alunos</span>
                  </div>
                  <table className={styles.developmentTable}>
                    <thead>
                      <tr>
                        <th scope="col">Etapa</th>
                        <th scope="col">Alunos</th>
                        <th scope="col">Participação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stageStats.map((row, index) => (
                        <tr
                          key={row.stage}
                          style={{ "--row-delay": `${index * 100}ms`, "--stage-share": `${row.share}%` } as React.CSSProperties}
                        >
                          <th scope="row">{row.stage}</th>
                          <td>{row.enrollment}</td>
                          <td>
                            <span className={styles.stageShare}>
                              <i />
                              {row.share}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </article>
              </div>
            </div>
          </div>
        </div>
        <a className={styles.scrollCue} href="#rede">
          <span />
          Explore o portal
        </a>
      </section>

      <section className={styles.metricsSection} id="rede">
        <div className={styles.container}>
          <div className={styles.metricsHeading}>
            <div>
              <span className={styles.sectionEyebrow}>NOSSA REDE</span>
              <h2>Educação presente em toda a cidade.</h2>
            </div>
            <p>
              Uma comunidade de aprendizagem feita por pessoas, escolas e
              histórias que crescem juntas.
            </p>
          </div>
          <div className={styles.metricsGrid}>
            {networkStats.map((stat, index) => (
              <article
                className={styles.metricCard}
                key={stat.label}
                style={{ "--metric-delay": `${index * 110}ms` } as React.CSSProperties}
              >
                <span>{stat.label}</span>
                <AnimatedNumber value={stat.value} />
                <small>{stat.detail}</small>
              </article>
            ))}
          </div>
          <div className={styles.metricFootnote}>
            <CheckCircleIcon aria-hidden="true" />
            <span>Uma rede pública construída para acompanhar cada estudante.</span>
          </div>
        </div>
      </section>

      <section className={styles.schoolsSection} id="escolas">
        <div className={styles.container}>
          <div className={styles.schoolsIntro}>
            <div>
              <span className={styles.sectionEyebrow}>PORTAL DAS ESCOLAS</span>
              <h2>Encontre sua escola e acesse o portal.</h2>
              <p>
                Pesquise por nome ou bairro para chegar ao espaço de estudantes,
                famílias e profissionais da unidade.
              </p>
            </div>
            <a className={styles.textLink} href="#escolas-lista">
              Ver unidades
              <ArrowRightIcon aria-hidden="true" />
            </a>
          </div>

          <div className={styles.directoryToolbar} id="escolas-lista">
            <label className={styles.searchField}>
              <MagnifyingGlassIcon aria-hidden="true" />
              <input
                value={search}
                onChange={(event) => setSearch(event.currentTarget.value)}
                placeholder="Buscar escola ou bairro"
                aria-label="Buscar escola ou bairro"
              />
              <kbd>⌕</kbd>
            </label>
            <div className={styles.filterButtons} aria-label="Filtrar escolas">
              {["Todas", "Educação Infantil", "Ensino Fundamental"].map(
                (filter) => (
                  <button
                    type="button"
                    className={activeFilter === filter ? styles.filterActive : ""}
                    onClick={() => setActiveFilter(filter)}
                    key={filter}
                  >
                    {filter}
                  </button>
                ),
              )}
            </div>
          </div>

          {filteredSchools.length > 0 ? (
            <div className={styles.schoolGrid}>
              {filteredSchools.map((school) => (
                <article className={styles.schoolCard} key={school.slug}>
                  <div className={styles.schoolPhoto}>
                    <Image
                      src={school.image}
                      alt={school.imageAlt ?? ""}
                      fill
                      sizes="(max-width: 700px) 90vw, (max-width: 1100px) 44vw, 30vw"
                    />
                    <span className={styles.schoolType}>{school.type}</span>
                  </div>
                  <div className={styles.schoolCardBody}>
                    <div className={styles.schoolLocation}>
                      <MapPinIcon aria-hidden="true" />
                      {school.district}
                    </div>
                    <h3>{school.name}</h3>
                    <p>{school.years}</p>
                    <div className={styles.schoolCardFooter}>
                      <span>{school.students}</span>
                      <a
                        href={
                          "https://municipio.grafoseducacional.com.br/escola/" +
                          school.slug +
                          "/login"
                        }
                        aria-label={"Acessar o portal da escola " + school.name}
                      >
                        Entrar
                        <ArrowUpRightIcon aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className={styles.emptyState}>
              <MagnifyingGlassIcon aria-hidden="true" />
              <strong>Nenhuma escola encontrada</strong>
              <span>Tente buscar por outro nome, etapa ou bairro.</span>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setActiveFilter("Todas");
                }}
              >
                Limpar filtros
              </button>
            </div>
          )}
        </div>
      </section>

      <section className={styles.highlightsSection}>
        <div className={styles.container}>
          <div className={styles.highlightsIntro}>
            <span className={styles.sectionEyebrow}>EDUCAÇÃO EM MOVIMENTO</span>
            <h2>Uma rede que cuida de cada etapa.</h2>
            <p>
              Serviços e informações pensados para facilitar a rotina de quem
              aprende, ensina e acompanha.
            </p>
          </div>
          <div className={styles.highlightGrid}>
            {networkHighlights.map(({ title, description, icon: Icon, tone }) => (
              <article
                className={styles.highlightCard}
                data-tone={tone}
                key={title}
              >
                <span className={styles.highlightIcon}>
                  <Icon aria-hidden="true" />
                </span>
                <h3>{title}</h3>
                <p>{description}</p>
                <a href="#escolas">
                  Acessar informações
                  <ArrowRightIcon aria-hidden="true" />
                </a>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.newsSection} id="noticias">
        <div className={styles.container}>
          <div className={styles.newsHeading}>
            <div>
              <span className={styles.sectionEyebrow}>FIQUE POR DENTRO</span>
              <h2>Notícias e orientações da rede.</h2>
            </div>
            <a href="#contato" className={styles.textLink}>
              Acompanhar comunicados
              <ArrowRightIcon aria-hidden="true" />
            </a>
          </div>
          <div className={styles.newsGrid}>
            {news.map((item, index) => (
              <article
                className={styles.newsCard}
                data-featured={index === 0}
                key={item.title}
              >
                <div className={styles.newsPhoto}>
                  <Image
                    src={item.image}
                    alt=""
                    fill
                    sizes="(max-width: 700px) 90vw, (max-width: 1100px) 44vw, 30vw"
                  />
                  <span>{item.category}</span>
                </div>
                <div className={styles.newsCopy}>
                  <time>{item.date}</time>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                  <a href="#contato" aria-label={"Ler: " + item.title}>
                    Saiba mais <ArrowRightIcon aria-hidden="true" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.faqSection} id="duvidas">
        <div className={styles.container}>
          <div className={styles.faqIntro}>
            <span className={styles.sectionEyebrow}>ATENDIMENTO</span>
            <h2>Conte com a gente em cada etapa.</h2>
            <p>
              Encontre orientações rápidas ou fale com a Secretaria Municipal
              de Educação.
            </p>
            <a className={styles.faqContact} href="#contato">
              Falar com a Secretaria
              <ArrowRightIcon aria-hidden="true" />
            </a>
          </div>
          <div className={styles.faqList}>
            {questions.map((item, index) => {
              const isOpen = openQuestion === index;
              return (
                <article className={styles.faqItem} key={item.question}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenQuestion(isOpen ? -1 : index)}
                  >
                    <span className={styles.faqNumber}>
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <strong>{item.question}</strong>
                    <ChevronDownIcon
                      className={isOpen ? styles.faqChevronOpen : ""}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && <p>{item.answer}</p>}
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className={styles.contactSection} id="contato">
        <div className={styles.contactPanel}>
          <div className={styles.contactSeal}>
            <MunicipalityMark shortName={municipality.shortName} />
          </div>
          <div className={styles.contactCopy}>
            <span>SECRETARIA MUNICIPAL DE EDUCAÇÃO</span>
            <h2>Estamos aqui para fortalecer a educação de {municipality.shortName}.</h2>
            <p>
              Procure a equipe da Secretaria para dúvidas, orientações e
              informações sobre a rede.
            </p>
          </div>
          <div className={styles.contactDetails}>
            {municipality.contact.phone && (
              <a href={`tel:${municipality.contact.phone.replace(/[^+\d]/g, "")}`}>
                <PhoneIcon aria-hidden="true" />
                {municipality.contact.phone}
              </a>
            )}
            {municipality.contact.email && (
              <a href={`mailto:${municipality.contact.email}`}>
                <EnvelopeIcon aria-hidden="true" />
                {municipality.contact.email}
              </a>
            )}
            {municipality.contact.address && (
              <span>
                <MapPinIcon aria-hidden="true" />
                {municipality.contact.address}
              </span>
            )}
            {!hasContactDetails && (
              <span>
                <MapPinIcon aria-hidden="true" />
                Consulte os canais oficiais da Prefeitura.
              </span>
            )}
          </div>
          <a className={styles.contactButton} href="#escolas">
            Encontrar uma escola
            <ArrowRightIcon aria-hidden="true" />
          </a>
        </div>
      </section>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div className={styles.footerBrand}>
            <MunicipalityMark shortName={municipality.shortName} />
            <span>
              <strong>{municipality.name}</strong>
              <small>{municipality.departmentName}</small>
            </span>
          </div>
          <div className={styles.footerLinks}>
            <a href="#rede">A rede</a>
            <a href="#escolas">Escolas</a>
            <a href="#noticias">Notícias</a>
            <a href="#duvidas">Atendimento</a>
          </div>
          <div className={styles.footerSignature}>
            <span>Portal educacional municipal</span>
            <span>
              <i /> Tecnologia educacional
            </span>
          </div>
        </div>
      </footer>
    </main>
  );
}
