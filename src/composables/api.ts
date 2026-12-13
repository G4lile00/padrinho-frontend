const TOKEN_KEY = 'gestao_emprestimos_token';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// H3: o token vive em sessionStorage — morre quando o navegador fecha.
// Quem pegar o dispositivo depois precisa digitar a senha de novo, que é
// a chave dos dados (modelo zero-knowledge). localStorage sobreviveria ao
// reinício e manteria a sessão aberta por até 2 h para quem achou o aparelho.
export function getToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
}

// Higiene (H3): apagar token deixado no localStorage por versões antigas —
// instalações pré-correção guardavam a sessão lá, e o navegador deixaria de
// ser um cofre paralelo só quando a chave morrer de fato.
localStorage.removeItem(TOKEN_KEY);

// M1: 401 no meio do uso (TTL vencido, sessão liberada manualmente) →
// limpar o estado e voltar ao login. O handler é registrado pelo composable
// de autenticação para evitar importação circular (api → router → auth → api).
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: () => void): void {
  onUnauthorized = fn;
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown } = {}
): Promise<T> {
  const token = getToken();
  const res = await fetch(path, {
    method: options.method ?? (options.body !== undefined ? 'POST' : 'GET'),
    headers: {
      // Content-Type só com corpo: POST sem body (logout, congelar) com
      // "Content-Type: application/json" vazio seria rejeitado pelo Fastify.
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // 401 em rota protegida = a sessão morreu: derruba o estado local e
    // volta ao login. Já os endpoints /api/auth/* devolvem 401 por
    // credencial errada (senha/código incorreto) — esses NÃO podem
    // disparar o redirecionamento, senão errar a senha "deslogaria".
    if (res.status === 401 && !path.startsWith('/api/auth/')) {
      setToken(null);
      onUnauthorized?.();
    }
    throw new ApiError(res.status, (data as any).error ?? `Erro ${res.status}`);
  }
  return data as T;
}
