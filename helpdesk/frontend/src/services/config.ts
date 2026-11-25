const origemApi = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

const origem = import.meta.env.DEV ? `${window.location.origin}/api` : origemApi;

export const API_URL = origem;

export const WS_BASE = origem.replace(/^http/, 'ws');
