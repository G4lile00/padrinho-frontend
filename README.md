# Frontend — Gestão de Empréstimos

Vue 3 + Vite 7 + Tailwind v4 + shadcn-vue. **Mobile-first**, todos os textos em
português, pensado para cobrador informal usar no celular. Documentação geral:
[`../README.md`](../README.md).

> **Para agentes de IA**: contratos de API estão em `src/types.ts` — atualize-os
> junto com o backend, nunca depois. Valores são sempre centavos (`*Cents`);
> formatação só via `lib/format`.

## Rodar

```bash
npm install
npm run dev       # Vite dev server
npm run build     # produção → dist/ (o backend serve este build)
```

## Estrutura

```
src/
├── main.ts / App.vue       shell + BottomNav
├── router/index.ts         rotas (login protegido, /emprestimos/:id, etc.)
├── views/                  11 telas:
│   ├── LoginView.vue           entrada (senha) + aviso anti-save de senha
│   ├── RecoveryView.vue        recuperação com as 6 palavras
│   ├── DashboardView.vue       saldo, atrasado, recebidos/mês, próximos
│   ├── LoansView.vue           lista + busca q= + filtro quitados
│   ├── LoanNewView.vue         formulário + simulação ao digitar
│   │                           (juros sobre juros após atraso + capital inicial/composto)
│   ├── LoanDetailView.vue      detalhe: cronograma, pagamentos e o card
│   │                           Dívida (Congelar / Retomar / Abater / Capitalizar)
│   ├── DebtorsView.vue         lista de devedores + totais
│   ├── DebtorNewView.vue       novo devedor
│   ├── DebtorDetailView.vue    devedor + seus empréstimos (badge Congelada)
│   ├── CalendarView.vue        agenda de vencimentos + sincronizar Google/Apple
│   └── SettingsView.vue        trocar senha, regenerar código, notificações, logout
├── components/
│   ├── PaymentDialog.vue       registrar pagamento (moeda + data + nota)
│   ├── RecoveryPhraseCard.vue  exibição única do código de 6 palavras
│   ├── DebtorDialog.vue        editar devedor
│   ├── DebtorPhotoField.vue    foto do devedor (câmera/galeria, comprimida)
│   └── ui/                     primitivas shadcn (button, dialog, select, …)
├── composables/
│   ├── api.ts                  fetch wrapper: token em sessionStorage
│   │                           (H3), Content-Type só com corpo, 401 fora de
│   │                           /api/auth/* → limpa estado e vai para /login (M1)
│   └── auth.ts                 estado do usuário + handlers de sessão
├── lib/
│   ├── format.ts               formatMoney/formatDate + rótulos PT dos enums
│   ├── masks.ts                maskMoney, maskInt, maskDate, parseMoney
│   ├── photo.ts                foto → JPEG base64 comprimido
│   ├── calendar.ts             .ics + link do Google Agenda (eventos de dia inteiro)
│   └── notify.ts               Web Notifications: aviso diário de dívidas em atraso
└── types.ts                    contratos das respostas da API (espelho das rotas)
```

## Convenções

- **Valores**: a API fala em centavos inteiros (`outstandingCents`); a tela
  formata com `formatMoney`. Inputs de moeda usam `maskMoney`/`parseMoney`.
- **Status de cobrança**: `PAGO` | `PARCIAL` | `ATRASADO` | `PENDENTE` |
  `CAPITALIZADA`. Uma cobrança capitalizada continua no cronograma com valor 0
  e o selo “Capitalizada” — ela não some do histórico.
- **Status de empréstimo**: `ATIVO` | `QUITADO` | `CONGELADO` — badge no detalhe
  e na lista do devedor; quando congelada, o seletor manual de status some
  (congelar/retomar têm fluxo próprio).
- **Dialogs** de congelar/retomar/abater explicam a consequência ANTES e mostram
  o resumo numérico DEPOIS (juros removidos, capital carregado, abatido juros×capital).
- **Retomar** usa stepper de 1–60 cobranças (mesmo padrão do "Ajustar prazo").
- Sem estado global pesado: refs locais por tela + `api()`; recarregar dados com
  `await load()` após qualquer mutação.
- Segurança UX: token em `sessionStorage` (morre ao fechar o navegador);
  `autocomplete="new-password"` nos campos de senha (H2).

## Fluxo congelar / retomar / abater (LoanDetailView)

1. Card **Dívida** aparece conforme o status:
   - `ATIVO` → Congelar + Abater
   - `CONGELADO` → Retomar + Abater (com texto "Congelada em dd/mm/aaaa")
2. **Congelar** confirma → `POST /api/loans/:id/congelar` → mostra juros futuros
   removidos, capital sem juros e saldo novo.
3. **Retomar** pede o novo prazo → `POST /api/loans/:id/retomar` → mostra base e
   nº de novas cobranças.
4. **Abater** pede valor + destino (JUROS/CAPITAL) → `POST /api/loans/:id/abater`
   → mostra quanto foi abatido de juros e de capital.
5. **Capitalizar** lista as cobranças em atraso → `POST /api/loans/:id/capitalizar`
   (com `{ idx }` para uma, sem corpo para todas). A cobrança fica no histórico
   com valor 0 e `CAPITALIZADA`; em SAC/PRICE só os juros viram capital, o
   principal vai para as próximas cobranças.

## Sincronização da agenda (CalendarView)

O botão **Sincronizar** abre um diálogo com duas opções:

- **Google Agenda**: link de evento de dia inteiro na próxima segunda-feira, com
  o texto fixo “Divida a receber, olhe o aplicativo de cobranca” e a lista das
  dívidas em atraso na descrição.
- **Apple Agenda (.ics)**: download de um arquivo com **um evento por dívida em
  atraso**, todos de dia inteiro na próxima segunda-feira, cada um com
  `VALARM` às 09:00 da mesma data.

A lógica pura (`nextMonday`, `buildOverdueICS`, `googleCalendarUrl`) está em
`lib/calendar.ts` e é coberta por testes.

## Notificações do navegador (SettingsView + Dashboard)

- **Ajustes → Notificações** pede a permissão da Web Notification API.
- No **Dashboard**, se houver dívidas em atraso e a permissão estiver concedida,
  o app mostra um aviso (título “Dívida a receber”/“N dívidas a receber”).
- O aviso é disparado **no máximo 1× por dia** (`localStorage`), para não
  incomodar. A lógica está em `lib/notify.ts`.

## Testes

`npm test` roda Vitest (node) com **24 testes** em 5 arquivos:

| Arquivo | Cobertura |
|---|---|
| `tests/masks.test.ts` | máscaras de moeda/inteiro/data |
| `tests/photo.test.ts` | compressão e validação da foto |
| `tests/format.test.ts` | `chargeOpenCents`, rótulos `CAPITALIZADA` e `COMPOSTO_APOS_ATRASO` |
| `tests/calendar.test.ts` | próxima segunda, .ics e link do Google Agenda |
| `tests/notify.test.ts` | texto do aviso, 1× por dia, ambiente sem suporte |
