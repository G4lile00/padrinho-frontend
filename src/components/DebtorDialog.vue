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
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/composables/api';
import { maskPhone, maskDoc } from '@/lib/masks';
import DebtorPhotoField from '@/components/DebtorPhotoField.vue';

const props = defineProps<{
  open: boolean;
  debtorId?: number | null;
  initialName?: string;
  initialPhone?: string | null;
  initialDocument?: string | null;
  initialNote?: string | null;
  initialPhoto?: string | null;
}>();

const emit = defineEmits<{
  (e: 'update:open', v: boolean): void;
  (e: 'created', id: number): void;
  (e: 'updated'): void;
}>();

const name = ref('');
const phone = ref('');
const document_ = ref('');
const note = ref('');
const photo = ref<string | null>(null);
const error = ref('');
const busy = ref(false);

watch(
  () => props.open,
  (v) => {
    if (v) {
      name.value = props.initialName ?? '';
      phone.value = props.initialPhone ?? '';
      document_.value = props.initialDocument ?? '';
      note.value = props.initialNote ?? '';
      photo.value = props.initialPhoto ?? null;
      error.value = '';
    }
  }
);

async function save() {
  error.value = '';
  if (!name.value.trim()) {
    error.value = 'Informe nome ou apelido';
    return;
  }
  busy.value = true;
  try {
    if (props.debtorId) {
      await api(`/api/debtors/${props.debtorId}`, {
        method: 'PUT',
        body: {
          name: name.value.trim(),
          phone: phone.value.trim() || null,
          document: document_.value.trim() || null,
          note: note.value.trim() || null,
          photo: photo.value,
        },
      });
      emit('updated');
    } else {
      const r = await api<{ id: number }>('/api/debtors', {
        body: {
          name: name.value.trim(),
          phone: phone.value.trim() || null,
          document: document_.value.trim() || null,
          note: note.value.trim() || null,
          photo: photo.value,
        },
      });
      emit('created', r.id);
    }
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
        <DialogTitle>{{ debtorId ? 'Editar devedor' : 'Novo devedor' }}</DialogTitle>
        <DialogDescription>
          Use apelidos se preferir — nome e contato ficam criptografados no banco.
        </DialogDescription>
      </DialogHeader>
      <div class="space-y-3">
        <div class="space-y-2">
          <Label for="dname">Nome / apelido *</Label>
          <Input id="dname" v-model="name" placeholder="ex.: João da padaria" />
        </div>
        <div class="space-y-2">
          <Label for="dphone">Contato (opcional)</Label>
          <Input
            id="dphone"
            v-model="phone"
            inputmode="tel"
            placeholder="(11) 9 8765-4321"
            @input="phone = maskPhone(phone)"
          />
        </div>
        <div class="space-y-2">
          <Label for="ddoc">CPF / CNPJ (opcional)</Label>
          <Input
            id="ddoc"
            v-model="document_"
            inputmode="numeric"
            placeholder="000.000.000-00"
            @input="document_ = maskDoc(document_)"
          />
        </div>
        <div class="space-y-2">
          <Label>Foto (opcional)</Label>
          <DebtorPhotoField v-model="photo" />
        </div>
        <div class="space-y-2">
          <Label for="dnote">Observação (opcional)</Label>
          <Textarea id="dnote" v-model="note" rows="2" placeholder="ex.: colega de trabalho" />
        </div>
        <p v-if="error" class="text-sm font-medium text-destructive">{{ error }}</p>
      </div>
      <DialogFooter>
        <Button class="w-full" :disabled="busy" @click="save">
          {{ busy ? 'Salvando...' : 'Salvar' }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
