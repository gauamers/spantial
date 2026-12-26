# MONETA

Sistema pessoal de organização financeira com uma experiência de banco digital: Home, Accounts e Planning, além de More para configurações e utilitários. Os 15 centros financeiros reúnem 200 tipos de registo e um livro financeiro universal. A aplicação é local-first: os registos permanecem no armazenamento do navegador e não são enviados para um servidor.

## Executar localmente

O projecto utiliza módulos JavaScript nativos do navegador. Sirva a pasta por HTTP, por exemplo com `python3 -m http.server 4173`, e abra `http://localhost:4173`. Não abra `index.html` através de `file://`, porque os navegadores restringem módulos ES nesse contexto.

## Verificações

- `npm test`: testes unitários e regressões do domínio financeiro.
- `npm run check`: validação sintáctica dos módulos JavaScript.
- `npm run test:e2e`: fluxos de interface em Chromium desktop e móvel.

## Princípios de integridade

- Valores financeiros são guardados como inteiros em centavos.
- Receitas pendentes e previsões não aumentam o saldo confirmado.
- Transferências internas alteram a distribuição entre contas, não o total de receitas ou despesas.
- Pagamentos de cartão não devem reconhecer novamente a compra original.
- Dados inválidos bloqueiam a gravação; a aplicação não os corrige silenciosamente.
- Migrações guardam o conteúdo anterior antes de gravar o novo esquema.
- A aplicação mantém uma cópia de recuperação local e permite exportar backups JSON.
- As previsões são estimativas; não são movimentos confirmados nem garantias.

## Estrutura

- `src/domain`: regras financeiras, livro universal, planeamento, crédito, operações, migração e análise.
- `src/application`: comandos e orquestração de casos de uso.
- `src/infrastructure`: persistência local, validação, migração e backups.
- `src/app`: interface bancária, centros financeiros, registos contextuais, formulários e tutoriais.
- `tests` e `e2e`: testes de domínio, regressão, navegação e fluxos móveis.

## Limitações deliberadas

A aplicação não se liga a bancos, emissores de cartões ou serviços externos. Limites disponíveis, encargos, juros e previsões dependem dos dados introduzidos. Confirme os valores com os documentos oficiais antes de tomar decisões financeiras.
