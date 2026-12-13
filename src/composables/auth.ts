import { ref } from 'vue';
import { api, setToken, getToken, setUnauthorizedHandler } from './api';
import { router } from '../router';

const username = ref<string | null>(null);
const ready = ref(false);

// M1: sessão morreu no servidor (TTL de 2 h vencido, conta SUSPEITA liberada
// e trocada) → estado local limpo e volta para o login em qualquer tela.
setUnauthorizedHandler(() => {
  username.value = null;
  router.push({ name: 'login' });
});

export function useAuth() {
  async function init(): Promise<void> {
    if (getToken()) {
      try {
        const me = await api<{ username: string }>('/api/me');
        username.value = me.username;
      } catch {
        setToken(null);
      }
    }
    ready.value = true;
  }

  async function login(user: string, password: string): Promise<void> {
    const r = await api<{ token: string; username: string }>('/api/auth/login', {
      body: { username: user, password },
    });
    setToken(r.token);
    username.value = r.username;
  }

  /** Devolve o código de recuperação para ser mostrado UMA vez. */
  async function register(user: string, password: string): Promise<string> {
    const r = await api<{ token: string; username: string; recoveryPhrase: string }>(
      '/api/auth/register',
      { body: { username: user, password } }
    );
    setToken(r.token);
    username.value = r.username;
    return r.recoveryPhrase;
  }

  /** Recupera o acesso com o código de 6 palavras e já entra logado. */
  async function recuperar(user: string, phrase: string, newPassword: string): Promise<void> {
    const r = await api<{ token: string; username: string }>('/api/auth/recuperar', {
      body: { username: user, phrase, newPassword },
    });
    setToken(r.token);
    username.value = r.username;
  }

  /** Troca a senha: o servidor re-wrappa a DEK, nada é recriptografado. */
  async function trocarSenha(currentPassword: string, newPassword: string): Promise<void> {
    await api('/api/auth/senha', {
      method: 'PUT',
      body: { currentPassword, newPassword },
    });
  }

  /** Gera um novo código de recuperação (exige a senha atual). */
  async function regenerarFrase(currentPassword: string): Promise<string> {
    const r = await api<{ recoveryPhrase: string }>('/api/auth/recuperacao/regenerar', {
      body: { currentPassword },
    });
    return r.recoveryPhrase;
  }

  async function logout(): Promise<void> {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setToken(null);
    username.value = null;
  }

  return { username, ready, init, login, register, recuperar, trocarSenha, regenerarFrase, logout };
}
