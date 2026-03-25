# Checklist Final - Dashboard, Relatorios e Operacao

## 1. Dashboard geral
- [ ] Exibe KPIs: total adesoes, total CNPJs, total vidas, nao atribuidas, tarefas pendentes.
- [ ] Exibe tempos medios: assumir venda e concluir adesao.
- [ ] Exibe concluidas em dia/semana/mes/ano.
- [ ] Filtro por periodo funcionando (hoje, semana, mes, ano).
- [ ] Filtro por vendedor funcionando.
- [ ] Filtro de escopo `todas` vs `somente minhas` funcionando para perfis aplicaveis.

## 2. Dashboard por vendedor
- [ ] Mostra vendas por vendedor.
- [ ] Mostra CNPJs por vendedor.
- [ ] Mostra vidas por vendedor.
- [ ] Mostra em andamento, concluidas e pendencias.
- [ ] Mostra tempos medios por vendedor.

## 3. Relatorios principais
- [ ] Relatorio de adesoes com paginação.
- [ ] Relatorio por vendedor com indicadores completos.
- [ ] Relatorio de tarefas por responsavel com pendentes, atrasadas e concluidas.
- [ ] Relatorio por origem e por status.
- [ ] Produtividade por periodo (dia, semana, mes, ano).

## 4. Filtros avancados
- [ ] Adesoes: data, vendedor, origem, status, CNPJ, razao social, busca rapida.
- [ ] Tarefas: status, responsavel, data inicial/final, busca rapida, somente atrasadas.
- [ ] Fila nao atribuida: busca rapida, CNPJ, razao social, data inicial/final, paginação.
- [ ] Todos os filtros suportam limpar e aplicar sem regressao.

## 5. Melhorias visuais e operacionais
- [ ] Status com cores em dashboard, consultas, relatorios, fila e detalhes.
- [ ] Botao claro para assumir venda na fila e nas consultas.
- [ ] Botao claro para transferir responsavel na tela de detalhes (Admin).
- [ ] Botao claro para concluir adesao na tela de detalhes (Admin/Operacional).
- [ ] Timeline de historico legivel com acao, data e ator.

## 6. Regras e seguranca
- [ ] Admin visualiza e gerencia tudo.
- [ ] Comercial opera principalmente a propria carteira.
- [ ] Operacional trata adesoes/tarefas sem funcoes administrativas.
- [ ] Leitura apenas consulta.
- [ ] Todas as alteracoes relevantes ficam no historico de auditoria.
- [ ] Origem da adesao permanece separada (`site_publico` vs `iniciada_por_vendedor`).
- [ ] Clareza de papeis mantida: criado por, vendedor e responsavel atual.

## 7. Testes de regressao recomendados
- [ ] Criar adesao publica e confirmar entrada na fila nao atribuida.
- [ ] Assumir adesao por Comercial e validar bloqueio de corrida (409 quando ja assumida).
- [ ] Transferir responsavel por Admin e validar historico.
- [ ] Concluir adesao por Operacional/Admin e validar status final + relatorios.
- [ ] Criar/editar/concluir tarefa e validar indicadores de tarefas por responsavel.
- [ ] Validar logs de auditoria apos cada acao critica.

## 8. Proximos passos sugeridos
1. Exportacao CSV/XLSX dos relatorios de adesoes e tarefas.
2. Metas por vendedor com comparativo entre periodos.
3. Alertas proativos (SLA estourado, fila sem tratativa, tarefas atrasadas).
4. Painel executivo com comparacao mensal e anual.
5. Testes automatizados E2E para fluxos de operacao critica.
