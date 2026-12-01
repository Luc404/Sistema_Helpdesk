import { api } from './api';
import type { Chamado, NivelChamado } from './chamadoService';

export type AutorMensagem =
    | 'USUARIO'
    | 'TECNICO'
    | 'ADMIN'
    | 'IA'
    | 'SISTEMA';

export interface MensagemTicket {
    id: number;
    ticket_id: number;
    autor_id: number | null;
    autor_nome: string;
    autor_tipo: AutorMensagem;
    conteudo: string;
    data_envio: string;
}

export const ticketFluxoService = {
    async listarMensagens(ticketId: number): Promise<MensagemTicket[]> {
        const response = await api.get<MensagemTicket[]>(`/tickets/${ticketId}/mensagens`);
        return response.data;
    },

    async enviarMensagem(ticketId: number, conteudo: string): Promise<MensagemTicket[]> {
        const response = await api.post<MensagemTicket[]>(`/tickets/${ticketId}/mensagens`, {
            conteudo,
        });
        return response.data;
    },

    async atualizarNivel(ticketId: number, nivel: NivelChamado): Promise<Chamado> {
        const response = await api.put<Chamado>(`/tickets/${ticketId}/nivel`, { nivel });
        return response.data;
    },

    async concluirChamado(ticketId: number): Promise<Chamado> {
        const response = await api.post<Chamado>(`/tickets/${ticketId}/concluir`);
        return response.data;
    },

    async validarResolucao(ticketId: number, validado = true, feedback?: string): Promise<Chamado> {
        const response = await api.post<Chamado>(`/tickets/${ticketId}/validar-resolucao`, {
            validado,
            feedback: feedback?.trim() || undefined,
        });
        return response.data;
    },

    async avaliarTecnico(
        ticketId: number,
        nota: number,
        comentario?: string,
    ): Promise<Chamado> {
        const response = await api.post<Chamado>(`/tickets/${ticketId}/avaliar`, {
            nota,
            comentario: comentario?.trim() || undefined,
        });
        return response.data;
    },

    async aprovarHardware(
        ticketId: number,
        aprovado: boolean,
        justificativa: string,
    ): Promise<Chamado> {
        const response = await api.post<Chamado>(`/tickets/${ticketId}/aprovar-hardware`, {
            aprovado,
            justificativa: justificativa || null,
        });
        return response.data;
    },
};
