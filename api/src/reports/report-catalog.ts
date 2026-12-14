import { UserRole } from '@prisma/client';

const managementRoles = [
  UserRole.SUPER_ADMIN_GLOBAL,
  UserRole.SUPER_ADMIN,
  UserRole.INSTITUTION_ADMIN,
  UserRole.DIRECTOR,
  UserRole.COORDINATOR,
];

const schoolManagementRoles = [
  UserRole.SUPER_ADMIN_GLOBAL,
  UserRole.SUPER_ADMIN,
  UserRole.INSTITUTION_ADMIN,
  UserRole.DIRECTOR,
];

export const REPORT_CATALOG = [
  {
    id: 'network-overview',
    number: 1,
    title: 'Painel da rede, escola e turma',
    category: 'Gestão',
    description: 'Quantitativos e indicadores por município, unidade e turma.',
    roles: managementRoles,
    observations: [],
  },
  {
    id: 'enrollments',
    number: 2,
    title: 'Matrículas e alunos',
    category: 'Gestão',
    description: 'Situação das matrículas e alunos vinculados às turmas.',
    roles: managementRoles,
    observations: [],
  },
  {
    id: 'staff',
    number: 3,
    title: 'Servidores e equipe',
    category: 'Gestão',
    description:
      'Profissionais, lotação, turmas, disciplinas e chamadas registradas no período.',
    roles: managementRoles,
    observations: [
      'O contador representa chamadas/aulas registradas, não presença física ou ponto funcional. Formação, afastamentos e lotação histórica dependem de campos próprios ainda não existentes.',
    ],
  },
  {
    id: 'school-flow',
    number: 4,
    title: 'Fluxo escolar',
    category: 'Gestão',
    description:
      'Distribuição dos vínculos por situação atual; não representa movimentações ao longo do tempo.',
    roles: managementRoles,
    observations: [
      'Compara situações atuais; o sistema ainda não mantém histórico de cada mudança de status.',
    ],
  },
  {
    id: 'students-at-risk',
    number: 5,
    title: 'Alunos em risco e busca ativa',
    category: 'Gestão',
    description:
      'Sinaliza frequência e média abaixo dos parâmetros acadêmicos configurados.',
    roles: managementRoles,
    observations: [
      'O relatório identifica sinais de risco; o registro e acompanhamento de cada ação de busca ativa ainda precisam de módulo próprio.',
    ],
  },
  {
    id: 'diary-pending',
    number: 6,
    title: 'Pendências do diário',
    category: 'Gestão',
    description:
      'Mostra registros de conteúdo, chamadas e planejamento encontrados por turma/disciplina.',
    roles: managementRoles,
    observations: [
      'A falta de chamada não é interpretada como falta do professor. Não há calendário de aulas realizadas/canceladas para inferir pendência funcional.',
    ],
  },
  {
    id: 'class-diary',
    number: 7,
    title: 'Diário de classe',
    category: 'Gestão',
    description:
      'Conteúdos ministrados e chamadas registradas por data, turma e disciplina.',
    roles: [...managementRoles, UserRole.TEACHER],
    observations: [
      'O diário reúne conteúdos ministrados e chamadas registradas. Ainda não compara aulas previstas/realizadas, cancelamentos ou fechamento/assinatura; chamada registrada não comprova presença física do professor.',
    ],
  },
  {
    id: 'student-record',
    number: 8,
    title: 'Ficha individual do aluno',
    category: 'Documentos escolares',
    description:
      'Resumo cadastral, matrícula, notas, frequência e observações autorizadas.',
    roles: [...managementRoles, UserRole.TEACHER],
    observations: [
      'Direção e Coordenação podem consultar a ficha dentro das unidades vinculadas. Observações privadas seguem as permissões do perfil e podem não aparecer para a Direção.',
    ],
  },
  {
    id: 'enrollment-certificate',
    number: 9,
    title: 'Ficha de matrícula',
    category: 'Documentos escolares',
    description:
      'Ficha para conferência e impressão com cadastro e vínculo escolar.',
    roles: schoolManagementRoles,
    observations: [
      'Prévia para impressão; campos de assinatura devem ser preenchidos conforme o fluxo oficial da unidade.',
    ],
  },
  {
    id: 'attendance-list',
    number: 10,
    title: 'Lista de frequência',
    category: 'Documentos escolares',
    description:
      'Resumo por aluno de aulas registradas, presenças, ausências, atrasos e justificativas no período.',
    roles: [...managementRoles, UserRole.TEACHER],
    observations: [],
  },
  {
    id: 'declarations',
    number: 11,
    title: 'Declarações',
    category: 'Documentos escolares',
    description:
      'Prévia de declaração de matrícula, frequência ou transferência para impressão.',
    roles: schoolManagementRoles,
    observations: [
      'O conteúdo é uma prévia para conferência. Numeração, assinatura e registro oficial de emissão/cancelamento dependem do fluxo documental da unidade.',
    ],
  },
  {
    id: 'report-card',
    number: 12,
    title: 'Boletim escolar',
    category: 'Documentos escolares',
    description:
      'Médias por disciplina e período, frequência e situação acadêmica.',
    roles: [...managementRoles, UserRole.TEACHER],
    observations: [
      'Exibe VA1–VA4, segunda chamada, recuperação, nota final e frequência conforme os registros publicados. O resultado anual segue o fechamento cadastrado, sem criar fórmula local.',
    ],
  },
  {
    id: 'final-results',
    number: 13,
    title: 'Ata de resultados finais',
    category: 'Documentos escolares',
    description:
      'Situação do vínculo, nota final registrada e resultado anual quando o fechamento já foi lançado.',
    roles: schoolManagementRoles,
    observations: [
      '“Matriculado” é a situação atual do vínculo, não um resultado final. Vínculos ainda matriculados aparecem como pendentes de fechamento; valide a ata com a gestão antes de uso oficial.',
    ],
  },
  {
    id: 'academic-history',
    number: 14,
    title: 'Histórico escolar',
    category: 'Documentos escolares',
    description: 'Matrículas e resultados registrados por ano letivo.',
    roles: schoolManagementRoles,
    observations: [
      'O relatório consulta matrículas e notas já cadastradas no Grafos. Histórico anterior à implantação só aparece depois de importação e conferência.',
    ],
  },
  {
    id: 'educacenso',
    number: 15,
    title: 'Base de conferência Educacenso',
    category: 'Integrações',
    description:
      'Conferência dos dados de alunos e vínculos disponíveis para preparar a coleta.',
    roles: schoolManagementRoles,
    observations: [
      'Base preliminar com os campos existentes no cadastro. Há campos não cadastrados (como NIS); o leiaute e os códigos vigentes do INEP precisam ser validados antes de qualquer envio oficial.',
    ],
  },
  {
    id: 'sistema-presenca',
    number: 16,
    title: 'Frequência — Sistema Presença',
    category: 'Integrações',
    description:
      'Consolidação de frequência dos alunos para conferência de beneficiários.',
    roles: schoolManagementRoles,
    observations: [
      'O Grafos não possui NIS nem vínculo de benefício. A frequência é consolidada, mas o relatório não identifica beneficiários nem substitui o arquivo oficial do programa.',
    ],
  },
] as const;

export type ReportCatalogId = (typeof REPORT_CATALOG)[number]['id'];

export function getAvailableReports(role: UserRole) {
  return REPORT_CATALOG.filter((report) =>
    (report.roles as readonly UserRole[]).includes(role),
  ).map(({ roles: _roles, ...report }) => report);
}
