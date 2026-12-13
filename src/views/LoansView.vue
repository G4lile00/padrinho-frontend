<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { AlertTriangle, Plus, Search, Wallet } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/composables/api';
import { formatMoney, formatDate } from '@/lib/format';
import type { LoanListItem } from '@/types';

const loans = ref<LoanListItem[] | null>(null);
const error = ref('');
const showPaid = ref(false);
const search = ref('');

async function load() {
  try {
    loans.value = await api<LoanListItem[]>('/api/loans');
  } catch (e: any) {
    error.value = e.message;
  }
}

onMounted(load);

function normalize(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

const filtered = computed(() => {
  let list = showPaid.value ? (loans.value ?? []) : (loans.value ?? []).filter((l) => !l.paidOff);
  const q = normalize(search.value.trim());
  if (q) {
    list = list.filter((l) =>
      [l.label, l.debtorName, l.description ?? ''].some((v) => normalize(v).includes(q))
    );
  }
  return list;
});

// ---- totalizadores da listagem ----
const totals = computed(() => {
  const all = loans.value ?? [];
  const active = all.filter((l) => !l.paidOff);
  return {
    toReceive: active.reduce((s, l) => s + l.outstandingCents, 0),
    overdue: all.reduce((s, l) => s + (l.paidOff ? 0 : l.overdueCents), 0),
    activeCount: active.length,
    paidCount: all.length - active.length,
    principal: all.reduce((s, l) => s + l.principalCents, 0),
  };
});
</script>

<template>
  <div class="px-4 pt-6">
    <header class="mb-4 flex items-center justify-between">
      <h1 class="text-xl font-bold tracking-tight">Empréstimos</h1>
      <Button size="sm" @click="$router.push('/emprestimos/novo')">
        <Plus class="size-4" /> Novo
      </Button>
    </header>

    <p v-if="error" class="mb-4 text-sm text-destructive">{{ error }}</p>

    <div v-if="loans" class="space-y-3">
      <!-- Totalizadores -->
      <Card v-if="loans.length > 0" class="border-primary/40 bg-primary/5">
        <CardContent class="p-4">
          <div class="grid grid-cols-2 gap-3">
            <div class="col-span-2 flex items-center gap-2.5">
              <Wallet class="size-5 shrink-0 text-primary" />
              <div class="min-w-0">
                <p class="text-xs text-muted-foreground">Saldo total a receber ({{ totals.activeCount }} ativos)</p>
                <p class="text-xl font-bold tabular-nums">{{ formatMoney(totals.toReceive) }}</p>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <AlertTriangle class="size-4 shrink-0 text-destructive" />
              <div class="min-w-0">
                <p class="text-[11px] text-muted-foreground">Atrasado</p>
                <p
                  class="truncate text-sm font-bold tabular-nums"
                  :class="totals.overdue > 0 ? 'text-destructive' : ''"
                >
                  {{ formatMoney(totals.overdue) }}
                </p>
              </div>
            </div>
            <div class="text-right">
              <p class="text-[11px] text-muted-foreground">Quitados</p>
              <p class="text-sm font-bold tabular-nums">{{ totals.paidCount }}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div class="relative">
        <Search class="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          v-model="search"
          placeholder="Buscar por nome, apelido ou descrição..."
          class="pl-9"
        />
      </div>

      <label class="flex items-center gap-2 text-sm text-muted-foreground">
        <input v-model="showPaid" type="checkbox" class="size-4 accent-primary" />
        Mostrar quitados
      </label>

      <p v-if="filtered.length === 0" class="pt-10 text-center text-sm text-muted-foreground">
        {{ search ? 'Nada encontrado com essa busca.' : 'Nenhum empréstimo cadastrado ainda.' }}
      </p>

      <RouterLink
        v-for="loan in filtered"
        :key="loan.id"
        :to="`/emprestimos/${loan.id}`"
        class="block"
      >
        <Card class="mb-3 active:bg-accent/50">
          <CardContent class="p-4">
            <div class="mb-1.5 flex items-center justify-between gap-2">
              <p class="truncate font-semibold">{{ loan.debtorName }}</p>
              <Badge
                v-if="loan.overdueCents > 0 && !loan.paidOff"
                variant="destructive"
                class="shrink-0 text-[10px]"
              >
                Atrasado
              </Badge>
              <Badge v-else-if="loan.paidOff" variant="secondary" class="shrink-0 text-[10px]">
                Quitado
              </Badge>
            </div>
            <p class="mb-1.5 font-mono text-[11px] text-muted-foreground">{{ loan.label }}</p>
            <p v-if="loan.description" class="mb-1.5 truncate text-xs text-muted-foreground">
              {{ loan.description }}
            </p>
            <div class="flex items-end justify-between">
              <div>
                <p class="text-[11px] text-muted-foreground">Saldo a receber</p>
                <p class="text-lg font-bold tabular-nums" :class="loan.paidOff ? 'text-muted-foreground line-through' : ''">
                  {{ formatMoney(loan.outstandingCents) }}
                </p>
              </div>
              <div class="text-right text-xs text-muted-foreground">
                <p v-if="loan.nextDueDate">Próx. venc.: {{ formatDate(loan.nextDueDate) }}</p>
                <p>Principal: {{ formatMoney(loan.principalCents) }}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </RouterLink>
    </div>

    <div v-else-if="!error" class="space-y-3">
      <Skeleton class="h-24 w-full" />
      <Skeleton class="h-16 w-full" />
      <Skeleton v-for="i in 3" :key="i" class="h-24 w-full" />
    </div>
  </div>
</template>
