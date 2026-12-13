<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/composables/auth';

const router = useRouter();
const { recuperar } = useAuth();

const user = ref('');
const N = 6;
const words = ref<string[]>(Array(N).fill(''));
const inputs = ref<HTMLInputElement[]>([]);
const password = ref('');
const confirm = ref('');
const error = ref('');
const busy = ref(false);

const phrase = () => words.value.map((w) => w.trim()).filter(Boolean).join(' ');
const filled = () => words.value.filter((w) => w.trim().length > 0).length;

function focusSlot(i: number) {
  const idx = Math.min(N - 1, Math.max(0, i));
  inputs.value[idx]?.focus();
}

/** Limpa a palavra: sem espaços internos (espaço avança de slot). */
function sanitize(w: string): string {
  return w.replace(/\s+/g, '');
}

function onInput(i: number, e: Event) {
  const v = sanitize((e.target as HTMLInputElement).value);
  words.value[i] = v;
  // colou a frase inteira? distribui a partir do slot atual
  if (v.includes('')) {
    /* noop — sanitize já removeu espaços; colagem é tratada em onPaste */
  }
  if (v.length > 0 && i < N - 1) focusSlot(i + 1);
}

function onKeydown(i: number, e: KeyboardEvent) {
  if (e.key === ' ' || e.key === 'Tab') {
    if (e.key === ' ') e.preventDefault();
    focusSlot(i + 1);
  } else if (e.key === 'Backspace' && words.value[i].length === 0 && i > 0) {
    e.preventDefault();
    focusSlot(i - 1);
  } else if (e.key === 'ArrowLeft' && i > 0) {
    e.preventDefault();
    focusSlot(i - 1);
  } else if (e.key === 'ArrowRight' && i < N - 1) {
    e.preventDefault();
    focusSlot(i + 1);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (filled() === N) submit();
  }
}

/** Colou "bala cavalo estrela ..." → cada palavra cai num slot a partir do atual. */
function onPaste(i: number, e: ClipboardEvent) {
  const text = e.clipboardData?.getData('text') ?? '';
  const parts = text.trim().split(/\s+/).filter(Boolean);
  if (parts.length > 1) {
    e.preventDefault();
    for (let k = 0; k < parts.length && i + k < N; k++) {
      words.value[i + k] = parts[k];
    }
    focusSlot(Math.min(N - 1, i + parts.length));
  }
}

async function submit() {
  error.value = '';
  if (!user.value.trim()) {
    error.value = 'Preencha o usuário';
    return;
  }
  if (filled() !== N) {
    error.value = `Preencha as ${N} palavras do código (a ordem importa)`;
    return;
  }
  if (password.value.length < 6) {
    error.value = 'A nova senha precisa ter no mínimo 6 caracteres';
    return;
  }
  if (password.value !== confirm.value) {
    error.value = 'As senhas não conferem';
    return;
  }
  busy.value = true;
  try {
    await recuperar(user.value.trim(), phrase(), password.value);
    router.push('/');
  } catch (e: any) {
    error.value = e.message ?? 'Falha na recuperação';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="flex min-h-dvh flex-col justify-center px-4 py-8">
    <div class="mb-6 text-center">
      <h1 class="text-xl font-bold tracking-tight">Recuperar acesso</h1>
      <p class="mt-1 text-sm text-muted-foreground">
        Use o código de 6 palavras que você guardou no cadastro para definir uma nova senha.
      </p>
    </div>

    <Card>
      <CardHeader>
        <CardTitle>Código de recuperação</CardTitle>
        <CardDescription>
          A ordem das palavras importa. Depois de 3 tentativas erradas a conta é
          bloqueada e precisa de liberação manual.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form class="space-y-4" @submit.prevent="submit">
          <div class="space-y-2">
            <Label for="user">Usuário</Label>
            <Input id="user" v-model="user" autocomplete="username" placeholder="seu usuário" />
          </div>

          <div class="space-y-2">
            <Label>As 6 palavras</Label>
            <div class="grid grid-cols-3 gap-2 sm:grid-cols-6">
              <div v-for="(w, i) in words" :key="i" class="relative">
                <input
                  :ref="(el) => { if (el) inputs[i] = el as HTMLInputElement }"
                  :value="w"
                  type="text"
                  inputmode="text"
                  autocapitalize="none"
                  autocorrect="off"
                  autocomplete="off"
                  spellcheck="false"
                  class="h-11 w-full rounded-md border bg-background px-1 pt-4 text-center text-sm font-medium lowercase outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  :class="w.trim() ? 'border-primary/50' : ''"
                  :aria-label="`Palavra ${i + 1} de ${N}`"
                  @input="onInput(i, $event)"
                  @keydown="onKeydown(i, $event)"
                  @paste="onPaste(i, $event)"
                />
                <span class="pointer-events-none absolute left-1/2 top-0.5 -translate-x-1/2 text-[10px] text-muted-foreground">
                  {{ i + 1 }}
                </span>
              </div>
            </div>
            <p class="text-xs text-muted-foreground">
              Uma palavra em cada caixinha. Também pode colar a frase inteira em
              qualquer caixinha que ela se distribui sozinha. Acentos e maiúsculas são ignorados.
            </p>
          </div>

          <div class="space-y-2">
            <Label for="pass">Nova senha</Label>
            <Input id="pass" v-model="password" type="password" autocomplete="new-password" placeholder="mínimo 6 caracteres" />
          </div>
          <div class="space-y-2">
            <Label for="confirm">Confirmar nova senha</Label>
            <Input id="confirm" v-model="confirm" type="password" autocomplete="new-password" />
          </div>

          <p v-if="error" class="text-sm font-medium text-destructive">{{ error }}</p>

          <Button type="submit" class="w-full" :disabled="busy">
            {{ busy ? 'Aguarde...' : 'Definir nova senha e entrar' }}
          </Button>
          <Button
            type="button"
            variant="ghost"
            class="w-full text-muted-foreground"
            @click="router.push('/login')"
          >
            Voltar para o login
          </Button>
        </form>
      </CardContent>
    </Card>
  </div>
</template>
