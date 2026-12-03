/**
 * SGEC - Cliente HTTP base (Fetch API) para a API Node + PostgreSQL.
 * Devolve { data, status } como o Axios, envia o token JWT e trata erros em um só lugar.
 */

export class ApiError extends Error {
  constructor({ message, status, data, isNetworkError = false }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    this.isNetworkError = isNetworkError;
  }
}

const DEFAULT_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
const SESSION_KEY = 'sgec:react:session';

function readSession() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY) || window.localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function clearSession() {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
    window.localStorage.removeItem(SESSION_KEY);
  } catch { /* ignora */ }
}

// A API responde { error: "mensagem" }
function extractErrorMessage(data, status) {
  if (typeof data === 'string' && data) return data;
  if (data?.error) return data.error;
  if (data?.message) return data.message;
  switch (status) {
    case 401: return 'Sessão expirada. Faça login novamente.';
    case 403: return 'Você não tem permissão para realizar esta operação.';
    case 404: return 'Registro não encontrado.';
    default: return `Falha na requisição (código ${status}).`;
  }
}

async function request(endpoint, { method = 'GET', body, params, timeoutMs = 10000, baseURL = DEFAULT_BASE_URL } = {}) {
  let url = `${baseURL.replace(/\/$/, '')}/${endpoint.replace(/^\//, '')}`;
  if (params) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') query.append(k, String(v)); });
    const qs = query.toString();
    if (qs) url += `?${qs}`;
  }

  const token = readSession()?.token;
  const headers = {
    Accept: 'application/json',
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, signal: controller.signal });
    clearTimeout(timer);
    const isJson = (response.headers.get('content-type') || '').includes('application/json');
    const data = isJson ? await response.json().catch(() => null) : await response.text();

    if (!response.ok) {
      const isAuthCall = endpoint.startsWith('/auth/login') || endpoint.startsWith('/auth/register');
      if (response.status === 401 && !isAuthCall && typeof window !== 'undefined') {
        clearSession();
        window.location.href = '/login';
      }
      throw new ApiError({ message: extractErrorMessage(data, response.status), status: response.status, data });
    }
    return { data, status: response.status };
  } catch (error) {
    clearTimeout(timer);
    if (error instanceof ApiError) throw error;
    throw new ApiError({
      message: error.name === 'AbortError'
        ? 'A API demorou demais para responder.'
        : `Não foi possível conectar à API (${baseURL}). Ela está rodando?`,
      status: 0,
      data: null,
      isNetworkError: true,
    });
  }
}

export const httpClient = {
  get: (url, options) => request(url, { ...options, method: 'GET' }),
  post: (url, body, options) => request(url, { ...options, method: 'POST', body }),
  put: (url, body, options) => request(url, { ...options, method: 'PUT', body }),
  delete: (url, options) => request(url, { ...options, method: 'DELETE' }),
  baseURL: DEFAULT_BASE_URL,
};

export default httpClient;
