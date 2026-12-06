'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Select } from '@/components/ui/Select';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useAuthStore } from '@/stores/authStore';
import { rankingsService, RankingPeriod } from '@/services/rankings.service';
import { achievementsService } from '@/services/achievements.service';
import styles from '../student-portal.module.css';

const periodLabels: Record<RankingPeriod, string> = {
  WEEKLY: 'Semanal', MONTHLY: 'Mensal', QUARTERLY: 'Trimestral', YEARLY: 'Anual', ALL_TIME: 'Todos os tempos',
};
const periodOptions = Object.entries(periodLabels).map(([value, label]) => ({ value, label }));
const nameForDisplay = (firstName: string, lastName: string) => `${firstName} ${lastName.trim().charAt(0)}.`;

function positionChange(previousRank?: number, currentRank?: number) {
  if (!previousRank || !currentRank) return 'Sem histórico anterior';
  const change = previousRank - currentRank;
  if (change > 0) return `Subiu ${change} ${change === 1 ? 'posição' : 'posições'}`;
  if (change < 0) return `Desceu ${Math.abs(change)} ${Math.abs(change) === 1 ? 'posição' : 'posições'}`;
  return 'Manteve a posição';
}

export default function StudentRankingsPage() {
  const { user } = useAuthStore();
  const [period, setPeriod] = useState<RankingPeriod>(RankingPeriod.MONTHLY);
  const { data: myRanking, isLoading: loadingMyRanking, isError: myRankingError } = useQuery({
    queryKey: ['student-my-ranking', user?.id, period],
    queryFn: () => rankingsService.getMyRanking(period),
    enabled: Boolean(user),
    retry: 1,
  });
  const { data: classRanking = [], isLoading: loadingClassRanking } = useQuery({
    queryKey: ['student-class-ranking', myRanking?.class?.id, period],
    queryFn: () => myRanking?.class?.id ? rankingsService.getClassRanking(myRanking.class.id, period, 10) : Promise.resolve([]),
    enabled: Boolean(myRanking?.class?.id),
  });
  const { data: achievements = [], isLoading: loadingAchievements } = useQuery({
    queryKey: ['student-achievements', user?.id],
    queryFn: () => achievementsService.getMyAchievements(),
    enabled: Boolean(user),
  });
  const { data: history = [] } = useQuery({
    queryKey: ['student-ranking-history', user?.id],
    queryFn: () => rankingsService.getMyRankingHistory(6),
    enabled: Boolean(user),
  });

  const rankChange = myRanking ? positionChange(myRanking.previousRank, myRanking.rank) : 'Sem histórico anterior';

  return (
    <main className={`${styles.portal} ${styles.main}`}>
      <div className={styles.pageHeading}>
        <div><div className={styles.overline}>ACOMPANHAMENTO</div><h1>Ranking da turma</h1><p>Acompanhe sua posição e sua evolução neste período.</p></div>
        <div className={styles.gradeSelect}>
          <Select className={styles.compactSelect} label="Período" value={period} options={periodOptions} onChange={(event) => setPeriod(event.target.value as RankingPeriod)} />
        </div>
      </div>

      {loadingMyRanking ? (
        <section className={`${styles.panel} ${styles.emptySchedule}`}><LoadingSpinner size="lg" text="Carregando seu ranking..." /></section>
      ) : myRankingError || !myRanking ? (
        <section className={`${styles.panel} ${styles.emptyList}`}>Ainda não há dados de ranking disponíveis para este período.</section>
      ) : (
        <>
          <section className={styles.rankingHighlight}>
            <div><span>SUA POSIÇÃO</span><strong>{myRanking.rank}º <small>lugar</small></strong><p>{myRanking.class?.name || 'Sua turma'}</p></div>
            <div><span>PONTOS NO PERÍODO</span><strong>{myRanking.totalPoints}</strong><p>{periodLabels[period]}</p></div>
            <div><span>EVOLUÇÃO</span><strong className={myRanking.previousRank && myRanking.previousRank > myRanking.rank ? styles.metricOkay : ''}>{myRanking.previousRank && myRanking.previousRank > myRanking.rank ? `+${myRanking.previousRank - myRanking.rank}` : myRanking.previousRank === myRanking.rank ? '—' : myRanking.previousRank ? `-${myRanking.rank - myRanking.previousRank}` : '—'}</strong><p>{rankChange}</p></div>
          </section>

          <div className={styles.rankingColumns}>
            <section className={`${styles.panel} ${styles.rankingPanel}`}>
              <div className={styles.sectionHeading}><div><h2>Classificação da turma</h2><p>Visível somente para estudantes da mesma turma.</p></div><span>{periodLabels[period]}</span></div>
              {loadingClassRanking ? <div className={styles.emptySchedule}><LoadingSpinner size="md" text="Carregando classificação..." /></div> : classRanking.length ? (
                <div className={styles.rankingTable}>
                  <div className={`${styles.rankingRow} ${styles.rankingHead}`}><span>POSIÇÃO</span><span>ALUNO</span><span>PONTOS</span><span>EVOLUÇÃO</span></div>
                  {classRanking.map((entry, index) => {
                    const isCurrent = entry.user.id === user?.id || entry.user.id === myRanking.user.id;
                    return (
                      <div className={`${styles.rankingRow} ${isCurrent ? styles.rankingCurrent : ''}`} key={entry.id}>
                        <strong>{entry.rank || index + 1}º</strong>
                        <span>{nameForDisplay(entry.user.firstName, entry.user.lastName)}{isCurrent && <small>Você</small>}</span>
                        <strong>{entry.totalPoints}</strong>
                        <span>{positionChange(entry.previousRank, entry.rank)}</span>
                      </div>
                    );
                  })}
                </div>
              ) : <div className={styles.emptyList}>A classificação da turma ainda não foi calculada.</div>}
              <div className={styles.rankingPrivacy}>O ranking compara apenas estudantes desta turma e exibe nomes abreviados.</div>
            </section>

            <aside className={styles.rankingSide}>
              <section className={styles.panel}>
                <div className={styles.sectionHeading}><div><h2>Como seus pontos são formados</h2><p>Componentes considerados no período.</p></div></div>
                <div className={styles.rankingBreakdown}>
                  <div><span>Notas</span><strong>{myRanking.gradePoints}</strong></div>
                  <div><span>Frequência</span><strong>{myRanking.attendancePoints}</strong></div>
                  <div><span>Atividades</span><strong>{myRanking.activityPoints}</strong></div>
                  <div><span>Simulados</span><strong>{myRanking.examPoints}</strong></div>
                  <div><span>Sequência de estudos</span><strong>{myRanking.streakBonus}</strong></div>
                </div>
              </section>
              {history.length > 0 && (
                <section className={`${styles.panel} ${styles.historyPanel}`}>
                  <div className={styles.sectionHeading}><div><h2>Últimos períodos</h2><p>Sua posição ao longo do tempo.</p></div></div>
                  <div className={styles.historyTiles}>{history.map((item) => <div key={item.id}><strong>{item.rank}º</strong><span>{new Date(item.periodStart).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' })}</span></div>)}</div>
                </section>
              )}
              <section className={`${styles.panel} ${styles.achievementPanel}`}>
                <div className={styles.sectionHeading}><div><h2>Minhas conquistas</h2><p>{achievements.length} conquista(s) desbloqueada(s).</p></div></div>
                {loadingAchievements ? <div className={styles.emptyList}>Carregando...</div> : achievements.length ? (
                  <div className={styles.achievementList}>{achievements.map((item) => <article key={item.id}><strong>{item.badge.name}</strong><span>{item.badge.description}</span><small>+{item.badge.points} pontos · {item.badge.rarity}</small></article>)}</div>
                ) : <div className={styles.emptyList}>Continue participando das atividades para registrar conquistas.</div>}
              </section>
            </aside>
          </div>
        </>
      )}
    </main>
  );
}
