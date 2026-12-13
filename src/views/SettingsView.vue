<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { KeyRound, LogOut, RefreshCcw, BellRing } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import RecoveryPhraseCard from '@/components/RecoveryPhraseCard.vue';
import { useAuth } from '@/composables/auth';
import { notificationPermission, requestNotifications, type NotifyPermission } from '@/lib/notify';

const router = useRouter();
const { username, trocarSenha, regenerarFrase, logout } = useAuth();

// ---- trocar senha ----
const senhaAtual = ref('');
const novaSenha = ref('');
const confirmar = ref('');
const senhaMsg = ref('');
const senhaErro = ref('');
const senhaBusy = ref(false);

async function salvarSenha() {
  senhaErro.value = '';
  senhaMsg.value = '';
  if (novaSenha.value.length < 6) {
    senhaErro.value = 'A nova senha precisa ter no mínimo 6 caracteres';
    return;
  }
  if (novaSenha.value !== confirmar.value) {
    senhaErro.value = 'As senhas não conferem';
    return;
  }
  senhaBusy.value = true;
  try {
    await trocarSenha(senhaAtual.value, novaSenha.value);
    senhaMsg.value = 'Senha alterada! Seus dados continuam os mesmos.';
    senhaAtual.value = '';
    novaSenha.value = '';
    confirmar.value = '';
  } catch (e: any) {
    senhaErro.value = e.message ?? 'Falha ao trocar a senha';
  } finally {
    senhaBusy.value = false;
  }
}

// ---- regenerar código de recuperação ----
const regOpen = ref(false);
const regSenha = ref('');
const regErro = ref('');
const regBusy = ref(false);
const regWords = ref<string[] | null>(null);
const regConfirmed = ref(false);

async function gerarFrase() {
  regErro.value = '';
  regBusy.value = true;
  try {
    const phrase = await regenerarFrase(regSenha.value);
    regWords.value = phrase.split(' ');
    regConfirmed.value = false;
    regSenha.value = '';
  } catch (e: any) {
    regErro.value = e.message ?? 'Falha ao gerar o novo código';
  } finally {
    regBusy.value = false;
  }
}

async function sair() {
  await logout();
  router.push('/login');
}

// ---- notificações do navegador para dívidas em atraso ----
const notifyPermission = ref<NotifyPermission>(notificationPermission());
const notifyMsg = ref('');

async function ativarNotificacoes() {
  notifyMsg.value = '';
  const p = await requestNotifications();
  notifyPermission.value = p;
  if (p === 'granted') {
    notifyMsg.value = 'Notificações ativadas! Você receberá um aviso quando houver dívidas em atraso.';
  } else if (p === 'denied') {
    notifyMsg.value = 'O navegador bloqueou as notificações. Libere nas configurações do site.';
  } else if (p === 'unsupported') {
    notifyMsg.value = 'Este navegador não suporta notificações.';
  }
}
</script>

<template>
  <div class="px-4 pt-6">
    <header class="mb-4 flex items-center gap-2">
      <h1 class="text-xl font-bold tracking-tight">Ajustes</h1>
    </header>

    <p class="mb-4 text-sm text-muted-foreground">Conta de <span class="font-medium">{{ username }}</span></p>

    <!-- Trocar senha -->
    <Card class="mb-4">
      <CardHeader class="pb-2">
        <CardTitle class="flex items-center gap-2 text-sm font-medium">
          <KeyRound class="size-4 text-primary" /> Trocar senha
        </CardTitle>
      </CardHeader>
      <CardContent class="p-4 pt-0">
        <form class="space-y-3" @submit.prevent="salvarSenha">
          <div class="space-y-2">
            <Label for="cur">Senha atual</Label>
            <Input id="cur" v-model="senhaAtual" type="password" autocomplete="new-password" />
          </div>
          <div class="space-y-2">
            <Label for="new">Nova senha</Label>
            <Input id="new" v-model="novaSenha" type="password" autocomplete="new-password" placeholder="mínimo 6 caracteres" />
          </div>
          <div class="space-y-2">
            <Label for="cnf">Confirmar nova senha</Label>
            <Input id="cnf" v-model="confirmar" type="password" autocomplete="new-password" />
          </div>
          <p v-if="senhaErro" class="text-sm font-medium text-destructive">{{ senhaErro }}</p>
          <p v-if="senhaMsg" class="text-sm font-medium text-success">{{ senhaMsg }}</p>
          <Button type="submit" :disabled="senhaBusy" class="w-full">
            {{ senhaBusy ? 'Salvando...' : 'Salvar nova senha' }}
          </Button>
        </form>
      </CardContent>
    </Card>

    <!-- Código de recuperação -->
    <Card class="mb-4">
      <CardHeader class="pb-2">
        <CardTitle class="flex items-center gap-2 text-sm font-medium">
          <RefreshCcw class="size-4 text-primary" /> Código de recuperação
        </CardTitle>
      </CardHeader>
      <CardContent class="space-y-3 p-4 pt-0">
        <p class="text-sm text-muted-foreground">
          As 6 palavras que recuperam seus dados se você esquecer a senha.
          Se acha que alguém as viu, ou perdeu o papel, gere um novo código —
          o antigo deixa de funcionar.
        </p>
        <Button v-if="!regOpen" variant="outline" class="w-full" @click="regOpen = true">
          Gerar novo código
        </Button>
        <form v-else-if="!regWords" class="space-y-3" @submit.prevent="gerarFrase">
          <div class="space-y-2">
            <Label for="regpass">Confirme sua senha atual</Label>
            <Input id="regpass" v-model="regSenha" type="password" autocomplete="new-password" />
          </div>
          <p v-if="regErro" class="text-sm font-medium text-destructive">{{ regErro }}</p>
          <Button type="submit" :disabled="regBusy" class="w-full">
            {{ regBusy ? 'Gerando...' : 'Confirmar e gerar' }}
          </Button>
        </form>
        <template v-else>
          <RecoveryPhraseCard v-model:confirmed="regConfirmed" :words="regWords" @confirm="regWords = null" />
        </template>
      </CardContent>
    </Card>

    <!-- Notificações -->
    <Card class="mb-4">
      <CardHeader class="pb-2">
        <CardTitle class="flex items-center gap-2 text-sm font-medium">
          <BellRing class="size-4 text-primary" /> Notificações
        </CardTitle>
      </CardHeader>
      <CardContent class="space-y-3 p-4 pt-0">
        <p class="text-sm text-muted-foreground">
          Receba um aviso no celular quando houver dívidas em atraso. O app avisa no máximo uma vez por dia.
        </p>
        <p v-if="notifyPermission === 'granted'" class="text-sm font-medium text-success">
          Notificações ativadas.
        </p>
        <Button
          v-else
          variant="outline"
          class="w-full"
          @click="ativarNotificacoes"
        >
          <BellRing class="size-4" /> Ativar notificações
        </Button>
        <p v-if="notifyMsg" class="text-sm text-muted-foreground">{{ notifyMsg }}</p>
      </CardContent>
    </Card>

    <!-- Sair -->
    <Card>
      <CardContent class="p-4">
        <Button variant="outline" class="w-full text-destructive" @click="sair">
          <LogOut class="size-4" /> Sair da conta
        </Button>
      </CardContent>
    </Card>
  </div>
</template>
