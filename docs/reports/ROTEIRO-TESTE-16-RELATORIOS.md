# Roteiro de aceite — 16 relatórios

**Tela:** `Relatórios` (`/reports`)
**Escopo:** catálogo dos 16 relatórios, filtros, paginação, exportação/impressão, permissões e carregamento.

## Perfis e alcance esperado

| Perfil | Relatórios disponíveis | Escopo que deve aparecer |
| --- | --- | --- |
| Super Admin Global | 1–16 | Selecione o município; depois, opcionalmente, a escola/anexo. |
| Super Admin | 1–16 | Selecione o município; depois, opcionalmente, a escola/anexo. |
| Secretaria municipal (`INSTITUTION_ADMIN`) | 1–16 | Toda a rede do município; pode filtrar uma escola/anexo. |
| Diretor | 1–16 | Somente a(s) unidade(s) vinculada(s) ao diretor. |
| Coordenador | 1–8, 10 e 12 | Somente a(s) unidade(s) vinculada(s) ao coordenador. Não deve ver relatórios documentais restritos à direção/Secretaria. |
| Professor | 7, 8, 10 e 12 | Somente turmas, disciplinas, alunos e registros ligados às aulas do próprio professor. |

Alunos e responsáveis não têm acesso ao menu de relatórios.

## Verificações gerais

- [ ] Entrar em Relatórios e confirmar que os filtros carregam dentro do município/unidades permitidos ao perfil.
- [ ] Como Super Admin, escolher um município e depois uma escola/anexo; confirmar que os totais e linhas mudam conforme o escopo.
- [ ] Como Secretaria, consultar a rede inteira e depois selecionar uma unidade; confirmar que nenhum registro de outro município aparece.
- [ ] Como Diretor e Coordenador, conferir que filtros e resultados ficam limitados às unidades vinculadas à conta.
- [ ] Como Professor, confirmar que turmas, alunos, notas, frequência e diário são somente os próprios vínculos.
- [ ] Trocar entre “Notas e boletim” e “Frequência”: cada aba deve carregar seus dados quando aberta. A primeira abertura não deve buscar as duas tabelas em paralelo.
- [ ] Na entrada, confirmar que o catálogo não abre um relatório automaticamente. Selecionar um tipo deve iniciar a consulta; sem seleção, a tabela não deve fazer requisição.
- [ ] Usar “Atualizar” e confirmar que os dados da aba ativa são buscados novamente.
- [ ] Abrir a tela, mudar de menu e voltar em até 30 segundos: resultados recentes devem reaparecer do cache; filtros devem ser reaproveitados por até 5 minutos.
- [ ] Em uma consulta com mais de 50 registros, avançar e voltar páginas; trocar um filtro deve retornar à primeira página. Conferir o total de registros.
- [ ] Exportar CSV e imprimir. O arquivo deve respeitar município, unidade, turma, disciplina, período e aluno filtrados. Exportações acima de 10.000 linhas devem exibir o aviso de limite.

## Teste dos relatórios

Escolha o perfil indicado na tabela acima, acesse o catálogo dentro da página de Relatórios e selecione o relatório. Selecione os filtros necessários e confira os dados com a tela de origem correspondente. Para impressão, use a prévia do navegador; para CSV, abra o arquivo e confira cabeçalhos e linhas.

| # | Relatório | Perfil recomendado | Ação e resultado esperado |
| --- | --- | --- | --- |
| 1 | Painel da rede, escola e turma | Secretaria; Super Admin para comparar municípios | Conferir alunos, professores, turmas, equipe, disciplinas, vagas e ocupação cadastradas. Filtrar uma unidade e comparar os quantitativos. |
| 2 | Matrículas e alunos | Secretaria ou Diretor | Escolher ano/turma; conferir aluno, matrícula, situação, unidade e vínculo. Paginar quando houver mais de 50 linhas. |
| 3 | Servidores e equipe | Secretaria ou Diretor | Filtrar unidade e professor; conferir perfil, atividade, formação/especialidade cadastrada, turmas, disciplinas e chamadas registradas. Chamada registrada não significa ponto ou presença funcional. |
| 4 | Fluxo escolar | Secretaria ou Diretor | Conferir os totais de matrículas nas situações disponíveis: cursando, aprovado, reprovado, transferido e abandono. |
| 5 | Alunos em risco e busca ativa | Coordenação ou Secretaria | Escolher período/turma/aluno; conferir alertas de média e frequência comparando com os limites acadêmicos da instituição. O alerta não altera nota ou situação. Confirmar que o relatório abre sem erro 500. |
| 6 | Pendências do diário | Coordenação ou Secretaria | Escolher turma, disciplina e período; conferir conteúdos, chamadas, avaliações e planos encontrados. Ausência de chamada não deve ser tratada como falta funcional do professor. |
| 7 | Diário de classe | Professor; ou Coordenação | Conferir conteúdo ministrado, planos e chamadas por data/turma/disciplina. O relatório ainda não compara aulas previstas/realizadas, cancelamentos ou fechamento/assinatura; chamada registrada não comprova presença funcional. |
| 8 | Ficha individual do aluno | Professor; ou Secretaria | Selecionar um aluno autorizado; conferir cadastro, matrícula, notas publicadas, frequência e observações permitidas ao perfil. |
| 9 | Ficha de matrícula | Secretaria ou Diretor | Selecionar aluno e unidade; conferir dados cadastrais e vínculo, depois usar imprimir. É uma prévia para conferência. |
| 10 | Lista de frequência | Professor; ou Coordenação | Escolher turma, disciplina e intervalo; conferir uma linha por aluno com aulas registradas, presenças, ausências, atrasos, justificadas e taxa. Alunos sem lançamento devem aparecer com zero; Professor deve ver apenas seus vínculos. |
| 11 | Declarações | Secretaria ou Diretor | Selecionar aluno e testar Matrícula, Frequência e Transferência. A opção Transferência requer vínculo registrado como transferido; conferir o texto antes de imprimir. |
| 12 | Boletim escolar | Professor; ou Secretaria | Selecionar aluno e período; comparar VA1–VA4 e média ponderada com Notas. Conferir segunda chamada junto da VA substituída, além de recuperação e final em campos separados. Campos sem lançamento devem aparecer vazios/“—”, não inventados. |
| 13 | Ata de resultados finais | Secretaria ou Diretor | Selecionar ano/turma; conferir situação do vínculo e resultado final em colunas distintas. “Matriculado” deve significar fechamento pendente; aprovação/reprovação só aparecem após fechamento. |
| 14 | Histórico escolar | Secretaria ou Diretor | Selecionar aluno; conferir matrículas e resultados publicados disponíveis em cada ano, incluindo a substituição da VA pela segunda chamada. Registros anteriores à implantação só aparecem se foram importados. |
| 15 | Base de conferência Educacenso | Secretaria ou Diretor | Selecionar ano letivo e exportar. Campos ausentes devem estar indicados como não cadastrados e o arquivo deve estar identificado “PRELIMINAR”; não enviar o CSV como arquivo oficial do INEP. |
| 16 | Frequência — Sistema Presença | Secretaria ou Diretor | Selecionar ano, período ou intervalo e exportar. Conferir totais por aluno/turma, indicação explícita quando NIS/vínculo de benefício não existe e identificação “PRELIMINAR”; não usar como prestação oficial de benefícios. |

## Dados necessários para um aceite completo

Use contas de teste já vinculadas a um município com pelo menos uma unidade, uma turma ativa, um aluno matriculado, um professor atribuído, notas e chamadas registradas. Para testar todos os caminhos sem criar dados em produção, também é necessário haver:

- mais de 50 matrículas/linhas em pelo menos um relatório, para exercitar a paginação;
- um aluno com nota e frequência abaixo dos limites configurados, para validar o relatório de risco;
- um aluno com matrícula transferida, para testar a declaração de transferência;
- registros de segunda chamada, recuperação e resultado final, para conferir o boletim;
- vínculos de mais de um município/unidade, para comprovar a separação de escopo dos perfis de gestão.

Se algum desses dados não existir no ambiente de teste, marque aquele cenário como **não exercitado por falta de dado**, sem alterar cadastros reais. Se for necessário criar ou editar dados, use apenas contas/entidades de teste e restaure/exclua somente os dados criados para o teste.

## Registro de falha

Para cada problema, anote: **perfil e e-mail de teste**, **município/unidade**, **número/nome do relatório**, **filtros selecionados**, **ação realizada**, **resultado esperado**, **resultado obtido**, **horário aproximado** e, se houver, **mensagem/print do erro**. Isso permite separar falha de código, permissão, filtro e ausência de dados.
