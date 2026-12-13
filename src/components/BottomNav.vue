<script setup lang="ts">
import { useRoute } from 'vue-router';
import { LayoutDashboard, HandCoins, Users, CalendarDays, Settings } from '@lucide/vue';

const route = useRoute();

const items = [
  { to: '/', label: 'Início', icon: LayoutDashboard, exact: true },
  { to: '/emprestimos', label: 'Empréstimos', icon: HandCoins, exact: false },
  { to: '/devedores', label: 'Devedores', icon: Users, exact: false },
  { to: '/calendario', label: 'Agenda', icon: CalendarDays, exact: false },
  { to: '/configuracoes', label: 'Ajustes', icon: Settings, exact: false },
];

function isActive(to: string, exact: boolean): boolean {
  if (exact) return route.path === to;
  return route.path.startsWith(to);
}
</script>

<template>
  <nav
    class="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80"
    style="padding-bottom: env(safe-area-inset-bottom)"
  >
    <div class="mx-auto flex w-full max-w-md">
      <RouterLink
        v-for="item in items"
        :key="item.to"
        :to="item.to"
        class="flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium"
        :class="isActive(item.to, item.exact) ? 'text-primary' : 'text-muted-foreground'"
      >
        <component :is="item.icon" class="size-5" />
        {{ item.label }}
      </RouterLink>
    </div>
  </nav>
</template>
