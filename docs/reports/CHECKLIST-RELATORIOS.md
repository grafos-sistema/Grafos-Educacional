# Relatórios — Grafos Educacional

Atualizado em 13/12/2026

## O que foi implementado

- [x] Catálogo com os 16 relatórios, filtrado pelas permissões de cada perfil.
- [x] Consultas vinculadas ao município e às unidades permitidas no servidor. Super Admin seleciona município; Secretaria pode consultar a rede e filtrar escola/anexo; Direção e Coordenação ficam limitadas às unidades vinculadas.
- [x] Tabelas paginadas em blocos de até 50 linhas; consultas de matrículas, servidores, frequência e resultados finais usam paginação no banco. Relatórios agregados são paginados depois de calcular seus grupos.
- [x] Exportação CSV dos dados filtrados, com aviso quando o limite de 10.000 linhas é atingido, e impressão pelo navegador.
- [x] Os relatórios 15 e 16 são identificados como preliminares; não são apresentados como arquivos oficiais.
- [x] As observações de pendências aparecem no catálogo da API, na tela de relatório e neste checklist.

## Checklist dos 16 relatórios

### Gestão

- [x] **1. Painel da rede, escola e turma** — quantitativos de alunos matriculados, professores, turmas, equipe gestora e disciplinas; vagas e ocupação são calculadas quando a capacidade da turma está cadastrada.
- [x] **2. Matrículas e alunos** — lista paginada com situação, matrícula, turma, unidade e data do vínculo.
- [x] **3. Servidores e equipe** — perfil, atividade, formação e especialidade cadastradas, unidade, turmas/disciplinas e quantidade/data da última chamada registrada para docentes.
- [x] **4. Fluxo escolar** — quantitativos por situação de matrícula: matriculado, aprovado, reprovado, abandono ou transferido.
- [x] **5. Alunos em risco e busca ativa** — alertas de média abaixo da média mínima configurada e frequência abaixo do mínimo; 75% a menos de 90% gera alerta preventivo, sem reprovação automática. Usa `Grade.examType` (o modelo não possui `Grade.slot`) e agrega frequência por aluno/status.
- [x] **6. Pendências do diário** — comparação visível entre grade, conteúdos, chamadas, avaliações e planos encontrados por turma/disciplina.
- [x] **7. Diário de classe** — conteúdos ministrados e chamadas registradas, com data, professor, turma e disciplina.
- [x] **8. Ficha individual do aluno** — cadastro, matrículas, notas publicadas, frequência e observações dentro das permissões do perfil.

### Documentos escolares

- [x] **9. Ficha de matrícula** — prévia para conferir e imprimir os dados cadastrais e vínculo escolar.
- [x] **10. Lista de frequência** — uma linha por aluno/turma com aulas registradas, presenças, ausências, atrasos, justificativas e taxa de presença no período; inclui alunos sem lançamento com contagem zero.
- [x] **11. Declarações** — prévias de matrícula, frequência calculada sobre os registros encontrados ou transferência quando há vínculo efetivamente transferido.
- [x] **12. Boletim escolar** — VA1–VA4 usando `Grade.examType`, média regular ponderada, frequência, segunda chamada identificada pela VA substituída, recuperação e final em campos separados; segunda chamada substitui a VA correspondente no cálculo.
- [x] **13. Ata de resultados finais** — separa situação do vínculo de resultado final; `Matriculado` indica fechamento pendente, não aprovação/reprovação.
- [x] **14. Histórico escolar** — vínculos por ano letivo e médias das notas publicadas disponíveis; usa o mesmo cálculo de substituição de VA pela segunda chamada.

### Integrações externas

- [x] **15. Base de conferência Educacenso** — CSV preliminar com dados existentes de cadastro, unidade, matrícula, necessidades especiais e transporte.
- [x] **16. Frequência — Sistema Presença** — CSV preliminar com frequência agregada por aluno e turma no intervalo/período escolhido.

## Regras de acesso e cálculo adotadas

- Secretaria municipal consulta a rede e pode filtrar uma escola/anexo. Super Admin seleciona município e unidade.
- Direção e Coordenação consultam somente unidades vinculadas; a API revalida esse escopo.
- Professor só consulta turmas, disciplinas, notas, frequência e chamadas que pertencem ao seu vínculo. A consulta de diário também limita o conteúdo e as chamadas ao próprio professor.
- No relatório de servidores, “chamadas registradas” significa que o sistema tem uma chamada/aula lançada pelo docente. **Não comprova presença física, jornada ou ausência.** Uma falta de lançamento nunca é convertida automaticamente em falta funcional.
- A média usa as avaliações regulares e seus pesos aprovados. Segunda chamada substitui apenas a VA apontada; recuperação e prova final aparecem separadas da média regular.
- O relatório de risco lê os limites acadêmicos cadastrados pela instituição; o alerta preventivo não altera notas nem situação escolar.

## Observações para evolução futura

- [ ] **Educacenso:** obter e versionar o leiaute oficial vigente do INEP, seus códigos, obrigatoriedades e validações. O cadastro atual não contém todos os campos necessários, como NIS. O CSV atual serve para conferência interna; não deve ser enviado como arquivo oficial.
- [ ] **Sistema Presença:** obter leiaute e regras oficiais vigentes, além de criar vínculo de benefício/NIS e os códigos de motivo exigidos. A plataforma atualmente não identifica beneficiários; o CSV não substitui a prestação oficial.
- [ ] **Busca ativa:** criar histórico de ações, responsável, contatos, encaminhamentos, prazos e resultado. O relatório atual localiza sinais de risco, mas não registra o acompanhamento.
- [ ] **Ponto funcional docente:** criar sessões/aulas previstas com situação explícita (presente, ausente, justificado ou cancelado), autoria e horário. O dado atual é somente a chamada pedagógica registrada.
- [ ] **Equipe:** ampliar o cadastro para vínculo funcional, lotação histórica, afastamentos e formação de todos os perfis; hoje parte desses campos não existe ou só está no perfil docente.
- [ ] **Fluxo escolar:** guardar histórico de alterações de matrícula e fechamento do ano para reconstruir movimentações por data, sem inferi-las do estado atual.
- [ ] **Documentos oficiais:** validar modelos com a SEMED, configurar numeração, unidade emissora, assinatura, registro de emissão/cancelamento e trilha de auditoria. Ficha e declarações atuais são prévias de conferência/impressão.
- [ ] **Histórico escolar:** importar e conferir períodos anteriores à implantação antes de usar como documento oficial.
- [ ] **Escala e desempenho:** os relatórios com agregações complexas ainda precisam de teste de carga com volume real da rede e paginação/consultas agregadas no banco quando necessário. O limite de exportação é 10.000 linhas por arquivo.
- [ ] **Aceite funcional:** confirmar com a SEMED nomes de campos, filtros e critérios de aprovação dos relatórios 7 a 14; a implementação usa o modelo e as regras atualmente existentes no sistema.

## Correções desta revisão

- [x] Datas devolvidas como valores ISO são exibidas no padrão brasileiro **DD/MM/AAAA** na tabela, resumo e CSV; datas sem valor continuam como “—”.
- [x] Perfis de servidores e status de planos aparecem em português (por exemplo, `TEACHER` → `Professor` e `APPROVED` → `Aprovado`).
- [x] Ficha de matrícula reúne dados pessoais, matrícula, unidade, turma, turno e responsáveis; campos ausentes indicam claramente que não foram cadastrados.
- [x] A ficha individual continua disponível para Direção e Coordenação dentro das unidades vinculadas; o aviso informa que observações privadas podem depender de permissão específica.
- [x] Declarações identificam o aviso como explicação do fluxo preliminar; o texto da declaração só é gerado após selecionar um aluno.
- [x] Educacenso e Sistema Presença identificam campos não cadastrados, como NIS, e permanecem explicitamente preliminares.
- [x] Causa do HTTP 500 de “Alunos em risco e busca ativa” corrigida: a consulta selecionava `Grade.slot`, campo inexistente; a nota usa `examType` no schema atual. O mesmo erro impedia Boletim e Histórico de ler as avaliações.

## Verificação e publicação

- [x] API: build concluído; 23 testes em 5 suítes passaram.
- [x] Frontend: verificação TypeScript concluída; 75 testes passaram; lint dos componentes de relatório passou.
- [x] Carregamento: consultas de filtros e linhas do resumo em paralelo; relatórios do catálogo só carregam após seleção; Notas e Frequência consultam apenas a aba aberta. Filtros e resultados recentes são reutilizados em cache.
- [ ] Aceite funcional em produção: conferir abertura, alternância entre abas e filtros usando o [roteiro de teste](./ROTEIRO-TESTE-16-RELATORIOS.md).
- [x] Atualizar Graphify depois de fechar as mudanças.
- [ ] Publicação em produção: ainda não realizada nesta revisão.
