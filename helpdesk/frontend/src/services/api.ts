import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { API_URL } from './config';
import { authStorage } from './authStorage';

type RequisicaoComRetry = InternalAxiosRequestConfig & { _retry?: boolean };

export const api = axios.create({
    baseURL: API_URL,
    withCredentials: true,
    timeout: 10000,
});

let redirecionando = false;
let renovando: Promise<unknown> | null = null;

const rotasSemRenovacao = [
    '/auth/refresh',
    '/auth/login',
    '/auth/master-key',
    '/auth/register',
    '/auth/google',
    '/auth/reset-password',
];

function deveRenovar(config: RequisicaoComRetry): boolean {
    const url = config.url || '';
    return !rotasSemRenovacao.some((rota) => url.startsWith(rota));
}

function encerrarSessao(): void {
    authStorage.clear();

    if (redirecionando || window.location.pathname === '/') return;
    redirecionando = true;
    window.location.assign('/');
}

function renovarSessao(): Promise<unknown> {
    if (!renovando) {
        renovando = api.post('/auth/refresh').finally(() => {
            renovando = null;
        });
    }
    return renovando;
}

api.interceptors.response.use(
    (response) => response,
    async (erro: AxiosError) => {
        const config = erro.config as RequisicaoComRetry | undefined;

        if (
            erro.response?.status !== 401 ||
            !config ||
            config._retry ||
            redirecionando ||
            !deveRenovar(config)
        ) {
            return Promise.reject(erro);
        }

        config._retry = true;

        try {
            await renovarSessao();
            return await api.request(config);
        } catch {
            encerrarSessao();
            return Promise.reject(erro);
        }
    },
);
