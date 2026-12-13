<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import RecoveryPhraseCard from '@/components/RecoveryPhraseCard.vue';
import { useAuth } from '@/composables/auth';

const router = useRouter();
const { login, register } = useAuth();

const mode = ref<'login' | 'register'>('login');
const user = ref('');
const password = ref('');
const confirm = ref('');
const error = ref('');
const busy = ref(false);

// frase de recuperação recém-gerada no cadastro (mostrada UMA vez)
const recoveryWords = ref<string[] | null>(null);
const phraseConfirmed = ref(false);

async function submit() {
  error.value = '';
  if (!user.value.trim() || !password.value) {
    error.value = 'Preencha usuário e senha';
    return;
  }
  if (mode.value === 'register' && password.value !== confirm.value) {
    error.value = 'As senhas não conferem';
    return;
  }
  busy.value = true;
  try {
    if (mode.value === 'login') {
      await login(user.value.trim(), password.value);
      router.push('/');
    } else {
      const phrase = await register(user.value.trim(), password.value);
      recoveryWords.value = phrase.split(' ');
    }
  } catch (e: any) {
    error.value = e.message ?? 'Falha na autenticação';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <!-- cadastro feito: mostra o código de recuperação antes de entrar -->
  <div v-if="recoveryWords" class="flex min-h-dvh flex-col justify-center px-4 py-8">
    <RecoveryPhraseCard
      v-model:confirmed="phraseConfirmed"
      :words="recoveryWords"
      @confirm="router.push('/')"
    />
  </div>

  <div v-else class="flex min-h-dvh flex-col justify-center px-4 py-8">
    <div class="mb-8 text-center">
      <div class="mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
        <span class="text-2xl font-bold">R$</span>
      </div>
      <h1 class="text-2xl font-bold tracking-tight">Gestão de Empréstimos</h1>
      <p class="mt-1 text-sm text-muted-foreground">
        Seus empréstimos criptografados com a sua senha
      </p>
    </div>

    <Card>
      <CardHeader>
        <CardTitle>{{ mode === 'login' ? 'Entrar' : 'Criar conta' }}</CardTitle>
        <CardDescription>
          {{
            mode === 'login'
              ? 'Use seu usuário e senha para desbloquear os valores'
              : 'Ao criar a conta você recebe um código de recuperação de 6 palavras — guarde bem'
          }}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form class="space-y-4" @submit.prevent="submit">
          <div class="space-y-2">
            <Label for="user">Usuário</Label>
            <Input id="user" v-model="user" autocomplete="username" placeholder="seu usuário" />
          </div>
          <div class="space-y-2">
            <Label for="pass">Senha</Label>
            <Input id="pass" v-model="password" type="password" autocomplete="new-password" placeholder="mínimo 6 caracteres" />
            <p class="text-xs text-muted-foreground">
              Evite deixar o navegador salvar esta senha — ela é a chave dos seus dados.
            </p>
          </div>
          <div v-if="mode === 'register'" class="space-y-2">
            <Label for="confirm">Confirmar senha</Label>
            <Input id="confirm" v-model="confirm" type="password" autocomplete="new-password" />
          </div>

          <p v-if="error" class="text-sm font-medium text-destructive">{{ error }}</p>

          <Button type="submit" class="w-full" :disabled="busy">
            {{ busy ? 'Aguarde...' : mode === 'login' ? 'Entrar' : 'Criar conta' }}
          </Button>
          <Button
            type="button"
            variant="ghost"
            class="w-full"
            @click="mode = mode === 'login' ? 'register' : 'login'; error = ''"
          >
            {{
              mode === 'login'
                ? 'Não tem conta? Criar agora'
                : 'Já tem conta? Fazer login'
            }}
          </Button>
          <Button
            v-if="mode === 'login'"
            type="button"
            variant="ghost"
            class="w-full text-muted-foreground"
            @click="router.push('/recuperar')"
          >
            Esqueci minha senha — recuperar com o código
          </Button>
        </form>
      </CardContent>
    </Card>
  </div>
</template>
