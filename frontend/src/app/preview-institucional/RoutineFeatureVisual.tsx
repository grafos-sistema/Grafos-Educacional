"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./page.module.css";

export type FeatureVisualType =
  | "overview"
  | "attendance"
  | "structure"
  | "assessments"
  | "communications"
  | "reports";

const headings: Record<FeatureVisualType, string> = {
  overview: "Visão geral",
  attendance: "Frequência por turma",
  structure: "Estrutura acadêmica",
  assessments: "Avaliações recentes",
  communications: "Comunicados",
  reports: "Indicadores da escola",
};

const attendanceRows = [
  ["6º ano A", 92],
  ["7º ano B", 86],
  ["8º ano A", 78],
] as const;

const rosterRows = [
  ["6º Ano A", "Fundamental II", "32"],
  ["7º Ano B", "Fundamental II", "29"],
  ["1ª Série A", "Ensino Médio", "27"],
] as const;

const taskRows = [
  ["Avaliação diagnóstica", "6º ano A", "Concluída"],
  ["Atividade de leitura", "7º ano B", "Em andamento"],
  ["Revisão bimestral", "9º ano A", "Planejada"],
] as const;

const noticeRows = [
  ["Calendário escolar", "Compartilhado com a comunidade", "Publicado"],
  ["Reunião de famílias", "Comunicado da instituição", "Publicado"],
  ["Avaliações do bimestre", "Agenda atualizada para as turmas", "Disponível"],
] as const;

const reportBars = [36, 52, 45, 67, 58, 76, 64, 88, 73, 96, 81, 100] as const;
const ptNumber = new Intl.NumberFormat("pt-BR");

function FeatureCount({ value, active }: { value: number; active: boolean }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!active) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setCount(value);
      return;
    }

    const startedAt = performance.now();
    const duration = 2400;
    let frame = 0;

    const tick = (now: number) => {
      const progress = Math.min((now - startedAt) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.round(value * eased));

      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, value]);

  return <>{ptNumber.format(active ? count : value)}</>;
}

export default function RoutineFeatureVisual({
  type,
}: {
  type: FeatureVisualType;
}) {
  const visualRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const visual = visualRef.current;
    if (!visual) return;

    if (!("IntersectionObserver" in window)) {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setIsVisible(true);
        observer.unobserve(entry.target);
      },
      { threshold: 0.22, rootMargin: "0px 0px -24px 0px" },
    );

    observer.observe(visual);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={visualRef}
      className={styles.featureVisual}
      data-visual={type}
      data-visible={isVisible ? "true" : "false"}
      aria-hidden="true"
    >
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
              {[
                ["Alunos ativos", 1284],
                ["Professores", 86],
                ["Turmas", 48],
                ["Cursos", 12],
              ].map(([label, value], index) => (
                <div className={styles.featureStat} key={label}>
                  <span>{label}</span>
                  <strong style={{ animationDelay: `${index * 120}ms` }}>
                    <FeatureCount value={Number(value)} active={isVisible} />
                  </strong>
                </div>
              ))}
            </div>
            <div className={styles.featureMiniFooter}>
              <span>Resumo da instituição</span>
              <span className={styles.featureTrend}>Dados organizados</span>
            </div>
          </>
        )}

        {type === "attendance" && (
          <div className={styles.featureProgressList}>
            {attendanceRows.map(([label, value], index) => (
              <div
                className={styles.featureProgressRow}
                key={label}
                style={{ animationDelay: `${index * 220}ms` }}
              >
                <div>
                  <span>{label}</span>
                  <strong>{value}%</strong>
                </div>
                <span className={styles.featureProgressTrack}>
                  <span
                    style={{
                      width: `${value}%`,
                      animationDelay: `${300 + index * 180}ms`,
                    }}
                  />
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
            {rosterRows.map(([className, course, students], index) => (
              <div
                className={styles.featureRosterRow}
                key={className}
                style={{ animationDelay: `${index * 220}ms` }}
              >
                <strong>{className}</strong>
                <span>{course}</span>
                <b>{students}</b>
              </div>
            ))}
          </div>
        )}

        {type === "assessments" && (
          <div className={styles.featureTaskList}>
            {taskRows.map(([title, group, status], index) => (
              <div
                className={styles.featureTaskRow}
                key={title}
                style={{ animationDelay: `${index * 220}ms` }}
              >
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
            {noticeRows.map(([title, detail, status], index) => (
              <div
                className={styles.featureNotice}
                key={title}
                style={{ animationDelay: `${index * 260}ms` }}
              >
                <span className={styles.featureNoticeMark} />
                <span>
                  <strong>{title}</strong>
                  <small>{detail}</small>
                </span>
                <b>{status}</b>
              </div>
            ))}
          </div>
        )}

        {type === "reports" && (
          <>
            <div className={styles.featureChart}>
              {reportBars.map((height, index) => (
                <span
                  key={index}
                  style={{
                    height: `${height}%`,
                    animationDelay: `${index * 95}ms`,
                  }}
                />
              ))}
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
