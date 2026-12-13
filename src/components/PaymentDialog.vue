<script setup lang="ts">
import { ref, watch } from 'vue';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/composables/api';
import { maskMoney, parseMoney } from '@/lib/masks';
import { formatMoney, todayISO } from '@/lib/format';

const props = defineProps<{
  open: boolean;
  loanId: number;
  suggestedAmountCents?: number;
}>();

const emit = defineEmits<{
  (e: 'update:open', v: boolean): void;
  (e: 'saved'): void;
}>();

const amount = ref('');
const paidAt = ref(todayISO());
const note = ref('');
const error = ref('');
const busy = ref(false);

watch(
  () => props.open,
  (v) => {
    if (v) {
      const suggested = props.suggestedAmountCents ?? 0;
      if (suggested > 0) {
        amount.value = maskMoney((suggested / 100).toFixed(2).replace('.', ','));
      } else {
        amount.value = '';
      }
      paidAt.value = todayISO();
      note.value = '';
      error.value = '';
    }
  }
);

async function save() {
  error.value = '';
  const value = parseMoney(amount.value);
  if (value === null || value <= 0) {
    error.value = 'Informe o valor recebido';
    return;
  }
  busy.value = true;
  try {
    await api(`/api/loans/${props.loanId}/payments`, {
      body: { amount: value, paidAt: paidAt.value, note: note.value.trim() || undefined },
    });
    emit('saved');
    emit('update:open', false);
  } catch (e: any) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Registrar pagamento</DialogTitle>
        <DialogDescription v-if="suggestedAmountCents">
          Valor da próxima cobrança: {{ formatMoney(suggestedAmountCents) }}
        </DialogDescription>
      </DialogHeader>
      <div class="space-y-3">
        <div class="space-y-2">
          <Label for="pamount">Valor recebido (R$)</Label>
          <Input
            id="pamount"
            v-model="amount"
            inputmode="decimal"
            placeholder="0,00"
            @input="amount = maskMoney(amount)"
          />
        </div>
        <div class="space-y-2">
          <Label for="pdate">Data</Label>
          <Input id="pdate" v-model="paidAt" type="date" />
        </div>
        <div class="space-y-2">
          <Label for="pnote">Observação (opcional)</Label>
          <Input id="pnote" v-model="note" placeholder="ex.: pix" />
        </div>
        <p v-if="error" class="text-sm font-medium text-destructive">{{ error }}</p>
      </div>
      <DialogFooter>
        <Button class="w-full" :disabled="busy" @click="save">
          {{ busy ? 'Salvando...' : 'Registrar' }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
