import { createApp } from 'vue';
import './assets/index.css';
import App from './App.vue';
import { router } from './router';
import { useAuth } from './composables/auth';

const app = createApp(App);
app.use(router);

const auth = useAuth();
auth.init().finally(() => {
  app.mount('#app');
});
