// ============================================
// SERVIÇO DE AUTENTICAÇÃO
// ============================================
// Funções que falam com os endpoints /auth do backend.
// As telas NÃO chamam a API diretamente: elas usam este objeto.
//
// Endpoints cobertos (veja app/routers/auth_router.py):
//   POST /auth/register               -> cadastro
//   POST /auth/login                  -> login
//   GET  /auth/me                     -> eu
//   POST /auth/forgot-password        -> esqueceuSenha
//   GET  /auth/reset-password/validar -> validarTokenReset
//   POST /auth/reset-password         -> redefinirSenha
//   POST /auth/refresh                -> renovação da sessão
//   POST /auth/logout                 -> encerrar a sessão

import { api } from './api';
import { API_URL } from './config';

// Corpo aceito por POST /auth/login (e também usado no cadastro).
export interface LoginPayload {
    email: string;
    senha: string;
}

// Espelha o RoleEnum do backend (app/models/user.py)
export type Role = 'USUARIO' | 'TECNICO' | 'ADMIN';

// Situação da conta, espelha o StatusEnum do backend.
export type Status = 'ATIVO' | 'INATIVO';

// Usuário como a API o devolve (espelha o schema UserResponse).
export interface AuthUser {
    id: number;
    nome: string;
    email: string;
    data_nascimento: string | null;
    unidade_id: number | null;
    setor_id: number | null;
    area_atuacao: string | null;
    status: Status;
    role: Role;
    data_criacao: string;
}

// Formato devolvido por login/refresh. O access_token vem no JSON apenas
// para compatibilidade: a sessão do navegador vive nos cookies HttpOnly.
export interface LoginResponse {
    access_token: string;
    token_type: string;
    user: AuthUser;
}

export interface EsqueceuSenhaResponse {
    mensagem: string;
}

// Resposta de GET /auth/reset-password/validar.
export interface SituacaoToken {
    valido: boolean;
    mensagem: string;
}

export interface GoogleStatus {
    disponivel: boolean;
}

export const authService = {
    googleUrl(): string {
        return `${API_URL}/auth/google/login`;
    },

    async googleDisponivel(): Promise<boolean> {
        try {
            const response = await api.get<GoogleStatus>('/auth/google/status');
            return response.data.disponivel;
        } catch {
            return false;
        }
    },

    // Autentica o usuário, define os cookies de sessão e devolve o perfil.
    // Erros esperados: 401 (e-mail ou senha errados) e 403 (conta inativa).
    async login(dados: LoginPayload): Promise<LoginResponse> {
        const response = await api.post<LoginResponse>('/auth/login', dados);
        return response.data;
    },

    // FLUXO TEMPORÁRIO: login do ADMIN pela "chave mestre" (POST /auth/master-key).
    // O backend compara a chave com a MASTER_KEY e autentica a conta fixa de
    // administrador (settings.ADMIN_EMAIL). Vale o mesmo retorno de /auth/login.
    // Erros esperados: 401 (chave errada), 400 (conta admin não configurada).
    async loginMasterKey(chave: string): Promise<LoginResponse> {
        const response = await api.post<LoginResponse>('/auth/master-key', { chave });
        return response.data;
    },

    // Cadastro público de uma nova conta.
    // Papel, unidade, setor e área não são escolhidos aqui: vêm do convite
    // criado pelo ADMIN. Sem convite, vale o padrão USUARIO na "Matriz".
    // Erro esperado: 409 quando o e-mail já está cadastrado.
    async cadastro(dados: { nome: string; email: string; senha: string; data_nascimento?: string | null; }) {
        const response = await api.post('/auth/register', dados);
        return response.data;
    },

    // Retorna os dados do usuário da sessão (cookie), com a role lida do banco
    // (GET /auth/me). É esta chamada que o AuthProvider usa para decidir
    // se a sessão ainda é válida.
    async eu(): Promise<AuthUser> {
        const response = await api.get<AuthUser>('/auth/me');
        return response.data;
    },

    // 1ª etapa do fluxo "esqueci minha senha": solicita um token de
    // redefinição válido por PASSWORD_RESET_EXPIRE_MINUTES minutos (120 por padrão).
    //
    // IMPORTANTE: esta rota responde 200 mesmo quando o e-mail não existe
    // (anti-enumeração de contas) e 503 quando o envio de e-mail não está
    // configurado. A tela deve exibir sempre a mensagem devolvida no corpo.
    async esqueceuSenha(email: string): Promise<EsqueceuSenhaResponse> {
        const response = await api.post<EsqueceuSenhaResponse>('/auth/forgot-password', { email });
        return response.data;
    },

    // Confere se um token ainda pode ser usado. Um token inválido volta como
    // { valido: false, mensagem: "..." }; uma falha de configuração do servidor
    // pode devolver 503 com o detalhe do erro.
    async validarTokenReset(token: string): Promise<SituacaoToken> {
        const response = await api.get<SituacaoToken>('/auth/reset-password/validar', {
            params: { token },
        });
        return response.data;
    },

    // 2ª etapa: finaliza a troca de senha.
    // O "token" é o valor devolvido por "esqueceuSenha" (válido por 120
    // minutos e de uso único). Em produção ele chegaria por e-mail.
    //
    // Erros esperados:
    //   400 -> token inválido, expirado ou já utilizado;
    //   422 -> a senha nova tem menos de 6 caracteres (regra do backend).
    async redefinirSenha(token: string, novaSenha: string) {
        const response = await api.post('/auth/reset-password', {
            token,
            nova_senha: novaSenha,
        });
        return response.data;
    },

    async logout(): Promise<void> {
        try {
            await api.post('/auth/logout');
        } catch {
            return;
        }
    },
};
