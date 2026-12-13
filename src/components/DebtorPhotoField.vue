<script setup lang="ts">
import { ref } from 'vue';
import { Button } from '@/components/ui/button';
import { fileToPhotoDataUrl } from '@/lib/photo';

const props = defineProps<{ modelValue: string | null }>();
const emit = defineEmits<{ (e: 'update:modelValue', v: string | null): void }>();

const error = ref('');
const busy = ref(false);
const inputEl = ref<HTMLInputElement | null>(null);

async function onPick(e: Event) {
  const el = e.target as HTMLInputElement;
  const f = el.files?.[0];
  el.value = ''; // permite reescolher o mesmo arquivo
  if (!f) return;
  error.value = '';
  busy.value = true;
  try {
    emit('update:modelValue', await fileToPhotoDataUrl(f));
  } catch (err: any) {
    error.value = err.message;
  } finally {
    busy.value = false;
  }
}

function remove() {
  error.value = '';
  emit('update:modelValue', null);
}
</script>

<template>
  <div class="flex items-center gap-3">
    <div class="size-20 shrink-0 overflow-hidden rounded-full border bg-muted">
      <img v-if="props.modelValue" :src="props.modelValue" alt="Foto do devedor" class="size-full object-cover" />
      <div v-else class="grid size-full place-items-center text-[10px] text-muted-foreground">sem foto</div>
    </div>
    <div class="min-w-0 space-y-1.5">
      <div class="flex gap-2">
        <Button type="button" variant="outline" size="sm" :disabled="busy" @click="inputEl?.click()">
          {{ busy ? 'Processando...' : props.modelValue ? 'Trocar foto' : 'Adicionar foto' }}
        </Button>
        <Button
          v-if="props.modelValue"
          type="button"
          variant="outline"
          size="sm"
          class="text-destructive"
          @click="remove"
        >
          Remover
        </Button>
      </div>
      <p class="text-xs text-muted-foreground">Salva criptografada junto ao cadastro.</p>
      <p v-if="error" class="text-xs text-destructive">{{ error }}</p>
    </div>
    <input ref="inputEl" type="file" accept="image/*" capture="environment" class="hidden" @change="onPick" />
  </div>
</template>
