const origem = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

export const API_URL = origem;

export const WS_BASE = origem.replace(/^http/, 'ws');
