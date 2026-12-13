<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Minus, Plus, Snowflake, Play, HandCoins, ArrowUpCircle } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import PaymentDialog from '@/components/PaymentDialog.vue';
import { api } from '@/composables/api';
import { maskInt, maskMoney, parseMoney } from '@/lib/masks';
import {
  formatMoney,
  formatDate,
  PERIODICITY_LABEL,
  PERIOD_WORD,
  INTEREST_KIND_LABEL,
  REPAYMENT_KIND_LABEL,
  CHARGE_STATUS_LABEL,
  chargeOpenCents,
} from '@/lib/format';
import type { LoanDetail } from '@/types';

const route = useRoute();
const router = useRouter();

const loan = ref<LoanDetail | null>(null);
const error = ref('');
const payOpen = ref(false);
const busy = ref(false);

const loanId = Number(route.params.id);

// ---- ajustar o prazo (nº de cobranças) ----
const MAX_INSTALLMENTS = 60;
const novoPrazo = ref('');
const prazoBusy = ref(false);
const prazoError = ref('');
const prazoSaved = ref(false);

function startPrazo() {
  prazoError.value = '';
  prazoSaved.value = false;
  if (Number(novoPrazo.value) === loan.value?.installments) {
    novoPrazo.value = String(loan.value?.installments ?? '');
  }
}

function bumpPrazo(delta: number) {
  const base = Number(novoPrazo.value) || loan.value?.installments || 1;
  novoPrazo.value = String(Math.min(MAX_INSTALLMENTS, Math.max(1, base + delta)));
  prazoError.value = '';
  prazoSaved.value = false;
}

const prazoChanged = computed(() => {
  const n = Number(novoPrazo.value);
  return Number.isInteger(n) && n >= 1 && n <= MAX_INSTALLMENTS && n !== loan.value?.installments;
});

async function salvarPrazo() {
  prazoError.value = '';
  prazoSaved.value = false;
  const n = Number(novoPrazo.value);
  if (!Number.isInteger(n) || n < 1 || n > MAX_INSTALLMENTS) {
    prazoError.value = `Informe um número de 1 a ${MAX_INSTALLMENTS}`;
    return;
  }
  if (n === loan.value?.installments) return;
  prazoBusy.value = true;
  try {
    await api(`/api/loans/${loanId}/prazo`, { method: 'PUT', body: { installments: n } });
    await load();
    prazoSaved.value = true;
  } catch (e: any) {
    prazoError.value = e.message;
  } finally {
    prazoBusy.value = false;
  }
}

async function load() {
  try {
    loan.value = await api<LoanDetail>(`/api/loans/${loanId}`);
    if (!novoPrazo.value) novoPrazo.value = String(loan.value.installments);
  } catch (e: any) {
    error.value = e.message;
  }
}

onMounted(load);

const suggestedAmount = computed(() => {
  const next = loan.value?.schedule.find(
    (c) => c.totalCents - c.paidCents > 0 && c.status === 'ATRASADO'
  );
  return next ? next.totalCents - next.paidCents : 0;
});

const statusModel = computed({
  get: () => loan.value?.status ?? 'ATIVO',
  set: async (v: any) => {
    await api(`/api/loans/${loanId}/status`, { method: 'PUT', body: { status: v } });
    await load();
  },
});

const podeCongelar = computed(
  () => loan.value?.status === 'ATIVO' && !loan.value.totals.paidOff
);
const podeAbater = computed(
  () =>
    (loan.value?.status === 'ATIVO' || loan.value?.status === 'CONGELADO') &&
    !!loan.value &&
    loan.value.totals.outstandingCents > 0
);

async function deletePayment(id: number) {
  if (!confirm('Excluir este pagamento?')) return;
  await api(`/api/payments/${id}`, { method: 'DELETE' });
  await load();
}

async function deleteLoan() {
  if (!confirm('Excluir este empréstimo e todos os pagamentos dele?')) return;
  busy.value = true;
  try {
    await api(`/api/loans/${loanId}`, { method: 'DELETE' });
    router.push('/emprestimos');
  } finally {
    busy.value = false;
  }
}

// ---- congelar / retomar / abater ----
const freezeOpen = ref(false);
const freezeBusy = ref(false);
const freezeError = ref('');
const freezeResult = ref<null | {
  frozenAt: string;
  interestDroppedCents: number;
  capitalCarriedCents: number;
  outstandingCents: number;
}>(null);

async function congelar() {
  freezeError.value = '';
  freezeBusy.value = true;
  try {
    freezeResult.value = await api(`/api/loans/${loanId}/congelar`, { method: 'POST' });
    await load();
  } catch (e: any) {
    freezeError.value = e.message;
  } finally {
    freezeBusy.value = false;
  }
}

const resumeOpen = ref(false);
const resumePrazo = ref('6');
const resumeBusy = ref(false);
const resumeError = ref('');
const resumeResult = ref<null | { baseCents: number; newCharges: number }>(null);

function bumpResume(delta: number) {
  const base = Number(resumePrazo.value) || 6;
  resumePrazo.value = String(Math.min(MAX_INSTALLMENTS, Math.max(1, base + delta)));
}

async function retomar() {
  resumeError.value = '';
  const n = Number(resumePrazo.value);
  if (!Number.isInteger(n) || n < 1 || n > MAX_INSTALLMENTS) {
    resumeError.value = `Informe um número de 1 a ${MAX_INSTALLMENTS}`;
    return;
  }
  resumeBusy.value = true;
  try {
    resumeResult.value = await api(`/api/loans/${loanId}/retomar`, {
      method: 'POST',
      body: { installments: n },
    });
    await load();
  } catch (e: any) {
    resumeError.value = e.message;
  } finally {
    resumeBusy.value = false;
  }
}

const abateOpen = ref(false);
const abateAmount = ref('');
const abateTarget = ref<'JUROS' | 'CAPITAL'>('JUROS');
const abateBusy = ref(false);
const abateError = ref('');
const abateResult = ref<null | { interestAbatedCents: number; principalAbatedCents: number }>(null);

async function abater() {
  abateError.value = '';
  const valor = parseMoney(abateAmount.value);
  if (valor === null || valor <= 0) {
    abateError.value = 'Informe o valor a abater';
    return;
  }
  abateBusy.value = true;
  try {
    abateResult.value = await api(`/api/loans/${loanId}/abater`, {
      method: 'POST',
      body: { amount: valor, target: abateTarget.value },
    });
    await load();
  } catch (e: any) {
    abateError.value = e.message;
  } finally {
    abateBusy.value = false;
  }
}

// ---- capitalizar: dívida em atraso vira capital do empréstimo ----
const capitalizeOpen = ref(false);
const capitalizeBusy = ref(false);
const capitalizeError = ref('');
const capitalizeResult = ref<null | {
  capitalizedCents: number;
  principalCarriedCents: number;
  capitalCompoundCents: number;
  zeradas: number[];
}>(null);

const overdueCharges = computed(
  () =>
    loan.value?.schedule.filter(
      (c) => c.status === 'ATRASADO' && !c.capitalized && c.totalCents - c.paidCents > 0
    ) ?? []
);

const podeCapitalizar = computed(
  () => loan.value?.status === 'ATIVO' && overdueCharges.value.length > 0
);

async function capitalizar(idx?: number) {
  capitalizeError.value = '';
  capitalizeBusy.value = true;
  try {
    capitalizeResult.value = await api(`/api/loans/${loanId}/capitalizar`, {
      method: 'POST',
      body: idx === undefined ? {} : { idx },
    });
    await load();
  } catch (e: any) {
    capitalizeError.value = e.message;
  } finally {
    capitalizeBusy.value = false;
  }
}
</script>

<template>
  <div class="px-4 pt-6">
    <header class="mb-4 flex items-center gap-2">
      <Button variant="ghost" size="icon" @click="$router.back()">
        <span class="text-lg">&larr;</span>
      </Button>
      <h1 class="truncate text-xl font-bold tracking-tight">
        {{ loan?.debtorName ?? 'Empréstimo' }}
      </h1>
      <Badge v-if="loan" variant="secondary" class="shrink-0 font-mono text-[10px]">
        {{ loan.label }}
      </Badge>
    </header>

    <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
    <Skeleton v-if="!loan && !error" class="h-64 w-full" />

    <template v-if="loan">
      <!-- Resumo: quanto empresta, prazo, juros e total -->
      <Card class="mb-4 border-primary/40 bg-primary/5">
        <CardContent class="space-y-1.5 p-4 text-sm">
          <p class="mb-1 font-semibold">Resumo</p>
          <div class="flex justify-between">
            <span class="text-muted-foreground">Capital inicial</span>
            <span class="font-semibold tabular-nums">{{ formatMoney(loan.resumo.principalCents) }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-muted-foreground">Capital composto (cifrado)</span>
            <span class="font-semibold tabular-nums">{{ formatMoney(loan.capitalCompoundCents ?? 0) }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-muted-foreground">Prazo</span>
            <span class="font-medium">
              {{ loan.resumo.installments }} × {{ PERIOD_WORD[loan.resumo.periodicity] }}
              <template v-if="loan.resumo.lastDueDate">(até {{ formatDate(loan.resumo.lastDueDate) }})</template>
            </span>
          </div>
          <div class="flex justify-between">
            <span class="text-muted-foreground">Juros a receber</span>
            <span class="font-semibold tabular-nums text-primary">{{ formatMoney(loan.resumo.totalInterestCents) }}</span>
          </div>
          <div class="flex justify-between border-t pt-1.5">
            <span class="font-medium">Total (valor + juros)</span>
            <span class="font-bold tabular-nums">{{ formatMoney(loan.resumo.totalCents) }}</span>
          </div>
        </CardContent>
      </Card>

      <Card class="mb-4">
        <CardContent class="p-4">
          <p v-if="loan.description" class="mb-2 text-sm text-muted-foreground">
            {{ loan.description }}
          </p>
          <div class="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <div>
              <p class="text-xs text-muted-foreground">Juros {{ PERIODICITY_LABEL[loan.periodicity] }}</p>
              <p class="font-semibold tabular-nums">
                {{ loan.ratePercent.toLocaleString('pt-BR') }}%
                <span class="text-xs font-normal text-muted-foreground">
                  (~{{ formatMoney(loan.resumo.perPeriodInterestCents) }})
                </span>
              </p>
            </div>
            <div>
              <p class="text-xs text-muted-foreground">Início</p>
              <p class="font-medium">{{ formatDate(loan.startDate) }}</p>
            </div>
            <div class="col-span-2">
              <p class="text-xs text-muted-foreground">Como você recebe</p>
              <p class="font-medium">
                {{ REPAYMENT_KIND_LABEL[loan.repaymentKind] }}
                <span class="block text-xs font-normal text-muted-foreground">
                  {{ INTEREST_KIND_LABEL[loan.interestKind] }}
                  <template v-if="loan.interestKind === 'COMPOSTO_APOS_CARENCIA'">
                    — juros sobre juros só depois de {{ loan.gracePeriods }} cobrança(s)
                  </template>
                  <template v-if="loan.interestKind === 'COMPOSTO_APOS_ATRASO'">
                    — juros sobre juros depois de {{ loan.delayCount }}
                    {{ PERIOD_WORD[loan.delayUnit ?? 'MENSAL'] }}(s) de atraso
                  </template>
                </span>
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <!-- Ajustar prazo (indisponível quando congelada ou agenda já alterada) -->
      <Card v-if="loan.status !== 'CONGELADO'" class="mb-4">
        <CardContent class="p-4">
          <div class="mb-2 flex items-center justify-between">
            <p class="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Ajustar prazo
            </p>
            <span class="text-xs text-muted-foreground">até {{ MAX_INSTALLMENTS }} cobranças</span>
          </div>
          <div class="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              aria-label="Diminuir prazo"
              @click="bumpPrazo(-1)"
            >
              <Minus class="size-4" />
            </Button>
            <Input
              v-model="novoPrazo"
              inputmode="numeric"
              class="w-20 text-center text-base font-semibold tabular-nums"
              @focus="startPrazo"
              @input="novoPrazo = maskInt(novoPrazo, 2)"
            />
            <Button
              variant="outline"
              size="icon"
              aria-label="Aumentar prazo"
              @click="bumpPrazo(1)"
            >
              <Plus class="size-4" />
            </Button>
            <Button
              class="ml-auto"
              size="sm"
              :disabled="prazoBusy || !prazoChanged"
              @click="salvarPrazo"
            >
              {{ prazoBusy ? 'Salvando...' : 'Salvar prazo' }}
            </Button>
          </div>
          <p v-if="prazoSaved" class="mt-2 text-xs font-medium text-success">Prazo atualizado!</p>
          <p v-if="prazoError" class="mt-2 text-xs text-destructive">{{ prazoError }}</p>
          <p class="mt-2 text-xs text-muted-foreground">
            Muda quantas vezes você cobra (ou quantas parcelas). As datas do cronograma abaixo se ajustam na hora.
          </p>
        </CardContent>
      </Card>

      <div class="mb-4 grid grid-cols-3 gap-2">
        <Card class="border-destructive/40" v-if="loan.totals.overdueCents > 0">
          <CardContent class="p-3 text-center">
            <p class="text-[11px] text-muted-foreground">Atrasado</p>
            <p class="text-sm font-bold tabular-nums text-destructive">
              {{ formatMoney(loan.totals.overdueCents) }}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent class="p-3 text-center">
            <p class="text-[11px] text-muted-foreground">Saldo</p>
            <p class="text-sm font-bold tabular-nums">
              {{ formatMoney(loan.totals.outstandingCents) }}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent class="p-3 text-center">
            <p class="text-[11px] text-muted-foreground">Pago</p>
            <p class="text-sm font-bold tabular-nums text-success">
              {{ formatMoney(loan.totals.totalPaidCents) }}
            </p>
          </CardContent>
        </Card>
      </div>

      <div class="mb-4 flex gap-2">
        <Button
          class="flex-1"
          :disabled="loan.totals.paidOff"
          @click="payOpen = true"
        >
          Registrar pagamento
        </Button>
        <Button variant="outline" :disabled="busy" @click="deleteLoan">Excluir</Button>
      </div>

      <!-- Congelar / Retomar / Abater / Capitalizar -->
      <Card class="mb-4" v-if="podeCongelar || loan.status === 'CONGELADO' || podeAbater || podeCapitalizar">
        <CardContent class="p-4">
          <p class="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Dívida</p>
          <div class="flex flex-wrap gap-2">
            <Button
              v-if="podeCongelar"
              variant="outline"
              class="flex-1"
              @click="freezeOpen = true"
            >
              <Snowflake class="size-4" /> Congelar
            </Button>
            <Button
              v-if="loan.status === 'CONGELADO'"
              class="flex-1"
              @click="resumeOpen = true"
            >
              <Play class="size-4" /> Retomar
            </Button>
            <Button
              v-if="podeAbater"
              variant="outline"
              class="flex-1"
              @click="abateOpen = true"
            >
              <HandCoins class="size-4" /> Abater
            </Button>
            <Button
              v-if="podeCapitalizar"
              variant="outline"
              class="flex-1"
              @click="capitalizeOpen = true"
            >
              <ArrowUpCircle class="size-4" /> Capitalizar
            </Button>
          </div>
          <p class="mt-2 text-xs text-muted-foreground">
            <template v-if="loan.status === 'CONGELADO'">
              Congelada em {{ formatDate(loan.frozenAt) }}: os juros pararam. Retome para escolher um novo prazo.
            </template>
            <template v-else-if="podeCapitalizar">
              Capitalizar transforma a dívida em atraso em capital do empréstimo: a cobrança fica no histórico com
              valor 0 e marcada como capitalizada. Em SAC/PRICE só os juros viram capital; o principal vai para as
              próximas cobranças.
            </template>
            <template v-else>Opções para reorganizar a dívida com o cliente.</template>
          </p>
        </CardContent>
      </Card>

      <Card class="mb-4">
        <CardContent class="flex items-center justify-between p-4">
          <div>
            <p class="text-xs text-muted-foreground">Situação</p>
            <Badge
              :variant="
                loan.status === 'ATIVO' ? 'default' : loan.status === 'CONGELADO' ? 'outline' : 'secondary'
              "
            >
              {{ loan.status === 'ATIVO' ? 'Ativo' : loan.status === 'CONGELADO' ? 'Congelada' : 'Quitado' }}
            </Badge>
          </div>
          <Select
            v-if="loan.status !== 'CONGELADO'"
            :model-value="statusModel"
            @update:model-value="statusModel = $event"
          >
            <SelectTrigger class="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ATIVO">Marcar ativo</SelectItem>
              <SelectItem value="QUITADO">Marcar quitado</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card class="mb-4">
        <CardHeader class="pb-2">
          <CardTitle class="text-sm font-medium text-muted-foreground">Cronograma</CardTitle>
        </CardHeader>
        <CardContent class="p-3 pt-0">
          <div class="space-y-1.5">
            <div
              v-for="c in loan.schedule"
              :key="c.index"
              class="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
              :class="c.capitalized ? 'border-dashed bg-muted/30' : ''"
            >
              <div class="min-w-0">
                <p class="font-medium">
                  {{
                    c.totalCents === 0 && !c.capitalized
                      ? `#${c.index} (sem cobrança)`
                      : `#${c.index} · ${formatDate(c.dueDate)}`
                  }}
                </p>
                <p class="text-xs text-muted-foreground tabular-nums">
                  <template v-if="c.capitalized">
                    Capitalizada em {{ formatDate(c.capitalizedAt ?? '') }} ·
                    {{ formatMoney(c.capitalizedCents ?? 0) }} virou capital
                    <template v-if="c.paidCents > 0"> · já pago {{ formatMoney(c.paidCents) }}</template>
                  </template>
                  <template v-else-if="c.totalCents > 0">
                    juros {{ formatMoney(c.interestCents) }}
                    <template v-if="c.principalCents > 0">
                      + capital {{ formatMoney(c.principalCents) }}
                    </template>
                  </template>
                  <template v-else>nada para receber nessa data</template>
                </p>
              </div>
              <div class="ml-2 flex flex-col items-end gap-0.5">
                <p class="font-semibold tabular-nums">
                  {{ c.capitalized ? formatMoney(0) : c.totalCents > 0 ? formatMoney(chargeOpenCents(c)) : '—' }}
                </p>
                <Badge
                  v-if="c.capitalized || c.totalCents > 0"
                  :variant="
                    c.status === 'CAPITALIZADA'
                      ? 'secondary'
                      : c.status === 'PAGO'
                        ? 'secondary'
                        : c.status === 'ATRASADO'
                          ? 'destructive'
                          : 'outline'
                  "
                  class="text-[10px]"
                >
                  {{ CHARGE_STATUS_LABEL[c.status] }}
                </Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card class="mb-4">
        <CardHeader class="pb-2">
          <CardTitle class="text-sm font-medium text-muted-foreground">
            Pagamentos ({{ loan.payments.length }})
          </CardTitle>
        </CardHeader>
        <CardContent class="p-3 pt-0">
          <p v-if="loan.payments.length === 0" class="py-3 text-center text-sm text-muted-foreground">
            Nenhum pagamento registrado.
          </p>
          <div v-else class="space-y-1.5">
            <div
              v-for="p in loan.payments"
              :key="p.id"
              class="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
            >
              <div>
                <p class="font-medium tabular-nums">{{ formatMoney(p.amountCents) }}</p>
                <p class="text-xs text-muted-foreground">
                  {{ formatDate(p.paidAt) }}
                  <template v-if="p.note"> · {{ p.note }}</template>
                </p>
              </div>
              <Button variant="ghost" size="sm" class="text-destructive" @click="deletePayment(p.id)">
                excluir
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <PaymentDialog v-model:open="payOpen" :loan-id="loanId" :suggested-amount-cents="suggestedAmount" @saved="load" />

      <!-- CONGELAR -->
      <Dialog v-model:open="freezeOpen">
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Congelar esta dívida?</DialogTitle>
            <DialogDescription>
              Os juros param de rodar hoje: o que já venceu fica salvo como está, os juros das cobranças futuras
              desaparecem e o capital que falta volta como cobrança sem juros no vencimento final.
            </DialogDescription>
          </DialogHeader>
          <p v-if="freezeError" class="text-sm text-destructive">{{ freezeError }}</p>
          <div v-if="freezeResult" class="rounded-md border bg-muted/40 p-3 text-sm">
            <p class="mb-1 font-medium">Dívida congelada!</p>
            <p>Juros futuros removidos: <b class="tabular-nums">{{ formatMoney(freezeResult.interestDroppedCents) }}</b></p>
            <p>Capital sem juros a receber: <b class="tabular-nums">{{ formatMoney(freezeResult.capitalCarriedCents) }}</b></p>
            <p>Saldo agora: <b class="tabular-nums">{{ formatMoney(freezeResult.outstandingCents) }}</b></p>
          </div>
          <DialogFooter>
            <Button variant="outline" @click="freezeOpen = false">{{ freezeResult ? 'Fechar' : 'Cancelar' }}</Button>
            <Button v-if="!freezeResult" :disabled="freezeBusy" @click="congelar">
              {{ freezeBusy ? 'Congelando...' : 'Congelar' }}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <!-- RETOMAR -->
      <Dialog v-model:open="resumeOpen">
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Retomar dívida</DialogTitle>
            <DialogDescription>
              O capital em aberto ({{ formatMoney(loan?.totals.outstandingCents ?? 0) }}) volta a gerar juros com a
              mesma taxa. Escolha em quantas cobranças isso será pago — os juros já gerados continuam como estão.
            </DialogDescription>
          </DialogHeader>
          <div class="flex items-center gap-2">
            <Button variant="outline" size="icon" aria-label="Diminuir" @click="bumpResume(-1)">
              <Minus class="size-4" />
            </Button>
            <Input
              v-model="resumePrazo"
              inputmode="numeric"
              class="w-20 text-center text-base font-semibold tabular-nums"
              @input="resumePrazo = maskInt(resumePrazo, 2)"
            />
            <Button variant="outline" size="icon" aria-label="Aumentar" @click="bumpResume(1)">
              <Plus class="size-4" />
            </Button>
            <span class="text-sm text-muted-foreground">cobranças</span>
          </div>
          <p v-if="resumeError" class="text-sm text-destructive">{{ resumeError }}</p>
          <div v-if="resumeResult" class="rounded-md border bg-muted/40 p-3 text-sm">
            <p class="mb-1 font-medium">Dívida retomada!</p>
            <p>Capital de base: <b class="tabular-nums">{{ formatMoney(resumeResult.baseCents) }}</b></p>
            <p>Novas cobranças: <b class="tabular-nums">{{ resumeResult.newCharges }}</b></p>
          </div>
          <DialogFooter>
            <Button variant="outline" @click="resumeOpen = false">{{ resumeResult ? 'Fechar' : 'Cancelar' }}</Button>
            <Button v-if="!resumeResult" :disabled="resumeBusy" @click="retomar">
              {{ resumeBusy ? 'Retomando...' : 'Retomar' }}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <!-- ABATER -->
      <Dialog v-model:open="abateOpen">
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Abater dívida</DialogTitle>
            <DialogDescription>
              Desconte parte do saldo de {{ formatMoney(loan?.totals.outstandingCents ?? 0) }}:
              reduzindo os juros que faltam cobrar ou só o capital a devolver (os juros ficam intocados).
            </DialogDescription>
          </DialogHeader>
          <div class="space-y-3">
            <div class="space-y-1">
              <Label for="abate-valor">Valor a abater</Label>
              <Input
                id="abate-valor"
                v-model="abateAmount"
                inputmode="decimal"
                placeholder="0,00"
                @input="abateAmount = maskMoney(abateAmount)"
              />
            </div>
            <div class="space-y-1">
              <Label>Abater em</Label>
              <Select v-model="abateTarget">
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="JUROS">Juros — reduz os próximos juros</SelectItem>
                  <SelectItem value="CAPITAL">Capital — só o que ele tem que devolver</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <p v-if="abateError" class="text-sm text-destructive">{{ abateError }}</p>
          <div v-if="abateResult" class="rounded-md border bg-muted/40 p-3 text-sm">
            <p class="mb-1 font-medium">Valor abatido!</p>
            <p>Juros abatidos: <b class="tabular-nums">{{ formatMoney(abateResult.interestAbatedCents) }}</b></p>
            <p>Capital abatido: <b class="tabular-nums">{{ formatMoney(abateResult.principalAbatedCents) }}</b></p>
          </div>
          <DialogFooter>
            <Button variant="outline" @click="abateOpen = false">{{ abateResult ? 'Fechar' : 'Cancelar' }}</Button>
            <Button v-if="!abateResult" :disabled="abateBusy" @click="abater">
              {{ abateBusy ? 'Abatendo...' : 'Abater' }}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <!-- CAPITALIZAR -->
      <Dialog v-model:open="capitalizeOpen">
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Capitalizar dívida em atraso</DialogTitle>
            <DialogDescription>
              A cobrança escolhida não some do histórico: ela fica com valor 0 e marcada como
              <b>capitalizada</b>. O valor vai para o capital do empréstimo e os juros futuros são
              recalculados. Em SAC e PRICE só os juros viram capital; o principal vai para as
              próximas cobranças.
            </DialogDescription>
          </DialogHeader>

          <p v-if="capitalizeError" class="text-sm text-destructive">{{ capitalizeError }}</p>

          <div v-if="!capitalizeResult" class="space-y-2">
            <div
              v-for="c in overdueCharges"
              :key="c.index"
              class="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm"
            >
              <div>
                <p class="font-medium">#{{ c.index }} · {{ formatDate(c.dueDate) }}</p>
                <p class="text-xs text-muted-foreground tabular-nums">
                  em aberto {{ formatMoney(chargeOpenCents(c)) }}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                :disabled="capitalizeBusy"
                @click="capitalizar(c.index)"
              >
                Transformar em capital
              </Button>
            </div>
            <Button
              v-if="overdueCharges.length > 1"
              class="w-full"
              :disabled="capitalizeBusy"
              @click="capitalizar()"
            >
              {{ capitalizeBusy ? 'Capitalizando...' : 'Capitalizar todas as atrasadas' }}
            </Button>
          </div>

          <div v-else class="rounded-md border bg-muted/40 p-3 text-sm">
            <p class="mb-1 font-medium">Dívida capitalizada!</p>
            <p>Juros que viraram capital: <b class="tabular-nums">{{ formatMoney(capitalizeResult.capitalizedCents) }}</b></p>
            <p v-if="capitalizeResult.principalCarriedCents > 0">
              Capital levado para as próximas cobranças:
              <b class="tabular-nums">{{ formatMoney(capitalizeResult.principalCarriedCents) }}</b>
            </p>
            <p>Capital composto do empréstimo: <b class="tabular-nums">{{ formatMoney(capitalizeResult.capitalCompoundCents) }}</b></p>
            <p class="mt-1 text-xs text-muted-foreground">
              As cobranças continuam no cronograma com valor 0 e o selo “Capitalizada”.
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" @click="capitalizeOpen = false">
              {{ capitalizeResult ? 'Fechar' : 'Cancelar' }}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </template>
  </div>
</template>
