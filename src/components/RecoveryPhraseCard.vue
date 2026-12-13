<script setup lang="ts">
import { AlertTriangle, ShieldCheck } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

defineProps<{ words: string[] }>();
const emit = defineEmits<{ (e: 'confirm'): void }>();
const confirmed = defineModel<boolean>('confirmed', { default: false });
</script>

<template>
  <Card class="border-primary/40">
    <CardContent class="space-y-4 p-4">
      <div class="flex items-start gap-2.5">
        <ShieldCheck class="mt-0.5 size-5 shrink-0 text-primary" />
        <div>
          <p class="font-semibold">Seu código de recuperação</p>
          <p class="text-sm text-muted-foreground">
            6 palavras que recuperam seus dados se você esquecer a senha.
          </p>
        </div>
      </div>

      <div class="grid grid-cols-3 gap-2">
        <div
          v-for="(w, i) in words"
          :key="i"
          class="rounded-md border bg-muted/50 px-2 py-2 text-center"
        >
          <span class="block text-[10px] text-muted-foreground">{{ i + 1 }}</span>
          <span class="font-mono text-sm font-semibold">{{ w }}</span>
        </div>
      </div>

      <div class="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3">
        <AlertTriangle class="mt-0.5 size-4 shrink-0 text-destructive" />
        <p class="text-xs text-muted-foreground">
          <span class="font-semibold text-destructive">Guarde essas palavras em papel,</span>
          em lugar seguro. Elas aparecem só esta vez: o sistema não as guarda.
          Sem a senha e sem este código, não há como recuperar os dados.
        </p>
      </div>

      <label class="flex items-start gap-2 text-sm">
        <input v-model="confirmed" type="checkbox" class="mt-0.5 size-4 accent-primary" />
        Anotei as 6 palavras em um lugar seguro (papel ou gerenciador de senhas).
      </label>

      <Button class="w-full" size="lg" :disabled="!confirmed" @click="emit('confirm')">
        Continuar
      </Button>
    </CardContent>
  </Card>
</template>
