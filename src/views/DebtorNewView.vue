<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/composables/api';
import { maskPhone, maskDoc } from '@/lib/masks';
import DebtorPhotoField from '@/components/DebtorPhotoField.vue';

const route = useRoute();
const router = useRouter();

// se veio do fluxo "novo empréstimo", volta pra lá com o devedor já selecionado
const voltarParaEmprestimo = route.query.voltar === 'emprestimo';

const name = ref(String(route.query.nome ?? ''));
const phone = ref('');
const document_ = ref('');
const note = ref('');
const photo = ref<string | null>(null);
const error = ref('');
const busy = ref(false);

async function save() {
  error.value = '';
  if (!name.value.trim()) {
    error.value = 'Informe nome ou apelido';
    return;
  }
  busy.value = true;
  try {
    const r = await api<{ id: number }>('/api/debtors', {
      body: {
        name: name.value.trim(),
        phone: phone.value.trim() || null,
        document: document_.value.trim() || null,
        note: note.value.trim() || null,
        photo: photo.value,
      },
    });
    if (voltarParaEmprestimo) {
      router.replace(`/emprestimos/novo?debtor=${r.id}`);
    } else {
      router.push('/devedores');
    }
  } catch (e: any) {
    error.value = e.message;
    busy.value = false;
  }
}
</script>

<template>
  <div class="px-4 pt-6">
    <header class="mb-4 flex items-center gap-2">
      <Button variant="ghost" size="icon" @click="$router.back()">
        <span class="text-lg">&larr;</span>
      </Button>
      <h1 class="text-xl font-bold tracking-tight">Novo devedor</h1>
    </header>

    <Card>
      <CardContent class="p-4">
        <form class="space-y-4" @submit.prevent="save">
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
            <p class="text-xs text-muted-foreground">
              Fica criptografado no banco, junto com o resto dos dados.
            </p>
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
          <Button type="submit" class="w-full" :disabled="busy">
            {{ busy ? 'Salvando...' : 'Salvar devedor' }}
          </Button>
        </form>
      </CardContent>
    </Card>
  </div>
</template>
