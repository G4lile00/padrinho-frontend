<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import DebtorDialog from '@/components/DebtorDialog.vue';
import { api } from '@/composables/api';
import { formatMoney, formatDate, formatPhone } from '@/lib/format';
import type { DebtorSummary, LoanListItem } from '@/types';

interface DebtorDetail extends DebtorSummary {
  document: string | null;
  photo: string | null;
  loans: {
    id: number;
    label: string;
    description: string | null;
    principalCents: number;
    status: string;
    outstandingCents: number;
    overdueCents: number;
    nextDueDate: string | null;
  }[];
}

const route = useRoute();
const router = useRouter();
const debtor = ref<DebtorDetail | null>(null);
const error = ref('');
const editOpen = ref(false);

const debtorId = Number(route.params.id);

async function load() {
  try {
    debtor.value = await api<DebtorDetail>(`/api/debtors/${debtorId}`);
  } catch (e: any) {
    error.value = e.message;
  }
}

onMounted(load);

async function remove() {
  if (!confirm('Excluir este devedor?')) return;
  try {
    await api(`/api/debtors/${debtorId}`, { method: 'DELETE' });
    router.push('/devedores');
  } catch (e: any) {
    alert(e.message);
  }
}
</script>

<template>
  <div class="px-4 pt-6">
    <header class="mb-4 flex items-center gap-2">
      <Button variant="ghost" size="icon" @click="$router.back()">
        <span class="text-lg">&larr;</span>
      </Button>
      <h1 class="truncate text-xl font-bold tracking-tight">{{ debtor?.name ?? 'Devedor' }}</h1>
    </header>

    <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
    <Skeleton v-if="!debtor && !error" class="h-48 w-full" />

    <template v-if="debtor">
      <Card class="mb-4">
        <CardContent class="p-4">
          <div class="mb-3 flex items-center gap-3">
            <div class="size-16 shrink-0 overflow-hidden rounded-full border bg-muted">
              <img
                v-if="debtor.photo"
                :src="debtor.photo"
                alt="Foto do devedor"
                class="size-full object-cover"
              />
              <div v-else class="grid size-full place-items-center text-lg font-semibold text-muted-foreground">
                {{ (debtor.name || '?').trim().charAt(0).toUpperCase() }}
              </div>
            </div>
            <div class="min-w-0">
              <p class="truncate text-base font-semibold">{{ debtor.name }}</p>
              <p class="text-xs text-muted-foreground">Ficha do devedor</p>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <div>
              <p class="text-xs text-muted-foreground">Saldo a receber</p>
              <p class="text-lg font-bold tabular-nums">{{ formatMoney(debtor.outstandingCents) }}</p>
            </div>
            <div>
              <p class="text-xs text-muted-foreground">Em atraso</p>
              <p class="text-lg font-bold tabular-nums" :class="debtor.overdueCents > 0 ? 'text-destructive' : ''">
                {{ formatMoney(debtor.overdueCents) }}
              </p>
            </div>
            <div v-if="debtor.phone">
              <p class="text-xs text-muted-foreground">Contato</p>
              <p class="font-medium">{{ formatPhone(debtor.phone) }}</p>
            </div>
            <div v-if="debtor.document">
              <p class="text-xs text-muted-foreground">CPF / CNPJ</p>
              <p class="font-medium">{{ debtor.document }}</p>
            </div>
            <div v-if="debtor.note">
              <p class="text-xs text-muted-foreground">Observação</p>
              <p class="font-medium">{{ debtor.note }}</p>
            </div>
          </div>
          <div class="mt-3 flex gap-2">
            <Button variant="outline" size="sm" @click="editOpen = true">Editar</Button>
            <Button variant="outline" size="sm" class="text-destructive" @click="remove">Excluir</Button>
          </div>
        </CardContent>
      </Card>

      <h2 class="mb-2 text-sm font-medium text-muted-foreground">Empréstimos</h2>
      <p v-if="debtor.loans.length === 0" class="text-center text-sm text-muted-foreground">
        Nenhum empréstimo para este devedor.
      </p>
      <RouterLink v-for="l in debtor.loans" :key="l.id" :to="`/emprestimos/${l.id}`">
        <Card class="mb-3 active:bg-accent/50">
          <CardContent class="p-4">
            <div class="mb-1.5 flex items-center justify-between gap-2">
              <p class="truncate font-semibold">{{ l.description || 'Sem descrição' }}</p>
              <Badge v-if="l.overdueCents > 0" variant="destructive" class="shrink-0 text-[10px]">
                Atrasado
              </Badge>
              <Badge v-else-if="l.status === 'CONGELADO'" variant="outline" class="shrink-0 text-[10px]">
                Congelada
              </Badge>
              <Badge v-else-if="l.status === 'QUITADO'" variant="secondary" class="shrink-0 text-[10px]">
                Quitado
              </Badge>
            </div>
            <p class="mb-1.5 font-mono text-[11px] text-muted-foreground">{{ l.label }}</p>
            <div class="flex items-end justify-between text-sm">
              <p class="font-bold tabular-nums">{{ formatMoney(l.outstandingCents) }}</p>
              <p v-if="l.nextDueDate" class="text-xs text-muted-foreground">
                Próx. venc.: {{ formatDate(l.nextDueDate) }}
              </p>
            </div>
          </CardContent>
        </Card>
      </RouterLink>

      <DebtorDialog
        v-model:open="editOpen"
        :debtor-id="debtor.id"
        :initial-name="debtor.name"
        :initial-phone="debtor.phone"
        :initial-document="debtor.document"
        :initial-note="debtor.note"
        :initial-photo="debtor.photo"
        @updated="load"
      />
    </template>
  </div>
</template>
