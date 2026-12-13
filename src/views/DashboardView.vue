<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { AlertTriangle, CalendarClock, TrendingDown, Wallet } from '@lucide/vue';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/composables/api';
import { useAuth } from '@/composables/auth';
import {
  formatMoney,
  formatDate,
  formatMonth,
  todayISO,
  CHARGE_STATUS_LABEL,
} from '@/lib/format';
import { notifyOverdueOnce } from '@/lib/notify';
import type { DashboardData } from '@/types';

const { username } = useAuth();
const data = ref<DashboardData | null>(null);
const error = ref('');

onMounted(async () => {
  try {
    data.value = await api<DashboardData>('/api/dashboard');
    // aviso no navegador (celular) para as dívidas em atraso — 1× por dia
    const overdue = data.value.upcoming.filter((i) => i.status === 'ATRASADO');
    if (overdue.length > 0) {
      void notifyOverdueOnce(overdue, todayISO());
    }
  } catch (e: any) {
    error.value = e.message;
  }
});

const maxMonth = ref(0);
function refreshMax(d: DashboardData) {
  maxMonth.value = Math.max(1, ...d.receivedByMonth.map((m) => m.totalCents));
}
</script>

<template>
  <div class="px-4 pt-6">
    <header class="mb-5 flex items-center justify-between">
      <div>
        <p class="text-sm text-muted-foreground">Olá,</p>
        <h1 class="text-xl font-bold tracking-tight">{{ username }}</h1>
      </div>
    </header>

    <p v-if="error" class="mb-4 text-sm text-destructive">{{ error }}</p>

    <template v-if="data">
      <div class="mb-3 grid grid-cols-2 gap-3">
        <Card>
          <CardContent class="flex items-start gap-2.5 p-4">
            <Wallet class="mt-0.5 size-5 text-primary" />
            <div class="min-w-0">
              <p class="text-xs text-muted-foreground">A receber</p>
              <p class="truncate text-lg font-bold tabular-nums">
                {{ formatMoney(data.outstandingCents) }}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent class="flex items-start gap-2.5 p-4">
            <AlertTriangle class="mt-0.5 size-5 text-destructive" />
            <div class="min-w-0">
              <p class="text-xs text-muted-foreground">Atrasado</p>
              <p
                class="truncate text-lg font-bold tabular-nums"
                :class="data.overdueCents > 0 ? 'text-destructive' : ''"
              >
                {{ formatMoney(data.overdueCents) }}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent class="flex items-start gap-2.5 p-4">
            <CalendarClock class="mt-0.5 size-5 text-warning" />
            <div class="min-w-0">
              <p class="text-xs text-muted-foreground">Vence hoje</p>
              <p class="truncate text-lg font-bold tabular-nums">
                {{ formatMoney(data.dueTodayCents) }}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent class="flex items-start gap-2.5 p-4">
            <TrendingDown class="mt-0.5 size-5 text-success" />
            <div class="min-w-0">
              <p class="text-xs text-muted-foreground">Recebido (total)</p>
              <p class="truncate text-lg font-bold tabular-nums">
                {{ formatMoney(data.receivedTotalCents) }}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card class="mb-5">
        <CardHeader class="pb-2">
          <CardTitle class="text-sm font-medium text-muted-foreground">
            Recebido nos últimos 6 meses
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div class="flex h-28 items-end gap-2">
            <div
              v-for="m in data.receivedByMonth"
              :key="m.month"
              class="flex flex-1 flex-col items-center justify-end gap-1"
            >
              <span class="text-[10px] tabular-nums text-muted-foreground">
                {{ m.totalCents > 0 ? formatMoney(m.totalCents).replace('R$', '').trim() : '' }}
              </span>
              <div
                class="w-full rounded-t-sm bg-primary/80"
                :style="{ height: `${Math.max(4, (m.totalCents / Math.max(1, Math.max(...data.receivedByMonth.map(x => x.totalCents)))) * 80)}px` }"
              />
              <span class="text-[10px] text-muted-foreground">{{ formatMonth(m.month) }}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card v-if="data.upcoming.length > 0">
        <CardHeader class="pb-2">
          <CardTitle class="text-sm font-medium text-muted-foreground">
            Próximas cobranças (7 dias + atrasadas)
          </CardTitle>
        </CardHeader>
        <CardContent class="space-y-2 p-3 pt-0">
          <RouterLink
            v-for="(item, i) in data.upcoming"
            :key="i"
            :to="`/emprestimos/${item.loanId}`"
            class="flex items-center justify-between rounded-lg border p-3 active:bg-accent"
          >
            <div class="min-w-0">
              <p class="truncate text-sm font-medium">{{ item.debtorName }}</p>
              <p class="text-xs text-muted-foreground">{{ formatDate(item.dueDate) }}</p>
            </div>
            <div class="ml-3 flex flex-col items-end gap-1">
              <span class="text-sm font-semibold tabular-nums">{{ formatMoney(item.openCents) }}</span>
              <Badge
                :variant="item.status === 'ATRASADO' ? 'destructive' : 'secondary'"
                class="text-[10px]"
              >
                {{ CHARGE_STATUS_LABEL[item.status] ?? item.status }}
              </Badge>
            </div>
          </RouterLink>
        </CardContent>
      </Card>

      <Card v-else>
        <CardContent class="p-6 text-center text-sm text-muted-foreground">
          Nenhuma cobrança nos próximos 7 dias. Tudo em dia!
        </CardContent>
      </Card>
    </template>

    <div v-else-if="!error" class="space-y-3">
      <Skeleton class="h-24 w-full" />
      <Skeleton class="h-24 w-full" />
      <Skeleton class="h-40 w-full" />
    </div>
  </div>
</template>
