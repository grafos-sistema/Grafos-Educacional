"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BuildingOffice2Icon,
  CheckCircleIcon,
  ChevronDownIcon,
  EnvelopeIcon,
  MapPinIcon,
  MagnifyingGlassIcon,
  PhoneIcon,
} from "@heroicons/react/24/outline";
import type { PublicMunicipalityUnit } from "@/services/institutions.service";
import styles from "./page.module.css";

export type MunicipalityBrand = {
  slug: string;
  name: string;
  shortName: string;
  state: string;
  departmentName: string;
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
  schoolUnits: PublicMunicipalityUnit[];
  schoolsError?: boolean;
};

type MunicipalSchool = PublicMunicipalityUnit & {
  levels: string[];
  gradeCoverage: string;
  fullAddress: string;
};

const EDUCATION_LEVEL_ORDER = [
  "Educação Infantil",
  "Ensino Fundamental I",
  "Ensino Fundamental II",
  "Ensino Médio",
];

const GRADE_COVERAGE_BY_LEVEL: Record<string, string> = {
  "Educação Infantil": "Educação Infantil",
  "Ensino Fundamental I": "1º ao 5º ano",
  "Ensino Fundamental II": "6º ao 9º ano",
  "Ensino Médio": "Ensino Médio",
};

function toMunicipalSchool(unit: PublicMunicipalityUnit): MunicipalSchool {
  const levels = (unit.educationLevels ?? [])
    .map((level) => level.trim())
    .filter(Boolean)
    .sort((first, second) => {
      const firstIndex = EDUCATION_LEVEL_ORDER.indexOf(first);
      const secondIndex = EDUCATION_LEVEL_ORDER.indexOf(second);
      return (firstIndex < 0 ? Number.MAX_SAFE_INTEGER : firstIndex) -
        (secondIndex < 0 ? Number.MAX_SAFE_INTEGER : secondIndex);
    });
  const addressParts = [unit.address, unit.numero, unit.complemento]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part));
  const locality = [unit.city, unit.state].filter(Boolean).join(" - ");
  const fullAddress = [addressParts.join(", "), locality]
    .filter(Boolean)
    .join(" · ");

  return {
    ...unit,
    slug: unit.slug?.trim() || unit.id,
    levels,
    gradeCoverage:
      levels.map((level) => GRADE_COVERAGE_BY_LEVEL[level] ?? level).join(" · ") ||
      "Etapas de ensino não informadas",
    fullAddress: fullAddress || "Logradouro não informado",
  };
}

function RotatingEducationLevel({ levels }: { levels: string[] }) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
    if (levels.length < 2) return;

    const interval = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % levels.length);
    }, 3200);

    return () => window.clearInterval(interval);
  }, [levels]);

  if (!levels.length) return null;

  return (
    <span className={styles.schoolType} aria-label={levels.join(", ")}>
      <span className={styles.schoolTypeLabel} key={levels[activeIndex]}>
        {levels[activeIndex]}
      </span>
    </span>
  );
}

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
  },
  {
    title: "Acompanhamento que aproxima",
    description:
      "Acompanhe frequência, atividades e comunicados da comunidade escolar.",
  },
  {
    title: "Informação para boas decisões",
    description:
      "A rede compartilha orientações claras para apoiar cada etapa da aprendizagem.",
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

function MunicipalityPrefectureLogo({ municipality }: { municipality: MunicipalityBrand }) {
  if (!municipality.logo) {
    return <MunicipalityMark shortName={municipality.shortName} />;
  }

  return (
    <span className={styles.contactLogoFrame}>
      <Image
        src={municipality.logo}
        alt={`Logo da Prefeitura de ${municipality.shortName}`}
        fill
        unoptimized
        sizes="78px"
        className={styles.brandLogoImage}
      />
    </span>
  );
}

export default function MunicipalInstitutionalPreview({
  municipality,
  schoolUnits,
  schoolsError = false,
}: Props) {
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("Todas");
  const [openQuestion, setOpenQuestion] = useState(0);
  const municipalityDetails = municipality;
  const schools = useMemo(() => schoolUnits.map(toMunicipalSchool), [schoolUnits]);
  const schoolsStatus = schoolsError ? "error" : "ready";

  const schoolFilters = useMemo(() => {
    const availableLevels = new Set(schools.flatMap((school) => school.levels));
    return [
      "Todas",
      ...EDUCATION_LEVEL_ORDER.filter((level) => availableLevels.has(level)),
      ...Array.from(availableLevels).filter(
        (level) => !EDUCATION_LEVEL_ORDER.includes(level),
      ),
    ];
  }, [schools]);

  const filteredSchools = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("pt-BR");
    return schools.filter((school) => {
      const matchesFilter =
        activeFilter === "Todas" || school.levels.includes(activeFilter);
      const matchesSearch =
        !normalizedSearch ||
        [
          school.displayName,
          school.name,
          school.fullAddress,
          school.type,
          school.gradeCoverage,
          ...school.levels,
        ]
          .join(" ")
          .toLocaleLowerCase("pt-BR")
          .includes(normalizedSearch);
      return matchesFilter && matchesSearch;
    });
  }, [activeFilter, search, schools]);
  const hasContactDetails = Boolean(
    municipalityDetails.contact.phone ||
      municipalityDetails.contact.email ||
      municipalityDetails.contact.address,
  );

  const brandStyle = {
    "--municipal-primary": municipalityDetails.colors.primary,
    "--municipal-secondary": municipalityDetails.colors.secondary,
    "--municipal-accent": municipalityDetails.colors.accent,
  } as React.CSSProperties;

  return (
    <main className={styles.page} style={brandStyle}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link
            className={styles.brand}
            href="#inicio"
            aria-label={municipalityDetails.name}
          >
            <MunicipalityBrandMarks municipality={municipalityDetails} />
            <span className={styles.brandCopy}>
              <strong>{municipalityDetails.name}</strong>
              <small>{municipalityDetails.departmentName}</small>
            </span>
          </Link>

          <nav className={styles.navigation} aria-label="Navegação principal">
            <a href="#rede">A rede</a>
            <a href="#escolas">Escolas</a>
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
              A educação de <em>{municipalityDetails.shortName}</em> abre caminhos
              para o futuro.
            </h1>
            <p>
              Encontre sua escola, acompanhe a rede e acesse os serviços da
              educação municipal em um só lugar.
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
                Pesquise por nome, etapa de ensino ou endereço para encontrar o
                portal da unidade escolar.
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
                placeholder="Buscar por nome ou endereço"
                aria-label="Buscar por nome ou endereço"
              />
              <kbd>⌕</kbd>
            </label>
            <div className={styles.filterButtons} aria-label="Filtrar escolas">
              {schoolFilters.map(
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

          {schoolsStatus === "error" ? (
            <div className={styles.emptyState}>
              <BuildingOffice2Icon aria-hidden="true" />
              <strong>Não foi possível carregar as escolas</strong>
              <span>Tente novamente em instantes.</span>
            </div>
          ) : filteredSchools.length > 0 ? (
            <div className={styles.schoolGrid}>
              {filteredSchools.map((school) => (
                <article className={styles.schoolCard} key={school.slug}>
                  <div className={styles.schoolPhoto}>
                    {school.bannerImage ? (
                      <Image
                        src={school.bannerImage}
                        alt={`Fachada de ${school.displayName || school.name}`}
                        fill
                        unoptimized
                        sizes="(max-width: 700px) 90vw, (max-width: 1100px) 44vw, 30vw"
                      />
                    ) : (
                      <div className={styles.schoolPhotoFallback}>
                        {school.logo ? (
                          <Image
                            src={school.logo}
                            alt=""
                            width={64}
                            height={64}
                            unoptimized
                          />
                        ) : (
                          <BuildingOffice2Icon aria-hidden="true" />
                        )}
                        <span>{school.displayName || school.name}</span>
                      </div>
                    )}
                    <RotatingEducationLevel levels={school.levels} />
                  </div>
                  <div className={styles.schoolCardBody}>
                    <div className={styles.schoolLocation}>
                      <MapPinIcon aria-hidden="true" />
                      <span>{school.fullAddress}</span>
                    </div>
                    <h3>{school.displayName || school.name}</h3>
                    <p>{school.gradeCoverage}</p>
                    <div className={styles.schoolCardFooter}>
                      <span>{school.shifts?.join(" · ") || "Portal escolar"}</span>
                      <Link
                        href={`/escola/${school.slug}/login`}
                        aria-label={`Acessar o portal da escola ${school.displayName || school.name}`}
                      >
                        Entrar
                        <ArrowUpRightIcon aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className={styles.emptyState}>
              <MagnifyingGlassIcon aria-hidden="true" />
              <strong>
                {schools.length ? "Nenhuma escola encontrada" : "Nenhuma escola cadastrada"}
              </strong>
              <span>
                {schools.length
                  ? "Tente buscar por outro nome, etapa ou endereço."
                  : "As unidades aparecerão aqui quando estiverem cadastradas no sistema."}
              </span>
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
            {networkHighlights.map(({ title, description }) => (
              <article
                className={styles.highlightCard}
                key={title}
              >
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
            <MunicipalityPrefectureLogo municipality={municipalityDetails} />
          </div>
          <div className={styles.contactCopy}>
            <span>SECRETARIA MUNICIPAL DE EDUCAÇÃO</span>
            <h2>Estamos aqui para fortalecer a educação de {municipalityDetails.shortName}.</h2>
            <p>
              Procure a equipe da Secretaria para dúvidas, orientações e
              informações sobre a rede.
            </p>
          </div>
          <div className={styles.contactDetails}>
            {municipalityDetails.contact.phone && (
              <a href={`tel:${municipalityDetails.contact.phone.replace(/[^+\d]/g, "")}`}>
                <PhoneIcon aria-hidden="true" />
                {municipalityDetails.contact.phone}
              </a>
            )}
            {municipalityDetails.contact.email && (
              <a href={`mailto:${municipalityDetails.contact.email}`}>
                <EnvelopeIcon aria-hidden="true" />
                {municipalityDetails.contact.email}
              </a>
            )}
            {municipalityDetails.contact.address && (
              <span>
                <MapPinIcon aria-hidden="true" />
                {municipalityDetails.contact.address}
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
            <MunicipalityBrandMarks municipality={municipalityDetails} />
            <span>
              <strong>{municipalityDetails.name}</strong>
              <small>{municipalityDetails.departmentName}</small>
            </span>
          </div>
          <div className={styles.footerLinks}>
            <a href="#rede">A rede</a>
            <a href="#escolas">Escolas</a>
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
