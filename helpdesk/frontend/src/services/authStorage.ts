const TOKEN_KEY_LEGADO = 'helpdesk_token';
const USER_KEY = 'helpdesk_user';

export const authStorage = {
    getToken(): null {
        return null;
    },

    setToken(): void {},

    getUser<T>(): T | null {
        const salvo = localStorage.getItem(USER_KEY);

        if (!salvo) return null;

        try {
            return JSON.parse(salvo) as T;
        } catch (erro) {
            console.error('[authStorage] helpdesk_user invalido no localStorage, descartando.', erro);
            localStorage.removeItem(USER_KEY);
            return null;
        }
    },

    setUser(user: unknown): void {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
    },

    save(tokenOuUsuario: unknown, usuario?: unknown): void {
        localStorage.setItem(USER_KEY, JSON.stringify(usuario ?? tokenOuUsuario));
    },

    clear(): void {
        localStorage.removeItem(TOKEN_KEY_LEGADO);
        localStorage.removeItem(USER_KEY);
    },
};
