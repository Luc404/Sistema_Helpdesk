import { api } from './api';
import { authStorage } from './authStorage';

export interface MensagemChatInterno {
    id: number;
    autor_id: number;
    autor_nome: string;
    autor_role: 'USUARIO' | 'TECNICO' | 'ADMIN';
    conteudo: string;
    data_envio: string;
}

const websocketUrl = (token: string) => {
    const base = import.meta.env.VITE_API_URL || window.location.origin;
    const url = new URL(base);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    url.pathname = `${url.pathname.replace(/\/$/, '')}/ws/chat`;
    url.search = '';
    url.searchParams.set('token', token);
    return url.toString();
};

export const chatService = {
    async listar(): Promise<MensagemChatInterno[]> {
        const response = await api.get<MensagemChatInterno[]>('/chat/mensagens');
        return response.data;
    },

    async enviar(conteudo: string): Promise<MensagemChatInterno> {
        const response = await api.post<MensagemChatInterno>(
            '/chat/mensagens',
            { conteudo },
        );
        return response.data;
    },

    conectar(): WebSocket | null {
        const token = authStorage.getToken();
        return token ? new WebSocket(websocketUrl(token)) : null;
    },
};
