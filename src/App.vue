<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useAuth } from './composables/auth';
import BottomNav from './components/BottomNav.vue';

const route = useRoute();
const { username } = useAuth();

const showNav = computed(() => !!username.value);
const key = computed(() => route.fullPath);
</script>

<template>
  <div class="mx-auto min-h-dvh w-full max-w-md pb-24">
    <RouterView :key="key" />
    <BottomNav v-if="showNav" />
  </div>
</template>
