<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { AlertTriangle, CalendarPlus } from '@lucide/vue';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { api } from '@/composables/api';
import { formatMoney, formatDate, formatDateLong, CHARGE_STATUS_LABEL } from '@/lib/format';
import {
  buildDebtsICS,
  downloadICS,
  googleCalendarUrl,
  groupDebtsByDate,
  nextMonday,
  nextSunday,
  SYNC_SUMMARY,
  type CalendarDebt,
} from '@/lib/calendar';
import type { CalendarData } from '@/types';

const data = ref<CalendarData | null>(null);
const error = ref('');

onMounted(async () => {
  try {
    data.value = await api<CalendarData>('/api/calendar?days=30');
  } catch (e: any) {
    error.value = e.message;
  }
});

const today = new Date().toISOString().slice(0, 10);
// agrupa em atrasadas (antes de hoje) e futuras
const sections = computed(() => {
  if (!data.value) return [];
  const overdue: CalendarData['dates'] = [];
  const future: CalendarData['dates'] = [];
  for (const d of data.value.dates) {
    if (d.date < today) overdue.push(d);
    else future.push(d);
  }
  return [
    { title: 'Atrasadas', days: overdue, tone: 'destructive' as const },
    { title: 'Próximos 30 dias', days: future, tone: 'secondary' as const },
  ];
});

// ---- sincronização com Google/Apple Agenda ----
const syncOpen = ref(false);
const syncDate = computed(() => nextMonday());
const syncSunday = computed(() => nextSunday());

// todas as dívidas do período carregado: vencidas + próximos 30 dias
const syncDebts = computed<CalendarDebt[]>(() => {
  if (!data.value) return [];
  return data.value.dates.flatMap((d) =>
    d.items.map((item) => ({
      loanId: item.loanId,
      debtorName: item.debtorName,
      description: item.description,
      dueDate: item.dueDate,
      openCents: item.openCents,
    }))
  );
});

// Google: 1 link por dia. Vencidas viram um evento na próxima segunda; os
// demais dias (até o próximo domingo) recebem um link com as dívidas do dia.
const googleLinks = computed<Array<{ key: string; label: string; date: string; debts: CalendarDebt[] }>>(
  () => {
    const links: Array<{ key: string; label: string; date: string; debts: CalendarDebt[] }> = [];
    const vencidas = syncDebts.value.filter((d) => d.dueDate < today);
    if (vencidas.length > 0) {
      links.push({
        key: `vencidas-${syncDate.value}`,
        label: `Vencidas → ${formatDateLong(syncDate.value)}`,
        date: syncDate.value,
        debts: vencidas,
      });
    }
    const semana = syncDebts.value.filter(
      (d) => d.dueDate >= today && d.dueDate <= syncSunday.value
    );
    for (const group of groupDebtsByDate(semana)) {
      links.push({
        key: group.date,
        label: formatDateLong(group.date),
        date: group.date,
        debts: group.debts,
      });
    }
    return links;
  }
);

function openGoogleDay(link: { date: string; debts: CalendarDebt[] }) {
  window.open(
    googleCalendarUrl(link.debts, { date: link.date, summary: SYNC_SUMMARY }),
    '_blank',
    'noopener'
  );
}

function syncApple() {
  if (syncDebts.value.length === 0) return;
  downloadICS(
    buildDebtsICS(syncDebts.value, {
      today,
      fallbackDate: syncDate.value,
      summary: SYNC_SUMMARY,
    })
  );
}
</script>

<template>
  <div class="px-4 pt-6">
    <header class="mb-4 flex items-start justify-between gap-2">
      <div>
        <h1 class="text-xl font-bold tracking-tight">Agenda de cobranças</h1>
        <p class="text-sm text-muted-foreground">Atrasadas e vencimentos dos próximos 30 dias</p>
      </div>
      <Button variant="outline" size="sm" @click="syncOpen = true">
        <CalendarPlus class="size-4" /> Sincronizar
      </Button>
    </header>

    <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
    <Skeleton v-if="!data && !error" class="h-64 w-full" />

    <template v-if="data">
      <p
        v-if="data.dates.length === 0"
        class="pt-10 text-center text-sm text-muted-foreground"
      >
        Nada a cobrar neste período.
      </p>

      <section v-for="section in sections" :key="section.title" class="mb-5">
        <template v-if="section.days.length > 0">
          <h2
            class="mb-2 text-sm font-semibold"
            :class="section.tone === 'destructive' ? 'text-destructive' : 'text-muted-foreground'"
          >
            {{ section.title }}
          </h2>
          <div v-for="day in section.days" :key="day.date" class="mb-4">
            <p class="mb-1.5 text-xs font-medium capitalize text-muted-foreground">
              {{ formatDateLong(day.date) }}
            </p>
            <RouterLink
              v-for="(item, i) in day.items"
              :key="i"
              :to="`/emprestimos/${item.loanId}`"
            >
              <Card class="mb-2 active:bg-accent/50">
                <CardContent class="flex items-center justify-between p-3">
                  <div class="min-w-0">
                    <p class="truncate text-sm font-medium">{{ item.debtorName }}</p>
                    <p v-if="item.description" class="truncate text-xs text-muted-foreground">
                      {{ item.description }}
                    </p>
                  </div>
                  <div class="ml-3 flex flex-col items-end gap-1">
                    <p class="text-sm font-semibold tabular-nums">
                      {{ formatMoney(item.openCents) }}
                    </p>
                    <Badge
                      :variant="item.status === 'ATRASADO' ? 'destructive' : 'secondary'"
                      class="text-[10px]"
                    >
                      {{ CHARGE_STATUS_LABEL[item.status] }}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            </RouterLink>
          </div>
        </template>
      </section>
    </template>

    <Dialog v-model:open="syncOpen">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sincronizar agenda</DialogTitle>
          <DialogDescription>
            Envie para o calendário do celular eventos de dia inteiro com o texto
            “{{ SYNC_SUMMARY }}”.
          </DialogDescription>
        </DialogHeader>

        <p v-if="syncDebts.length === 0" class="text-sm text-muted-foreground">
          Nenhuma dívida nos próximos 30 dias para sincronizar.
        </p>
        <div v-else class="space-y-2 text-sm">
          <p>{{ syncDebts.length }} dívida(s) no período.</p>

          <p class="text-xs font-semibold text-muted-foreground">
            Google Agenda — um evento por dia
          </p>
          <template v-if="googleLinks.length > 0">
            <Button
              v-for="link in googleLinks"
              :key="link.key"
              variant="secondary"
              class="w-full justify-between"
              @click="openGoogleDay(link)"
            >
              <span class="flex items-center gap-2 capitalize">
                <CalendarPlus class="size-4" /> {{ link.label }}
              </span>
              <span class="text-xs text-muted-foreground">
                {{ link.debts.length }} dívida(s)
              </span>
            </Button>
          </template>
          <p v-else class="text-xs text-muted-foreground">
            Nenhuma dívida na semana.
          </p>
          <p class="flex items-start gap-1.5 text-xs text-amber-600 dark:text-amber-400">
            <AlertTriangle class="mt-0.5 size-3.5 shrink-0" />
            <span>
              Um evento por dia até {{ formatDate(syncSunday) }}, com as dívidas
              do próprio dia. <b>Resincronize todo domingo</b> para manter a
              agenda atualizada.
            </span>
          </p>

          <p class="pt-1 text-xs font-semibold text-muted-foreground">
            Apple Agenda (.ics) — 30 dias completos
          </p>
          <Button variant="outline" class="w-full" @click="syncApple">
            Baixar agenda (.ics)
          </Button>
          <p class="text-xs text-muted-foreground">
            Vencidas em {{ formatDate(syncDate) }}; futuras no próprio vencimento,
            com lembrete às 09:00.
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" @click="syncOpen = false">Fechar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>
