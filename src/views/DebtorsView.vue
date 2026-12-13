<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { Plus } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/composables/api';
import { formatMoney } from '@/lib/format';
import type { DebtorSummary } from '@/types';

const debtors = ref<DebtorSummary[] | null>(null);
const error = ref('');

async function load() {
  try {
    debtors.value = await api<DebtorSummary[]>('/api/debtors');
  } catch (e: any) {
    error.value = e.message;
  }
}

onMounted(load);
</script>

<template>
  <div class="px-4 pt-6">
    <header class="mb-4 flex items-center justify-between">
      <h1 class="text-xl font-bold tracking-tight">Devedores</h1>
      <Button size="sm" @click="$router.push('/devedores/novo')">
        <Plus class="size-4" /> Novo
      </Button>
    </header>

    <p v-if="error" class="mb-4 text-sm text-destructive">{{ error }}</p>

    <p v-if="debtors && debtors.length === 0" class="pt-10 text-center text-sm text-muted-foreground">
      Nenhum devedor cadastrado ainda.
    </p>

    <div v-if="debtors" class="space-y-3">
      <RouterLink v-for="d in debtors" :key="d.id" :to="`/devedores/${d.id}`">
        <Card class="mb-3 active:bg-accent/50">
          <CardContent class="p-4">
            <div class="mb-1.5 flex items-center justify-between gap-2">
              <p class="truncate font-semibold">{{ d.name }}</p>
              <Badge v-if="d.overdueCents > 0" variant="destructive" class="shrink-0 text-[10px]">
                Atrasado
              </Badge>
            </div>
            <div class="flex items-end justify-between">
              <div>
                <p class="text-[11px] text-muted-foreground">Saldo a receber</p>
                <p class="text-lg font-bold tabular-nums">{{ formatMoney(d.outstandingCents) }}</p>
              </div>
              <p class="text-xs text-muted-foreground">
                {{ d.activeLoans }} empréstimo(s) ativo(s)
              </p>
            </div>
          </CardContent>
        </Card>
      </RouterLink>
    </div>

    <div v-else-if="!error" class="space-y-3">
      <Skeleton v-for="i in 3" :key="i" class="h-20 w-full" />
    </div>
  </div>
</template>
