import { api } from './api';
import { authStorage } from './authStorage';

type Role = 'USUARIO' | 'TECNICO' | 'ADMIN';

export interface MensagemChatInterno {
    id: number;
    autor_id: number;
    autor_nome: string;
    autor_role: Role;
    conteudo: string;
    data_envio: string;
    grupo_id?: number | null;
}

export interface Contato {
    id: number;
    contato_id: number;
    nome: string;
    email: string;
    role: Role;
    apelido: string | null;
    data_criacao: string;
}

export interface ParticipanteGrupo {
    id: number;
    user_id: number;
    nome: string;
    email: string;
    role: Role;
}

export interface Grupo {
    id: number;
    nome: string;
    descricao: string | null;
    criador_id: number;
    criador_nome: string;
    data_criacao: string;
    participantes: ParticipanteGrupo[];
}

export interface GrupoCreatePayload {
    nome: string;
    descricao?: string;
    emails: string[];
}

const websocketUrl = (token: string, grupoId?: number | null) => {
    const base = import.meta.env.VITE_API_URL || window.location.origin;
    const url = new URL(base);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    url.pathname = `${url.pathname.replace(/\/$/, '')}/ws/chat`;
    url.search = '';
    url.searchParams.set('token', token);
    if (grupoId !== undefined && grupoId !== null) {
        url.searchParams.set('grupo_id', String(grupoId));
    }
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

    async listarContatos(): Promise<Contato[]> {
        const response = await api.get<Contato[]>('/contatos');
        return response.data;
    },

    async adicionarContato(email: string): Promise<Contato> {
        const response = await api.post<Contato>('/contatos', { email });
        return response.data;
    },

    async removerContato(contatoId: number): Promise<{ mensagem: string }> {
        const response = await api.delete<{ mensagem: string }>(`/contatos/${contatoId}`);
        return response.data;
    },

    async listarGrupos(): Promise<Grupo[]> {
        const response = await api.get<Grupo[]>('/chat/grupos');
        return response.data;
    },

    async criarGrupo(dados: GrupoCreatePayload): Promise<Grupo> {
        const response = await api.post<Grupo>('/chat/grupos', dados);
        return response.data;
    },

    async adicionarParticipante(grupoId: number, email: string): Promise<Grupo> {
        const response = await api.post<Grupo>(
            `/chat/grupos/${grupoId}/participantes`,
            { email },
        );
        return response.data;
    },

    async sairGrupo(grupoId: number): Promise<{ mensagem: string; grupo_excluido: boolean }> {
        const response = await api.delete<{ mensagem: string; grupo_excluido: boolean }>(
            `/chat/grupos/${grupoId}/participantes/me`,
        );
        return response.data;
    },

    async listarMensagensGrupo(grupoId: number): Promise<MensagemChatInterno[]> {
        const response = await api.get<MensagemChatInterno[]>(
            `/chat/grupos/${grupoId}/mensagens`,
        );
        return response.data;
    },

    async enviarMensagemGrupo(
        grupoId: number,
        conteudo: string,
    ): Promise<MensagemChatInterno> {
        const response = await api.post<MensagemChatInterno>(
            `/chat/grupos/${grupoId}/mensagens`,
            { conteudo },
        );
        return response.data;
    },

    conectar(grupoId?: number | null): WebSocket | null {
        const token = authStorage.getToken();
        return token ? new WebSocket(websocketUrl(token, grupoId)) : null;
    },
};
