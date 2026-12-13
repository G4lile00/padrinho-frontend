<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Minus, Plus } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { api } from '@/composables/api';
import { maskMoney, maskPercent, maskInt, parseMoney } from '@/lib/masks';
import {
  todayISO,
  formatMoney,
  formatDate,
  PERIODICITY_LABEL,
  PERIOD_WORD,
  INTEREST_KIND_LABEL,
  REPAYMENT_KIND_LABEL,
} from '@/lib/format';
import type { DebtorSummary, LoanResumo } from '@/types';

const route = useRoute();
const router = useRouter();

const MAX_INSTALLMENTS = 60;

const debtors = ref<DebtorSummary[]>([]);
const busy = ref(false);
const showErrors = ref(false);
const error = ref('');

const form = ref({
  debtorId: '' as string | number,
  debtorQuery: '',
  description: '',
  principal: '',
  ratePercent: '',
  periodicity: 'MENSAL',
  interestKind: 'SIMPLES',
  repaymentKind: 'JUROS_FIM',
  gracePeriods: '0',
  delayCount: '1',
  delayUnit: 'MENSAL',
  installments: '4',
  startDate: todayISO(),
});

const resumo = ref<LoanResumo | null>(null);

onMounted(async () => {
  debtors.value = await api<DebtorSummary[]>('/api/debtors');
  // veio da tela de cadastro de devedor? já seleciona
  const pre = Number(route.query.debtor);
  if (pre) {
    const d = debtors.value.find((x) => x.id === pre);
    if (d) {
      form.value.debtorId = String(d.id);
      form.value.debtorQuery = d.name;
    }
  }
});

// ---- devedor: escrever para pesquisar ----
function normalize(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

const selectedDebtor = computed(() =>
  debtors.value.find((d) => String(d.id) === String(form.value.debtorId))
);

const debtorMatches = computed(() => {
  const q = normalize(form.value.debtorQuery.trim());
  if (!q) return debtors.value.slice(0, 5);
  return debtors.value.filter((d) => normalize(d.name).includes(q)).slice(0, 5);
});

const debtorNotFound = computed(() => {
  const q = form.value.debtorQuery.trim();
  return q.length > 0 && debtorMatches.value.length === 0;
});

function pickDebtor(d: DebtorSummary) {
  form.value.debtorId = String(d.id);
  form.value.debtorQuery = d.name;
}

function clearDebtor() {
  form.value.debtorId = '';
  form.value.debtorQuery = '';
}

function createDebtor() {
  const nome = encodeURIComponent(form.value.debtorQuery.trim());
  router.push(`/devedores/novo?nome=${nome}&voltar=emprestimo`);
}

// o período do atraso acompanha a periodicidade do empréstimo, até o usuário
// escolher outra coisa
watch(
  () => form.value.periodicity,
  (nova, antiga) => {
    if (!form.value.delayUnit || form.value.delayUnit === antiga) {
      form.value.delayUnit = nova;
    }
  }
);

// ---- campos numéricos com máscara ----
const principalNumber = computed(() => {
  const n = parseMoney(form.value.principal);
  return n !== null && n > 0 ? n : null;
});
const rateNumber = computed(() => {
  const n = parseMoney(form.value.ratePercent);
  return n !== null && n >= 0 ? n : null;
});
const installmentsNumber = computed(() => {
  const n = Number(form.value.installments);
  return Number.isInteger(n) && n >= 1 && n <= MAX_INSTALLMENTS ? n : null;
});
const delayCountNumber = computed(() => {
  const n = Number(form.value.delayCount);
  return Number.isInteger(n) && n >= 1 && n <= 999 ? n : null;
});

function bumpInstallments(delta: number) {
  const base = installmentsNumber.value ?? 4;
  const next = Math.min(MAX_INSTALLMENTS, Math.max(1, base + delta));
  form.value.installments = String(next);
}

// ---- validação: mostra o que falta preencher ----
const missing = computed(() => {
  const m: string[] = [];
  if (!form.value.debtorId) m.push('Quem vai pagar');
  if (principalNumber.value === null) m.push('Valor do empréstimo');
  if (rateNumber.value === null) m.push('Juros (%)');
  if (installmentsNumber.value === null) m.push(`Quantas cobranças (1 a ${MAX_INSTALLMENTS})`);
  if (!form.value.startDate) m.push('Data');
  return m;
});

// ---- simulação ao vivo: não depende do devedor escolhido ----
let simTimer: ReturnType<typeof setTimeout> | null = null;
let simSeq = 0;
watch(
  () => [
    form.value.principal,
    form.value.ratePercent,
    form.value.periodicity,
    form.value.interestKind,
    form.value.repaymentKind,
    form.value.gracePeriods,
    form.value.delayCount,
    form.value.delayUnit,
    form.value.installments,
    form.value.startDate,
  ],
  () => {
    scheduleSim();
  }
);

function scheduleSim() {
  resumo.value = null;
  if (simTimer) clearTimeout(simTimer);
  if (principalNumber.value === null || rateNumber.value === null) return;
  if (installmentsNumber.value === null) return;
  if (!form.value.startDate) return;
  simTimer = setTimeout(runSim, 350);
}

async function runSim() {
  const seq = ++simSeq;
  try {
    const r = await api<LoanResumo>('/api/loans/simulacao', {
      body: {
        debtorId: form.value.debtorId ? Number(form.value.debtorId) : undefined,
        principal: principalNumber.value,
        ratePercent: rateNumber.value,
        periodicity: form.value.periodicity,
        interestKind: form.value.interestKind,
        repaymentKind: form.value.repaymentKind,
        gracePeriods: Number(form.value.gracePeriods || '0'),
        delayCount:
          form.value.interestKind === 'COMPOSTO_APOS_ATRASO' ? delayCountNumber.value ?? 1 : undefined,
        delayUnit:
          form.value.interestKind === 'COMPOSTO_APOS_ATRASO' ? form.value.delayUnit : undefined,
        installments: installmentsNumber.value,
        startDate: form.value.startDate,
      },
    });
    if (seq === simSeq) resumo.value = r;
  } catch {
    /* configuração ainda inválida: ignora, o resumo some */
  }
}

// textos do resumo, em linguagem simples
const resumoLine = computed(() => {
  const r = resumo.value;
  if (!r) return '';
  const word = PERIOD_WORD[r.periodicity] ?? 'período';
  switch (r.repaymentKind) {
    case 'JUROS_FIM':
      return `A cada ${word} você recebe ${formatMoney(r.perPeriodInterestCents)} de juros. No final (${formatDate(r.lastDueDate ?? '')}) recebe os ${formatMoney(r.principalCents)} de volta.`;
    case 'TUDO_FIM':
      return `Só no dia ${formatDate(r.lastDueDate ?? '')} você recebe ${formatMoney(r.totalCents)} de uma vez.`;
    case 'PRICE':
      return `${r.installments} parcelas iguais de ~${formatMoney(r.firstChargeCents)}, uma a cada ${word}.`;
    default:
      return `Começa recebendo ${formatMoney(r.firstChargeCents)} e vai diminuindo até ~${formatMoney(r.lastChargeCents)}.`;
  }
});

async function submit() {
  error.value = '';
  if (missing.value.length > 0) {
    showErrors.value = true;
    error.value = `Falta preencher: ${missing.value.join(', ')}`;
    return;
  }
  busy.value = true;
  try {
    const r = await api<{ id: number }>('/api/loans', {
      body: {
        debtorId: Number(form.value.debtorId),
        description: form.value.description || undefined,
        principal: principalNumber.value,
        ratePercent: rateNumber.value,
        periodicity: form.value.periodicity,
        interestKind: form.value.interestKind,
        repaymentKind: form.value.repaymentKind,
        gracePeriods: Number(form.value.gracePeriods || '0'),
        delayCount:
          form.value.interestKind === 'COMPOSTO_APOS_ATRASO' ? delayCountNumber.value ?? 1 : undefined,
        delayUnit:
          form.value.interestKind === 'COMPOSTO_APOS_ATRASO' ? form.value.delayUnit : undefined,
        installments: installmentsNumber.value,
        startDate: form.value.startDate,
      },
    });
    router.push(`/emprestimos/${r.id}`);
  } catch (e: any) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}

const fieldCls = (invalid: boolean) =>
  invalid && showErrors.value ? 'border-destructive' : '';
</script>

<template>
  <div class="px-4 pt-6">
    <header class="mb-4 flex items-center gap-2">
      <Button variant="ghost" size="icon" @click="$router.back()">
        <span class="text-lg">&larr;</span>
      </Button>
      <h1 class="text-xl font-bold tracking-tight">Novo empréstimo</h1>
    </header>

    <form class="space-y-4" @submit.prevent="submit">
      <!-- 1. Quem vai pagar -->
      <Card>
        <CardContent class="space-y-3 p-4">
          <p class="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            1 · Quem vai pagar
          </p>
          <div class="space-y-2">
            <div class="relative">
              <Input
                id="dsearch"
                v-model="form.debtorQuery"
                placeholder="Digite o nome para buscar..."
                :class="fieldCls(!form.debtorId)"
              />
              <button
                v-if="form.debtorId && selectedDebtor"
                type="button"
                class="absolute right-2 top-1/2 -translate-y-1/2 rounded bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
                @click="clearDebtor"
              >
                {{ selectedDebtor.name }} ×
              </button>
            </div>
            <div v-if="!form.debtorId && debtorMatches.length" class="rounded-md border">
              <button
                v-for="d in debtorMatches"
                :key="d.id"
                type="button"
                class="flex w-full items-center justify-between px-3 py-2 text-left text-sm active:bg-accent/50"
                @click="pickDebtor(d)"
              >
                <span>{{ d.name }}</span>
                <span class="text-xs text-muted-foreground">
                  {{ d.activeLoans }} empréstimo(s)
                </span>
              </button>
            </div>
            <div v-else-if="!form.debtorId && debtorNotFound" class="rounded-md border border-dashed p-3 text-center">
              <p class="mb-2 text-xs text-muted-foreground">Ninguém com esse nome ainda.</p>
              <Button type="button" size="sm" variant="outline" class="w-full" @click="createDebtor">
                Cadastrar "{{ form.debtorQuery.trim() }}"
              </Button>
            </div>
            <p v-if="showErrors && !form.debtorId" class="text-xs text-destructive">
              Escolha alguém da lista ou cadastre um novo devedor.
            </p>
          </div>
          <div class="space-y-2">
            <Label for="desc">Descrição (opcional)</Label>
            <Input id="desc" v-model="form.description" placeholder="ex.: ajuda com aluguel" />
          </div>
        </CardContent>
      </Card>

      <!-- 2. Valores -->
      <Card>
        <CardContent class="space-y-3 p-4">
          <p class="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            2 · Quanto e com que juros
          </p>
          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-2">
              <Label for="principal">Você empresta (R$) *</Label>
              <Input
                id="principal"
                v-model="form.principal"
                inputmode="decimal"
                placeholder="1.000,00"
                :class="fieldCls(principalNumber === null)"
                @input="form.principal = maskMoney(form.principal)"
              />
            </div>
            <div class="space-y-2">
              <Label for="rate">Juros (%) *</Label>
              <Input
                id="rate"
                v-model="form.ratePercent"
                inputmode="decimal"
                placeholder="20"
                :class="fieldCls(rateNumber === null)"
                @input="form.ratePercent = maskPercent(form.ratePercent)"
              />
            </div>
          </div>

          <div class="space-y-2">
            <Label>Juros contam</Label>
            <Select v-model="form.periodicity">
              <SelectTrigger class="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="(label, value) in PERIODICITY_LABEL" :key="value" :value="value">
                  {{ label }}
                </SelectItem>
              </SelectContent>
            </Select>
            <p class="text-xs text-muted-foreground">
              Ex.: 20% por mês = R$ 200 de juros a cada mês em R$ 1.000.
            </p>
          </div>

          <div class="space-y-2">
            <Label>Como você recebe</Label>
            <Select v-model="form.repaymentKind">
              <SelectTrigger class="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="(label, value) in REPAYMENT_KIND_LABEL" :key="value" :value="value">
                  {{ label }}
                </SelectItem>
              </SelectContent>
            </Select>
            <p class="text-xs text-muted-foreground">
              {{
                form.repaymentKind === 'JUROS_FIM'
                  ? 'A pessoa te paga os juros a cada cobrança e o valor emprestado no final.'
                  : form.repaymentKind === 'TUDO_FIM'
                    ? 'A pessoa não paga nada até o fim; os juros vão somando.'
                    : form.repaymentKind === 'PRICE'
                      ? 'Parcelas iguais: um pedaço do valor + os juros em cada cobrança.'
                      : 'A pessoa paga um pedaço fixo do valor + os juros; as parcelas diminuem.'
              }}
            </p>
          </div>

          <div class="space-y-2">
            <Label>Os juros somam em cima dos juros?</Label>
            <Select v-model="form.interestKind">
              <SelectTrigger class="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="(label, value) in INTEREST_KIND_LABEL" :key="value" :value="value">
                  {{ label }}
                </SelectItem>
              </SelectContent>
            </Select>
            <p v-if="form.interestKind === 'COMPOSTO_APOS_CARENCIA'" class="text-xs text-muted-foreground">
              Começa contando só sobre o valor emprestado; depois de um tempo, passa a somar em cima dos juros também.
            </p>
          </div>

          <div v-if="form.interestKind === 'COMPOSTO_APOS_CARENCIA'" class="space-y-2">
            <Label for="grace">Cobranças sem juros sobre juros</Label>
            <Input
              id="grace"
              v-model="form.gracePeriods"
              inputmode="numeric"
              @input="form.gracePeriods = maskInt(form.gracePeriods, 2)"
            />
            <p class="text-xs text-muted-foreground">
              Nas primeiras cobranças os juros ficam parados; depois começam a somar em cima dos juros.
            </p>
          </div>

          <div v-if="form.interestKind === 'COMPOSTO_APOS_ATRASO'" class="space-y-2">
            <Label for="delay">Depois de quanto tempo de atraso?</Label>
            <div class="flex gap-2">
              <Input
                id="delay"
                v-model="form.delayCount"
                inputmode="numeric"
                class="w-20 text-center font-semibold tabular-nums"
                @input="form.delayCount = maskInt(form.delayCount, 3)"
              />
              <Select v-model="form.delayUnit">
                <SelectTrigger class="flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="(label, value) in PERIODICITY_LABEL" :key="value" :value="value">
                    {{ label }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <p class="text-xs text-muted-foreground">
              Quando uma cobrança ficar esse tempo em atraso, os juros dela viram capital (juros sobre juros) e
              passam a gerar juros junto com o valor emprestado.
            </p>
          </div>
        </CardContent>
      </Card>

      <!-- 3. Prazo e data -->
      <Card>
        <CardContent class="space-y-3 p-4">
          <p class="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            3 · Prazo e data
          </p>

          <div class="space-y-2">
            <Label for="n">Quantas cobranças? *</Label>
            <div class="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Diminuir"
                :disabled="installmentsNumber !== null && installmentsNumber <= 1"
                @click="bumpInstallments(-1)"
              >
                <Minus class="size-4" />
              </Button>
              <Input
                id="n"
                v-model="form.installments"
                inputmode="numeric"
                class="w-full text-center text-base font-semibold tabular-nums"
                :class="fieldCls(installmentsNumber === null)"
                @input="form.installments = maskInt(form.installments, 2)"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Aumentar"
                :disabled="installmentsNumber !== null && installmentsNumber >= MAX_INSTALLMENTS"
                @click="bumpInstallments(1)"
              >
                <Plus class="size-4" />
              </Button>
            </div>
            <p class="text-xs text-muted-foreground">
              {{
                form.repaymentKind === 'TUDO_FIM' || form.repaymentKind === 'JUROS_FIM'
                  ? `Quantas vezes os juros correm até receber tudo (1 a ${MAX_INSTALLMENTS})`
                  : `Em quantas parcelas a pessoa vai pagar (1 a ${MAX_INSTALLMENTS})`
              }}
            </p>
          </div>

          <div class="space-y-2">
            <Label for="start">Data do empréstimo *</Label>
            <Input
              id="start"
              v-model="form.startDate"
              type="date"
              :class="fieldCls(!form.startDate)"
            />
          </div>
        </CardContent>
      </Card>

      <!-- Resumo / simulação -->
      <Card v-if="resumo" class="border-primary/40 bg-primary/5">
        <CardContent class="space-y-1.5 p-4 text-sm">
          <p class="mb-1 font-semibold">Simulação · quanto você vai receber</p>
          <div class="flex justify-between">
            <span class="text-muted-foreground">Capital inicial (você empresta)</span>
            <span class="font-semibold tabular-nums">{{ formatMoney(resumo.principalCents) }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-muted-foreground">Capital composto</span>
            <span class="font-semibold tabular-nums">{{ formatMoney(0) }}</span>
          </div>
          <p class="text-[11px] text-muted-foreground">
            O capital composto começa zerado e é guardado cifrado; ele cresce quando uma dívida em atraso vira
            capital.
          </p>
          <div class="flex justify-between">
            <span class="text-muted-foreground">Prazo</span>
            <span class="font-medium">
              {{ resumo.installments }} × {{ PERIOD_WORD[resumo.periodicity] }}
              <template v-if="resumo.lastDueDate"> (até {{ formatDate(resumo.lastDueDate) }})</template>
            </span>
          </div>
          <div class="flex justify-between">
            <span class="text-muted-foreground">Juros a receber</span>
            <span class="font-semibold tabular-nums text-primary">
              {{ formatMoney(resumo.totalInterestCents) }}
            </span>
          </div>
          <div class="flex justify-between border-t pt-1.5">
            <span class="font-medium">Total (valor + juros)</span>
            <span class="font-bold tabular-nums">{{ formatMoney(resumo.totalCents) }}</span>
          </div>
          <p class="pt-1 text-xs text-muted-foreground">{{ resumoLine }}</p>
        </CardContent>
      </Card>
      <p v-else class="text-xs text-muted-foreground">
        Preencha valor, juros e cobranças para ver a simulação aqui.
      </p>

      <p v-if="error" class="text-sm font-medium text-destructive">{{ error }}</p>

      <Button type="submit" class="w-full" size="lg" :disabled="busy">
        {{ busy ? 'Salvando...' : 'Criar empréstimo' }}
      </Button>
    </form>
  </div>
</template>
