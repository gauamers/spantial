# Invariantes financeiros do SPANTIAL

Este documento descreve as regras que o código actual deve preservar. Não é uma lista de funcionalidades futuras.

## Livro e saldos

1. Dinheiro é representado por inteiros seguros em centavos. Valores fraccionários não podem ser fonte de verdade financeira.
2. Apenas movimentações com estado `confirmed`, data válida e data não posterior à referência do cálculo alteram saldos.
3. A data padrão de referência é a data do calendário local do dispositivo. Cálculos históricos devem fornecer uma data explícita.
4. Uma receita pendente ou previsão não aumenta a liquidez confirmada.
5. Uma despesa pendente ou cancelada não reduz o saldo confirmado.
6. Uma transferência interna debita uma conta e credita outra pelo mesmo valor; não é receita, despesa nem resultado operacional.
7. Movimentações que não sejam transferências não podem conter conta de destino.
8. O destino de uma transferência deve existir e ser diferente da origem.
9. Valores fora do intervalo de inteiros seguros interrompem o cálculo; nunca devem ser arredondados silenciosamente.

## Cartões e compras

1. Uma compra no cartão é reconhecida uma vez como despesa na conta de crédito.
2. O pagamento da factura é uma transferência para a conta do cartão, não uma segunda despesa.
3. Limite disponível, compras confirmadas, pagamentos e parcelas pendentes são agregados em centavos inteiros.
4. Mês de factura deve ser uma chave de calendário válida no formato `AAAA-MM`.
5. Compra parcelada permanece separada por vencimento e estado; parcelas pendentes não são compras liquidadas.

## Metas e reservas

1. Aporte e resgate são transferências internas entre uma conta de origem/destino e a conta de reserva da meta.
2. O progresso financeiro deriva de transferências confirmadas associadas à meta, não de valores digitados numa área paralela de planeamento.
3. O progresso líquido é igual a aportes confirmados para a conta de reserva menos resgates confirmados dessa conta.
4. Transferências datadas no futuro não aumentam o progresso ou a liquidez presente.
5. Um resgate não pode exceder o progresso líquido nem o saldo confirmado disponível na conta de reserva.
6. Desactivar uma meta impede novos aportes, mas não elimina o direito de recuperar fundos já acumulados.

## Persistência e compatibilidade

1. O esquema canónico actual é V4. Migrações preservam uma cópia do conteúdo de origem antes de substituir o estado.
2. Dados inválidos não são corrigidos nem descartados silenciosamente.
3. Cada colecção operacional mantém a compatibilidade com registos legados sem identificador, mas identificadores presentes têm de ser strings não vazias e únicos dentro da colecção.
4. O estado continua local-first: dados são armazenados no navegador e o utilizador deve exportar backups para cópias externas.
5. Um erro de gravação não deve ser apresentado como sucesso; a última versão persistida deve ser preservada.

## Limitações confirmadas

- A configuração `retentionEnabled` / `retentionMonths: 36` existe, mas um processo de arquivo/expurgo de 36 meses ainda não foi implementado e validado. Não assumir que a retenção está operacional.
- A validação estrutural cobre as colecções, identificadores e regras canónicas principais; não constitui ainda um esquema semântico completo para os 200 formulários ou todas as relações entre áreas.
- A compatibilidade de navegador testada automaticamente continua centrada em Chromium. Firefox, WebKit e auditoria automatizada completa de leitores de ecrã não foram validados nesta tranche.

## Verificação

Os testes unitários/regressão executados no commit `315b6e095026d8bdc8d9d7ebf35e1b592a9a9896` concluíram com 135 aprovados e zero falhas. Foram acrescentados dois testes adicionais de integridade estrutural no commit posterior; a execução desse HEAD ainda precisa ser confirmada. Os testes E2E do fluxo de resgate estão adicionados, mas não devem ser considerados aprovados até o workflow Playwright terminar com sucesso.
