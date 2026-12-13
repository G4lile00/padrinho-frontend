import { createRouter, createWebHistory } from 'vue-router';
import { useAuth } from './composables/auth';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', name: 'login', component: () => import('./views/LoginView.vue'), meta: { public: true } },
    { path: '/recuperar', name: 'recuperar', component: () => import('./views/RecoveryView.vue'), meta: { public: true } },
    { path: '/', name: 'dashboard', component: () => import('./views/DashboardView.vue') },
    { path: '/emprestimos', name: 'loans', component: () => import('./views/LoansView.vue') },
    { path: '/emprestimos/novo', name: 'loan-new', component: () => import('./views/LoanNewView.vue') },
    { path: '/emprestimos/:id', name: 'loan-detail', component: () => import('./views/LoanDetailView.vue') },
    { path: '/devedores', name: 'debtors', component: () => import('./views/DebtorsView.vue') },
    { path: '/devedores/novo', name: 'debtor-new', component: () => import('./views/DebtorNewView.vue') },
    { path: '/devedores/:id', name: 'debtor-detail', component: () => import('./views/DebtorDetailView.vue') },
    { path: '/calendario', name: 'calendar', component: () => import('./views/CalendarView.vue') },
    { path: '/configuracoes', name: 'settings', component: () => import('./views/SettingsView.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
});

router.beforeEach((to) => {
  const { username, ready } = useAuth();
  if (!to.meta.public && ready.value && !username.value) {
    return { name: 'login' };
  }
  if (to.name === 'login' && username.value) {
    return { name: 'dashboard' };
  }
  return true;
});

export { router };
